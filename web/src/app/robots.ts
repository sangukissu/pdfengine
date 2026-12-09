import type { MetadataRoute } from "next";
import { SITE_URL } from "@/data/site";

const PRIVATE_DISALLOW = [
  "/dashboard",
  "/documents/",
  "/fix",
  "/credits",
  "/admin",
  "/sign-in",
  "/api/",
  "/hairline",
];

const EXPLICIT_ALLOWED_BOTS = [
  "OAI-SearchBot",
  "ChatGPT-User",
  "PerplexityBot",
  "Claude-SearchBot",
  "Bingbot",
  "Googlebot",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: PRIVATE_DISALLOW,
      },
      ...EXPLICIT_ALLOWED_BOTS.map((userAgent) => ({
        userAgent,
        allow: "/",
        disallow: PRIVATE_DISALLOW,
      })),
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
