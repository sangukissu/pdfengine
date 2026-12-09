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
  title: "Pricing: 1 free document, packs from $24, Agency $49/mo",
  description:
    "Try 1 complete PDF conversion free (up to 5 pages), then buy non-expiring packs from $24 (60p) to $899 (5,000p, under $1,000 P-card limits) or Agency at $49/mo.",
});

const PRICING_FAQS: FaqItem[] = [
  {
    q: "How does the 1 free document trial work?",
    a: "Sign in with a free account (no credit card required) and convert 1 complete document of up to 5 pages free. You get the full workflow: all 87 automated PDF/UA-1 checks, side-by-side Review Studio, rebuilt PDF/UA-1, WCAG 2.1 AA web page, Canvas HTML, and fillable web form for form PDFs.",
  },
  {
    q: "How are pages counted?",
    a: "1 page of a PDF = 1 page credit, whether it is digital text, a crooked scan, a complex table, STEM math, or a fillable form. You see the exact page count on your device before uploading or spending credits.",
  },
  {
    q: "Do unused pages expire?",
    a: "No. One-time packs (Starter $24, Pro $89, Office $349, Department $899) never expire. Monthly pages on the $49/month Agency / Team plan (200 pages/month) also roll over forever — even if you cancel.",
  },
  {
    q: "What if a document can't be fixed or already passes?",
    a: "Every job runs all 87 automated PDF/UA-1 checks first. If your PDF already passes or cannot pass automated verification after rebuilding, your pages (or your free trial) return to your account automatically.",
  },
  {
    q: "Can I pay with a university or municipal purchasing card (P-card)?",
    a: "Yes. Every self-serve pack — up to Department (5,000 pages for $899, $0.18/page) — stays safely under standard $1,000 single-transaction P-card limits. Checkout runs through Dodo Payments (our Merchant of Record) with an instant itemized receipt.",
  },
  {
    q: "How do tax-exempt schools, towns, or nonprofits handle sales tax?",
    a: "Card checkout runs through Dodo Payments (Merchant of Record). Email support@pdftoua.com with your state sales-tax exemption certificate before or right after checkout for tax removal or refund, or request a direct tax-exempt invoice/PO on the procurement page.",
  },
  {
    q: "Can I edit a fixed document without paying again?",
    a: "Yes. Once a document is rebuilt you can edit text, headings, tables, and image descriptions inside Review Studio and rebuild your PDF, HTML, and Canvas files as many times as needed at zero extra cost.",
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
        <div className="mx-auto flex max-w-[46rem] flex-col items-center text-center">
          <h1 className={H1_DISPLAY}>
            First document free.
            <span className="text-ink-6"> Packs that never expire.</span>
          </h1>
          <p className={`mt-5 max-w-[40rem] ${LEAD}`}>
            <span className="text-ink">Test one complete PDF up to 5 pages free,</span> then choose a one-time pack
            under $1,000 P-card limits or our $49/month Agency plan. No sales calls.
          </p>
        </div>

        <div className="mt-10 sm:mt-12">
          <h2 id="plans-heading" className="sr-only">
            Plans and one-time page packs
          </h2>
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
              Buying for a school, town, or clinic? Check our{" "}
              <Link href="/trust" className={INLINE_LINK}>
                Trust &amp; Privacy page
              </Link>{" "}
              or{" "}
              <Link href="/procurement" className={INLINE_LINK}>
                procurement &amp; invoice desk
              </Link>
              .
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
