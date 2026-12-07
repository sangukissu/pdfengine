import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GUIDE_PAGES } from "@/data/seo-pages";
import { buildSeoMetadata } from "@/lib/seo/metadata";
import { GuidePageTemplate } from "@/components/seo/guide-page-template";

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(GUIDE_PAGES).map((slug) => ({ slug }));
}

export async function generateMetadata(context: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await context.params;
  const spec = GUIDE_PAGES[slug];
  if (!spec) return {};
  return buildSeoMetadata({
    path: spec.path,
    title: spec.metaTitle,
    description: spec.metaDescription,
    type: "article",
    publishedTime: "2026-12-01",
    modifiedTime: spec.updatedAt,
    keywords: spec.keywords,
  });
}

export default async function GuidePage(context: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await context.params;
  const spec = GUIDE_PAGES[slug];
  if (!spec) notFound();
  return <GuidePageTemplate page={spec} />;
}
