import type { Metadata } from "next";

export const SITE_NAME = "LocaToGo";
export const DEFAULT_SITE_URL = "https://locatogo.com";

export function getSiteUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || DEFAULT_SITE_URL).replace(/\/+$/, "");
}

export interface PageMetadataOptions {
  title: string;
  description: string;
  path?: string;
  keywords?: string[];
  ogTitle?: string;
  ogCategory?: string;
  ogLocality?: string;
  ogImage?: string;
  type?: "website" | "article";
  noIndex?: boolean;
  follow?: boolean;
  publishedTime?: string;
  authors?: string[];
  tags?: string[];
  rssPath?: string;
}

/**
 * Builds consistent LocaToGo SEO metadata (title, description, keywords, canonical URL,
 * Open Graph, Twitter Card, and robots directives) for any App Router page or layout.
 */
export function createPageMetadata({
  title,
  description,
  path,
  keywords,
  ogTitle,
  ogCategory = "Global Tech Atlas",
  ogLocality,
  ogImage,
  type = "website",
  noIndex = false,
  follow,
  publishedTime,
  authors,
  tags,
  rssPath,
}: PageMetadataOptions): Metadata {
  const fullTitle = title.includes(SITE_NAME) ? title : `${title} | ${SITE_NAME}`;
  const cleanTitle = title.replace(/\s*\|\s*LocaToGo.*$/i, "").trim();

  const resolvedOgImage =
    ogImage ||
    `/api/og?title=${encodeURIComponent(ogTitle || cleanTitle)}&category=${encodeURIComponent(ogCategory)}${
      ogLocality ? `&locality=${encodeURIComponent(ogLocality)}` : ""
    }`;

  const canonical = path || undefined;
  const resolvedFollow = follow ?? !noIndex;

  return {
    title: fullTitle,
    description,
    ...(keywords && keywords.length > 0 ? { keywords } : {}),
    authors: (authors && authors.length > 0 ? authors : [SITE_NAME]).map((name) => ({ name })),
    creator: SITE_NAME,
    publisher: SITE_NAME,
    category: "technology",
    ...(canonical
      ? {
          alternates: {
            canonical,
            ...(rssPath
              ? {
                  types: {
                    "application/rss+xml": rssPath,
                  },
                }
              : {}),
          },
        }
      : {}),
    robots: noIndex
      ? { index: false, follow: resolvedFollow }
      : {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-image-preview": "large",
            "max-snippet": -1,
            "max-video-preview": -1,
          },
        },
    openGraph: {
      title: fullTitle,
      description,
      ...(canonical ? { url: canonical } : {}),
      siteName: SITE_NAME,
      type,
      locale: "en_US",
      ...(publishedTime ? { publishedTime } : {}),
      ...(authors ? { authors } : {}),
      ...(tags ? { tags } : {}),
      images: [
        {
          url: resolvedOgImage,
          width: 1200,
          height: 630,
          alt: cleanTitle,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [resolvedOgImage],
    },
  };
}
