import type { Metadata } from "next";
import Link from "next/link";
import { PDF_ERROR_LIST, SEO_UPDATED_LABEL } from "@/data/seo-pages";
import { AUDIT_STUDY_2026, getErrorPrevalence, STUDY_2026_PATH } from "@/data/research/study-2026";
import { buildSeoMetadata } from "@/lib/seo/metadata";
import { buildBreadcrumbSchema } from "@/lib/seo/schema";
import { Breadcrumbs, ConversionBand, JsonLd } from "@/components/seo/seo-primitives";
import { ErrorsDirectory, type ErrorDirectoryItem } from "@/components/seo/errors-directory";
import {
  EYEBROW,
  H1_DISPLAY,
  INLINE_LINK,
  LEAD,
  SITE_COLUMN,
} from "@/components/app/ui";

const PATH = "/pdf-accessibility-errors";

export const metadata: Metadata = buildSeoMetadata({
  path: PATH,
  title: "30 Common PDF Accessibility Errors & Fixes (PAC 2026, veraPDF, Acrobat, Ally)",
  description:
    "Search 30 real PAC 2026, veraPDF ISO 14289-1 rule codes, Adobe Acrobat, and Canvas Ally PDF accessibility errors in plain English with step-by-step fixes.",
  keywords: [
    "pac 2026 errors list",
    "verapdf pdf ua error codes",
    "adobe acrobat accessibility checker errors",
    "canvas ally pdf errors how to fix",
    "pdf accessibility error troubleshooting",
    "pdf/ua error fixes",
  ],
});

export default function ErrorsHubPage() {
  const breadcrumbs = [
    { name: "Home", path: "/" },
    { name: "PDF Error Guide", path: PATH },
  ];

  const directoryItems: ErrorDirectoryItem[] = PDF_ERROR_LIST.map((err) => ({
    slug: err.slug,
    path: err.path,
    category: err.category,
    errorLabel: err.errorLabel,
    bluf: err.bluf,
    isoClause: err.isoClause,
    flaggedBy: err.flaggedBy,
    exactMessages: err.exactMessages ?? [],
    prevalenceDocs: getErrorPrevalence(err.slug)?.docsAffected ?? null,
  }));

  return (
    <div className="flex flex-col gap-16 pb-12 pt-8 sm:gap-24 sm:pt-12">
      <JsonLd data={buildBreadcrumbSchema(breadcrumbs)} />

      {/* Hero */}
      <section className={SITE_COLUMN}>
        <Breadcrumbs items={breadcrumbs} />
        <div className="mt-8 max-w-[48rem]">
          <p className={EYEBROW}>
            Plain-English PDF Error Encyclopedia · {PDF_ERROR_LIST.length} fixes · {SEO_UPDATED_LABEL}
          </p>
          <h1 className={`mt-3.5 ${H1_DISPLAY}`}>
            PDF accessibility errors, explained in plain English.
            <span className="text-ink-6"> Paste your message, get the fix.</span>
          </h1>
          <p className={`mt-5 max-w-[43rem] ${LEAD}`}>
            When PAC 2026, veraPDF, Adobe Acrobat Pro, or Canvas Ally throws a red warning, search or filter all{" "}
            {PDF_ERROR_LIST.length} errors below. Every guide shows what a blind or keyboard reader actually hears,
            how to fix it in Word, Google Docs, InDesign, or Acrobat, and how often it showed up in our{" "}
            <Link href={STUDY_2026_PATH} className={INLINE_LINK}>
              2026 audit of {AUDIT_STUDY_2026.summary.totalDocuments} real public PDFs
            </Link>
            . Not sure which errors your PDF has? Start with our{" "}
            <Link href="/free-pdf-accessibility-checker" className={INLINE_LINK}>
              PDF accessibility checker
            </Link>
            .
          </p>
        </div>
      </section>

      {/* Interactive Search & Filter Hub */}
      <section aria-label="Searchable directory of PDF accessibility errors" className={SITE_COLUMN}>
        <ErrorsDirectory items={directoryItems} />
      </section>

      <ConversionBand
        spec={{
          eyebrow: "Tired of chasing red accessibility errors by hand?",
          heading: "Pass all 87 automated PDF/UA-1 checks in one pass.",
          headingAside: "1st doc free (≤5p) · packs from $24.",
          body: "Every PDFtoUA rebuild fixes headings, tables, alt text, fonts, links, and forms together—and includes a matching WCAG 2.1 AA web page.",
          primaryLabel: "Get started",
          secondaryHref: "/free-pdf-accessibility-checker",
          secondaryLabel: "Run your included audit",
        }}
      />
    </div>
  );
}
