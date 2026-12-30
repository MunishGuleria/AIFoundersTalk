#!/usr/bin/env node
/**
 * Content checker — validates MDX frontmatter and publishing rules before you push.
 *
 *   npm run check:content                      # check every article, interview and resource
 *   npm run check:content -- content/articles/my-post.mdx   # check specific files
 *
 * ERRORS break the page or SEO (wrong pillar, missing image, bad author key) and exit with code 1.
 * WARNINGS are editorial quality issues (short article, long title) worth fixing before publishing.
 */
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import readingTime from "reading-time";

const ROOT = process.cwd();
const TYPES = ["articles", "interviews", "resources"];
const SITE_SUFFIX = " | AI Founders Talk";
const ALLOWED_REMOTE_IMAGE_HOSTS = ["images.unsplash.com"];
const IMAGE_SOURCES = ["original", "ai-generated", "unsplash", "pexels", "pixabay", "wikimedia", "public-domain", "licensed"];
const INTERVIEW_FORMATS = ["founder-talk", "sourced-interview", "podcast-conversation", "conference-talk", "practitioner-perspective", "founder-perspectives", "aift-original"];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// Source of truth: pillar keys in src/lib/taxonomy.ts, authors in content/authors/authors.json
const taxonomySrc = fs.readFileSync(path.join(ROOT, "src/lib/taxonomy.ts"), "utf8");
const pillarBlock = taxonomySrc.slice(taxonomySrc.indexOf("export const PILLARS"), taxonomySrc.indexOf("} as const"));
const PILLAR_KEYS = [...pillarBlock.matchAll(/^\s{2}"([a-z0-9-]+)":\s*\{/gm)].map((m) => m[1]);
const AUTHOR_KEYS = Object.keys(JSON.parse(fs.readFileSync(path.join(ROOT, "content/authors/authors.json"), "utf8")));

function listFiles() {
  const args = process.argv.slice(2).filter((a) => a.endsWith(".mdx"));
  if (args.length) return args.map((a) => path.resolve(a));
  return TYPES.flatMap((t) => {
    const dir = path.join(ROOT, "content", t);
    return fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".mdx")).map((f) => path.join(dir, f)) : [];
  });
}

