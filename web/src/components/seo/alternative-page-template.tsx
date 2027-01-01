import { comparisonSources } from "@/data/seo/comparison-sources";
import Link from "next/link";
import { CHECKER_PATH } from "@/lib/a11y/inventory";
import { SEO_UPDATED_LABEL, type AlternativePageSpec } from "@/data/seo/types";
import {
  buildArticleSchema,
  buildBreadcrumbSchema,
  buildFaqSchema,
} from "@/lib/seo/schema";
import { PricingGrid } from "@/components/pricing-grid";
import { FaqAccordion } from "@/components/marketing/faq-accordion";
import { SectionHead } from "@/components/marketing/reveal";
import {
  ArrowChip,
  EYEBROW,
  H1_DISPLAY,
  H2,
  LEAD,
  PLATE,
  PRIMARY,
  RAISED,
  SECONDARY,
  SITE_COLUMN,
} from "@/components/app/ui";
import {
  Breadcrumbs,
  JsonLd,
  OnThisPageToc,
  RelatedResourcesGrid,
  SeoDataTable,
  SeoSectionBlock,
  TwoColumnDecisionPlate,
} from "./seo-primitives";

export function AlternativePageTemplate({ page }: { page: AlternativePageSpec }) {
  const source = comparisonSources[page.slug];
  const breadcrumbs = [
    { name: "Home", path: "/" },
    { name: "Alternatives", path: "/alternatives" },
    { name: `vs. ${page.competitorName}`, path: page.path },
  ];

  const tocItems = [
    { id: "verdict", label: `Short verdict: PDFtoUA vs. ${page.competitorName}` },
    { id: "feature-matrix", label: "Side-by-side comparison" },
    { id: "cost-scenarios", label: "Cost examples" },
    { id: "which-to-choose", label: "When to choose each tool" },
    ...page.sections.map((s) => ({ id: s.id, label: s.heading })),
    { id: "pricing", label: "PDFtoUA pricing" },
    { id: "faq", label: "Frequently asked questions" },
  ];

  return (
    <div className="flex flex-col gap-16 pb-12 pt-8 sm:gap-24 sm:pt-12">
      <JsonLd data={buildBreadcrumbSchema(breadcrumbs)} />
      <JsonLd
        data={buildArticleSchema({
          path: page.path,
          headline: page.metaTitle,
          description: page.metaDescription,
          datePublished: "2026-12-01",
          dateModified: page.updatedAt,
          articleSection: "Software Comparisons",
          about: [page.competitorName, "PDFtoUA", "PDF/UA-1 (ISO 14289-1)", "WCAG 2.1 AA"],
          kind: "Article",
        })}
      />
      <JsonLd data={buildFaqSchema(page.faqs)} />

      {/* Hero */}
      <section className={SITE_COLUMN}>
        <Breadcrumbs items={breadcrumbs} />
        <div className="mt-8 max-w-[48rem]">
          <p className={EYEBROW}>
            {page.eyebrow} · {page.updatedAt.startsWith("2027") ? "Updated January 2027" : SEO_UPDATED_LABEL}
          </p>
          <h1 className={`mt-3.5 ${H1_DISPLAY}`}>
            {page.h1}
            {page.h1Aside && <span className="text-ink-6"> {page.h1Aside}</span>}
          </h1>
          <p className={`mt-5 max-w-[42rem] ${LEAD}`}>{page.intro}</p>
          {source && (
            <p className="mt-4 text-sm text-ink-3">
              <a className="underline underline-offset-4" href={source[1]}>{source[0]}</a>
               · Vendor information. Confirm current terms before buying.
            </p>
          )}
          {page.slug === "docaccess" && (
            <a className="mt-3 inline-block text-sm text-ink-3 underline underline-offset-4"
              href="https://www.civicplus.help/docaccess/docs/docaccess-security-ai-faqs">
              CivicPlus guidance on transcript downloads and export rights
            </a>
          )}
          {page.slug === "commonlook" && (
            <a className="mt-3 inline-block text-sm text-ink-3 underline underline-offset-4"
              href="https://support.allyant.com/support/solutions/articles/156000391195-installation-instructions-for-commonlook-pdf-desktop-app">
              Allyant’s CommonLook PDF desktop requirements
            </a>
          )}
          <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <Link href={CHECKER_PATH} className={PRIMARY}>
              Check PDFs free
              <ArrowChip />
            </Link>
            <Link href="/pdf-remediation-cost-calculator" className={SECONDARY}>
              Compare exact page costs
            </Link>
            <Link href="/examples" className={SECONDARY}>
              Compare sample pages
            </Link>
          </div>
          <p className="mt-4 text-[13.5px] text-ink-6">
            Fix one PDF up to 5 pages free. No annual contract or sales call.
          </p>
        </div>

        {/* BLUF Verdict */}
        <aside id="verdict" aria-labelledby="verdict-heading" className={`${PLATE} mt-10 scroll-mt-24 p-1.5 sm:p-2`}>
          <div className={`${RAISED} p-5 sm:p-6`}>
            <p id="verdict-heading" className={EYEBROW}>
              Bottom-line verdict · PDFtoUA vs. {page.competitorName}
            </p>
            <p className="mt-2.5 text-pretty text-[15.5px] leading-[1.65] text-ink-2">
              {page.verdictSummary}
            </p>
          </div>
        </aside>
      </section>

      {/* Main Comparison Content + Sticky TOC */}
      <div className={SITE_COLUMN}>
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-14">
          <div className="hidden lg:col-span-4 lg:block">
            <OnThisPageToc
              items={tocItems}
              ctaNote="Fix one PDF up to 5 pages free. No card required."
            />
          </div>

          <div className="min-w-0 flex flex-col gap-12 lg:col-span-8">
            <section id="feature-matrix" aria-labelledby="feature-matrix-h" className="min-w-0 scroll-mt-24">
              <h2 id="feature-matrix-h" className={H2}>
                PDFtoUA vs. {page.competitorName}: side-by-side comparison
              </h2>
              <p className="mt-2.5 text-[15px] leading-[1.6] text-ink-5">
                Compare the same input, deliverables and review effort. Vendor terms can change.
              </p>
              <SeoDataTable
                table={{
                  caption: `Feature and licensing comparison: ${page.competitorName} vs. PDFtoUA`,
                  headers: ["Criterion", page.competitorName, "PDFtoUA"],
                  rows: page.comparisonRows.map((r) => [r.criterion, r.competitor, r.pdftoua]),
                }}
              />
            </section>

            <section id="cost-scenarios" aria-labelledby="cost-scenarios-h" className="min-w-0 scroll-mt-24">
              <h2 id="cost-scenarios-h" className={H2}>
                Budget examples
              </h2>
              <p className="mt-2.5 text-[15px] leading-[1.6] text-ink-5">
                Use the same sample and review requirements when requesting quotes.
              </p>
              <SeoDataTable
                table={{
                  caption: `Illustrative purchase scenarios (${page.competitorName} vs. PDFtoUA)`,
                  headers: ["Workload scenario", page.competitorName, "PDFtoUA", "Key takeaway"],
                  rows: page.costScenarios.map((c) => [c.scenario, c.competitorCost, c.pdftouaCost, c.note]),
                }}
              />
            </section>

            <section id="which-to-choose" aria-labelledby="which-to-choose-h" className="min-w-0 scroll-mt-24">
              <h2 id="which-to-choose-h" className={H2}>
                When to choose {page.competitorName} vs. PDFtoUA
              </h2>
              <p className="mt-2.5 text-[15px] leading-[1.6] text-ink-5">
                Neither tool fits every single PDF on earth. Here is the honest boundary so you pick the right fit.
              </p>
              <div className="mt-5">
                <TwoColumnDecisionPlate
                  leftTitle={`Choose ${page.competitorName} when…`}
                  leftItems={page.chooseCompetitorWhen}
                  leftTone="neutral"
                  rightTitle="Choose PDFtoUA when…"
                  rightItems={page.choosePdftouaWhen}
                  rightTone="good"
                />
              </div>
            </section>

            {page.sections.map((section) => (
              <SeoSectionBlock key={section.id} section={section} />
            ))}
          </div>
        </div>
      </div>

      {/* Pricing */}
      <section id="pricing" aria-labelledby="alt-pricing-title" className={`${SITE_COLUMN} scroll-mt-24`}>
        <SectionHead
          id="alt-pricing"
          title={["Transparent self-serve pricing.", "Zero annual lock-in."]}
          lead="Your first document (up to 5 pages) is free. Non-expiring packs run $24–$899, plus an Agency plan at $49/month."
        />
        <div className="mt-10 sm:mt-12">
          <PricingGrid />
        </div>
      </section>

      {/* FAQs */}
      <section id="faq" aria-labelledby="alt-faq-title" className={`${SITE_COLUMN} scroll-mt-24`}>
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="min-w-0 lg:col-span-5">
            <div className="lg:sticky lg:top-24">
              <SectionHead
                id="alt-faq"
                align="left"
                title={[`${page.competitorName} questions,`, "answered."]}
                lead="Straight answers on pricing, layout fidelity, verification, and switching."
              />
            </div>
          </div>
          <div className="min-w-0 lg:col-span-7">
            <FaqAccordion items={page.faqs} idPrefix={`alt-${page.slug}`} />
          </div>
        </div>
      </section>

      <RelatedResourcesGrid title="More comparisons & resources" links={page.relatedLinks} />
    </div>
  );
}
