import type { Metadata } from "next";
import { CORE_TOOL_PAGES } from "@/data/seo-pages";
import { SeoLandingTemplate } from "@/components/seo-landing-template";

const spec = CORE_TOOL_PAGES["canvas-ally-pdf-fixer"];

export const metadata: Metadata = {
  title: spec.metaTitle,
  description: spec.metaDescription,
};

export default function CanvasAllyFixerPage() {
  return <SeoLandingTemplate page={spec} />;
}
