import type { Metadata } from "next";
import { CORE_TOOL_PAGES } from "@/data/seo-pages";
import { buildSeoMetadata } from "@/lib/seo/metadata";
import { CorePageTemplate } from "@/components/seo/core-page-template";

const spec = CORE_TOOL_PAGES["pdf-to-accessible-html"]!;

export const metadata: Metadata = buildSeoMetadata({
  path: spec.path,
  title: spec.metaTitle,
  description: spec.metaDescription,
  keywords: spec.keywords,
});

export default function PdfToAccessibleHtmlPage() {
  return <CorePageTemplate page={spec} />;
}
