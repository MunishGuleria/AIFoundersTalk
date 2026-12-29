import fs from "fs";
import path from "path";
import matter from "gray-matter";
import readingTime from "reading-time";
import { PillarKey } from "./taxonomy";
import { fetchHackerNewsTrending, type TrendingItem } from "./fetchHackerNews";

export type ImageSourceType =
  | "original"
  | "ai-generated"
  | "unsplash"
  | "pexels"
  | "pixabay"
  | "wikimedia"
  | "public-domain"
  | "licensed"
  | "unknown";

export interface Citation {
  url: string;
  title: string;
  sourceName?: string;
  author?: string;
  publishedAt?: string;
  retrievedAt?: string;
  licenseOrPermission?: string;
  supportedClaims?: string[];
}

export interface ContentMeta {
  title: string;
  seoTitle?: string;
  slug: string;
  pillar: PillarKey;
  author: string;
  publishedAt: string;
  updatedAt?: string;
  excerpt: string;
  takeaway?: string;
  coverImage?: string;
  coverImageAlt?: string;
  coverImageSource?: ImageSourceType;
  imageCredit?: string;
  imageCreditUrl?: string;
  imageLicense?: string;
  tags: string[];
  wordCount: number;
  citations: Citation[];
  featured: boolean;
  readingTime: string;
  type: "article" | "interview" | "resource";
  /** Founder Talks provenance (interviews) — see docs/content-and-editorial-policy.md */
  format?: string;
  editorialLabel?: string;
  sourcePublisher?: string;
  sourceUrl?: string;
  speakerName?: string;
  speakerCompany?: string;
}

/** Reader-facing provenance labels for interview `format` values. */
const FORMAT_LABELS: Record<string, string> = {
  "founder-talk": "Founder Talk",
  "sourced-interview": "Sourced Founder Interview",
  "podcast-conversation": "Podcast Conversation",
  "conference-talk": "Conference Talk",
  "practitioner-perspective": "Practitioner Perspective",
  "founder-perspectives": "Founder Perspectives",
  "aift-original": "AI Founders Talk Original",
};

/** Explicit `editorialLabel` wins; otherwise map the `format` key. */
export function getFormatLabel(meta: Pick<ContentMeta, "format" | "editorialLabel">): string | null {
  if (meta.editorialLabel) return meta.editorialLabel;
  if (!meta.format) return null;
  return FORMAT_LABELS[meta.format] || null;
}

export interface ContentItem {
  meta: ContentMeta;
  content: string;
}

const MIN_WORD_COUNT = 800;
const MIN_CITATIONS = 1;
/** Per-process Set to suppress duplicate quality-gate warnings */
const qualityGateWarnedSlugs = new Set<string>();

const CONTENT_DIR = path.join(process.cwd(), "content");

const contentCache = new Map<string, ContentItem>();

function getContentDir(type: "articles" | "interviews" | "resources") {
  return path.join(CONTENT_DIR, type);
}

