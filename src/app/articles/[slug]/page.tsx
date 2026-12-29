// ISR Revalidation: 24 hours for individual editorial detail pages
export const revalidate = 86400;

﻿import React from "react";
import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { getContentBySlug, getAllSlugs, getRelatedContent, getUnlinkedCitations, extractFaqs } from "@/lib/content";
import { getAuthor } from "@/lib/authors";
import { generateArticleMetadata } from "@/lib/metadata";
import { ArticleJsonLd, BreadcrumbJsonLd, FaqJsonLd } from "@/components/seo/JsonLd";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { getPillar } from "@/lib/taxonomy";
import { MDXRemote } from "next-mdx-remote/rsc";
import remarkGfm from "remark-gfm";
import { ShareButtons } from "@/components/ShareButtons";
import { TableOfContents } from "@/components/TableOfContents";
import { RelatedArticles } from "@/components/RelatedArticles";
import { SidebarNewsletterWidget, SidebarTrendingWidget } from "@/components/SidebarWidgets";
import { ArticleLayout } from "@/components/ArticleLayout";
import {
  ComparisonTable,
  DataTable,
  StatGrid,
  Callout,
  VisualFlowchart,
  AEOFlowChart,
  AgenticWorkflowDiagram,
  CompetitiveIntelFlow,
  RoadmapFlowchart,
  RevOpsTimelineFlow,
  ImplementationRoadmapFlow,
  ToolEvaluationFlow,
  SentimentForecastingFlow,
  FounderPlaybookFlow,
  ComparisonMatrix,
  AEORankingFactors,
} from "@/components/ComparisonTable";

// Generate static paths for all articles
export async function generateStaticParams() {
  const slugs = getAllSlugs("articles");
  return slugs.map((slug) => ({ slug }));
}

// Generate metadata for each article
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const item = getContentBySlug("articles", slug);
  if (!item) return {};
  return generateArticleMetadata(item.meta);
}

