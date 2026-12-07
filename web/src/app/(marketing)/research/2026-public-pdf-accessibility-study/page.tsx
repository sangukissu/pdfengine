import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRightIcon, CircleCheckIcon, DownloadIcon, InfoIcon, ShieldCheckIcon } from "@/components/icons";
import { GET_STARTED_HREF } from "@/data/site";
import {
  AUDIT_STUDY_2026,
  STUDY_2026_CSV_PATH,
  STUDY_2026_PATH,
} from "@/data/research/study-2026";
import { PDF_ERROR_PAGES } from "@/data/seo-pages";
import { buildSeoMetadata } from "@/lib/seo/metadata";
import {
  buildArticleSchema,
  buildBreadcrumbSchema,
  buildDatasetSchema,
  buildFaqSchema,
} from "@/lib/seo/schema";
import { FaqAccordion } from "@/components/marketing/faq-accordion";
import { SectionHead } from "@/components/marketing/reveal";
import { Breadcrumbs, ConversionBand, JsonLd, RelatedResourcesGrid } from "@/components/seo/seo-primitives";
import { StudyExplorer } from "@/components/seo/study-explorer";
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

const S = AUDIT_STUDY_2026.summary;

export const metadata: Metadata = buildSeoMetadata({
  path: STUDY_2026_PATH,
  title: "2026 State of Public PDF Accessibility: Empirical Audit of 100 Real PDFs",
  description: `Original 2026 benchmark study auditing ${S.totalDocuments} real government, university, K-12, and library PDFs (${S.totalPages.toLocaleString()} pages): ${S.failingDocuments} of ${S.totalDocuments} failed ISO 14289-1, including ${S.taggedButFailing} of ${S.taggedDocuments} tagged PDFs. Free CSV download.`,
  keywords: [
    "pdf accessibility statistics 2026",
    "public pdf accessibility study",
    "government pdf accessibility failure rate",
    "ada title ii pdf audit study",
    "iso 14289-1 public pdf benchmark",
  ],
});

const TOOL_GUIDE_LINKS: Record<string, { href: string; label: string }> = {
  "Adobe InDesign / Illustrator": { href: "/guides/indesign-to-accessible-pdf", label: "InDesign guide" },
  "Microsoft Word": { href: "/guides/microsoft-word-to-accessible-pdf", label: "Word guide" },
  "Google Docs / Chrome Print": { href: "/guides/google-docs-to-accessible-pdf", label: "Google Docs guide" },
  "Microsoft PowerPoint": { href: "/guides/powerpoint-to-pdf", label: "PowerPoint guide" },
  "LaTeX / TeX & Ghostscript": { href: "/guides/stem-math-pdfs", label: "STEM & LaTeX guide" },
  "Scanner / OCR Pipeline": { href: "/guides/scanned-course-syllabi", label: "Scanned PDF guide" },
  "Adobe LiveCycle / Designer": { href: "/pdf-accessibility-errors/dynamic-xfa-form-not-accessible", label: "XFA form guide" },
};

