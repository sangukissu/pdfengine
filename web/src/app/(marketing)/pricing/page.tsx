import type { Metadata } from "next";
import Link from "next/link";
import { SITE_NAME } from "@/data/site";
import { PricingGrid } from "@/components/pricing-grid";
import { FaqAccordion, type FaqItem } from "@/components/marketing/faq-accordion";
import { ArrowChip, H1_DISPLAY, H2, INLINE_LINK, LEAD, PLATE, PRIMARY, RAISED, SITE_COLUMN } from "@/components/app/ui";

export const metadata: Metadata = {
  title: "Pricing: $0.50 a page, no subscription",
  description:
    "Fix an accessible PDF for $0.50 a page ($3 minimum), or buy pages that never expire: 60 pages for $24 up to 30,000 pages for $4,800. Free PDF checks in your browser.",
};

const PRICING_FAQS: FaqItem[] = [
  {
    q: "How are pages counted?",
    a: "One page of a PDF is one page, scanned or not, with tables, math or forms. Checking a PDF is free and runs on your computer.",
  },
  {
    q: "Do pages expire?",
    a: "No. Pages you buy, one document's worth or a pack, stay in your account until you use them. There's no subscription to cancel.",
  },
  {
    q: "What if a document can't be fixed?",
    a: "Every rebuilt PDF goes through veraPDF, the PDF/UA check, before you download it. If a document can't pass, its pages come back to your account.",
  },
  {
    q: "Can I pay with a university or city purchasing card?",
    a: "Yes. Every purchase is a card payment at checkout with a receipt by email, and the largest pack, 30,000 pages for $4,800, stays under a $5,000 card limit.",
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
  return (
    <div className="flex flex-col gap-20 pb-10 pt-10 sm:gap-24 sm:pt-16">
      <section className={SITE_COLUMN}>
        <div className="mx-auto flex max-w-[44rem] flex-col items-center text-center">
          <h1 className={H1_DISPLAY}>
            $0.50 a page.
            <span className="text-ink-6"> Pages never expire.</span>
          </h1>
          <p className={`mt-5 max-w-[38rem] ${LEAD}`}>
            <span className="text-ink">Check any PDF free, on your computer.</span> Then pay for exactly its pages, or
            buy a pack for a course, an office or a whole college. No subscription and no sales call.
          </p>
        </div>

        <div className="mt-10 sm:mt-12">
          <PricingGrid full />
        </div>
      </section>

      <section aria-labelledby="guarantee-heading" className={SITE_COLUMN}>
        <div className={`${PLATE} p-1.5 sm:p-2`}>
          <div className={`${RAISED} grid items-center gap-6 p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_auto]`}>
            <div className="max-w-[60ch]">
              <h2 id="guarantee-heading" className={H2}>
                Pages back if we can&apos;t fix it.
              </h2>
              <p className="mt-2.5 text-[15px] leading-[1.6] text-ink-5">
                Before {SITE_NAME} hands over your files, the rebuilt PDF goes through veraPDF, the PDF/UA check. If a
                document can&apos;t pass, its pages come back to your account.
              </p>
            </div>
            <Link href="/free-pdf-accessibility-checker" className={PRIMARY}>
              Check a PDF free
              <ArrowChip />
            </Link>
          </div>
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