// Helper to generate deterministic heading IDs
function getHeadingId(children: React.ReactNode): string {
  function extractText(node: React.ReactNode): string {
    if (typeof node === "string" || typeof node === "number") {
      return String(node);
    }
    if (Array.isArray(node)) {
      return node.map(extractText).join("");
    }
    if (React.isValidElement(node) && node.props && typeof (node.props as Record<string, unknown>).children !== "undefined") {
      return extractText((node.props as { children: React.ReactNode }).children);
    }
    return "";
  }
  return extractText(children)
    .toLowerCase()
    .replace(/[*_~`]/g, "")
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-");
}

/**
 * Safe wrapper around next/image for use inside MDX content.
 * MDX may pass width/height as strings or omit them — this coerces them to
 * numbers and supplies a sensible 16:9 fallback so Next.js Image never
 * throws "missing required width property".
 */
function MDXImage({
  src,
  alt = '',
  width,
  height,
  priority,
  loading,
}: {
  src: string;
  alt?: string;
  width?: string | number;
  height?: string | number;
  priority?: boolean;
  loading?: 'lazy' | 'eager';
}) {
  const w = width ? Number(width) : 1600;
  const h = height ? Number(height) : 900;
  // Supporting illustrations: centered, constrained to 75% on desktop / max 850px
  return (
    <div className="my-8 w-full flex justify-center">
      <div className="w-full sm:w-11/12 lg:w-3/4 max-w-[850px]">
        <Image
          src={src}
          alt={alt}
          width={w}
          height={h}
          priority={priority}
          loading={loading}
          sizes="(max-width: 768px) 100vw, 850px"
          className="w-full h-auto rounded-2xl shadow-sm"
        />
      </div>
    </div>
  );
}

export default async function ArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const item = getContentBySlug("articles", slug);
  if (!item) notFound();

  const { meta, content } = item;
  const author = getAuthor(meta.author);
  const pillar = getPillar(meta.pillar);

  // Intelligent Contextual Recommendations
  const relatedPool = getRelatedContent(meta, 6);
  const sidebarRelated = relatedPool.slice(0, 4);
  const nextReads = relatedPool.length > 4 ? relatedPool.slice(4, 6) : relatedPool.slice(0, 2);
  const unlinkedCitations = getUnlinkedCitations(meta.citations, content);

  const heroAlt = meta.coverImageAlt || `${meta.title} - AI Founders Talk`;

  return (
    <>
      <ArticleJsonLd
        article={meta}
        authorName={author?.name || "AI Founders Talk"}
      />
      <FaqJsonLd questions={extractFaqs(content)} url={`/articles/${meta.slug}`} />
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: "/" },
          { name: "Articles", url: "/articles" },
          { name: meta.title, url: `/articles/${meta.slug}` },
        ]}
      />

      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Breadcrumbs
          items={[
            { label: "Articles", href: "/articles" },
            { label: meta.title },
          ]}
        />

        <ArticleLayout
          sidebar={
            <>
              {/* Table of Contents Widget */}
              <TableOfContents content={content} />

              {/* Trending Topics */}
              <SidebarTrendingWidget />

              {/* Relevant Recommended Articles Widget */}
              <RelatedArticles articles={sidebarRelated} layout="sidebar" title="Related Articles" />

              {/* Newsletter CTA */}
              <SidebarNewsletterWidget />
            </>
          }
        >
          {/* Article Header */}
          <header className="mb-8">
            {pillar && (
              <Link
                href={`/articles?pillar=${meta.pillar}`}
                className="pillar-tag mb-3 inline-block no-underline"
              >
                <span>{pillar.shortLabel}</span>
              </Link>
            )}

            <h1
              className="text-3xl sm:text-4xl font-bold mt-2 mb-4 leading-tight text-slate-900 tracking-tight"
              style={{ fontFamily: "var(--font-serif)" }}
            >
              {meta.title}
            </h1>

            <p className="text-lg leading-relaxed mb-6 text-slate-600 font-sans">
              {meta.excerpt}
            </p>

            <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs sm:text-sm pb-4 border-b border-slate-200 text-slate-500 font-sans">
              {author && (
                <span>
                  By <strong className="text-slate-900">{author.name}</strong>
                </span>
              )}
              <span>•</span>
              <time dateTime={meta.publishedAt}>
                Published {new Date(meta.publishedAt).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </time>
              {meta.updatedAt && meta.updatedAt !== meta.publishedAt && (
                <>
                  <span>•</span>
                  <time dateTime={meta.updatedAt} className="text-slate-700">
                    Updated {new Date(meta.updatedAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </time>
                </>
              )}
              <span>•</span>
              <span>{meta.readingTime}</span>
            </div>

            <ShareButtons title={meta.title} excerpt={meta.excerpt} path={`/articles/${meta.slug}`} />
          </header>

          {/* Hero Cover Image */}
          {meta.coverImage && (
            <figure className="mb-8 mx-auto w-full max-w-[720px]">
              <div className="article-hero-image border border-slate-200 overflow-hidden rounded-xl bg-slate-100">
                <Image
                  src={meta.coverImage}
                  alt={heroAlt}
                  width={1200}
                  height={675}
                  priority
                  sizes="(max-width: 768px) 100vw, 720px"
                  className="w-full h-auto object-cover"
                />
              </div>
              {meta.imageCredit && (
                <figcaption className="image-credit text-xs text-slate-400 mt-2 italic text-right font-sans">
                  {meta.imageCreditUrl ? (
                    <a
                      href={meta.imageCreditUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-slate-600 transition-colors underline-offset-2 hover:underline"
                    >
                      {meta.imageCredit}
                    </a>
                  ) : (
                    meta.imageCredit
                  )}
                </figcaption>
              )}
            </figure>
          )}

          {/* Answer-First / Key Takeaway Section */}
          {(meta.takeaway || meta.excerpt) && (
            <div className="my-8 p-5 sm:p-6 bg-slate-50 border-l-4 border-slate-900 rounded-r-xl border-y border-r border-slate-200">
              <span className="text-[11px] font-bold uppercase tracking-widest text-slate-900 block mb-2 font-sans">
                Executive Takeaway
              </span>
              <p className="text-base sm:text-lg text-slate-800 font-serif leading-relaxed m-0">
                {meta.takeaway || meta.excerpt}
              </p>
            </div>
          )}

          {/* Article MDX Body with Custom Anchors & Table Wrappers */}
          <div className="prose w-full max-w-none">
            <MDXRemote
              source={content}
              options={{
                blockJS: false,
                mdxOptions: {
                  remarkPlugins: [remarkGfm],
                },
              }}
              components={{
                Image: MDXImage,
                ComparisonTable,
                DataTable,
                StatGrid,
                Callout,
                VisualFlowchart,
                AEOFlowChart,
                AgenticWorkflowDiagram,
                CompetitiveIntelFlow,
                RoadmapFlowchart,
                RevOpsTimelineFlow,
                ImplementationRoadmapFlow,
                ToolEvaluationFlow,
                SentimentForecastingFlow,
                FounderPlaybookFlow,
                ComparisonMatrix,
                AEORankingFactors,
                h2: (props: React.HTMLAttributes<HTMLHeadingElement>) => {
                  const id = getHeadingId(props.children);
                  const isSources = id.includes("source") || id.includes("reference");
                  return (
                    <h2
                      id={id}
                      className={`scroll-mt-24 ${isSources ? "sources-heading" : ""}`}
                      {...props}
                    />
                  );
                },
                h3: (props: React.HTMLAttributes<HTMLHeadingElement>) => {
                  const id = getHeadingId(props.children);
                  return <h3 id={id} className="scroll-mt-24" {...props} />;
                },
                h4: (props: React.HTMLAttributes<HTMLHeadingElement>) => {
                  const id = getHeadingId(props.children);
                  return <h4 id={id} className="scroll-mt-24" {...props} />;
                },
                table: (props: React.HTMLAttributes<HTMLTableElement>) => (
                  <div className="w-full overflow-x-auto my-6 border border-slate-200 rounded-xl bg-white shadow-2xs">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm" {...props} />
                  </div>
                ),
              }}
            />
          </div>

          {/* Sources & Citations */}
          {unlinkedCitations.length > 0 && (
            <div className="mt-12 pt-8 border-t border-slate-200">
              <h3 className="text-xs font-bold uppercase tracking-widest mb-4 text-slate-900 font-sans">
                Sources &amp; Industry References
              </h3>
              <ul className="space-y-2.5 font-sans list-none p-0 m-0">
                {unlinkedCitations.map((cite, i) => (
                  <li key={i} className="text-xs sm:text-sm">
                    <a
                      href={cite.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="source-citation-link"
                      data-track="outbound_resource_click"
                    >
                      {cite.title} →
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Bottom Contextual Related Articles */}
          <RelatedArticles articles={nextReads} layout="grid" title="Recommended Next Reads" />
        </ArticleLayout>
      </div>
    </>
  );
}