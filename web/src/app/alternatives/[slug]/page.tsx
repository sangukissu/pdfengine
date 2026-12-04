import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ALTERNATIVE_PAGES } from "@/data/seo-pages";
import { SeoLandingTemplate } from "@/components/seo-landing-template";

export function generateStaticParams() {
  return Object.keys(ALTERNATIVE_PAGES).map((slug) => ({ slug }));
}

export async function generateMetadata(context: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await context.params;
  const spec = ALTERNATIVE_PAGES[slug];
  if (!spec) return {};
  return { title: spec.metaTitle, description: spec.metaDescription };
}

export default async function AlternativePage(context: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await context.params;
  const spec = ALTERNATIVE_PAGES[slug];
  if (!spec) notFound();
  return <SeoLandingTemplate page={spec} />;
}
