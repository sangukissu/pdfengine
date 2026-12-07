import type { Metadata } from "next";
import { SITE_NAME, absoluteUrl } from "@/data/site";

export interface BuildSeoMetadataInput {
  path: string;
  title: string;
  description: string;
  type?: "website" | "article";
  publishedTime?: string;
  modifiedTime?: string;
  keywords?: readonly string[];
  ogImage?: string;
}

export function resolveOgImageForPath(path: string, override?: string): string {
  if (override) return override;
  if (path === "/") return "/og/og-home.png";
  if (path.startsWith("/research")) return "/og/og-study-2026.png";
  if (path.startsWith("/pdf-accessibility-errors")) return "/og/og-errors.png";
  if (path.startsWith("/guides")) return "/og/og-guides.png";
  if (path.startsWith("/examples")) return "/og/og-examples.png";
  return "/og/og-tools.png";
}

/**
 * Generates consistent canonical, OpenGraph (with tailored static 1200x630 PNG cards),
 * and Twitter metadata for every public SEO route.
 * Titles are automatically suffixed with `| PDFtoUA` by the root layout template — callers
 * should never append a duplicate brand suffix.
 */
export function buildSeoMetadata({
  path,
  title,
  description,
  type = "website",
  publishedTime,
  modifiedTime,
  keywords,
  ogImage,
}: BuildSeoMetadataInput): Metadata {
  const url = absoluteUrl(path);
  const fullTitle = `${title} | ${SITE_NAME}`;
  const ogPath = resolveOgImageForPath(path, ogImage);

  return {
    title,
    description,
    ...(keywords && keywords.length > 0 ? { keywords: [...keywords] } : {}),
    alternates: {
      canonical: url,
    },
    openGraph: {
      type,
      siteName: SITE_NAME,
      url,
      title: fullTitle,
      description,
      images: [
        {
          url: ogPath,
          width: 1200,
          height: 630,
          alt: fullTitle,
        },
      ],
      ...(type === "article" && publishedTime ? { publishedTime } : {}),
      ...(type === "article" && modifiedTime ? { modifiedTime } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [ogPath],
    },
  };
}
