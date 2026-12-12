import type { Metadata } from "next";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE } from "@/data/site";
import { buildSeoMetadata } from "@/lib/seo/metadata";
import { buildFaqSchema, buildSoftwareApplicationSchema } from "@/lib/seo/schema";
import { JsonLd } from "@/components/seo/seo-primitives";
import { site } from "@/components/home/content";
import { Island } from "@/components/home/Island";
import { Hero } from "@/components/home/Hero";
import { Tour } from "@/components/home/Tour";
import { Stories } from "@/components/home/Stories";
import { Compare } from "@/components/home/Compare";
import { Pricing } from "@/components/home/Pricing";
import { Faq } from "@/components/home/Faq";
import { End } from "@/components/home/End";

export const metadata: Metadata = {
  ...buildSeoMetadata({
    path: "/",
    title: `${SITE_NAME} — ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
  }),
  title: { absolute: `${SITE_NAME} — ${SITE_TAGLINE}` },
};

/*
 * The home page tells one story: the problem (a PDF read out of order), how PDFtoUA fixes it, real files before and
 * after, why switch from fixing by hand, pricing, questions, and the last call.
 */
export default function HomePage() {
  const faqSchema = buildFaqSchema(site.faq.items.map((item) => ({ q: item.q, a: `${item.lead} ${item.a}` })));
  return (
    <>
      <JsonLd data={buildSoftwareApplicationSchema({ path: "/" })} />
      <JsonLd data={faqSchema} />
      <Island home />
      <Hero />
      <main id="main-content" tabIndex={-1}>
        <Tour />
        <Stories />
        <Compare />
        <Pricing />
        <Faq />
      </main>
      <End />
    </>
  );
}
