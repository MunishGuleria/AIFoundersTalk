# Publishing Guide — How to Post on AI Founders Talk

This is the handover guide for anyone publishing articles, Founder Talks or resources on
[www.aifounderstalk.com](https://www.aifounderstalk.com). You do not need to touch any code to publish.
An article is one `.mdx` file plus one cover image. Pushing to `main` deploys it automatically.

**Quick version:** copy the template → fill it in → add the image → `npm run check:content` → `npm run build` → push.

---

## 1. One-time setup

1. Get **write access** to the GitHub repository (ask the repo owner). You do not need Vercel access to publish.
2. Install **Node.js 22+** and **Git**.
3. Clone and install:
   ```bash
   git clone <repo-url>
   cd ai-founders-talk
   npm install
   ```
4. Run the site locally: `npm run dev` → open http://localhost:3000.
   You do **not** need `.env.local` to write and preview content. (It is only needed for the newsletter and
   rate limiting. Never commit it.)

---

## 2. Where things live

```
content/
  articles/<slug>.mdx        → /articles/<slug>     analyses, news, playbooks
  interviews/<slug>.mdx      → /interviews/<slug>   Founder Talks (summaries of public talks)
  resources/<slug>.mdx       → /resources/<slug>    guides, tool comparisons, blueprints
  authors/authors.json       → author registry (currently only "editorial-team")
public/images/
  articles/  interviews/  resources/   → cover and inline images
docs/
  PUBLISHING-GUIDE.md        → this file
  templates/article-template.mdx       → copy this for a new article or resource
  templates/interview-template.mdx     → copy this for a new Founder Talk
  content-and-editorial-policy.md      → provenance and labelling rules
src/lib/taxonomy.ts          → the 8 pillars (source of truth)
```

Everything else is updated automatically from your MDX file: the sitemap, search index, `llms.txt`,
related articles, Open Graph/Twitter cards and structured data (including FAQ markup).

---

## 3. Step-by-step: publish a new article

1. **Pick a slug**: lowercase words joined by hyphens, e.g. `ai-agent-credential-trap-least-privilege`.
   It becomes the URL and can't change later without breaking links.
2. **Copy the template**:
   `docs/templates/article-template.mdx` → `content/articles/<slug>.mdx`
   (use `content/resources/` for guides/comparisons, and the interview template for Founder Talks).
3. **Fill in the frontmatter** (the block between `---` lines). See section 4.
4. **Add the cover image** at `public/images/articles/<slug>-cover.jpg`, 1200×630 px. See section 6.
5. **Write the body**: follow the template's structure (direct answer first, question headings, FAQ, sources).
6. **Check it**:
   ```bash
   npm run check:content -- content/articles/<slug>.mdx
   ```
   Fix every **ERROR**. Fix warnings unless you have a reason not to.
7. **Preview** with `npm run dev` and open `http://localhost:3000/articles/<slug>`.
   Check the image, tables, flowchart and every link.
8. **Build** (catches MDX syntax errors): `npm run build`
9. **Commit and push**:
   ```bash
   git add content/articles/<slug>.mdx public/images/articles/<slug>-cover.jpg public/search-index.json
   git commit -m "Add article: <short title>"
   git push origin main
   ```
10. **Verify live** (2–3 minutes later): open `https://www.aifounderstalk.com/articles/<slug>`.
    In GitHub → **Actions**, confirm both workflows passed: *Deploy Production to Vercel* and
    *IndexNow Production Deployment Notifier*.

**Updating an existing article:** edit the file, set `updatedAt` to today (only for real content changes), then do steps 6–10.

---

## 4. Frontmatter reference

| Field | Required | Rule |
|---|---|---|
| `title` | ✔ | Full headline shown on the page. |
| `seoTitle` | recommended | Under ~50 chars. Browser title = `seoTitle + " \| AI Founders Talk"`, max 70. |
| `slug` | ✔ | Must equal the file name. |
| `pillar` | ✔ | One of the 8 keys below. A wrong key hides the article from pillar filters. |
| `author` | ✔ | A **key** from `content/authors/authors.json` (`editorial-team`), not a display name. |
| `publishedAt` / `updatedAt` | ✔ / recommended | Quoted `"YYYY-MM-DD"`. |
| `excerpt` | ✔ | 140–160 chars. Used for the meta description, cards and the Key Takeaway box. |
| `takeaway` | optional | Overrides the excerpt in the Key Takeaway box. |
| `coverImage` / `coverImageAlt` | ✔ | Local path under `/images/...`; alt text describes what is really in the image. |
| `coverImageSource` | recommended | `original`, `ai-generated`, `unsplash`, `pexels`, `pixabay`, `wikimedia`, `public-domain`, `licensed`. |
| `imageCredit` / `imageCreditUrl` / `imageLicense` | recommended | See section 6. |
| `tags` | recommended | 3–6 lowercase hyphenated tags. |
| `featured` | optional | `true` puts it in the homepage featured slot. Use sparingly. |
| `citations` | ✔ | At least one `{ url, title, sourceName }`. Same sources as the Sources section. |

**Founder Talks only:** `format`, `editorialLabel`, `sourcePublisher`, `sourceUrl`, `speakerName`,
`speakerCompany`. The format badge and source line appear on the page automatically. Use `aift-original`
**only** for interviews the editorial team actually conducted.

### The 8 pillars (`src/lib/taxonomy.ts`)

| Key | Shown as | Use for |
|---|---|---|
| `founder-interviews` | Founder Stories | Founder talks, interviews, practitioner breakdowns |
| `tool-guides` | Tool Guides | AI tool reviews, model/cost guides |
| `aeo-ai-search` | AI Search & AEO | Getting found in ChatGPT, Perplexity, Google AI |
| `competitive-intelligence` | Market Insights | Competitor teardowns, market and buyer shifts |
| `crm-pipeline` | Sales Workflows | CRM, collections, pipeline and GTM workflows |
| `news-digest` | Weekly Digest | AI news and what it means for founders |
| `problems-solutions` | Problem Solvers | Step-by-step fixes for business bottlenecks |
| `seminar-recaps` | Event Summaries | Conference and keynote takeaways |

When a topic fits more than one, prefer the thinner pillars: `seminar-recaps`, `problems-solutions`,
`competitive-intelligence`, `aeo-ai-search`.

---

## 5. Body components (use these instead of images of tables)

Copy the exact syntax from the template. JSX props need `{[ ... ]}` and straight double quotes.

| Component | Use for |
|---|---|
| `<StatGrid stats={[{ value, label, context }]} />` | 2–4 headline numbers, each with its source in `context` |
| `<DataTable title subtitle columns={[...]} rows={[[...]]} caption sourceLabel />` | Comparisons, before/after, benchmarks |
| `<VisualFlowchart title subtitle steps={[{ number, title, subtitle, timeline }]} />` | Step-by-step processes |
| `<Callout type="info\|warning\|quote\|research" title="...">text</Callout>` | One key rule, warning or definition |
| Markdown tables (`\| a \| b \|`) | Simple tables |

- Section headings: `##` for sections, `###` for sub-steps. **Do not use `#`.** The page already shows the title as H1.
- `## Frequently Asked Questions` with `###` questions is turned into FAQ structured data automatically.
- End with `## Sources & Further Reading` as a bullet list of `[Publisher — Title](url)` links.
- **No `<iframe>` embeds** (YouTube etc.): the security policy blocks them. Link to the video instead.
  Self-hosted video works: `<video src="/videos/file.mp4" controls />`.

---

## 6. Images and copyright

- **Size:** 1200×630 px JPG or WebP, under ~300 KB. Name it `<slug>-cover.jpg`.
- **Allowed sources:** your own graphics, AI-generated images, Unsplash/Pexels/Pixabay (check the licence).
  Remote URLs only work from `images.unsplash.com`. Otherwise download the image into `public/images/...`.
- **Never use:** company logos or trademarks, identifiable real faces (without a licence), watermarked
  images, or images where a watermark was removed. Don't put the article headline inside the image; the
  page already shows it, and text in images is unreadable at card size.
- **Credits:**
  - AI-generated or original → `coverImageSource: "ai-generated"` / `"original"`,
    `imageCredit: "Original Graphic by AI Founders Talk"`, `imageLicense: "Editorial Rights Reserved"`.
    Never credit "Canva" or the AI tool.
  - Unsplash → `imageCredit: "Photo by <Name> on Unsplash"`, `imageCreditUrl:` the photo page,
    `imageLicense: "Unsplash License"`.
- **Replaced an image but the old one still shows locally?** Delete `.next/dev/cache/images` and hard-refresh (Ctrl + Shift + R).

---

## 7. Editorial rules (non-negotiable)

1. **Every fact or number has a source**, linked in both `citations` and Sources & Further Reading.
   Prefer primary sources (the company, the research firm, official docs, government) over blogs
   summarising them. Avoid relying on vendors who sell the product being discussed.
2. **Never invent quotes, statistics, interviews or case studies.** Quote only what you can link to.
   Never write "we spoke with" for third-party content.
3. **Write it yourself.** Don't paste or lightly reword news articles or other blogs. Summarise in your own
   structure and words, and add your own analysis or example.
4. **Avoid AI-sounding writing:** no "In today's fast-paced world", "Here's the thing", "Let's dive in",
   "game-changer", stacks of bold-label bullet lists, or tidy one-line slogans at the end.
   Use concrete examples and name real tools.
5. **Minimum 800 words** of real content. Don't pad to reach it.
6. Check facts and claims again on the day you publish; AI news changes weekly.

---

## 8. SEO / AEO checklist (before pushing)

- [ ] First paragraph answers the headline's question in 2–3 complete sentences
- [ ] `seoTitle` under ~50 chars, `excerpt` 140–160 chars
- [ ] Headings phrased the way people search (often as questions)
- [ ] At least one `StatGrid`, `DataTable` or `VisualFlowchart` with sourced data
- [ ] A short FAQ (2–4 questions) for key articles
- [ ] 2+ links to other AI Founders Talk articles where relevant
- [ ] Primary sources cited; Sources section matches `citations`
- [ ] Cover image 1200×630, accurate alt text, correct credit
- [ ] `npm run check:content` shows no errors; `npm run build` passes

---

## 9. What happens after you push

1. **Deploy Production to Vercel** (GitHub Action) builds and publishes the site in ~2 minutes.
2. **IndexNow** (GitHub Action) notifies Bing, Yandex and other IndexNow search engines.
   Google discovers new pages through the sitemap.
3. The sitemap, search, `llms.txt` and related-article links update on their own.

If a workflow fails, open it in GitHub → Actions and read the red step. The most common cause is an
MDX syntax error that `npm run build` would have caught locally.

---

## 10. Troubleshooting

| Problem | Cause / fix |
|---|---|
| Article missing from a pillar filter, or no pillar tag | `pillar` isn't one of the 8 keys |
| No byline on the article | `author` isn't a key in `authors.json` |
| Build error mentioning MDX or "Unexpected character" | Unclosed JSX tag, curly quotes in props, or a stray `<` or `{` in text (escape as `&lt;` or `\{`) |
| Image doesn't load | Wrong path or filename case; file must be in `public/images/...` |
| YouTube embed is blank | Iframes are blocked by policy; link to the video instead |
| Local page shows an old image | Delete `.next/dev/cache/images`, hard-refresh |

---

## 11. Don't touch without the owner's approval

`src/`, `next.config.ts`, `.github/workflows/`, `package.json`, `vercel.json`, environment variables,
and `content/authors/authors.json`. Content work only needs `content/` and `public/images/`.
