import Link from "next/link";
import { AlertIcon, CircleCheckIcon, ShieldCheckIcon } from "@/components/icons";
import { GET_STARTED_HREF } from "@/data/site";
import { SEO_UPDATED_LABEL, type PdfErrorPageSpec } from "@/data/seo/types";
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
  BODY,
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
  StepList,
} from "./seo-primitives";

export function ErrorPageTemplate({ page }: { page: PdfErrorPageSpec }) {
  const breadcrumbs = [
    { name: "Home", path: "/" },
    { name: "Error Reference", path: "/errors" },
    { name: page.errorLabel, path: page.path },
  ];

  const tocItems = [
    { id: "what-it-means", label: "What this error breaks" },
    { id: "root-causes", label: "Common root causes" },
    { id: "manual-fix-source", label: "Fix in source file (Word / InDesign)" },
    { id: "manual-fix-acrobat", label: "Fix manually in Adobe Acrobat Pro" },
    { id: "automated-rebuild", label: "Automated zero-error rebuild" },
    { id: "verify-fix", label: "Verification checklist" },
    { id: "faq", label: "Technical FAQs" },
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
          articleSection: `PDF/UA Error Reference — ${page.category}`,
          about: [page.isoClause, page.matterhornCheckpoint, page.wcagCriterion],
          kind: "TechArticle",
        })}
      />
      <JsonLd
        data={buildHowToSchema({
          name: `How to fix '${page.errorLabel}' in a PDF`,
          description: page.bluf,
          steps: page.manualFixAcrobatSteps.map((s) => ({ name: s.title, text: s.detail })),
        })}
      />
      <JsonLd data={buildFaqSchema(page.faqs)} />

      {/* Technical Header */}
      <section className={SITE_COLUMN}>
        <Breadcrumbs items={breadcrumbs} />
        <div className="mt-8 max-w-[48rem]">
          <p className={EYEBROW}>
            PDF/UA Error Reference · {page.category} · {SEO_UPDATED_LABEL}
          </p>
          <h1 className={`mt-3.5 ${H1_DISPLAY}`}>
            {page.h1}
            {page.h1Aside && <span className="text-ink-6"> {page.h1Aside}</span>}
          </h1>
          <p className={`mt-5 max-w-[43rem] ${LEAD}`}>{page.bluf}</p>

          <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <Link href={GET_STARTED_HREF} className={PRIMARY}>
              Fix this PDF automatically
              <ArrowChip />
            </Link>
            <Link href="/errors" className={SECONDARY}>
              All 10 PDF/UA errors
            </Link>
          </div>
        </div>

        {/* Diagnostic Specification Strip */}
        <div className={`${PLATE} mt-10 p-1.5 sm:p-2`}>
          <dl className="grid gap-1.5 sm:grid-cols-2 sm:gap-2 lg:grid-cols-4">
            <div className={`${RAISED} p-4 sm:p-5`}>
              <dt className="text-[12.5px] text-ink-6">ISO Standard Clause</dt>
              <dd className="mt-1.5 text-[15px] font-medium text-ink">{page.isoClause}</dd>
            </div>
            <div className={`${RAISED} p-4 sm:p-5`}>
              <dt className="text-[12.5px] text-ink-6">Matterhorn Protocol 1.1</dt>
              <dd className="mt-1.5 text-[15px] font-medium text-ink">{page.matterhornCheckpoint}</dd>
            </div>
            <div className={`${RAISED} p-4 sm:p-5`}>
              <dt className="text-[12.5px] text-ink-6">WCAG 2.1 Mapping</dt>
              <dd className="mt-1.5 text-[15px] font-medium text-ink">{page.wcagCriterion}</dd>
            </div>
            <div className={`${RAISED} p-4 sm:p-5`}>
              <dt className="text-[12.5px] text-ink-6">Flagged by</dt>
              <dd className="mt-1.5 text-[14px] font-medium text-ink">{page.flaggedBy.join(" · ")}</dd>
            </div>
          </dl>
        </div>
      </section>

      {/* Deep Technical Body + Sticky TOC */}
      <div className={SITE_COLUMN}>
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-14">
          <div className="hidden lg:col-span-4 lg:block">
            <OnThisPageToc
              items={tocItems}
              ctaNote="Skip manual Acrobat repairs—get a verified 0-error PDF/UA-1 rebuild for $0.50/page."
            />
          </div>

          <article className="flex flex-col gap-12 lg:col-span-8">
            <section id="what-it-means" aria-labelledby="what-it-means-h" className="scroll-mt-24">
              <h2 id="what-it-means-h" className={H2}>
                What this error breaks for screen-reader users
              </h2>
              <div className="mt-4 flex items-start gap-3 rounded-2xl border border-edge/[0.08] bg-surface-2 p-5 sm:p-6">
                <AlertIcon size={16} className="mt-0.5 shrink-0 text-warn" />
                <p className={BODY}>{page.screenReaderImpact}</p>
              </div>
            </section>

            <section id="root-causes" aria-labelledby="root-causes-h" className="scroll-mt-24">
              <h2 id="root-causes-h" className={H2}>
                Why this error happens
              </h2>
              <ul className="mt-4 flex flex-col gap-3 text-[14.5px] leading-[1.6] text-ink-4">
                {page.rootCauses.map((cause) => (
                  <li key={cause} className="flex items-start gap-2.5">
                    <span aria-hidden="true" className="mt-[8px] size-1.5 shrink-0 rounded-full bg-primary" />
                    <span>{cause}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section id="manual-fix-source" aria-labelledby="manual-fix-source-h" className="scroll-mt-24">
              <h2 id="manual-fix-source-h" className={H2}>
                Option 1: Fix upstream in your source file (Word / InDesign)
              </h2>
              <p className={`mt-2.5 ${BODY}`}>
                Whenever you still have the original editable document, fixing the issue upstream avoids repeating manual PDF work on every revision.
              </p>
              <StepList steps={page.manualFixSourceSteps} />
            </section>

            <section id="manual-fix-acrobat" aria-labelledby="manual-fix-acrobat-h" className="scroll-mt-24">
              <h2 id="manual-fix-acrobat-h" className={H2}>
                Option 2: Fix manually in Adobe Acrobat Pro
              </h2>
              <p className={`mt-2.5 ${BODY}`}>
                When you only have the exported PDF and already own Adobe Acrobat Pro, follow these steps carefully (save a backup copy before modifying tags).
              </p>
              <StepList steps={page.manualFixAcrobatSteps} />
            </section>

            <section id="automated-rebuild" aria-labelledby="automated-rebuild-h" className="scroll-mt-24">
              <div className="rounded-2xl border border-primary/25 bg-surface-2 p-6 sm:p-7">
                <div className="flex items-center gap-2 text-primary-text">
                  <ShieldCheckIcon size={16} />
                  <p className="text-[12.5px] font-medium uppercase tracking-[0.1em]">Option 3 · Automated rebuild</p>
                </div>
                <h2 id="automated-rebuild-h" className={`mt-2 ${H2}`}>
                  How A11yPDF eliminates this error automatically
                </h2>
                <p className={`mt-3 ${BODY}`}>{page.automatedRebuildDetail}</p>
              </div>
            </section>

            <section id="verify-fix" aria-labelledby="verify-fix-h" className="scroll-mt-24">
              <h2 id="verify-fix-h" className={H2}>
                How to verify the fix succeeded
              </h2>
              <ul className="mt-4 flex flex-col gap-3 rounded-2xl border border-edge/[0.08] bg-surface-2 p-5 sm:p-6">
                {page.verificationChecklist.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-[14.5px] leading-[1.55] text-ink-3">
                    <CircleCheckIcon size={16} className="mt-0.5 shrink-0 text-good" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          </article>
        </div>
      </div>

      <ConversionBand spec={page.conversion} />

      {/* FAQs */}
      <section id="faq" aria-labelledby="err-faq-title" className={`${SITE_COLUMN} scroll-mt-24`}>
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-5">
            <div className="lg:sticky lg:top-24">
              <SectionHead
                id="err-faq"
                align="left"
                title={["Technical questions,", "answered."]}
                lead={`Common follow-ups about ${page.errorLabel.toLowerCase()}.`}
              />
            </div>
          </div>
          <div className="lg:col-span-7">
            <FaqAccordion items={page.faqs} idPrefix={`err-${page.slug}`} />
          </div>
        </div>
      </section>

      <RelatedResourcesGrid title="Related PDF/UA errors & guides" links={page.relatedLinks} />
    </div>
  );
}
