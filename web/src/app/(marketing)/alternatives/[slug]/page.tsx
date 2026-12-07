import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ALTERNATIVE_PAGES } from "@/data/seo-pages";
import { buildSeoMetadata } from "@/lib/seo/metadata";
import { AlternativePageTemplate } from "@/components/seo/alternative-page-template";

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(ALTERNATIVE_PAGES).map((slug) => ({ slug }));
}

export async function generateMetadata(context: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await context.params;
  const spec = ALTERNATIVE_PAGES[slug];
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

export default async function AlternativePage(context: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await context.params;
  const spec = ALTERNATIVE_PAGES[slug];
  if (!spec) notFound();
  return <AlternativePageTemplate page={spec} />;
}
