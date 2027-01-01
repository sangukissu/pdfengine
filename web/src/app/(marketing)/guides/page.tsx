import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRightIcon } from "@/components/icons";
import {
  CORE_TOOL_LIST,
  GUIDE_LIST,
  PDF_ERROR_LIST,
  SEO_UPDATED_LABEL,
} from "@/data/seo-pages";
import { AUDIT_STUDY_2026, STUDY_2026_PATH } from "@/data/research/study-2026";
import { buildSeoMetadata } from "@/lib/seo/metadata";
import { buildBreadcrumbSchema } from "@/lib/seo/schema";
import { Breadcrumbs, ConversionBand, JsonLd } from "@/components/seo/seo-primitives";
import { GuidesDirectory, type GuideDirectoryItem } from "@/components/seo/guides-directory";
import {
  EYEBROW,
  FOCUS,
  H1_DISPLAY,
  H2,
  INLINE_LINK,
  LEAD,
  PLATE,
  RAISED,
  SITE_COLUMN,
} from "@/components/app/ui";

const PATH = "/guides";

export const metadata: Metadata = buildSeoMetadata({
  path: PATH,
  title: "25 PDF Accessibility Guides: Web Agencies, Small Towns, Canvas & HHS 504",
  description:
    "25 plain-English PDF accessibility playbooks covering WordPress/Drupal agencies, small towns & special districts, Canvas LMS, HHS Section 504 clinics, Word, and Google Docs.",
  keywords: [
    "pdf accessibility guides",
    "ada title ii pdf guide",
    "special district small town pdf accessibility",
    "hhs section 504 clinic pdf guide",
    "wordpress drupal agency canvas pdf accessibility",
  ],
});

