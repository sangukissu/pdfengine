import Link from "next/link";
import {
  AlertIcon,
  ArrowRightIcon,
  CircleCheckIcon,
  InfoIcon,
  ShieldCheckIcon,
  VolumeIcon,
} from "@/components/icons";
import { PdfInspector } from "@/components/check/pdf-inspector";
import { errorReferences, PROFILE_URL, MATTERHORN_URL } from "@/data/seo/error-references";
import type { PdfErrorPageSpec } from "@/data/seo/types";
import { AUDIT_STUDY_2026, getErrorPrevalence, STUDY_2026_PATH } from "@/data/research/study-2026";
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
  FOCUS,
  H1_DISPLAY,
  H2,
  INLINE_LINK,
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
  const reference = errorReferences[page.slug]!;
  const tabOrder = page.slug === "tab-order-not-set-to-structure";
  const form = page.slug === "dynamic-xfa-form-not-accessible";
  const prevalence = getErrorPrevalence(page.slug);
  const breadcrumbs = [
    { name: "Home", path: "/" },
    { name: "PDF Error Guide", path: "/pdf-accessibility-errors" },
    { name: page.errorLabel, path: page.path },
  ];

  const tocItems = [
    { id: "what-it-means", label: "How this can affect readers" },
    { id: "root-causes", label: "Why this error happens" },
    { id: "manual-fix-source", label: "Fix in Word, Docs, or InDesign" },
    { id: "manual-fix-acrobat", label: form ? "Acrobat options" : "Fix in Adobe Acrobat Pro" },
    { id: "automated-rebuild", label: "What a rebuild can change" },
    { id: "verify-fix", label: "How to verify it passed" },
    { id: "standard-reference", label: "Standards and sources" },
    { id: "faq", label: "Common questions" },
  ];

  return (
    <div className="flex flex-col gap-16 pb-12 pt-8 sm:gap-24 sm:pt-12">
      <JsonLd data={buildBreadcrumbSchema(breadcrumbs)} />
      <JsonLd
        data={buildArticleSchema({
          path: page.path,
          headline: page.metaTitle,
          description: page.metaDescription,
          datePublished: "2026-12-07",
          dateModified: page.updatedAt,
          articleSection: `PDF Accessibility Error Guide — ${page.category}`,
          about: [page.isoClause, page.matterhornCheckpoint, page.wcagCriterion],
          kind: "TechArticle",
        })}
      />
      <JsonLd
        data={buildHowToSchema({
          name: form ? "How to check a LiveCycle form in Acrobat" : `How to fix '${page.errorLabel}' in a PDF`,
          description: page.bluf,
          steps: page.manualFixAcrobatSteps.map((s) => ({ name: s.title, text: s.detail })),
        })}
      />
      <JsonLd data={buildFaqSchema(page.faqs)} />

      {/* Plain-English Hero */}
      <section className={SITE_COLUMN}>
        <Breadcrumbs items={breadcrumbs} />
        <div className="mt-8 max-w-[48rem]">
          <p className={EYEBROW}>
            PDF Error Guide · {page.category} · Updated January 2027
          </p>
          <h1 className={`mt-3.5 ${H1_DISPLAY}`}>
            {page.h1}
            {page.h1Aside && <span className="text-ink-6"> {page.h1Aside}</span>}
          </h1>
          <p className={`mt-5 max-w-[43rem] ${LEAD}`}>{page.bluf}</p>

          {/* Real empirical corpus prevalence badge (100% from 2026 study) */}
          {prevalence && (
            <div className="mt-5">
              <Link
                href={STUDY_2026_PATH}
                className={`inline-flex flex-wrap items-center gap-2 rounded-full border border-primary/25 bg-surface-2 px-3.5 py-1.5 text-[13px] text-ink-3 transition-colors hover:border-primary/45 hover:text-ink ${FOCUS}`}
              >
                <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
                <span>
                  Related issues flagged in <strong className="font-semibold text-ink">{prevalence.docsAffected} of {AUDIT_STUDY_2026.summary.testedDocuments}</strong>
                  tested PDFs ({prevalence.pctOfCorpus}%)
                </span>
                <span className="inline-flex items-center gap-1 font-medium text-primary-text">
                  View 2026 study
                  <ArrowRightIcon size={12} />
                </span>
              </Link>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <a href="#manual-fix-acrobat" className={tabOrder || form ? INLINE_LINK : PRIMARY}>
              {form ? "Acrobat options" : "Acrobat repair steps"}
              {!tabOrder && !form && <ArrowChip />}
            </a>
            <Link href="/free-pdf-accessibility-checker" className={SECONDARY}>
              Free PDF accessibility check
            </Link>
          </div>
          {(tabOrder || form) && <PdfInspector key={page.slug} mode={form ? "form" : "tab"} />}
          <aside aria-label="How to interpret the result" className="mt-6 border-l-2 border-primary/50 pl-4">
            <h2 className="font-medium text-ink">What to inspect first</h2>
            <p className={`mt-1 ${BODY}`}>{reference.review}</p>
            {reference.rules.length > 0 && (
              <p className="mt-2 text-sm text-ink-4">
                Related PDF/UA-1 rules · {reference.rules.join(", ")}{" "}
                <Link href="/pdf-accessibility-errors#lookup" className={INLINE_LINK}>Look up another rule</Link>
              </p>
            )}
          </aside>
        </div>

        {/* Verbatim checker messages box — confirms user is on the exact right page */}
        {page.exactMessages && page.exactMessages.length > 0 && (
          <div className={`${PLATE} mt-10 p-1.5 sm:p-2`}>
            <div className={`${RAISED} p-5 sm:p-6`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-[12.5px] font-medium uppercase tracking-[0.09em] text-ink-6">
                  Related checker messages
                </p>
                <p className="text-[12.5px] text-ink-6">
                  Related tools · {page.flaggedBy.join(" · ")}
                </p>
              </div>
              <ul className="mt-3 flex flex-wrap gap-2">
                {page.exactMessages.map((msg) => (
                  <li
                    key={msg}
                    className="max-w-full rounded-lg border border-edge/[0.1] bg-surface-2 px-3 py-1.5 text-[13px] text-ink-2 [overflow-wrap:anywhere]"
                  >
                    &ldquo;{msg}&rdquo;
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </section>

      {/* Plain-English Body + Sticky TOC */}
      <div className={SITE_COLUMN}>
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-14">
          <div className="hidden lg:col-span-4 lg:block">
            <OnThisPageToc
              items={tocItems}
              ctaNote="Fix one PDF up to 5 pages free. Page packs start at $24."
            />
          </div>

          <article className="min-w-0 flex flex-col gap-12 lg:col-span-8 [overflow-wrap:anywhere]">
            <section id="what-it-means" aria-labelledby="what-it-means-h" className="scroll-mt-24">
              <h2 id="what-it-means-h" className={H2}>
                How this can affect readers
              </h2>
              <div className="mt-4 flex items-start gap-3 rounded-2xl border border-edge/[0.08] bg-surface-2 p-5 sm:p-6">
                <AlertIcon size={16} className="mt-0.5 shrink-0 text-warn" />
                <p className={BODY}>{page.screenReaderImpact}</p>
              </div>

              {page.screenReaderBefore && page.screenReaderAfter && (
                <div className={`${PLATE} mt-4 p-1.5 sm:p-2`}>
                  <div className="grid gap-1.5 sm:grid-cols-2 sm:gap-2">
                    <div className={`${RAISED} p-4 sm:p-5`}>
                      <div className="flex items-center gap-2 text-[12px] font-medium uppercase tracking-[0.09em] text-warn">
                        <VolumeIcon size={14} />
                        Illustrative example before repair
                      </div>
                      <p className="mt-2.5 text-[14px] leading-[1.6] text-ink-3">
                        {page.screenReaderBefore}
                      </p>
                    </div>
                    <div className={`${RAISED} p-4 sm:p-5`}>
                      <div className="flex items-center gap-2 text-[12px] font-medium uppercase tracking-[0.09em] text-good">
                        <VolumeIcon size={14} />
                        Illustrative example after repair
                      </div>
                      <p className="mt-2.5 text-[14px] leading-[1.6] text-ink-3">
                        {page.screenReaderAfter}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </section>

            <section id="root-causes" aria-labelledby="root-causes-h" className="scroll-mt-24">
              <h2 id="root-causes-h" className={H2}>
                Why this happens in everyday documents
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
                Repair the source document
              </h2>
              <p className={`mt-2.5 ${BODY}`}>
                If you still have the editable original file, fixing the problem before saving as PDF saves you from
                re-fixing it every time the document gets updated.
              </p>
              <StepList steps={page.manualFixSourceSteps} />
            </section>

            <section id="manual-fix-acrobat" aria-labelledby="manual-fix-acrobat-h" className="scroll-mt-24">
              <h2 id="manual-fix-acrobat-h" className={H2}>
                {form ? "What can I do in Adobe Acrobat Pro?" : "Fix the exported PDF in Adobe Acrobat Pro"}
              </h2>
              <p className={`mt-2.5 ${BODY}`}>
                If you only have the PDF and already have Adobe Acrobat Pro, save a backup copy first and walk through
                these steps carefully.
              </p>
              <StepList steps={page.manualFixAcrobatSteps} />
              <p className={`mt-5 ${BODY}`}>
                See <a className={INLINE_LINK} href="https://helpx.adobe.com/acrobat/desktop/make-pdfs-accessible/create-and-check-accessible-pdfs/create-verify-pdf-accessibility.html">Adobe’s accessibility checker instructions</a>.
                {page.slug === "dynamic-xfa-form-not-accessible" && <> Review <a className={INLINE_LINK} href="https://helpx.adobe.com/acrobat/desktop/troubleshoot/pdf-viewing-editing-issues/cannot-edit-xfa-forms.html">Adobe’s XFA editing limitations</a>.</>}
                {tabOrder && <> Compare the <a className={INLINE_LINK} href="https://pdfa.org/techniques-for-accessible-pdf/tab-order-for-pages-with-annotations-correctly-set/UA1_Tpdf-G4_05/">PDF Association tab order example</a>.</>}
                {page.slug === "multiple-h1-or-missing-h1-heading" && <> See the <a className={INLINE_LINK} href="https://pdfa.org/techniques-for-accessible-pdf/headings-with-different-levels-correctly-tagged/UA1_Tpdf-H_03/">PDF Association heading examples</a>.</>}
                {page.slug === "untagged-link-or-form-annotation" && <> See <a className={INLINE_LINK} href="https://www.w3.org/WAI/WCAG22/Techniques/pdf/PDF11">W3C’s worked link example</a>.</>}
              </p>
            </section>

            <section id="automated-rebuild" aria-labelledby="automated-rebuild-h" className="scroll-mt-24">
              <div className="rounded-2xl border border-primary/25 bg-surface-2 p-6 sm:p-7">
                <div className="flex items-center gap-2 text-primary-text">
                  <ShieldCheckIcon size={16} />
                  <p className="text-[12.5px] font-medium uppercase tracking-[0.1em]">Automated rebuild</p>
                </div>
                <h2 id="automated-rebuild-h" className={`mt-2 ${H2}`}>
                  What a rebuild can change
                </h2>
                <p className={`mt-3 ${BODY}`}>{page.automatedRebuildDetail}</p>
              </div>
            </section>

            <section id="verify-fix" aria-labelledby="verify-fix-h" className="scroll-mt-24">
              <h2 id="verify-fix-h" className={H2}>
                How to verify the fix actually worked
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

            {/* Quiet secondary Standard Reference block for compliance officers & auditors */}
            <section id="standard-reference" aria-labelledby="standard-reference-h" className="scroll-mt-24">
              <div className={`${PLATE} p-1.5 sm:p-2`}>
                <div className={`${RAISED} p-5 sm:p-6`}>
                  <div className="flex items-center gap-2 text-ink-5">
                    <InfoIcon size={15} />
                    <h2
                      id="standard-reference-h"
                      className="text-[13px] font-medium uppercase tracking-[0.09em] text-ink-5"
                    >
                      Standards and sources
                    </h2>
                  </div>
                  <dl className="mt-4 grid gap-4 sm:grid-cols-3">
                    <div>
                      <dt className="text-[12px] text-ink-6">Related guidance</dt>
                      <dd className="mt-1 text-[14px] font-medium text-ink">{page.isoClause}</dd>
                    </div>
                    <div>
                      <dt className="text-[12px] text-ink-6"><a href={MATTERHORN_URL} className={INLINE_LINK}>Matterhorn Protocol 1.1</a></dt>
                      <dd className="mt-1 text-[14px] font-medium text-ink">{page.matterhornCheckpoint}</dd>
                    </div>
                    <div>
                      <dt className="text-[12px] text-ink-6"><a href="https://www.w3.org/WAI/WCAG21/Techniques/#pdf" className={INLINE_LINK}>W3C PDF techniques</a></dt>
                      <dd className="mt-1 text-[14px] font-medium text-ink">{page.wcagCriterion}</dd>
                    </div>
                  </dl>
                  <p className="mt-4 text-[13px] text-ink-6">
                    {reference.rules.length > 0 && <>Rule numbers follow the <a className={INLINE_LINK} href={PROFILE_URL}>veraPDF 1.30.4 PDF/UA-1 profile</a>.{" "}</>}
                    Review meaning and reading order separately.{" "}
                    <Link href="/guides/pdf-ua-vs-wcag" className={INLINE_LINK}>
                      Read our plain-English standards guide
                    </Link>
                    .
                  </p>
                </div>
              </div>
            </section>
          </article>
        </div>
      </div>

      <ConversionBand spec={page.conversion} />

      {/* FAQs */}
      <section id="faq" aria-labelledby="err-faq-title" className={`${SITE_COLUMN} scroll-mt-24`}>
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="min-w-0 lg:col-span-5">
            <div className="lg:sticky lg:top-24">
              <SectionHead
                id="err-faq"
                align="left"
                title={["Common questions,", "answered."]}
                lead={`Quick answers about ${page.errorLabel.toLowerCase()}.`}
              />
            </div>
          </div>
          <div className="min-w-0 lg:col-span-7">
            <FaqAccordion items={page.faqs} idPrefix={`err-${page.slug}`} />
          </div>
        </div>
      </section>

      <RelatedResourcesGrid title="Related PDF errors & guides" links={page.relatedLinks} />
    </div>
  );
}
