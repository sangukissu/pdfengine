import type { MetadataRoute } from "next";
import { SITE_URL } from "@/data/site";
import { ALTERNATIVE_PAGES, CORE_TOOL_PAGES, GUIDE_PAGES } from "@/data/seo-pages";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const urls: string[] = [
    "/",
    "/pricing",
    "/procurement",
    "/examples",
    ...Object.keys(CORE_TOOL_PAGES).map((s) => `/${s}`),
    ...Object.keys(ALTERNATIVE_PAGES).map((s) => `/alternatives/${s}`),
    ...Object.keys(GUIDE_PAGES).map((s) => `/guides/${s}`),
  ];

  return urls.map((path) => ({
    url: `${SITE_URL}${path}`,
    lastModified: now,
    changeFrequency: path === "/" ? "daily" : "weekly",
    priority: path === "/" ? 1.0 : path.startsWith("/guides/") ? 0.75 : 0.9,
  }));
}
