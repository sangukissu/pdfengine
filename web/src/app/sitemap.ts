import type { MetadataRoute } from "next";
import { SITE_URL } from "@/data/site";
import {
  ALTERNATIVE_LIST,
  CORE_TOOL_LIST,
  GUIDE_LIST,
  PDF_ERROR_LIST,
  SEO_LAST_UPDATED,
} from "@/data/seo-pages";

export default function sitemap(): MetadataRoute.Sitemap {
  const updated = new Date(SEO_LAST_UPDATED);

  const staticPages: Array<{ path: string; changeFrequency: "weekly" | "monthly"; priority: number }> = [
    { path: "/", changeFrequency: "weekly", priority: 1.0 },
    { path: "/pricing", changeFrequency: "weekly", priority: 0.95 },
    { path: "/examples", changeFrequency: "weekly", priority: 0.9 },
    { path: "/trust", changeFrequency: "monthly", priority: 0.9 },
    { path: "/vpat", changeFrequency: "monthly", priority: 0.85 },
    { path: "/terms", changeFrequency: "monthly", priority: 0.6 },
    { path: "/privacy", changeFrequency: "monthly", priority: 0.6 },
    { path: "/procurement", changeFrequency: "monthly", priority: 0.85 },
    { path: "/pdf-remediation-cost-calculator", changeFrequency: "weekly", priority: 0.95 },
    { path: "/research/2026-public-pdf-accessibility-study", changeFrequency: "weekly", priority: 0.95 },
    { path: "/alternatives", changeFrequency: "weekly", priority: 0.9 },
    { path: "/guides", changeFrequency: "weekly", priority: 0.9 },
    { path: "/pdf-accessibility-errors", changeFrequency: "weekly", priority: 0.9 },
  ];

  return [
    ...staticPages.map((p) => ({
      url: `${SITE_URL}${p.path}`,
      lastModified: ["/", "/guides", "/research/2026-public-pdf-accessibility-study", "/alternatives", "/pdf-accessibility-errors", "/pdf-remediation-cost-calculator", "/pricing", "/examples", "/privacy", "/terms", "/trust", "/procurement"].includes(p.path)
        ? new Date("2027-01-01") : updated,
      changeFrequency: p.changeFrequency,
      priority: p.priority,
    })),
    ...CORE_TOOL_LIST.map((p) => ({
      url: `${SITE_URL}${p.path}`,
      lastModified: new Date(p.updatedAt),
      changeFrequency: "weekly" as const,
      priority: 0.95,
    })),
    ...ALTERNATIVE_LIST.map((p) => ({
      url: `${SITE_URL}${p.path}`,
      lastModified: new Date(p.updatedAt),
      changeFrequency: "weekly" as const,
      priority: 0.85,
    })),
    ...GUIDE_LIST.map((p) => ({
      url: `${SITE_URL}${p.path}`,
      lastModified: new Date(p.updatedAt),
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    ...PDF_ERROR_LIST.map((p) => ({
      url: `${SITE_URL}${p.path}`,
      lastModified: new Date(p.updatedAt),
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
  ];
}
