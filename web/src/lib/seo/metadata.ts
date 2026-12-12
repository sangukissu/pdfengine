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

/** The sections a share card can name. The /og route keeps the labels; this keeps the paths. */
export const OG_SECTIONS = ["home", "guide", "error", "research", "examples", "compare", "tool", "page"] as const;
export type OgSection = (typeof OG_SECTIONS)[number];

export function ogSectionForPath(path: string): OgSection {
  if (path === "/") return "home";
  if (path.startsWith("/guides")) return "guide";
  if (path.startsWith("/pdf-accessibility-errors")) return "error";
  if (path.startsWith("/research")) return "research";
  if (path.startsWith("/examples")) return "examples";
  if (path.startsWith("/alternatives")) return "compare";
  if (path.includes("calculator") || path.includes("checker")) return "tool";
  return "page";
}

/**
 * The share image URL for a known page path: /og?p=/guides/wordpress (or /og for "/").
 * /og looks up the title strictly from the static route allowlist so arbitrary text can never be spoofed.
 */
export function ogImageUrl(path: string): string {
  const clean = path === "/" ? "/" : path.replace(/\/+$/, "");
  return clean === "/" ? "/og" : `/og?p=${encodeURIComponent(clean)}`;
}

export function resolveOgImageForPath(path: string, override?: string): string {
  if (override) return override;
  return ogImageUrl(path);
}

/**
 * Generates consistent canonical, OpenGraph (with a 1200x630 card drawn from the page title, see ogImageUrl),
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
