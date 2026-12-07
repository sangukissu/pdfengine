import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRightIcon } from "@/components/icons";
import { PDF_ERROR_LIST, SEO_UPDATED_LABEL, type ErrorCategory } from "@/data/seo-pages";
import { buildSeoMetadata } from "@/lib/seo/metadata";
import { buildBreadcrumbSchema } from "@/lib/seo/schema";
import { Breadcrumbs, ConversionBand, JsonLd, SeoDataTable } from "@/components/seo/seo-primitives";
import {
  BODY,
  EYEBROW,
  FOCUS,
  H1_DISPLAY,
  H2,
  H3,
  INLINE_LINK,
  LEAD,
  PLATE,
  RAISED,
  SITE_COLUMN,
} from "@/components/app/ui";

const PATH = "/errors";

export const metadata: Metadata = buildSeoMetadata({
  path: PATH,
  title: "PDF/UA-1 (ISO 14289-1) & PAC 2024 Error Reference Guide",
  description:
    "Plain-English troubleshooting encyclopedia for the 10 most common PAC 2024, Adobe Acrobat, and ISO 14289-1 PDF accessibility errors—with manual and automated fixes.",
  keywords: [
    "pac 2024 errors list",
    "pdf/ua errors how to fix",
    "adobe acrobat accessibility checker errors",
    "matterhorn protocol failure conditions",
    "iso 14289-1 troubleshooting guide",
  ],
});

const ERROR_CATEGORIES: readonly ErrorCategory[] = [
  "Structure & Metadata",
  "Headings & Reading Order",
  "Tables & Figures",
  "Fonts, Links & Forms",
];

export default function ErrorsHubPage() {
  const breadcrumbs = [
    { name: "Home", path: "/" },
    { name: "PDF/UA Error Reference", path: PATH },
  ];

  return (
    <div className="flex flex-col gap-16 pb-12 pt-8 sm:gap-24 sm:pt-12">
      <JsonLd data={buildBreadcrumbSchema(breadcrumbs)} />

      {/* Hero */}
      <section className={SITE_COLUMN}>
        <Breadcrumbs items={breadcrumbs} />
        <div className="mt-8 max-w-[48rem]">
          <p className={EYEBROW}>Technical troubleshooting · {SEO_UPDATED_LABEL}</p>
          <h1 className={`mt-3.5 ${H1_DISPLAY}`}>
            PDF/UA &amp; PAC 2024 error reference.
            <span className="text-ink-6"> Every failure mapped to a fix.</span>
          </h1>
          <p className={`mt-5 max-w-[43rem] ${LEAD}`}>
            When PAC 2024, Adobe Acrobat, or Canvas Ally throws a cryptic red failure, look up the exact error below.
            Each page explains what breaks for screen readers, maps the exact ISO 14289-1 clause and Matterhorn
            checkpoint, and walks through both manual Word/Acrobat repairs and automated zero-error rebuilds. Need to
            diagnose a file first? Start with our{" "}
            <Link href="/free-pdf-accessibility-checker" className={INLINE_LINK}>
              ISO 14289-1 PDF accessibility checker
            </Link>
            .
          </p>
        </div>
      </section>

      {/* Quick lookup table */}
      <section aria-labelledby="quick-lookup-h" className={SITE_COLUMN}>
        <h2 id="quick-lookup-h" className={H2}>
          Quick lookup by ISO 14289-1 clause &amp; Matterhorn checkpoint
        </h2>
        <SeoDataTable
          table={{
            caption: "The 10 most frequent PDF/UA-1 & PAC 2024 errors mapped to standards",
            headers: ["Error message", "ISO 14289-1 Clause", "Matterhorn CP", "Flagged by"],
            rows: PDF_ERROR_LIST.map((err) => [
              err.errorLabel,
              err.isoClause,
              err.matterhornCheckpoint,
              err.flaggedBy.join(", "),
            ]),
          }}
        />
      </section>

      {/* Grouped cards */}
      <div className={`${SITE_COLUMN} flex flex-col gap-14`}>
        {ERROR_CATEGORIES.map((category) => {
          const items = PDF_ERROR_LIST.filter((e) => e.category === category);
          return (
            <section key={category} aria-labelledby={`err-cat-${category}`}>
              <h2 id={`err-cat-${category}`} className={H2}>
                {category}
              </h2>
              <div className={`${PLATE} mt-5 p-1.5 sm:p-2`}>
                <ul className="grid gap-1.5 sm:grid-cols-2 sm:gap-2">
                  {items.map((err) => (
                    <li key={err.slug}>
                      <Link
                        href={err.path}
                        className={`${RAISED} group flex h-full flex-col p-5 transition-colors hover:bg-surface-2 sm:p-6 ${FOCUS}`}
                      >
                        <p className="text-[12px] font-medium text-ink-6">
                          {err.isoClause} · {err.matterhornCheckpoint}
                        </p>
                        <h3 className={`mt-2 ${H3}`}>{err.errorLabel}</h3>
                        <p className={`mt-2 flex-1 ${BODY}`}>{err.bluf}</p>
                        <span className="mt-4 inline-flex items-center gap-1.5 text-[13.5px] font-medium text-primary-text">
                          See manual &amp; automated fix
                          <ArrowRightIcon
                            size={14}
                            className="transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none"
                          />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          );
        })}
      </div>

      <ConversionBand
        spec={{
          eyebrow: "Tired of chasing red PAC 2024 errors by hand?",
          heading: "Rebuild to zero failed ISO 14289-1 checks in one pass.",
          headingAside: "$0.50 a page.",
          body: "Every A11yPDF rebuild validates against the complete ISO 14289-1 rule set before download—and includes a matching WCAG 2.1 AA web page.",
          primaryLabel: "Get started",
          secondaryHref: "/free-pdf-accessibility-checker",
          secondaryLabel: "Run your included audit",
        }}
      />
    </div>
  );
}
