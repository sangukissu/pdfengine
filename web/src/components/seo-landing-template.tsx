import Link from "next/link";
import { ArrowRightIcon } from "@/components/icons";
import type { SeoPageSpec } from "@/data/seo-pages";
import { GET_STARTED_HREF } from "@/data/site";
import { PricingGrid } from "@/components/pricing-grid";
import { FaqAccordion } from "@/components/marketing/faq-accordion";
import { Reveal, SectionHead } from "@/components/marketing/reveal";
import {
  ArrowChip,
  BODY,
  EYEBROW,
  FOCUS,
  H1_DISPLAY,
  H3,
  LEAD,
  PLATE,
  PRIMARY,
  RAISED,
  SECONDARY,
  SITE_COLUMN,
} from "@/components/app/ui";

const RELATED_LINKS = [
  { href: "/examples", label: "Before and after files" },
  { href: "/canvas-ally-pdf-fixer", label: "Fix Canvas Ally scores" },
  { href: "/pdf-to-accessible-html", label: "PDF to accessible web page" },
  { href: "/guides/ada-title-ii-april-2027-checklist", label: "ADA Title II 2027 checklist" },
];

export function SeoLandingTemplate({ page }: { page: SeoPageSpec }) {
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: page.faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  return (
    <div className="flex flex-col gap-20 pb-10 pt-10 sm:gap-28 sm:pt-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema).replace(/</g, "\\u003c") }}
      />

      {/* Hero */}
      <section className={SITE_COLUMN}>
        <div className="mx-auto flex max-w-[44rem] flex-col items-center text-center">
          <p className={EYEBROW}>{page.eyebrow}</p>
          <h1 className={`mt-4 ${H1_DISPLAY}`}>
            {page.h1}
            {page.h1Aside && <span className="text-ink-6"> {page.h1Aside}</span>}
          </h1>
          <p className={`mt-5 max-w-[38rem] ${LEAD}`}>{page.intro}</p>
          <div className="mt-8 flex w-full flex-col justify-center gap-2.5 sm:w-auto sm:flex-row">
            <Link href={GET_STARTED_HREF} className={PRIMARY}>
              Get started
              <ArrowChip />
            </Link>
            <Link href="/examples" className={SECONDARY}>
              See real files
            </Link>
          </div>
          <p className="mt-5 text-[13.5px] text-ink-6">Your first full PDF/UA check is on us.</p>
        </div>
      </section>

      {/* Highlights Plate */}
      <section aria-label="Highlights" className={SITE_COLUMN}>
        <div className={`${PLATE} p-1.5 sm:p-2`}>
          <div className={`grid gap-1.5 sm:gap-2 ${page.highlights.length === 2 ? "md:grid-cols-2" : "md:grid-cols-3"}`}>
            {page.highlights.map((item, i) => (
              <Reveal as="article" key={item.heading} delay={i * 70} className={`${RAISED} p-5 sm:p-6`}>
                <h2 className={H3}>{item.heading}</h2>
                <p className={`mt-2.5 ${BODY}`}>{item.body}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" aria-labelledby="seo-pricing-title" className={`${SITE_COLUMN} scroll-mt-24`}>
        <SectionHead
          id="seo-pricing"
          title={["Pay for the pages you fix.", "No contracts."]}
          lead="Pay $0.50 a page to fix one PDF, or buy pages that never expire."
        />
        <div className="mt-10 sm:mt-12">
          <PricingGrid />
        </div>
      </section>

      {/* FAQs */}
      <section aria-labelledby="seo-faq-title" className={SITE_COLUMN}>
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-5">
            <div className="lg:sticky lg:top-24">
              <SectionHead
                id="seo-faq"
                align="left"
                title={["Questions,", "answered."]}
                lead="Straight answers before you upload or buy pages."
              />
              <div className={`${PLATE} mt-8 p-1.5`}>
                <nav aria-label="Related guides" className="flex flex-col gap-1">
                  {RELATED_LINKS.filter((l) => !l.href.endsWith(page.slug)).map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      className={`plate-corners-xs group flex items-center justify-between gap-3 bg-surface px-4 py-3 text-[14px] font-medium text-ink shadow-[var(--plate-ring)] transition-colors hover:bg-surface-3 ${FOCUS}`}
                    >
                      <span>{link.label}</span>
                      <ArrowRightIcon
                        size={14}
                        className="size-3.5 text-ink-6 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none"
                      />
                    </Link>
                  ))}
                </nav>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <FaqAccordion items={page.faqs} idPrefix={`seo-${page.slug}`} />
          </div>
        </div>
      </section>
    </div>
  );
}
