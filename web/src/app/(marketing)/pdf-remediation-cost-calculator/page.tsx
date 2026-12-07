import type { Metadata } from "next";
import Link from "next/link";
import { buildSeoMetadata } from "@/lib/seo/metadata";
import {
  buildBreadcrumbSchema,
  buildFaqSchema,
  buildSoftwareApplicationSchema,
} from "@/lib/seo/schema";
import { SEO_LAST_UPDATED, SEO_UPDATED_LABEL } from "@/data/seo/types";
import { PdfCostCalculator } from "@/components/seo/cost-calculator";
import {
  Breadcrumbs,
  JsonLd,
  RelatedResourcesGrid,
  SeoDataTable,
} from "@/components/seo/seo-primitives";
import { FaqAccordion } from "@/components/marketing/faq-accordion";
import { SectionHead } from "@/components/marketing/reveal";
import { PricingGrid } from "@/components/pricing-grid";
import {
  BODY,
  EYEBROW,
  H1_DISPLAY,
  H2,
  INLINE_LINK,
  LEAD,
  SITE_COLUMN,
} from "@/components/app/ui";

const PATH = "/pdf-remediation-cost-calculator";

export const metadata: Metadata = buildSeoMetadata({
  path: PATH,
  title: "PDF Remediation Cost Calculator (2026 Pricing Benchmarks)",
  description:
    "Calculate what PDF accessibility remediation costs per page across manual agencies ($5–$25/p), Adobe Acrobat Pro staff hours, enterprise software, and PDFtoUA ($0.20–$0.50/p).",
  keywords: [
    "pdf remediation cost",
    "pdf remediation cost per page",
    "pdf accessibility cost calculator",
    "ada pdf compliance cost",
    "how much does pdf remediation cost",
  ],
});

const CALCULATOR_FAQS = [
  {
    q: "How much does PDF accessibility remediation cost per page in 2026?",
    a: "Outsourced human remediation agencies typically charge $3 to $10 per page for simple digital text documents, $10 to $25+ per page for scanned PDFs, complex data tables, or STEM math, and $50 to $150+ per page for interactive fillable PDF forms. Automated semantic remediation in PDFtoUA is a flat $0.50 per page ($3 minimum), dropping to $0.20–$0.40 per page with non-expiring packs.",
  },
  {
    q: "Why is manual remediation in Adobe Acrobat Pro so expensive when we already own the license?",
    a: "Software license cost is tiny (~$20/month), but labor dominates total cost of ownership. Repairing a single 20-page scanned or table-heavy PDF manually in Acrobat's Tags panel typically takes 2 to 6 hours—costing $90 to $270 in staff salary while still frequently failing strict PAC 2024 rules.",
  },
  {
    q: "How much should a city or university budget for ADA Title II PDF remediation?",
    a: "First prune obsolete files (usually 30–40% of a legacy website) and separate genuinely exempt historical archives. For the remaining active backlog of 1,500 to 6,000+ pages, an 85/15 hybrid approach—using PDFtoUA ($349 to $1,200 per pack, or custom quotes for larger backlogs) for standard documents, scans, agendas, and syllabi while outsourcing only the 5–10% glossy brochures or statutory forms—typically cuts total Title II remediation cost by 85–95%.",
  },
  {
    q: "Why does PDFtoUA cap its largest self-serve pack at $1,200?",
    a: "Most U.S. universities, school districts, libraries, and cities allow instant departmental purchasing card (P-card) spend under $2,000–$5,000 without formal RFP procurement. Pricing 6,000 pages at $1,200 ($0.20/page) lets departments buy a full year's volume on a card right away—and custom invoices/POs are available on our procurement page for larger backlogs.",
  },
  {
    q: "Does PDFtoUA charge extra for scanned PDFs, complex tables, math equations, or forms?",
    a: "No. Every page costs the exact same flat price whether it is plain digital text, a crooked 1970s photocopy, a calculus exam, or a fillable intake form.",
  },
  {
    q: "Do unused pages expire at the end of our fiscal year or semester?",
    a: "No. All purchased pages—whether bought per document or in a 60- to 6,000-page pack—stay in your account permanently until used, with zero monthly or annual subscription.",
  },
  {
    q: "What if we need to remediate more than 6,000 pages?",
    a: "You can either buy additional 6,000-page packs as needed or request a custom institutional quote and purchase order directly on our procurement page.",
  },
];

