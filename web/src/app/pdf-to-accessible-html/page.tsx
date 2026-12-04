import type { Metadata } from "next";
import { CORE_TOOL_PAGES } from "@/data/seo-pages";
import { SeoLandingTemplate } from "@/components/seo-landing-template";

const spec = CORE_TOOL_PAGES["pdf-to-accessible-html"];

export const metadata: Metadata = {
  title: spec.metaTitle,
  description: spec.metaDescription,
};

export default function PdfToAccessibleHtmlPage() {
  return <SeoLandingTemplate page={spec} />;
}