const STUDY_FAQS = [
  {
    q: "How were the 100 public PDFs selected for this 2026 accessibility study?",
    a: "We assembled a balanced corpus of 100 real, publicly hosted PDFs (exactly 10 documents per sector across 10 public-interest categories: Higher-Ed Syllabi, Scanned & Historical Reports, Municipal Council Agendas, Public Financial Budgets, STEM/Slides/Brochures, Government & Court Forms, State Agencies in CO/CA/TX, K-12 School Districts, Public Libraries, and Multilingual/Nonprofit/Special documents). Every single file is unique by SHA-256 hash and links directly to its public source URL in the downloadable CSV.",
  },
  {
    q: "Why did 57 of 58 tagged PDFs (98.3%) STILL fail strict accessibility validation?",
    a: "Simply turning on PDF tags in Word, Google Docs, or InDesign clears only one check. Almost every tagged public PDF we audited still failed on untagged decorative borders or paths (85% of the corpus), missing document titles or languages (69%), skipped heading levels (65%), missing PDF/UA compliance identifiers (58%), unembedded fonts (55%), or tables missing Column/Row Scope (53%).",
  },
  {
    q: "Which single document out of all 100 public PDFs passed every ISO 14289-1 check?",
    a: "Virginia Beach City Public Schools' 16-page Middle School Student Handbook (2025–2026), authored cleanly in Microsoft Word for Microsoft 365, passed all 67,160 ISO 14289-1 checks with zero failures and a 100/100 accessibility score—proving that disciplined source-file authoring genuinely works.",
  },
  {
    q: "Why did Colorado, California, and Texas state agency PDFs score so much higher than other sectors?",
    a: "Those three states already enforce active state accessibility statutes—Colorado HB21-1110 ($3,500 penalties), California AB 434 (biennial Director/CIO homepage certifications), and Texas 1 TAC 206/213. Every sampled state agency PDF in those three states was 100% tagged (averaging 84.5/100, with median just 26 failed checks), though minor technical PDF/UA bugs kept them just shy of zero errors.",
  },
  {
    q: "Why are two documents marked '$0 Block' (Red tier) in the dataset?",
    a: "Transparency matters. Two real documents in our 100-PDF corpus hit PDFtoUA's honest upfront scope limits: Dexter Township's 36×48-inch CAD zoning map (oversized engineering vector maps cannot be converted into a linear accessible PDF) and Ohio Virtual Academy's 220-page handbook (exceeds our 150-page single-run limit and should be split by chapter first). PDFtoUA blocks both upfront on-device at $0.",
  },
  {
    q: "Can journalists, researchers, or universities cite these numbers and download the raw CSV?",
    a: "Yes! The full 100-document CSV dataset—including exact source URLs, SHA-256 hashes, page counts, authoring tools, tagged flags, and failed-check totals—is published freely under a Creative Commons Attribution 4.0 (CC BY 4.0) license. Please link back to pdftoua.com/research/2026-public-pdf-accessibility-study when citing.",
  },
  {
    q: "Does passing automated ISO 14289-1 checks alone guarantee 100% WCAG 2.1 AA compliance?",
    a: "No—automated ISO 14289-1 checks verify every machine-checkable rule (structure tree, headings, table headers/Scope, bounding boxes, fonts, tab order, annotations), while human review is still required for subjective checks like whether image alt text is accurate in context and whether color contrast on photos is legible.",
  },
];