export function getContentBySlug(
  type: "articles" | "interviews" | "resources",
  slug: string
): ContentItem | null {
  const dir = getContentDir(type);
  const filePath = path.join(dir, slug + ".mdx");
  const cacheKey = `${type}:${slug}`;
  if (process.env.NODE_ENV === "production" && contentCache.has(cacheKey)) {
    return contentCache.get(cacheKey)!;
  }

  if (!fs.existsSync(filePath)) {
    return null;
  }

  const fileContents = fs.readFileSync(filePath, "utf8");
  const { data, content } = matter(fileContents);

  const stats = readingTime(content);
  const wordCount = stats.words;
  const readingTimeStr = stats.text;

  if (wordCount < MIN_WORD_COUNT) {
    console.warn(
      "[Quality Gate Warning] " + slug + " has " + wordCount + " words (minimum: " + MIN_WORD_COUNT + ")"
    );
  }

  const citations: Citation[] = data.citations || [];
  if (citations.length < MIN_CITATIONS && !qualityGateWarnedSlugs.has(cacheKey)) {
    qualityGateWarnedSlugs.add(cacheKey);
    console.warn(
      "[Quality Gate Warning] " + slug + " has " + citations.length + " citations (minimum: " + MIN_CITATIONS + ")"
    );
  }

  const singularType: "article" | "interview" | "resource" =
    type === "articles"
      ? "article"
      : type === "interviews"
      ? "interview"
      : "resource";

  const meta: ContentMeta = {
    title: data.title || "Untitled",
    seoTitle: data.seoTitle,
    slug,
    pillar: data.pillar,
    author: data.author || "AI Founders Talk Editorial Team",
    publishedAt: data.publishedAt || new Date().toISOString().split("T")[0],
    updatedAt: data.updatedAt,
    excerpt: data.excerpt || "",
    takeaway: data.takeaway || data.executiveTakeaway,
    coverImage: data.coverImage,
    coverImageAlt: data.coverImageAlt,
    coverImageSource: data.coverImageSource,
    imageCredit: data.imageCredit,
    imageCreditUrl: data.imageCreditUrl,
    imageLicense: data.imageLicense,
    tags: data.tags || [],
    wordCount,
    citations,
    featured: Boolean(data.featured),
    readingTime: readingTimeStr,
    type: singularType,
    format: data.format,
    editorialLabel: data.editorialLabel,
    sourcePublisher: data.sourcePublisher,
    sourceUrl: data.sourceUrl,
    speakerName: data.speakerName,
    speakerCompany: data.speakerCompany,
  };

  const result = { meta, content };
  if (process.env.NODE_ENV === "production") {
    contentCache.set(cacheKey, result);
  }
  return result;
}

export function getAllContent(
  type: "articles" | "interviews" | "resources",
  options?: {
    pillar?: PillarKey;
    featured?: boolean;
    sortBy?: "publishedAt" | "readingTime";
    sortOrder?: "asc" | "desc";
    limit?: number;
  }
): ContentMeta[] {
  const dir = getContentDir(type);

  if (!fs.existsSync(dir)) {
    return [];
  }

  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".mdx"));

  let items = files
    .map((file) => {
      const slug = file.replace(/\.mdx$/, "");
      const item = getContentBySlug(type, slug);
      return item?.meta || null;
    })
    .filter((item): item is ContentMeta => item !== null);

  if (options?.pillar) {
    items = items.filter((item) => item.pillar === options.pillar);
  }

  if (options?.featured !== undefined) {
    items = items.filter((item) => item.featured === options.featured);
  }

  const sortBy = options?.sortBy || "publishedAt";
  const sortOrder = options?.sortOrder || "desc";
  items.sort((a, b) => {
    const valA = a[sortBy];
    const valB = b[sortBy];
    if (valA < valB) return sortOrder === "asc" ? -1 : 1;
    if (valA > valB) return sortOrder === "asc" ? 1 : -1;
    return 0;
  });

  if (options?.limit) {
    items = items.slice(0, options.limit);
  }

  return items;
}

export function getContentByPillar(pillar: PillarKey): ContentMeta[] {
  const types = ["articles", "interviews", "resources"] as const;
  const all = types.flatMap((type) => getAllContent(type, { pillar }));

  return all.sort((a, b) => {
    if (a.publishedAt < b.publishedAt) return 1;
    if (a.publishedAt > b.publishedAt) return -1;
    return 0;
  });
}

export function getAllContentMixed(options?: {
  limit?: number;
  featured?: boolean;
}): ContentMeta[] {
  const types = ["articles", "interviews", "resources"] as const;
  const all = types.flatMap((type) =>
    getAllContent(type, { featured: options?.featured })
  );

  const sorted = all.sort((a, b) => {
    if (a.publishedAt < b.publishedAt) return 1;
    if (a.publishedAt > b.publishedAt) return -1;
    return 0;
  });

  if (options?.limit) {
    return sorted.slice(0, options.limit);
  }

  return sorted;
}

const PILLAR_ALIASES: Record<string, string> = {
  "crm-strategy": "crm-pipeline",
  "ai-tools": "tool-guides",
};

const RELATED_STOP_WORDS = new Set([
  "about", "after", "and", "are", "best", "can", "for", "from", "guide", "how",
  "into", "more", "most", "new", "not", "our", "out", "over", "that", "the",
  "their", "them", "they", "this", "use", "using", "what", "when", "where",
  "why", "with", "without", "your", "2025", "2026", "2027",
]);

