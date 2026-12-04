import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GUIDE_PAGES } from "@/data/seo-pages";
import { SeoLandingTemplate } from "@/components/seo-landing-template";

export function generateStaticParams() {
  return Object.keys(GUIDE_PAGES).map((slug) => ({ slug }));
}

export async function generateMetadata(context: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await context.params;
  const spec = GUIDE_PAGES[slug];
  if (!spec) return {};
  return { title: spec.metaTitle, description: spec.metaDescription };
}

export default async function GuidePage(context: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await context.params;
  const spec = GUIDE_PAGES[slug];
  if (!spec) notFound();
  return <SeoLandingTemplate page={spec} />;
}
