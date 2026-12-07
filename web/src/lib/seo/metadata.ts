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
}

/**
 * Generates consistent canonical, OpenGraph, and Twitter metadata for every public SEO route.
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
}: BuildSeoMetadataInput): Metadata {
  const url = absoluteUrl(path);
  const fullTitle = `${title} | ${SITE_NAME}`;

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
      ...(type === "article" && publishedTime ? { publishedTime } : {}),
      ...(type === "article" && modifiedTime ? { modifiedTime } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
    },
  };
}
