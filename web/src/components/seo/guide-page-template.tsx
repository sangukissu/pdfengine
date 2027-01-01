import { guideSources } from "@/data/seo/guide-sources";
import { GuideInventory } from "./guide-inventory";
import Link from "next/link";
import { CheckIcon } from "@/components/icons";
import { GET_STARTED_HREF } from "@/data/site";
import { SEO_UPDATED_LABEL, type GuidePageSpec } from "@/data/seo/types";
import {
  buildArticleSchema,
  buildBreadcrumbSchema,
  buildFaqSchema,
  buildHowToSchema,
} from "@/lib/seo/schema";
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
  ConversionBand,
  JsonLd,
  OnThisPageToc,
  RelatedResourcesGrid,
  SeoSectionBlock,
  StepList,
} from "./seo-primitives";

export function GuidePageTemplate({ page }: { page: GuidePageSpec }) {
  const source = guideSources[page.slug];
  const breadcrumbs = [
    { name: "Home", path: "/" },
    { name: "Guides", path: "/guides" },
    { name: page.title, path: page.path },
  ];

  const tocItems = [
    { id: "key-takeaways", label: "Key takeaways" },
    ...page.sections.map((s) => ({ id: s.id, label: s.heading })),
    ...(page.howToSteps && page.howToSteps.length > 0
      ? [{ id: "workflow-steps", label: page.howToTitle ?? "Step-by-step workflow" }]
      : []),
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
          articleSection: page.category,
          about: page.standards,
          kind: "TechArticle",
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

      {/* Editorial Guide Header */}
      <section className={SITE_COLUMN}>
        <Breadcrumbs items={breadcrumbs} />

        <div className="mt-8 max-w-[48rem]">
          <p className={EYEBROW}>
            {page.eyebrow} · {page.readingTime} · {page.updatedAt.startsWith("2027") ? "Updated January 2027" : SEO_UPDATED_LABEL}
          </p>
          <h1 className={`mt-3.5 ${H1_DISPLAY}`}>
            {page.h1}
            {page.h1Aside && <span className="text-ink-6"> {page.h1Aside}</span>}
          </h1>
          <p className={`mt-5 max-w-[43rem] ${LEAD}`}>{page.intro}</p>
          {source && (
            <p className="mt-4 text-sm text-ink-3">
              <a className="underline underline-offset-4" href={source[1]}>{source[0]}</a>
               · Check the current guidance for your situation.
            </p>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-2 text-[12.5px] text-ink-5">
            <span className="text-ink-6">Standards covered:</span>
            {page.standards.map((std) => (
              <span
                key={std}
                className="rounded-full border border-edge/[0.08] bg-surface-2 px-3 py-1 font-medium text-ink-3"
              >
                {std}
              </span>
            ))}
          </div>

          <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
            <Link href={GET_STARTED_HREF} className={PRIMARY}>
              Get started
              <ArrowChip />
            </Link>
            <Link href="/free-pdf-accessibility-checker" className={SECONDARY}>
              Check PDFs free · No sign-in
            </Link>
            <GuideInventory slug={page.slug} />
          </div>
        </div>

        {/* BLUF Key Takeaways */}
        <aside id="key-takeaways" aria-labelledby="takeaways-h" className={`${PLATE} mt-10 scroll-mt-24 p-1.5 sm:p-2`}>
          <div className={`${RAISED} p-5 sm:p-6`}>
            <p id="takeaways-h" className={EYEBROW}>
              Key takeaways
            </p>
            <ul className="mt-3.5 grid gap-3 sm:grid-cols-2">
              {page.takeaways.map((point) => (
                <li key={point} className="flex items-start gap-2.5 text-[14.5px] leading-[1.55] text-ink-3">
                  <CheckIcon size={16} className="mt-1 shrink-0 text-primary-text" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </section>

      {/* Main Guide Body + Sticky TOC */}
      <div className={SITE_COLUMN}>
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-14">
          <div className="hidden lg:col-span-4 lg:block">
            <OnThisPageToc items={tocItems} />
          </div>

          <article className="min-w-0 flex flex-col gap-12 lg:col-span-8">
            {page.sections.map((section) => (
              <SeoSectionBlock key={section.id} section={section} />
            ))}

            {page.howToSteps && page.howToSteps.length > 0 && (
              <section id="workflow-steps" aria-labelledby="workflow-steps-h" className="min-w-0 scroll-mt-24">
                <h2 id="workflow-steps-h" className={H2}>
                  {page.howToTitle ?? "Step-by-step workflow"}
                </h2>
                <StepList steps={page.howToSteps} />
              </section>
            )}
          </article>
        </div>
      </div>

      {/* Focused audience-specific conversion band (instead of repeating a giant pricing table on every guide) */}
      <ConversionBand spec={page.conversion} />

      {/* FAQs */}
      <section id="faq" aria-labelledby="guide-faq-title" className={`${SITE_COLUMN} scroll-mt-24`}>
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="min-w-0 lg:col-span-5">
            <div className="lg:sticky lg:top-24">
              <SectionHead
                id="guide-faq"
                align="left"
                title={["Questions,", "answered."]}
                lead="Practical compliance, workflow, and technical answers for this guide."
              />
            </div>
          </div>
          <div className="min-w-0 lg:col-span-7">
            <FaqAccordion items={page.faqs} idPrefix={`guide-${page.slug}`} />
          </div>
        </div>
      </section>

      <RelatedResourcesGrid links={page.relatedLinks} />
    </div>
  );
}
