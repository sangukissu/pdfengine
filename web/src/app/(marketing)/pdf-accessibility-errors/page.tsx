import type { Metadata } from "next";
import Link from "next/link";
import { PDF_ERROR_LIST } from "@/data/seo-pages";
import { errorReferences, PROFILE_URL } from "@/data/seo/error-references";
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
  title: "PDF Accessibility Errors – PAC and veraPDF Rule Lookup",
  description:
    "Paste a PAC or Acrobat message or several veraPDF PDF/UA-1 rule numbers. Find the matching repair steps and learn what to check manually.",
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
  const ruleCount = new Set(Object.values(errorReferences).flatMap(ref => ref.rules)).size;
  const breadcrumbs = [
    { name: "Home", path: "/" },
    { name: "PDF Error Guide", path: PATH },
  ];

  const directoryItems: ErrorDirectoryItem[] = PDF_ERROR_LIST.map((err) => ({
    rules: errorReferences[err.slug]!.rules,
    slug: err.slug,
    path: err.path,
    category: err.category,
    errorLabel: err.errorLabel,
    bluf: err.bluf,
    isoClause: err.isoClause,
    flaggedBy: err.flaggedBy,
    exactMessages: [...(err.exactMessages ?? []), ...errorReferences[err.slug]!.labels, err.matterhornCheckpoint],
    prevalencePct: getErrorPrevalence(err.slug)?.pctOfCorpus ?? null,
  }));

  return (
    <div className="flex flex-col gap-16 pb-12 pt-8 sm:gap-24 sm:pt-12">
      <JsonLd data={buildBreadcrumbSchema(breadcrumbs)} />

      {/* Hero */}
      <section className={SITE_COLUMN}>
        <Breadcrumbs items={breadcrumbs} />
        <div className="mt-8 max-w-[48rem]">
          <p className={EYEBROW}>
            PDF/UA-1 · {PDF_ERROR_LIST.length} repair guides · Reviewed December 31, 2026
          </p>
          <h1 className={`mt-3.5 ${H1_DISPLAY}`}>
            PDF accessibility errors and fixes
          </h1>
          <p className={`mt-5 max-w-[43rem] ${LEAD}`}>
            Paste a message from Acrobat, PAC, veraPDF or Ally. If you don’t have a report,
            {" "}<Link href="/free-pdf-accessibility-checker" className={INLINE_LINK}>check your PDFs for free</Link>.
          </p>
          <nav aria-label="Frequently requested PDF fixes" className="mt-5 flex flex-wrap gap-x-5 gap-y-3 text-sm">
            <Link href="/pdf-accessibility-errors/tab-order-not-set-to-structure" className={INLINE_LINK}>Tab order checker</Link>
            <Link href="/pdf-accessibility-errors/untagged-link-or-form-annotation" className={INLINE_LINK}>Tagged annotations</Link>
            <Link href="/pdf-accessibility-errors/nested-alternate-text-failed" className={INLINE_LINK}>Nested alternate text</Link>
            <Link href="/pdf-accessibility-errors/multiple-h1-or-missing-h1-heading" className={INLINE_LINK}>Missing H1</Link>
            <Link href="/pdf-accessibility-errors/dynamic-xfa-form-not-accessible" className={INLINE_LINK}>XFA form checker</Link>
          </nav>
          <p className="mt-4 text-sm">
            Frequency estimates come from our{" "}
            <Link href={STUDY_2026_PATH} className={INLINE_LINK}>study of {AUDIT_STUDY_2026.summary.totalDocuments} public PDFs</Link>.
          </p>
        </div>
      </section>

      {/* Interactive Search & Filter Hub */}
      <section id="lookup" aria-label="Searchable directory of PDF accessibility errors" className={`${SITE_COLUMN} scroll-mt-24`}>
        <h2 className="mb-2 text-xl font-medium">Find a fix by message or rule number</h2>
        <p className="mb-5 max-w-2xl text-sm leading-6 text-ink-4">
          Paste one checker message or several failed rules from a{" "}
          <a href={PROFILE_URL} className={INLINE_LINK}>veraPDF PDF/UA-1 report</a>.
          This lookup covers {ruleCount} rule numbers. Matching runs in this tab. Include just the failed entries, leaving out names and document text.
        </p>
        <ErrorsDirectory items={directoryItems} />
      </section>

      <ConversionBand
        spec={{
          eyebrow: "Tired of chasing red accessibility errors by hand?",
          heading: "Rebuild your PDF and review the result.",
          headingAside: "1st doc free (≤5p) · packs from $24.",
          body: "Rebuild from a supported PDF, then check the headings, table relationships and image descriptions before publishing.",
          primaryLabel: "Get started",
          secondaryHref: "/free-pdf-accessibility-checker",
          secondaryLabel: "Check PDFs free",
        }}
      />
    </div>
  );
}