function normalizePillarKey(pillar?: string): string {
  if (!pillar) return "";
  return PILLAR_ALIASES[pillar] || pillar;
}

function extractTopicKeywords(meta: ContentMeta): Set<string> {
  const combined = [meta.title || "", meta.excerpt || "", ...(meta.tags || [])]
    .join(" ")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ");

  const keywords = new Set<string>();
  for (const token of combined.split(/[\s-]+/)) {
    if (token.length >= 3 && !RELATED_STOP_WORDS.has(token)) {
      keywords.add(token);
    }
  }
  return keywords;
}

export function getRelatedContent(current: ContentMeta, limit: number = 4): ContentMeta[] {
  const all = getAllContentMixed().filter((item) => item.slug !== current.slug);
  const currentPillar = normalizePillarKey(current.pillar);
  const currentTagsSet = new Set((current.tags || []).map((t) => t.toLowerCase()));
  const currentKeywords = extractTopicKeywords(current);

  const scored = all.map((item) => {
    let score = 0;
    const itemPillar = normalizePillarKey(item.pillar);
    if (currentPillar && itemPillar === currentPillar) score += 4;
    if (item.type === current.type) score += 1;
    for (const tag of item.tags || []) {
      if (currentTagsSet.has(tag.toLowerCase())) {
        score += 3;
      }
    }
    const itemKeywords = extractTopicKeywords(item);
    let keywordMatches = 0;
    for (const kw of itemKeywords) {
      if (currentKeywords.has(kw)) {
        keywordMatches += 1;
        if (keywordMatches >= 5) break;
      }
    }
    score += keywordMatches;
    return { item, score };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.item.publishedAt.localeCompare(a.item.publishedAt);
  });

  return scored.slice(0, limit).map((s) => s.item);
}

export type TrendingSortMode = "trending" | "score" | "recent";

export interface GetTrendingOptions {
  source?: "Hacker News" | "all" | string;
  category?: string;
  sortBy?: TrendingSortMode;
  sort?: TrendingSortMode;
  limit?: number;
  offset?: number;
}

export interface TrendingDatasetResult {
  items: TrendingItem[];
  totalCount: number;
}

/**
 * Unified dataset retrieval for Trending discussions:
 * - 'trending' (default): 7-day freshness window, ranked by hybrid popularity (60%) + 36h exponential decay constant (40%).
 * - 'score' (Most Upvoted): Broad historical AI/startup pool retrieved from targeted queries, ranked purely by Hacker News points.
 * - 'recent' (Most Recent): 7-day freshness window, ranked chronologically descending (published_at).
 *
 * Single-pass execution reuses the memoized Hacker News fetcher across items and totalCount.
 */
export async function getTrendingDataset(
  options?: GetTrendingOptions
): Promise<TrendingDatasetResult> {
  const category = options?.category && options.category !== 'all' ? options.category : undefined;
  const sortBy: TrendingSortMode = options?.sortBy || options?.sort || 'trending';
  const limit = options?.limit || 18;
  const offset = options?.offset || 0;

  try {
    const rawItems = await fetchHackerNewsTrending();
    const now = Math.floor(Date.now() / 1000);
    const sevenDaysAgo = now - 7 * 86400;

    let filtered = rawItems;

    if (category) {
      filtered = filtered.filter((item) => item.category === category);
    }

    if (sortBy === 'recent') {
      filtered = filtered
        .filter((item) => {
          const pubUnix = Math.floor(new Date(item.published_at || item.fetched_at || 0).getTime() / 1000);
          return pubUnix >= sevenDaysAgo;
        })
        .sort(
          (a, b) =>
            new Date(b.published_at || b.fetched_at || 0).getTime() -
            new Date(a.published_at || a.fetched_at || 0).getTime()
        );
    } else if (sortBy === 'score') {
      filtered = [...filtered].sort((a, b) => b.score - a.score);
    } else {
      filtered = filtered
        .filter((item) => {
          const pubUnix = Math.floor(new Date(item.published_at || item.fetched_at || 0).getTime() / 1000);
          return pubUnix >= sevenDaysAgo;
        })
        .sort((a, b) => (b.trending_score || 0) - (a.trending_score || 0));
    }

    const totalCount = filtered.length;
    const items = filtered.slice(offset, offset + limit);

    return { items, totalCount };
  } catch (err) {
    console.error('[content] getTrendingDataset error:', err);
    return { items: [], totalCount: 0 };
  }
}

