import type { Metadata } from "next";
import Link from "next/link";
import { SITE_NAME, SUPPORT_EMAIL } from "@/data/site";
import { PricingGrid } from "@/components/pricing-grid";
import { FaqAccordion, type FaqItem } from "@/components/marketing/faq-accordion";
import { ArrowChip, H1_DISPLAY, H2, INLINE_LINK, LEAD, PLATE, PRIMARY, RAISED, SITE_COLUMN } from "@/components/app/ui";

export const metadata: Metadata = {
  title: "Pricing — Simple self-serve page packs",
  description:
    "Clear self-serve page packs ($19 for 50 pages, $49 for 200 pages) and monthly plans. Free PDF checks with no account needed.",
};

const PRICING_FAQS: FaqItem[] = [
  {
    q: "How are pages counted?",
    a: "One page of a PDF uses one page credit when you fix it. Checking a PDF and previewing one sample page are completely free.",
  },
  {
    q: "Do one-time page packs expire?",
    a: "No. Starter Pack (50 pages) and Department Pack (200 pages) stay in your account until you use them, with no subscription.",
  },
  {
    q: "What if a document can't be fixed?",
    a: "Every rebuilt PDF is checked automatically before download. If a file cannot pass, the pages used return to your balance automatically.",
  },
  {
    q: "Can I buy on a university or city P-card?",
    a: "Yes. Both one-time packs are $19 and $49, well under standard department card limits, with an instant invoice emailed on checkout.",
  },
  {
    q: "Can I edit a fixed document without paying again?",
    a: "Yes. Once you fix a document, you can edit its text, headings, tables and image descriptions and rebuild your files as many times as you like at no extra cost.",
  },
];

export default function PricingPage() {
  return (
    <div className="flex flex-col gap-20 pb-10 pt-10 sm:gap-24 sm:pt-16">
      <section className={SITE_COLUMN}>
        <div className="mx-auto flex max-w-[44rem] flex-col items-center text-center">
          <h1 className={H1_DISPLAY}>
            Pay for the pages you fix.
            <span className="text-ink-6"> No sales calls.</span>
          </h1>
          <p className={`mt-5 max-w-[38rem] ${LEAD}`}>
            <span className="text-ink">Unlimited free PDF checks.</span> Buy a one-time pack on a department or personal
            card, or pick a monthly plan for steady volume.
          </p>
        </div>

        <div className="mt-10 sm:mt-12">
          <PricingGrid />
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
                Before {SITE_NAME} hands over your files, we verify the rebuilt PDF automatically. If a document cannot
                be fixed cleanly, your pages return to your account automatically so you never pay for a broken result.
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
            <h2 id="pricing-faq-heading" className="text-balance text-[28px] font-medium leading-[1.1] tracking-[-0.035em] text-ink sm:text-[36px]">
              Billing questions, <span className="text-ink-6">answered.</span>
            </h2>
            <p className={`mt-4 max-w-[30rem] ${LEAD}`}>
              Need a larger batch or have a procurement question? Email{" "}
              <a href={`mailto:${SUPPORT_EMAIL}`} className={INLINE_LINK}>
                {SUPPORT_EMAIL}
              </a>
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
