import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRightIcon } from "@/components/icons";
import { ALTERNATIVE_LIST, MASTER_COMPARISON_TABLE, SEO_UPDATED_LABEL } from "@/data/seo-pages";
import { buildSeoMetadata } from "@/lib/seo/metadata";
import { buildBreadcrumbSchema, buildFaqSchema } from "@/lib/seo/schema";
import { GET_STARTED_HREF } from "@/data/site";
import {
  Breadcrumbs,
  ConversionBand,
  JsonLd,
  SeoDataTable,
} from "@/components/seo/seo-primitives";
import { FaqAccordion } from "@/components/marketing/faq-accordion";
import { SectionHead } from "@/components/marketing/reveal";
import {
  ArrowChip,
  BODY,
  EYEBROW,
  FOCUS,
  H1_DISPLAY,
  H2,
  H3,
  LEAD,
  PLATE,
  PRIMARY,
  RAISED,
  SECONDARY,
  SITE_COLUMN,
} from "@/components/app/ui";

const PATH = "/alternatives";

export const metadata: Metadata = buildSeoMetadata({
  path: PATH,
  title: "PDF Accessibility Remediation Software Compared (2026)",
  description:
    "Honest side-by-side comparisons of PDFtoUA vs. DocAccessible, Accessibility On Demand (AoD), PDFxt, CivicPlus DocAccess, Equidox, CommonLook, Acrobat Pro, and agencies.",
  keywords: [
    "pdf accessibility software comparison",
    "best pdf remediation software 2026",
    "docaccessible vs accessibility on demand vs pdfxt",
    "pdf remediation alternatives",
    "affordable pdf accessibility tools",
  ],
});

const HUB_FAQS = [
  {
    q: "What is the best PDF accessibility remediation software for small teams and public departments?",
    a: "For everyday syllabi, agendas, policies, scanned chapters, and standard forms, PDFtoUA offers the fastest self-serve path: your first document (up to 5 pages) is free, non-expiring packs run $24 to $899 (all under $1,000 P-card limits), plus an Agency $49/month plan — with all 87 automated PDF/UA-1 checks passed and matching WCAG 2.1 AA HTML. For glossy print brochures or statutory locked-geometry court/tax forms, pair it with an in-place tool (Equidox or CommonLook) or a specialist manual agency.",
  },
  {
    q: "Which PDF accessibility tools run on Mac and Chromebook without Windows Adobe Acrobat?",
    a: "PDFtoUA, DocAccessible, Equidox, and DocAccess run in web browsers across macOS, Windows, and Chromebook. CommonLook PDF and PAC 2026 require Windows desktop setups, while Adobe Acrobat Pro requires desktop licensing on macOS or Windows.",
  },
  {
    q: "Why do organizations combine automated remediation with manual vendors?",
    a: "Roughly 85% of public websites and LMS backlogs consist of standard text documents, agendas, syllabi, and scans where paying $10–$25/page to a manual agency wastes budget. Handling that 85% at $0.18–$0.40/page in PDFtoUA reserves your specialist budget for the remaining 10–15% graphic posters, dense maps, and statutory forms.",
  },
  {
    q: "Are website PDF overlay viewers like DocAccess the same as fixing the PDF file?",
    a: "No. Hosted viewers intercept links on your website via JavaScript to display a remote accessible transcript while leaving the underlying PDF file unfixed—and accessibility stops if you cancel the annual contract. Remediating the file with PDFtoUA gives you permanent owned PDF/UA-1 and WCAG 2.1 AA HTML files.",
  },
  {
    q: "Can Google Docs add-ons like GrackleDocs remediate PDFs we already have?",
    a: "No. Grackle Workspace add-ons check and export native Google Docs, Slides, and Sheets before export. To remediate legacy, external, Canva, PowerPoint, or scanned PDFs where you lack a clean Google Doc source, use a direct PDF remediation tool.",
  },
];

