import Link from "next/link";
import { GET_STARTED_HREF } from "@/data/site";
import { SEO_UPDATED_LABEL, type CorePageSpec } from "@/data/seo/types";
import {
  buildBreadcrumbSchema,
  buildFaqSchema,
  buildHowToSchema,
  buildSoftwareApplicationSchema,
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
  PRIMARY,
  SECONDARY,
  SITE_COLUMN,
} from "@/components/app/ui";
import { PublicChecker } from "@/components/check/public-checker";
import { CorePageVisual } from "./core-page-visual";
import {
  Breadcrumbs,
  JsonLd,
  KeyFactsStrip,
  OnThisPageToc,
  RelatedResourcesGrid,
  SeoSectionBlock,
  StepList,
  TwoColumnDecisionPlate,
} from "./seo-primitives";

export function CorePageTemplate({ page }: { page: CorePageSpec }) {
  const checker = page.visualKind === "checker-sample";
  const breadcrumbs = [
    { name: "Home", path: "/" },
    { name: page.eyebrow, path: page.path },
  ];

  const tocItems = [
    ...page.sections.map((s) => ({ id: s.id, label: s.heading })),
    ...(page.howToSteps && page.howToSteps.length > 0
      ? [{ id: "how-to-workflow", label: page.howToTitle ?? "Step-by-step workflow" }]
      : []),
    { id: "scope-boundaries", label: "Scope & upfront boundaries" },
    { id: "pricing", label: "Pricing & page packs" },
    { id: "faq", label: "Frequently asked questions" },
  ];

  return (
    <div className="flex flex-col gap-16 pb-12 pt-8 sm:gap-24 sm:pt-12">
      <JsonLd data={buildBreadcrumbSchema(breadcrumbs)} />
      <JsonLd
        data={buildSoftwareApplicationSchema({
          name: `PDFtoUA — ${page.title}`,
          freeChecker: checker,
          description: page.metaDescription,
          path: page.path,
        })}
      />
      <JsonLd data={buildFaqSchema(page.faqs)} />
      {page.howToTitle && page.howToSteps && page.howToSteps.length > 0 && (
        <JsonLd
          data={buildHowToSchema({
            name: page.howToTitle,
            description: page.metaDescription,
            steps: page.howToSteps.map((s) => ({ name: s.title, text: s.detail })),
          })}
        />
      )}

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
          {!checker && <>
            <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <Link href={GET_STARTED_HREF} className={PRIMARY}>
                Get started
                <ArrowChip />
              </Link>
              <Link href="/examples" className={SECONDARY}>
                Compare page previews
              </Link>
              <Link href="/pdf-remediation-cost-calculator" className={SECONDARY}>
                Estimate cost
              </Link>
            </div>
            <p className="mt-4 text-[13.5px] text-ink-6">
              Fix one PDF up to 5 pages free. No card required.
            </p>
          </>}
        </div>

        {checker && <PublicChecker />}
        <div className="mt-10">
          <KeyFactsStrip facts={page.keyFacts} />
        </div>
      </section>

      {/* Page-specific proof / matrix module */}
      <section aria-label="Technical overview" className={SITE_COLUMN}>
        <CorePageVisual kind={page.visualKind} />
      </section>

      {/* Deep editorial content + sticky TOC */}
      <div className={SITE_COLUMN}>
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-14">
          <div className="hidden lg:col-span-4 lg:block">
            <OnThisPageToc items={tocItems} />
          </div>

          <div className="min-w-0 flex flex-col gap-12 lg:col-span-8">
            {page.sections.map((section) => (
              <SeoSectionBlock key={section.id} section={section} />
            ))}

            {page.howToSteps && page.howToSteps.length > 0 && (
              <section id="how-to-workflow" aria-labelledby="how-to-heading" className="scroll-mt-24">
                <h2 id="how-to-heading" className={H2}>
                  {page.howToTitle ?? "Step-by-step workflow"}
                </h2>
                <StepList steps={page.howToSteps} />
              </section>
            )}

            <section id="scope-boundaries" aria-labelledby="scope-boundaries-heading" className="scroll-mt-24">
              <h2 id="scope-boundaries-heading" className={H2}>
                Which files can you use?
              </h2>
              <p className="mt-3 text-[15px] leading-[1.6] text-ink-5">
                Review these checks and limits before choosing a workflow.
              </p>
              <div className="mt-5">
                <TwoColumnDecisionPlate
                  leftTitle="Limits to check first"
                  leftItems={page.scopeDisclosure.upfrontLimits}
                  leftTone="warn"
                  rightTitle="What PDFtoUA handles well"
                  rightItems={page.scopeDisclosure.handlesWell}
                  rightTone="good"
                />
              </div>
            </section>
          </div>
        </div>
      </div>

      {/* Pricing */}
      <section id="pricing" aria-labelledby="core-pricing-title" className={`${SITE_COLUMN} scroll-mt-24`}>
        <SectionHead
          id="core-pricing"
          title={["Pay for the pages you fix.", "No contracts."]}
          lead="Your first document (up to 5 pages) is free. Non-expiring packs run $24–$899, plus an Agency plan at $49/month."
        />
        <div className="mt-10 sm:mt-12">
          <PricingGrid />
        </div>
      </section>

      {/* FAQs */}
      <section id="faq" aria-labelledby="core-faq-title" className={`${SITE_COLUMN} scroll-mt-24`}>
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="min-w-0 lg:col-span-5">
            <div className="lg:sticky lg:top-24">
              <SectionHead
                id="core-faq"
                align="left"
                title={["Questions,", "answered."]}
                lead="Technical, compliance, and billing answers before you upload or buy pages."
              />
            </div>
          </div>
          <div className="min-w-0 lg:col-span-7">
            <FaqAccordion items={page.faqs} idPrefix={`core-${page.slug}`} />
          </div>
        </div>
      </section>

      <RelatedResourcesGrid links={page.relatedLinks} />
    </div>
  );
}