export default function PublicPdfStudy2026Page() {
  const breadcrumbs = [
    { name: "Home", path: "/" },
    { name: "Guides & Research", path: "/guides" },
    { name: "2026 Public PDF Accessibility Study", path: STUDY_2026_PATH },
  ];

  const topErrors = Object.entries(AUDIT_STUDY_2026.errorPrevalence)
    .map(([slug, stat]) => ({
      slug,
      stat,
      spec: PDF_ERROR_PAGES[slug],
    }))
    .filter((item) => item.spec)
    .slice(0, 14);

  const maxSectorMedian = Math.max(...AUDIT_STUDY_2026.byCategory.map((c) => c.medianFailedChecks));
  const maxToolMedian = Math.max(...AUDIT_STUDY_2026.byAuthoringTool.map((t) => t.medianFailedChecks));

  const categories = AUDIT_STUDY_2026.byCategory.map((c) => c.category);
  const tools = AUDIT_STUDY_2026.byAuthoringTool.map((t) => t.tool);

  return (
    <div className="flex flex-col gap-16 pb-12 pt-8 sm:gap-24 sm:pt-12">
      <JsonLd data={buildBreadcrumbSchema(breadcrumbs)} />
      <JsonLd
        data={buildArticleSchema({
          path: STUDY_2026_PATH,
          headline: AUDIT_STUDY_2026.studyTitle,
          description: `Empirical ISO 14289-1 and WCAG 2.1 AA audit of ${S.totalDocuments} real public-domain PDFs (${S.totalPages} pages) across 10 sectors.`,
          datePublished: "2026-12-07",
          dateModified: AUDIT_STUDY_2026.auditDate,
          articleSection: "Original Accessibility Research",
          about: [
            "PDF Accessibility Statistics",
            "ISO 14289-1 (PDF/UA-1)",
            "ADA Title II WCAG 2.1 AA",
            "Public Sector Digital Accessibility",
          ],
          kind: "TechArticle",
        })}
      />
      <JsonLd
        data={buildDatasetSchema({
          path: STUDY_2026_PATH,
          name: "2026 Public PDF Accessibility Study Dataset (100 Real Public PDFs)",
          description: `Reproducible empirical dataset of ${S.totalDocuments} real public-sector PDFs (${S.totalPages} pages) audited against ISO 14289-1 (PDF/UA-1) and WCAG 2.1 AA heuristics, with SHA-256 hashes, authoring tools, and source URLs.`,
          datePublished: "2026-12-07",
          dateModified: AUDIT_STUDY_2026.auditDate,
          csvPath: STUDY_2026_CSV_PATH,
          keywords: [
            "PDF accessibility dataset",
            "ISO 14289-1 audit",
            "ADA Title II",
            "government PDF accessibility",
            "higher education PDF accessibility",
          ],
          variableMeasured: [
            "ISO 14289-1 (PDF/UA-1) compliance",
            "Failed PDF/UA checks per document",
            "Structure tagging presence",
            "Authoring software",
            "Canvas Ally-style accessibility score",
          ],
        })}
      />
      <JsonLd data={buildFaqSchema(STUDY_FAQS)} />

      {/* Hero + Executive Summary KPI Strip */}
      <section className={SITE_COLUMN}>
        <Breadcrumbs items={breadcrumbs} />
        <div className="mt-8 max-w-[50rem]">
          <p className={EYEBROW}>
            Original Empirical Research · Audited {AUDIT_STUDY_2026.auditDate} · Open CC BY 4.0 Dataset
          </p>
          <h1 className={`mt-3.5 ${H1_DISPLAY}`}>
            2026 State of Public PDF Accessibility.
            <span className="text-ink-6">
              {" "}
              {S.failingDocuments} of {S.totalDocuments} real public PDFs failed.
            </span>
          </h1>
          <p className={`mt-5 max-w-[45rem] ${LEAD}`}>
            Ahead of the April 2027 and April 2028 federal ADA Title II deadlines, we downloaded and audited{" "}
            <strong className="font-medium text-ink">
              {S.totalDocuments} real, publicly posted PDFs ({S.totalPages.toLocaleString()} pages)
            </strong>{" "}
            from U.S. cities, state agencies, K-12 school districts, public universities, courts, federal agencies, and
            public libraries against strict ISO 14289-1 (PDF/UA-1) and WCAG 2.1 AA rules. Only{" "}
            <strong className="font-medium text-ink">{S.passingDocuments} document passed</strong>—and{" "}
            <strong className="font-medium text-ink">
              {S.taggedButFailing} of {S.taggedDocuments} tagged PDFs ({S.taggedFailRatePct}%) still failed.
            </strong>
          </p>

          <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <a href={STUDY_2026_CSV_PATH} download className={PRIMARY}>
              <DownloadIcon size={15} />
              Download 100-PDF CSV dataset
            </a>
            <Link href={GET_STARTED_HREF} className={SECONDARY}>
              Test your own PDF free
            </Link>
          </div>
          <p className="mt-3 text-[13px] text-ink-6">
            Every row includes the live public URL and SHA-256 fingerprint for independent verification.
          </p>
        </div>

        {/* 5-Metric Executive KPI Strip */}
        <div className={`${PLATE} mt-10 p-1.5 sm:p-2`}>
          <dl className="grid gap-1.5 sm:grid-cols-2 sm:gap-2 lg:grid-cols-5">
            <div className={`${RAISED} p-5`}>
              <dt className="text-[12px] text-ink-6">Failed ISO 14289-1</dt>
              <dd className="mt-1.5 text-[30px] font-semibold tracking-tight text-warn tabular-nums">
                {S.failRatePct}%
              </dd>
              <p className="mt-1 text-[12.5px] text-ink-5">
                {S.failingDocuments} of {S.totalDocuments} PDFs ({S.passingDocuments} passed)
              </p>
            </div>
            <div className={`${RAISED} p-5`}>
              <dt className="text-[12px] text-ink-6">Tagged — yet still failed</dt>
              <dd className="mt-1.5 text-[30px] font-semibold tracking-tight text-ink tabular-nums">
                {S.taggedFailRatePct}%
              </dd>
              <p className="mt-1 text-[12.5px] text-ink-5">
                {S.taggedButFailing} of {S.taggedDocuments} tagged files failed
              </p>
            </div>
            <div className={`${RAISED} p-5`}>
              <dt className="text-[12px] text-ink-6">Median failed checks</dt>
              <dd className="mt-1.5 text-[30px] font-semibold tracking-tight text-ink tabular-nums">
                {S.medianFailedChecks.toLocaleString()}
              </dd>
              <p className="mt-1 text-[12.5px] text-ink-5">
                {S.totalFailedChecksAcrossCorpus.toLocaleString()} total across {S.totalPages.toLocaleString()}p
              </p>
            </div>
            <div className={`${RAISED} p-5`}>
              <dt className="text-[12px] text-ink-6">Avg Ally-style score</dt>
              <dd className="mt-1.5 text-[30px] font-semibold tracking-tight text-ink tabular-nums">
                {S.avgAllyScore}/100
              </dd>
              <p className="mt-1 text-[12.5px] text-ink-5">
                {S.untaggedDocuments} completely untagged · {S.scannedOrPartialScanDocuments} scanned
              </p>
            </div>
            <div className={`${RAISED} p-5`}>
              <dt className="text-[12px] text-ink-6">Sole passing document</dt>
              <dd className="mt-1.5 text-[22px] font-semibold leading-tight tracking-tight text-good">
                VBCPS (VA)
              </dd>
              <p className="mt-1.5 text-[12.5px] text-ink-5">
                16p Word 365 handbook · 0 errors / 67,160 passed
              </p>
            </div>
          </dl>
        </div>
      </section>

      {/* 4 Key Findings Summary */}
      <section aria-labelledby="key-findings-h" className={SITE_COLUMN}>
        <h2 id="key-findings-h" className={H2}>
          Four findings every ADA coordinator, clerk, and dean should know
        </h2>
        <div className={`${PLATE} mt-6 p-1.5 sm:p-2`}>
          <div className="grid gap-1.5 sm:grid-cols-2 sm:gap-2">
            <div className={`${RAISED} p-6`}>
              <p className="text-[12px] font-medium uppercase tracking-[0.09em] text-primary-text">
                Finding 01 · The &ldquo;Tagged PDF&rdquo; myth
              </p>
              <h3 className="mt-2 text-[17px] font-medium text-ink">
                Being tagged doesn&apos;t mean accessible: {S.taggedButFailing} of {S.taggedDocuments} tagged PDFs
                still failed.
              </h3>
              <p className={`mt-2 ${BODY}`}>
                More than half of public PDFs ({S.taggedPct}%) now carry a basic tag tree—yet {S.taggedFailRatePct}% of
                those tagged files still fail strict ISO 14289-1 due to untagged decorative borders, missing table
                Scope, skipped headings, and missing PDF/UA metadata.
              </p>
            </div>
            <div className={`${RAISED} p-6`}>
              <p className="text-[12px] font-medium uppercase tracking-[0.09em] text-primary-text">
                Finding 02 · State laws visibly move the needle
              </p>
              <h3 className="mt-2 text-[17px] font-medium text-ink">
                CO, CA &amp; TX state agencies tagged 100% of files (84.5/100 avg)—far above the 48.1 national average.
              </h3>
              <p className={`mt-2 ${BODY}`}>
                Active state statutes (
                <Link href="/guides/colorado-hb21-1110-pdf-compliance" className={INLINE_LINK}>
                  Colorado HB21-1110
                </Link>
                ,{" "}
                <Link href="/guides/california-ab-434-pdf-compliance" className={INLINE_LINK}>
                  California AB 434
                </Link>
                , and{" "}
                <Link href="/guides/texas-1-tac-206-213-pdf-compliance" className={INLINE_LINK}>
                  Texas 1 TAC 206/213
                </Link>
                ) cut median failures to just 26 per file—yet tiny PDF/UA gaps (even 1 single check on CA FTB Form 3519)
                still blocked 100% pass rates.
              </p>
            </div>
            <div className={`${RAISED} p-6`}>
              <p className="text-[12px] font-medium uppercase tracking-[0.09em] text-primary-text">
                Finding 03 · Design &amp; academic exports fail hardest
              </p>
              <h3 className="mt-2 text-[17px] font-medium text-ink">
                InDesign (34% of corpus), LaTeX, PowerPoint, and Google Docs failed 100% of the time.
              </h3>
              <p className={`mt-2 ${BODY}`}>
                LaTeX papers averaged 8,504 median failed checks; PowerPoint decks hit 3,029; Google Docs hit 1,004;
                and all 34 Adobe InDesign PDFs failed (median 513). Only{" "}
                <Link href="/guides/microsoft-word-to-accessible-pdf" className={INLINE_LINK}>
                  Microsoft Word
                </Link>{" "}
                produced a zero-error document (1 of 13).
              </p>
            </div>
            <div className={`${RAISED} p-6`}>
              <p className="text-[12px] font-medium uppercase tracking-[0.09em] text-primary-text">
                Finding 04 · Visual calendars &amp; legacy forms hide huge risk
              </p>
              <h3 className="mt-2 text-[17px] font-medium text-ink">
                1-page K-12 calendars triggered 10,031 errors; 100% of federal court &amp; IRS forms failed.
              </h3>
              <p className={`mt-2 ${BODY}`}>
                Color-coded K-12 calendars exported thousands of untagged shape borders, all 4 U.S. Courts AcroForms
                were completely untagged (35/100 score), and 5 IRS forms used deprecated{" "}
                <Link href="/pdf-accessibility-errors/dynamic-xfa-form-not-accessible" className={INLINE_LINK}>
                  Adobe LiveCycle XFA
                </Link>
                .
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Chart 1: Breakdown across all 10 Public Sectors */}
      <section aria-labelledby="by-sector-h" className={SITE_COLUMN}>
        <h2 id="by-sector-h" className={H2}>
          1. Accessibility failure rates across 10 public sectors (10 PDFs each)
        </h2>
        <p className={`mt-2.5 max-w-[46rem] ${BODY}`}>
          Ranked by severity (median failed ISO 14289-1 checks per document). Notice how State Agencies with active
          statutory enforcement achieve 100% tagging and an 84.5 average score, while STEM slides, public library
          InDesign annual reports, and municipal budgets carry hundreds to thousands of failed checks per file.
        </p>

        <div className={`${PLATE} mt-6 p-1.5 sm:p-2`}>
          <div className={`${RAISED} divide-y divide-edge/[0.06] px-5 py-2 sm:px-6`}>
            {AUDIT_STUDY_2026.byCategory.map((row) => {
              const widthPct = Math.max(4, Math.round((row.medianFailedChecks / maxSectorMedian) * 100));
              return (
                <div key={row.category} className="grid gap-3 py-4 md:grid-cols-12 md:items-center">
                  <div className="md:col-span-4">
                    <p className="text-[14.5px] font-medium text-ink">{row.category}</p>
                    <p className="mt-0.5 text-[12px] text-ink-6">
                      {row.pages}p · {row.taggedDocs}/10 tagged · avg score {row.avgAllyScore}/100
                    </p>
                  </div>
                  <div className="md:col-span-5">
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-3">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${widthPct}%` }}
                        aria-hidden="true"
                      />
                    </div>
                  </div>
                  <div className="flex items-baseline justify-between gap-3 md:col-span-3 md:justify-end">
                    <span className="font-mono text-[13.5px] font-medium tabular-nums text-ink">
                      {row.medianFailedChecks.toLocaleString()} median
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11.5px] font-medium tabular-nums ${
                        row.failRatePct < 100
                          ? "border border-primary/25 bg-primary/10 text-primary-text"
                          : "border border-warn/25 bg-warn/10 text-warn"
                      }`}
                    >
                      {row.failingDocs}/10 fail
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Chart 2: Top Failing Errors (linked directly to /errors/*) */}
      <section aria-labelledby="top-errors-h" className={SITE_COLUMN}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-[44rem]">
            <h2 id="top-errors-h" className={H2}>
              2. Most frequent accessibility errors across the 100 real PDFs
            </h2>
            <p className={`mt-2.5 ${BODY}`}>
              Every error below links directly to its plain-English troubleshooting guide with Word, Google Docs,
              InDesign, and Adobe Acrobat Pro fixes.
            </p>
          </div>
          <Link href="/pdf-accessibility-errors" className={`touch-target relative inline-flex items-center gap-1.5 text-[14px] font-medium text-primary-text ${FOCUS}`}>
            Browse all 30 error guides
            <ArrowRightIcon size={14} />
          </Link>
        </div>

        <div className={`${PLATE} mt-6 p-1.5 sm:p-2`}>
          <ul className={`${RAISED} divide-y divide-edge/[0.06] px-5 py-2 sm:px-6`}>
            {topErrors.map(({ slug, stat, spec }) => (
              <li key={slug} className="py-3.5">
                <Link
                  href={spec.path}
                  className={`group grid gap-2.5 md:grid-cols-12 md:items-center ${FOCUS}`}
                >
                  <div className="md:col-span-5">
                    <span className="text-[14.5px] font-medium text-ink group-hover:text-primary-text">
                      {spec.errorLabel}
                    </span>
                    <span className="mt-0.5 block text-[12px] text-ink-6">
                      {spec.category} · {spec.isoClause}
                    </span>
                  </div>
                  <div className="md:col-span-5">
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-3">
                      <div
                        className="h-full rounded-full bg-primary transition-opacity group-hover:opacity-85"
                        style={{ width: `${stat.pctOfCorpus}%` }}
                        aria-hidden="true"
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 md:col-span-2 md:justify-end">
                    <span className="font-mono text-[14px] font-semibold tabular-nums text-ink">
                      {stat.docsAffected}%
                    </span>
                    <ArrowRightIcon
                      size={14}
                      className="text-ink-6 transition-transform group-hover:translate-x-0.5 group-hover:text-primary-text"
                    />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Chart 3: Failure Rates by Authoring Software */}
      <section aria-labelledby="by-tool-h" className={SITE_COLUMN}>
        <h2 id="by-tool-h" className={H2}>
          3. How each authoring tool actually performed (from real PDF metadata)
        </h2>
        <p className={`mt-2.5 max-w-[46rem] ${BODY}`}>
          We inspected the embedded software producer header on every single PDF to see which creation tools produced
          clean tags and which ones dumped thousands of errors onto public websites.
        </p>

        <div className={`${PLATE} mt-6 p-1.5 sm:p-2`}>
          <div className={`${RAISED} divide-y divide-edge/[0.06] px-5 py-2 sm:px-6`}>
            {AUDIT_STUDY_2026.byAuthoringTool.map((row) => {
              const widthPct = Math.max(4, Math.round((row.medianFailedChecks / maxToolMedian) * 100));
              const guideLink = TOOL_GUIDE_LINKS[row.tool];
              return (
                <div key={row.tool} className="grid gap-3 py-4 md:grid-cols-12 md:items-center">
                  <div className="md:col-span-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[14.5px] font-medium text-ink">{row.tool}</span>
                      {guideLink && (
                        <Link
                          href={guideLink.href}
                          className={`touch-target relative rounded-full border border-edge/[0.1] bg-surface-2 px-2 py-0.5 text-[11.5px] font-medium text-primary-text hover:border-primary/40 ${FOCUS}`}
                        >
                          {guideLink.label}
                        </Link>
                      )}
                    </div>
                    <p className="mt-0.5 text-[12px] text-ink-6">
                      {row.docs} PDFs · {row.taggedPct}% tagged · avg score {row.avgAllyScore}/100
                    </p>
                  </div>
                  <div className="md:col-span-5">
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-3">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${widthPct}%` }}
                        aria-hidden="true"
                      />
                    </div>
                  </div>
                  <div className="flex items-baseline justify-between gap-3 md:col-span-3 md:justify-end">
                    <span className="font-mono text-[13.5px] font-medium tabular-nums text-ink">
                      {row.medianFailedChecks.toLocaleString()} median
                    </span>
                    <span className="text-[12px] tabular-nums text-ink-5">
                      {row.failRatePct}% fail
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Real Before -> After Remediation Case Studies (including Honest $0 Red Blocks) */}
      <section aria-labelledby="case-studies-h" className={SITE_COLUMN}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-[46rem]">
            <h2 id="case-studies-h" className={H2}>
              4. Real before &amp; after remediation tests (plus honest upfront $0 blocks)
            </h2>
            <p className={`mt-2.5 ${BODY}`}>
              Auditing is only half the story. Below are verified before-and-after remediation outcomes on real files
              from this exact corpus—including two documents where PDFtoUA honestly stopped upfront at $0 rather than
              producing broken output.
            </p>
          </div>
          <Link href="/examples" className={`touch-target relative inline-flex items-center gap-1.5 text-[14px] font-medium text-primary-text ${FOCUS}`}>
            Download live before/after files
            <ArrowRightIcon size={14} />
          </Link>
        </div>

        <div className="mt-6 overflow-x-auto rounded-2xl border border-edge/[0.08] bg-surface-2">
          <table className="w-full min-w-[740px] border-collapse text-left text-[13.5px]">
            <caption className="sr-only">
              Before and after remediation benchmarks and upfront $0 scope blocks from the 2026 study corpus
            </caption>
            <thead>
              <tr className="border-b border-edge/[0.08] bg-surface-3/40 text-[12px] font-medium text-ink-5">
                <th scope="col" className="px-4 py-3">
                  Real Public Document
                </th>
                <th scope="col" className="px-3 py-3 text-right">
                  Pages
                </th>
                <th scope="col" className="px-4 py-3">
                  Before (Failed Checks)
                </th>
                <th scope="col" className="px-4 py-3">
                  After Outcome
                </th>
                <th scope="col" className="px-4 py-3">
                  Accuracy &amp; Deliverables
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-edge/[0.06]">
              {AUDIT_STUDY_2026.remediationCaseStudies.map((cs) => {
                const isBlocked = cs.afterFailedChecks === null;
                return (
                  <tr key={cs.id} className="align-top">
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-ink">{cs.title}</p>
                      <p className="mt-0.5 text-[12px] text-ink-6">{cs.category}</p>
                    </td>
                    <td className="px-3 py-3.5 text-right tabular-nums text-ink-3">{cs.pages}</td>
                    <td className="px-4 py-3.5 font-mono text-[13px] tabular-nums text-warn">
                      {isBlocked ? "Upfront triage block" : `${cs.beforeFailedChecks.toLocaleString()} failed`}
                    </td>
                    <td className="px-4 py-3.5">
                      {isBlocked ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-edge/[0.14] bg-surface-3 px-2.5 py-0.5 text-[12px] font-medium text-ink-3">
                          <InfoIcon size={12} />
                          {cs.outcome}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-good/30 bg-good/10 px-2.5 py-0.5 text-[12px] font-medium text-good">
                          <CircleCheckIcon size={12} />
                          0 failed ({cs.afterPassedChecks?.toLocaleString()} passed)
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-[13px] text-ink-4">
                      <p className="font-medium text-ink-2">{cs.outputs}</p>
                      <p className="mt-0.5 text-[12px] text-ink-6">{cs.wordMatch}</p>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Interactive 100-Document Audit Explorer */}
      <section id="explorer" aria-labelledby="explorer-h" className={`${SITE_COLUMN} scroll-mt-24`}>
        <h2 id="explorer-h" className={H2}>
          5. Explore all {S.totalDocuments} real audited public PDFs
        </h2>
        <p className={`mt-2.5 max-w-[46rem] ${BODY}`}>
          Filter by sector, authoring software, or tagged status—or search any agency, university, school district, or
          SHA-256 fingerprint. Click any Source PDF link to verify the live public document yourself.
        </p>
        <div className="mt-6">
          <StudyExplorer
            documents={AUDIT_STUDY_2026.documents}
            categories={categories}
            tools={tools}
          />
        </div>
      </section>

      {/* Methodology & Quotable Citation Block */}
      <section aria-labelledby="methodology-h" className={SITE_COLUMN}>
        <div className={`${PLATE} p-1.5 sm:p-2`}>
          <div className="grid gap-1.5 lg:grid-cols-12 lg:gap-2">
            <div className={`${RAISED} p-6 sm:p-7 lg:col-span-7`}>
              <div className="flex items-center gap-2 text-primary-text">
                <ShieldCheckIcon size={15} />
                <h2 id="methodology-h" className="text-[13px] font-medium uppercase tracking-[0.09em]">
                  Methodology &amp; Reproducibility
                </h2>
              </div>
              <ul className="mt-4 flex flex-col gap-2.5 text-[14px] leading-[1.6] text-ink-4">
                <li>
                  <strong className="font-medium text-ink-2">Corpus selection:</strong> {S.totalDocuments} unique
                  publicly hosted PDFs ({S.totalPages.toLocaleString()} pages total) spanning 10 balanced sectors (10
                  unique SHA-256 files per sector), audited on {AUDIT_STUDY_2026.auditDate}.
                </li>
                <li>
                  <strong className="font-medium text-ink-2">Standards measured:</strong> Strict ISO 14289-1 (PDF/UA-1)
                  structural and metadata rules (Matterhorn Protocol 1.1 machine-checkable conditions) paired with an
                  8-point WCAG 2.1 AA / LMS Ally-style checklist (tagging, headings, tables, alt text, title, language,
                  selectable text, fonts/links).
                </li>
                <li>
                  <strong className="font-medium text-ink-2">Zero cherry-picking:</strong> Both the lone 100%-passing
                  Microsoft Word handbook (Virginia Beach City Public Schools) and both Red-tier scope blocks (Dexter
                  Township 36×48&quot; CAD map and Ohio Virtual Academy 220p handbook) remain transparently reported in
                  the raw CSV.
                </li>
              </ul>
            </div>

            <div className={`${RAISED} min-w-0 p-6 sm:p-7 lg:col-span-5 [overflow-wrap:anywhere]`}>
              <p className="text-[12.5px] font-medium uppercase tracking-[0.09em] text-ink-6">
                Cite this study (CC BY 4.0)
              </p>
              <blockquote className="mt-3 rounded-xl border border-edge/[0.1] bg-surface-2 p-4 text-[13px] leading-[1.6] text-ink-3">
                PDFtoUA (2026). <em>2026 State of Public PDF Accessibility: Empirical Audit of 100 Real Government,
                University, School &amp; Library PDFs.</em> Retrieved from
                https://pdftoua.com/research/2026-public-pdf-accessibility-study
              </blockquote>
              <p className="mt-4 text-[13px] leading-[1.55] text-ink-5">
                Quick stats ready to quote: <strong className="text-ink-2">{S.failRatePct}%</strong> failed ISO
                14289-1 · <strong className="text-ink-2">{S.taggedFailRatePct}%</strong> of tagged PDFs still failed ·{" "}
                <strong className="text-ink-2">{S.medianFailedChecks}</strong> median failed checks ·{" "}
                <strong className="text-ink-2">85%</strong> had untagged shapes/text ·{" "}
                <strong className="text-ink-2">69%</strong> missed title or language.
              </p>
            </div>
          </div>
        </div>
      </section>

      <ConversionBand
        spec={{
          eyebrow: "Wondering where your organization's PDFs stand?",
          heading: "Audit your first PDF against every ISO 14289-1 rule—free.",
          headingAside: "$0.50 a page to fix.",
          body: "Get a plain-English audit report, zero-error PDF/UA-1 rebuild, WCAG 2.1 AA web page, and side-by-side Review Studio.",
          primaryLabel: "Get started",
          secondaryHref: "/free-pdf-accessibility-checker",
          secondaryLabel: "How our ISO 14289-1 audit works",
        }}
      />

      {/* Study FAQs */}
      <section id="faq" aria-labelledby="study-faq-title" className={`${SITE_COLUMN} scroll-mt-24`}>
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-5">
            <div className="lg:sticky lg:top-24">
              <SectionHead
                id="study-faq"
                align="left"
                title={["Study questions,", "answered."]}
                lead="Methodology, licensing, and how to interpret these real-world failure rates."
              />
            </div>
          </div>
          <div className="lg:col-span-7">
            <FaqAccordion items={STUDY_FAQS} idPrefix="study-2026" />
          </div>
        </div>
      </section>

      <RelatedResourcesGrid
        title="Next steps & deep-dive guides"
        links={[
          { href: "/pdf-accessibility-errors", label: "30 Plain-English PDF Error Fixes", note: "Fix every top failing rule found in this study" },
          { href: "/guides/microsoft-word-to-accessible-pdf", label: "Microsoft Word to Accessible PDF", note: "How the lone passing handbook did it" },
          { href: "/guides/ada-title-ii-april-2027-checklist", label: "ADA Title II 2027/2028 Checklist", note: "Deadlines & active-use rules" },
          { href: "/pdf-remediation-cost-calculator", label: "PDF Remediation Cost Calculator", note: "Budget your backlog cleanly" },
        ]}
      />
    </div>
  );
}
