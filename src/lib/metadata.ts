import { Metadata } from "next";
import { ContentMeta } from "./content";
import { getAuthor } from "./authors";
import { absoluteUrl } from "./siteUrl";

/** Site-wide fallback share image for pages without their own cover. */
export const DEFAULT_OG_IMAGES = [
  {
    url: "/og-default.png",
    width: 1200,
    height: 630,
    alt: "AI Founders Talk — independent trade publication on AI, RevOps and B2B strategy",
  },
];

export function generateArticleMetadata(article: ContentMeta): Metadata {
  const section =
    article.type === "article"
      ? "articles"
      : article.type === "interview"
        ? "interviews"
        : "resources";
  const url = absoluteUrl(`/${section}/${article.slug}`);
  const author = getAuthor(article.author);
  const metaTitle = article.seoTitle || article.title;
  const shareImages = article.coverImage
    ? [
        {
          url: article.coverImage.startsWith("http")
            ? article.coverImage
            : absoluteUrl(article.coverImage),
          width: 1200,
          height: 630,
          alt: article.coverImageAlt || article.title,
        },
      ]
    : DEFAULT_OG_IMAGES;

  return {
    title: metaTitle,
    description: article.excerpt,
    authors: author ? [{ name: author.name }] : undefined,
    openGraph: {
      type: "article",
      title: metaTitle,
      description: article.excerpt,
      url,
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt || article.publishedAt,
      authors: author ? [author.name] : undefined,
      tags: article.tags,
      images: shareImages,
    },
    twitter: {
      card: "summary_large_image",
      title: metaTitle,
      description: article.excerpt,
      images: shareImages,
    },
    alternates: {
      canonical: url,
    },
  };
}

export function generateListingMetadata(
  title: string,
  description: string,
  path: string
): Metadata {
  const url = absoluteUrl(path);
  return {
    title,
    description,
    openGraph: {
      type: "website",
      title,
      description,
      url,
      images: DEFAULT_OG_IMAGES,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: DEFAULT_OG_IMAGES,
    },
    alternates: {
      canonical: url,
    },
  };
}