export default function PdfCostCalculatorPage() {
  const breadcrumbs = [
    { name: "Home", path: "/" },
    { name: "PDF Remediation Cost Calculator", path: PATH },
  ];

  return (
    <div className="flex flex-col gap-16 pb-12 pt-8 sm:gap-24 sm:pt-12">
      <JsonLd data={buildBreadcrumbSchema(breadcrumbs)} />
      <JsonLd
        data={buildSoftwareApplicationSchema({
          name: "PDFtoUA Remediation Cost Calculator",
          description:
            "Interactive calculator comparing PDF accessibility remediation pricing across PDFtoUA, manual remediation agencies, Adobe Acrobat Pro labor, and enterprise software.",
          path: PATH,
        })}
      />
      <JsonLd data={buildFaqSchema(CALCULATOR_FAQS)} />

      {/* Hero + Calculator */}
      <section className={SITE_COLUMN}>
        <Breadcrumbs items={breadcrumbs} />
        <div className="mt-8 max-w-[48rem]">
          <p className={EYEBROW}>Free budgeting tool · {SEO_UPDATED_LABEL}</p>
          <h1 className={`mt-3.5 ${H1_DISPLAY}`}>
            PDF remediation cost calculator.
            <span className="text-ink-6"> Model your real backlog budget.</span>
          </h1>
          <p className={`mt-5 max-w-[43rem] ${LEAD}`}>
            Enter your page count, document complexity, and staff hourly rate to compare outsourced manual agencies
            ($5–$45/page), in-house Adobe Acrobat labor, enterprise annual suites, and PDFtoUA&apos;s exact pay-per-doc
            or optimal non-expiring pack.
          </p>
        </div>

        <div className="mt-10">
          <PdfCostCalculator />
        </div>
      </section>

      {/* 2026 Market Benchmark Table */}
      <section aria-labelledby="benchmarks-heading" className={SITE_COLUMN}>
        <div className="max-w-[46rem]">
          <h2 id="benchmarks-heading" className={H2}>
            2026 PDF accessibility remediation market pricing benchmarks
          </h2>
          <p className={`mt-3 ${BODY}`}>
            Across higher education, local government, and agency procurement quotes in late 2026, PDF remediation
            options break down into four distinct cost tiers. Use this table to justify budget requests to finance
            committees or purchasing officers.
          </p>
        </div>

        <SeoDataTable
          table={{
            caption: `Published & typical 2026 PDF remediation pricing tiers (updated ${SEO_LAST_UPDATED})`,
            headers: ["Remediation method", "Typical cost", "Turnaround", "Outputs & trade-offs"],
            rows: [
              [
                "PDFtoUA (self-serve semantic rebuild)",
                "$0.50/page ($3 min) or $0.20–$0.40/p packs",
                "~1 min rebuild + quick Studio review",
                "Zero-error PDF/UA-1 + WCAG 2.1 AA HTML + Canvas HTML + Web Form. Reflowed layout.",
              ],
              [
                "Monthly AI PDF SaaS tools",
                "$30–$100+/mo use-it-or-lose-it plans ($0.40–$0.50/p)",
                "Minutes",
                "Recurring monthly subscription; unused pages often expire each billing cycle.",
              ],
              [
                "Enterprise tagging suites (Equidox / CommonLook)",
                "$2,500 – $15,000+ / year + training",
                "15–60 min/file staff work",
                "Preserves pixel-locked visual layout; requires annual contract and staff training.",
              ],
              [
                "In-house Adobe Acrobat Pro",
                "~$240/yr seat + 8–25 min/page staff salary",
                "1–6 hours per 20-page file",
                "Hidden labor cost ($90–$270+ per 20p file); Acrobat checker misses strict PAC rules.",
              ],
              [
                "Manual remediation agencies (Allyant, AbleDocs, etc.)",
                "$3–$25+/page; $50–$150+/page for forms",
                "3–10 business days",
                "Best for glossy print brochures, dense maps & statutory locked-geometry filings.",
              ],
            ],
          }}
        />

        <p className="mt-4 text-[13.5px] text-ink-6">
          Comparing specific vendors? Read our side-by-side reviews of{" "}
          <Link href="/alternatives/equidox" className={INLINE_LINK}>
            Equidox
          </Link>
          ,{" "}
          <Link href="/alternatives/commonlook" className={INLINE_LINK}>
            CommonLook
          </Link>
          ,{" "}
          <Link href="/alternatives/docaccess" className={INLINE_LINK}>
            DocAccess
          </Link>
          , and{" "}
          <Link href="/alternatives/allyant-remediation-services" className={INLINE_LINK}>
            manual agencies
          </Link>
          .
        </p>
      </section>

      {/* Full Pricing Ladder */}
      <section aria-labelledby="calc-pricing-title" className={SITE_COLUMN}>
        <SectionHead
          id="calc-pricing"
          title={["Every pack, transparent.", "Fits a department P-card."]}
          lead="Buy for one document at $0.50 a page, or lock in non-expiring packs for your department."
        />
        <div className="mt-10 sm:mt-12">
          <PricingGrid full />
        </div>
      </section>

      {/* FAQs */}
      <section aria-labelledby="calc-faq-title" className={SITE_COLUMN}>
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-5">
            <div className="lg:sticky lg:top-24">
              <SectionHead
                id="calc-faq"
                align="left"
                title={["Budgeting questions,", "answered."]}
                lead="How institutions estimate ADA Title II and Section 508 remediation costs."
              />
            </div>
          </div>
          <div className="lg:col-span-7">
            <FaqAccordion items={CALCULATOR_FAQS} idPrefix="calc-faq" />
          </div>
        </div>
      </section>

      <RelatedResourcesGrid
        links={[
          { href: "/alternatives", label: "All 7 remediation tools compared", note: "Full software & agency matrix" },
          { href: "/guides/ada-title-ii-april-2027-checklist", label: "ADA Title II 2027 triage checklist", note: "Shrink your backlog before spending" },
          { href: "/procurement", label: "Invoices, POs & W-9 forms", note: "Public-sector & university buying guide" },
          { href: "/free-pdf-accessibility-checker", label: "Audit a PDF before paying", note: "First full ISO 14289-1 audit included free" },
        ]}
      />
    </div>
  );
}