function checkFile(file, seenSlugs) {
  const errors = [];
  const warnings = [];
  const rel = path.relative(ROOT, file).replace(/\\/g, "/");
  const type = TYPES.find((t) => rel.startsWith(`content/${t}/`));
  const raw = fs.readFileSync(file, "utf8");

  let data, content;
  try {
    ({ data, content } = matter(raw));
  } catch (e) {
    return { rel, errors: [`Frontmatter is not valid YAML: ${e.message}`], warnings };
  }

  if (!type) errors.push("File must live in content/articles, content/interviews or content/resources");

  // Required fields
  for (const field of ["title", "slug", "pillar", "author", "publishedAt", "excerpt", "coverImage", "coverImageAlt"]) {
    if (!data[field] || String(data[field]).trim() === "") errors.push(`Missing required field: ${field}`);
  }

  // Slug
  const fileSlug = path.basename(file, ".mdx");
  if (data.slug && data.slug !== fileSlug) errors.push(`slug "${data.slug}" must match the file name "${fileSlug}"`);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(fileSlug)) errors.push("File name must be lowercase-words-joined-by-hyphens");
  if (seenSlugs.has(fileSlug)) errors.push(`Duplicate slug — also used in ${seenSlugs.get(fileSlug)}`);
  seenSlugs.set(fileSlug, rel);

  // Pillar & author (these silently break filters and bylines when wrong)
  if (data.pillar && !PILLAR_KEYS.includes(data.pillar)) {
    errors.push(`pillar "${data.pillar}" is not valid. Use one of: ${PILLAR_KEYS.join(", ")}`);
  }
  if (data.author && !AUTHOR_KEYS.includes(data.author)) {
    errors.push(`author "${data.author}" is not a key in content/authors/authors.json (use: ${AUTHOR_KEYS.join(", ")})`);
  }

  // Dates
  for (const field of ["publishedAt", "updatedAt"]) {
    if (data[field] !== undefined && !DATE_RE.test(String(data[field]))) {
      errors.push(`${field} must be a quoted "YYYY-MM-DD" string (got ${JSON.stringify(data[field])})`);
    }
  }
  if (data.updatedAt && data.publishedAt && String(data.updatedAt) < String(data.publishedAt)) {
    errors.push("updatedAt is earlier than publishedAt");
  }

  // Cover image
  if (data.coverImage) {
    const img = String(data.coverImage);
    if (img.startsWith("http")) {
      const host = new URL(img).hostname;
      if (!ALLOWED_REMOTE_IMAGE_HOSTS.includes(host)) {
        errors.push(`Remote image host "${host}" is not allowed by next.config.ts — download the image into public/images/${type}/`);
      }
    } else if (!fs.existsSync(path.join(ROOT, "public", img))) {
      errors.push(`coverImage file not found: public${img}`);
    }
  }
  if (data.coverImageSource && !IMAGE_SOURCES.includes(data.coverImageSource)) {
    errors.push(`coverImageSource "${data.coverImageSource}" must be one of: ${IMAGE_SOURCES.join(", ")}`);
  }
  if (!data.coverImageSource) warnings.push("coverImageSource is missing (original, ai-generated, unsplash, ...)");
  if (!data.imageCredit) warnings.push("imageCredit is missing");
  if (data.coverImageSource === "unsplash" && !/unsplash/i.test(String(data.imageCredit || ""))) {
    warnings.push('Unsplash images need a credit like "Photo by <Name> on Unsplash"');
  }
  if (/canva/i.test(String(data.imageCredit || ""))) {
    errors.push('Do not credit "Canva" — use "Original Graphic by AI Founders Talk" for AI-generated graphics');
  }

  // Citations
  const citations = Array.isArray(data.citations) ? data.citations : [];
  if (citations.length === 0) errors.push("At least one citation is required in frontmatter `citations`");
  citations.forEach((c, i) => {
    if (!c || !c.url || !c.title) errors.push(`citations[${i}] needs both url and title`);
  });
  if (!/^##\s+Sources\b/im.test(content)) warnings.push('No "## Sources & Further Reading" section at the end of the body');

  // SEO lengths
  const shownTitle = (data.seoTitle || data.title || "") + SITE_SUFFIX;
  if (!data.seoTitle) warnings.push("seoTitle is missing — add a short title (under ~50 characters)");
  if (shownTitle.length > 70) warnings.push(`Browser title is ${shownTitle.length} chars (max 70): shorten seoTitle`);
  const excerptLen = String(data.excerpt || "").length;
  if (excerptLen && (excerptLen < 120 || excerptLen > 165)) warnings.push(`excerpt is ${excerptLen} chars (aim for 140–160)`);
  if (data.coverImageAlt && String(data.coverImageAlt).length < 30) warnings.push("coverImageAlt is very short — describe what the image shows");

  // Body
  const words = readingTime(content).words;
  if (words < 800) warnings.push(`Only ${words} words (minimum 800)`);
  if (/^#\s+/m.test(content)) warnings.push("Body contains an H1 (# ...). The page already renders the title as H1 — start sections with ##");
  if (/<iframe/i.test(content)) errors.push("<iframe> embeds are blocked by the site's Content-Security-Policy");

  // Interviews
  if (type === "interviews") {
    if (!data.format) warnings.push("Interviews should set `format` (e.g. practitioner-perspective, founder-talk)");
    else if (!INTERVIEW_FORMATS.includes(data.format) && !data.editorialLabel) {
      warnings.push(`format "${data.format}" has no built-in label — add editorialLabel or use: ${INTERVIEW_FORMATS.join(", ")}`);
    }
  }

  return { rel, errors, warnings };
}

const files = listFiles();
const seenSlugs = new Map();
let errorCount = 0;
let warningCount = 0;

for (const file of files) {
  const { rel, errors, warnings } = checkFile(file, seenSlugs);
  errorCount += errors.length;
  warningCount += warnings.length;
  if (!errors.length && !warnings.length) continue;
  console.log(`\n${rel}`);
  for (const e of errors) console.log(`  ✖ ERROR   ${e}`);
  for (const w of warnings) console.log(`  ⚠ WARNING ${w}`);
}

console.log(`\nChecked ${files.length} file(s): ${errorCount} error(s), ${warningCount} warning(s).`);
if (errorCount === 0) console.log("✔ No blocking errors.");
process.exit(errorCount ? 1 : 0);
