import type { Metadata } from "next";
import Link from "next/link";
import { buildSeoMetadata } from "@/lib/seo/metadata";
import { buildBreadcrumbSchema, buildFaqSchema, buildSoftwareApplicationSchema } from "@/lib/seo/schema";
import { JsonLd } from "@/components/seo/seo-primitives";
import { PricingGrid } from "@/components/pricing-grid";
import { FaqAccordion, type FaqItem } from "@/components/marketing/faq-accordion";
import { H1_DISPLAY, INLINE_LINK, LEAD, SITE_COLUMN } from "@/components/app/ui";

export const metadata: Metadata = buildSeoMetadata({
  path: "/pricing",
  title: "Pricing: $0.50 a page, no subscription",
  description:
    "Fix an accessible PDF for $0.50 a page ($3 minimum), or buy pages that never expire: 60 pages for $24 up to 6,000 pages for $1,200.",
});

const PRICING_FAQS: FaqItem[] = [
  {
    q: "How are pages counted?",
    a: "One page of a PDF is one page, scanned or not, with tables, math or forms. You see the count when you add the file, before you pay.",
  },
  {
    q: "Do pages expire?",
    a: "No. Pages you buy, one document's worth or a pack, stay in your account until you use them. There's no subscription to cancel.",
  },
  {
    q: "What if a document can't be fixed?",
    a: "Every rebuilt PDF is verified against the full PDF/UA (ISO 14289-1) standard before you download it. If a document can't pass with zero failed checks, its pages come back to your account.",
  },
  {
    q: "Can I pay with a university or city purchasing card?",
    a: "Yes. Every purchase is a card payment at checkout with a receipt by email, and every self-serve pack—up to 6,000 pages for $1,200—stays well under typical purchasing card limits.",
  },
  {
    q: "Can we pay by invoice or purchase order?",
    a: "Yes. Send the request from the procurement page and we reply with an invoice, payable by card or bank transfer. Vendor registration and tax forms are available on request.",
  },
  {
    q: "Can I edit a fixed document without paying again?",
    a: "Yes. Once a document is fixed you can edit its text, headings, tables and image descriptions and rebuild the files as often as you like.",
  },
];

export default function PricingPage() {
  const faqSchema = buildFaqSchema(
    PRICING_FAQS.map((item) => ({ q: item.q, a: typeof item.a === "string" ? item.a : "" }))
  );

  return (
    <div className="flex flex-col gap-20 pb-10 pt-10 sm:gap-24 sm:pt-16">
      <JsonLd data={buildBreadcrumbSchema([{ name: "Home", path: "/" }, { name: "Pricing", path: "/pricing" }])} />
      <JsonLd data={buildSoftwareApplicationSchema({ path: "/pricing" })} />
      <JsonLd data={faqSchema} />
      <section className={SITE_COLUMN}>
        <div className="mx-auto flex max-w-[44rem] flex-col items-center text-center">
          <h1 className={H1_DISPLAY}>
            $0.50 a page.
            <span className="text-ink-6"> Pages never expire.</span>
          </h1>
          <p className={`mt-5 max-w-[38rem] ${LEAD}`}>
            <span className="text-ink">Pay for exactly a document&apos;s pages,</span> or buy a pack for a course, an
            office or a department. No subscription and no sales call.
          </p>
        </div>

        <div className="mt-10 sm:mt-12">
          <PricingGrid full />
        </div>
      </section>

      <section aria-labelledby="pricing-faq-heading" className={SITE_COLUMN}>
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-5">
            <h2
              id="pricing-faq-heading"
              className="text-balance text-[28px] font-medium leading-[1.1] tracking-[-0.035em] text-ink sm:text-[36px]"
            >
              Billing questions, <span className="text-ink-6">answered.</span>
            </h2>
            <p className={`mt-4 max-w-[30rem] ${LEAD}`}>
              Buying for a department? The{" "}
              <Link href="/procurement" className={INLINE_LINK}>
                procurement page
              </Link>{" "}
              covers invoices, what we keep and for how long, and vendor forms.
            </p>
          </div>
          <div className="lg:col-span-7">
            <FaqAccordion items={PRICING_FAQS} idPrefix="pricing-faq" />
          </div>
        </div>
      </section>
    </div>
  );
}