export async function getTrendingItems(
  options?: GetTrendingOptions
): Promise<TrendingItem[]> {
  const { items } = await getTrendingDataset(options);
  return items;
}

export async function getTrendingCount(options?: {
  source?: 'Hacker News' | 'all';
  category?: string;
  sortBy?: TrendingSortMode;
  sort?: TrendingSortMode;
}): Promise<number> {
  const { totalCount } = await getTrendingDataset(options);
  return totalCount;
}

export function getAllSlugs(
  type: "articles" | "interviews" | "resources"
): string[] {
  const dir = getContentDir(type);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".mdx"))
    .map((f) => f.replace(/\.mdx$/, ""));
}

/**
 * Normalizes a URL for comparison by stripping protocol, www, trailing slashes, and lowercasing.
 */
export function normalizeCitationUrl(url: string): string {
  try {
    const parsed = new URL(url);
    let host = parsed.hostname.toLowerCase();
    if (host.startsWith("www.")) {
      host = host.slice(4);
    }
    let pathname = parsed.pathname.toLowerCase();
    while (pathname.endsWith("/") && pathname.length > 1) {
      pathname = pathname.slice(0, -1);
    }
    if (pathname === "/") {
      pathname = "";
    }
    return host + pathname;
  } catch {
    let clean = url.trim().toLowerCase();
    if (clean.startsWith("https://")) clean = clean.slice(8);
    else if (clean.startsWith("http://")) clean = clean.slice(7);
    if (clean.startsWith("www.")) clean = clean.slice(4);
    while (clean.endsWith("/") && clean.length > 0) clean = clean.slice(0, -1);
    return clean;
  }
}

/**
 * Returns only citations that are not already linked inline within the MDX content.
 * Prevents repeating citations in a redundant bottom list when they are already cited beside claims.
 */
export function getUnlinkedCitations(
  citations: Citation[] | undefined,
  content: string
): Citation[] {
  if (!citations || citations.length === 0) return [];
  const inlineUrls = new Set<string>();

  const matches = content.match(/https?:\/\/[^\s\)"'<>]+/g);
  if (matches) {
    for (const u of matches) {
      inlineUrls.add(normalizeCitationUrl(u));
    }
  }

  return citations.filter((cite) => !inlineUrls.has(normalizeCitationUrl(cite.url)));
}

export interface FaqItem {
  question: string;
  answer: string;
}

/** Strip MDX/markdown syntax so FAQ answers are plain text for JSON-LD. */
function toPlainText(md: string): string {
  return md
    .replace(/<[^>]+>/g, " ") // JSX/HTML tags
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "") // images
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1") // links -> text
    .replace(/`([^`]+)`/g, "$1")
    .replace(/(\*\*|__|\*|_)(.*?)\1/g, "$2")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/^\s*\d+\.\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Extract Q&A pairs from a visible "## Frequently Asked Questions" / "## FAQ"
 * section, where each question is an H3. Only on-page content is used, so the
 * FAQPage markup always mirrors what readers see.
 */
export function extractFaqs(content: string): FaqItem[] {
  const lines = content.split(/\r?\n/);
  const start = lines.findIndex((l) => /^##\s+(frequently asked questions|faqs?)\b/i.test(l.trim()));
  if (start === -1) return [];

  const faqs: FaqItem[] = [];
  let question: string | null = null;
  let buffer: string[] = [];
  const flush = () => {
    if (question) {
      const answer = toPlainText(buffer.join("\n"));
      if (answer) faqs.push({ question: toPlainText(question), answer });
    }
    buffer = [];
  };

  for (let i = start + 1; i < lines.length; i++) {
    const line = lines[i];
    if (/^##\s/.test(line)) break; // next H2 ends the FAQ section
    const h3 = line.match(/^###\s+(.+)/);
    if (h3) {
      flush();
      question = h3[1].trim();
    } else if (question) {
      buffer.push(line);
    }
  }
  flush();
  return faqs;
}