export default function AlternativesHubPage() {
  const breadcrumbs = [
    { name: "Home", path: "/" },
    { name: "Alternatives & Comparisons", path: PATH },
  ];

  return (
    <div className="flex flex-col gap-16 pb-12 pt-8 sm:gap-24 sm:pt-12">
      <JsonLd data={buildBreadcrumbSchema(breadcrumbs)} />
      <JsonLd data={buildFaqSchema(HUB_FAQS)} />

      {/* Hero */}
      <section className={SITE_COLUMN}>
        <Breadcrumbs items={breadcrumbs} />
        <div className="mt-8 max-w-[48rem]">
          <p className={EYEBROW}>Software comparisons · {SEO_UPDATED_LABEL}</p>
          <h1 className={`mt-3.5 ${H1_DISPLAY}`}>
            PDF accessibility tools compared.
            <span className="text-ink-6"> Honest trade-offs, real pricing.</span>
          </h1>
          <p className={`mt-5 max-w-[43rem] ${LEAD}`}>
            Every PDF remediation tool makes a different trade-off between price, speed, layout preservation, and
            vendor lock-in. Compare PDFtoUA against DocAccessible, Accessibility On Demand (AoD), PDFxt, CivicPlus
            DocAccess, Equidox, CommonLook, Adobe Acrobat Pro, GrackleDocs, and manual agencies before committing budget.
          </p>
          <div className="mt-7 flex flex-col gap-2.5 sm:flex-row">
            <Link href={GET_STARTED_HREF} className={PRIMARY}>
              Get started
              <ArrowChip />
            </Link>
            <Link href="/pdf-remediation-cost-calculator" className={SECONDARY}>
              Open cost calculator
            </Link>
          </div>
        </div>
      </section>

      {/* Master 8-tool comparison matrix */}
      <section aria-labelledby="master-matrix-h" className={SITE_COLUMN}>
        <h2 id="master-matrix-h" className={H2}>
          2026 PDF remediation master comparison matrix
        </h2>
        <p className={`mt-2.5 max-w-[44rem] ${BODY}`}>
          Side-by-side overview across self-serve rebuild tools, enterprise tagging suites, desktop editors, hosted
          viewers, authoring plugins, and manual remediation firms.
        </p>
        <SeoDataTable
          table={{
            caption: `Comparing ${MASTER_COMPARISON_TABLE.length} approaches to PDF accessibility remediation in 2026`,
            headers: ["Tool / Service", "Pricing model", "Workflow", "OS / Setup", "Outputs", "Best fit"],
            rows: MASTER_COMPARISON_TABLE.map((row) => [
              row.name,
              row.pricingModel,
              row.workflow,
              row.osRequirement,
              row.outputs,
              row.bestFor,
            ]),
          }}
        />
      </section>

      {/* Individual deep comparison cards */}
      <section aria-labelledby="deep-comparisons-h" className={SITE_COLUMN}>
        <h2 id="deep-comparisons-h" className={H2}>
          Detailed head-to-head comparisons
        </h2>
        <p className={`mt-2.5 max-w-[42rem] ${BODY}`}>
          Pick a specific tool below for full feature tables, workload budget scenarios, and honest guidance on when to
          choose each platform.
        </p>

        <div className={`${PLATE} mt-6 p-1.5 sm:p-2`}>
          <ul className="grid gap-1.5 sm:grid-cols-2 sm:gap-2 lg:grid-cols-3">
            {ALTERNATIVE_LIST.map((alt) => (
              <li key={alt.slug}>
                <Link
                  href={alt.path}
                  className={`${RAISED} group flex h-full flex-col p-5 transition-colors hover:bg-surface-2 sm:p-6 ${FOCUS}`}
                >
                  <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-ink-6">
                    {alt.competitorCategory}
                  </p>
                  <h3 className={`mt-2 ${H3}`}>PDFtoUA vs. {alt.competitorName}</h3>
                  <p className="mt-2.5 flex-1 text-[14px] leading-[1.55] text-ink-5">{alt.metaDescription}</p>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-[13.5px] font-medium text-primary-text">
                    Read comparison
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

      <ConversionBand
        spec={{
          eyebrow: "Test on your own PDF first",
          heading: "Skip the sales demo — convert 1 real file free.",
          headingAside: "First document (up to 5 pages) free.",
          body: "Sign up in seconds (no credit card), convert 1 complete document up to 5 pages free, and inspect Review Studio, rebuilt PDF/UA-1, WCAG HTML, and Canvas output.",
          primaryLabel: "Try 1 document free",
          secondaryHref: "/examples",
          secondaryLabel: "Inspect before & after files",
        }}
      />

      {/* FAQs */}
      <section aria-labelledby="alt-hub-faq-title" className={SITE_COLUMN}>
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-5">
            <SectionHead
              id="alt-hub-faq"
              align="left"
              title={["Buying questions,", "answered."]}
              lead="How to choose the right remediation stack without overpaying."
            />
          </div>
          <div className="lg:col-span-7">
            <FaqAccordion items={HUB_FAQS} idPrefix="alt-hub-faq" />
          </div>
        </div>
      </section>
    </div>
  );
}