export default function GuidesHubPage() {
  const breadcrumbs = [
    { name: "Home", path: "/" },
    { name: "Guides", path: PATH },
  ];

  const guideItems: GuideDirectoryItem[] = GUIDE_LIST.map((g) => ({
    slug: g.slug,
    path: g.path,
    category: g.category,
    readingTime: g.readingTime,
    standards: g.standards,
    title: g.title,
    metaDescription: g.metaDescription,
  }));

  return (
    <div className="flex flex-col gap-16 pb-12 pt-8 sm:gap-24 sm:pt-12">
      <JsonLd data={buildBreadcrumbSchema(breadcrumbs)} />

      {/* Header */}
      <section className={SITE_COLUMN}>
        <Breadcrumbs items={breadcrumbs} />
        <div className="mt-8 max-w-[48rem]">
          <p className={EYEBROW}>
            Accessibility resource library · {GUIDE_LIST.length} guides · {SEO_UPDATED_LABEL}
          </p>
          <h1 className={`mt-3.5 ${H1_DISPLAY}`}>
            PDF accessibility guides.
            <span className="text-ink-6"> Built for real workflows and real deadlines.</span>
          </h1>
          <p className={`mt-5 max-w-[43rem] ${LEAD}`}>
            {GUIDE_LIST.length} practical playbooks for WordPress &amp; Drupal web agencies, small towns &amp; special
            districts, college instructors on Canvas/Blackboard, and HHS Section 504 healthcare clinics — plus Word,
            Google Docs, Excel, Canva, and Colorado HB21-1110 workflows, paired with our{" "}
            <Link href="/pdf-accessibility-errors" className={INLINE_LINK}>
              {PDF_ERROR_LIST.length}-error PDF troubleshooting encyclopedia
            </Link>{" "}
            and{" "}
            <Link href="/pdf-remediation-cost-calculator" className={INLINE_LINK}>
              cost calculator
            </Link>
            .
          </p>
        </div>

        <nav aria-label="Document review tasks" className="mt-5 flex flex-wrap gap-x-5 gap-y-3 text-sm">
          <Link href="/guides/pdf-ua-vs-wcag" className={INLINE_LINK}>Compare PDF/UA and WCAG</Link>
          <Link href="/guides/california-ab-434-pdf-compliance" className={INLINE_LINK}>Prepare for California AB 434</Link>
          <Link href="/guides/civicplus" className={INLINE_LINK}>Replace a PDF in CivicPlus</Link>
          <Link href="/pdf-accessibility-errors/dynamic-xfa-form-not-accessible" className={INLINE_LINK}>Identify a LiveCycle form</Link>
        </nav>

        {/* Flagship 2026 Research Banner */}
        <div className={`${PLATE} mt-10 p-1.5 sm:p-2`}>
          <Link
            href={STUDY_2026_PATH}
            className={`${RAISED} group flex flex-col justify-between gap-4 p-5 transition-colors hover:bg-surface-2 sm:flex-row sm:items-center sm:p-6 ${FOCUS}`}
          >
            <div className="max-w-[42rem]">
              <p className="text-[12px] font-medium uppercase tracking-[0.09em] text-primary-text">
                Original 2026 Empirical Benchmark Study · Free CSV Dataset
              </p>
              <h2 className="mt-1.5 text-[19px] font-medium leading-[1.3] text-ink">
                We sampled {AUDIT_STUDY_2026.summary.totalDocuments} public PDFs (
                {AUDIT_STUDY_2026.summary.totalPages.toLocaleString()} pages) across 10 sectors —{" "}
                {AUDIT_STUDY_2026.summary.failingDocuments} of {AUDIT_STUDY_2026.summary.testedDocuments} tested files had automated failures.
              </h2>
              <p className="mt-1.5 text-[14px] leading-[1.55] text-ink-5">
                Explore failure rates by sector, authoring tool (Word, InDesign, Google Docs, PowerPoint, LaTeX), and
                top errors—every row backed by public URLs and SHA-256 hashes.
              </p>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 text-[14px] font-medium text-primary-text">
              Read the 2026 study
              <ArrowRightIcon
                size={15}
                className="transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none"
              />
            </span>
          </Link>
        </div>
      </section>

      {/* Core Tools Strip */}
      <section aria-labelledby="core-tools-h" className={SITE_COLUMN}>
        <h2 id="core-tools-h" className={H2}>
          Core tools &amp; calculators
        </h2>
        <div className={`${PLATE} mt-5 p-1.5 sm:p-2`}>
          <ul className="grid gap-1.5 sm:grid-cols-2 sm:gap-2 lg:grid-cols-5">
            {CORE_TOOL_LIST.map((tool) => (
              <li key={tool.slug}>
                <Link
                  href={tool.path}
                  className={`${RAISED} group flex h-full flex-col justify-between p-4 transition-colors hover:bg-surface-2 ${FOCUS}`}
                >
                  <div>
                    <p className="text-[12px] font-medium text-primary-text">{tool.eyebrow}</p>
                    <h3 className="mt-1.5 text-[15px] font-medium leading-[1.35] text-ink">{tool.title}</h3>
                  </div>
                  <span className="mt-3 inline-flex items-center gap-1 text-[13px] text-ink-5 group-hover:text-ink">
                    Open
                    <ArrowRightIcon size={14} />
                  </span>
                </Link>
              </li>
            ))}
            <li>
              <Link
                href="/pdf-remediation-cost-calculator"
                className={`${RAISED} group flex h-full flex-col justify-between p-4 transition-colors hover:bg-surface-2 ${FOCUS}`}
              >
                <div>
                  <p className="text-[12px] font-medium text-primary-text">Budgeting tool</p>
                  <h3 className="mt-1.5 text-[15px] font-medium leading-[1.35] text-ink">
                    PDF Remediation Cost Calculator
                  </h3>
                </div>
                <span className="mt-3 inline-flex items-center gap-1 text-[13px] text-ink-5 group-hover:text-ink">
                  Calculate
                  <ArrowRightIcon size={14} />
                </span>
              </Link>
            </li>
          </ul>
        </div>
      </section>

      {/* Filterable Guides Directory */}
      <section aria-label="Filterable directory of PDF accessibility guides" className={SITE_COLUMN}>
        <GuidesDirectory items={guideItems} />
      </section>

      <ConversionBand
        spec={{
          eyebrow: "Turn guidance into finished files",
          heading: "Start with 1 free document (up to 5 pages).",
          headingAside: "Packs from $24.",
          body: "Compare rebuilt PDF and HTML content with the original in Review Studio. Verify reading order, links and descriptions before publishing.",
          primaryLabel: "Get started",
          secondaryHref: "/pdf-accessibility-errors",
          secondaryLabel: "Browse all 30 PDF error fixes",
        }}
      />
    </div>
  );
}
