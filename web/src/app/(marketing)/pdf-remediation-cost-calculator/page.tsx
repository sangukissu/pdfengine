import type { Metadata } from "next";
import Link from "next/link";
import { buildSeoMetadata } from "@/lib/seo/metadata";
import {
  buildBreadcrumbSchema,
  buildFaqSchema,
  buildSoftwareApplicationSchema,
} from "@/lib/seo/schema";
import { SEO_UPDATED_LABEL } from "@/data/seo/types";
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
  title: "ADA Title II & HHS 504 PDF Backlog Cost Calculator",
  description:
    "Compare PDF remediation costs for your page count, including staff time, manual services, PDFtoUA packs and an optional vendor quote.",
  keywords: [
    "pdf remediation cost",
    "pdf remediation cost per page",
    "ada title ii pdf backlog cost calculator",
    "hhs section 504 pdf remediation cost",
    "how much does pdf remediation cost",
  ],
});

const CALCULATOR_FAQS = [
  {
    q: "How much does PDF accessibility remediation cost per page?",
    a: "Divide your actual purchase by the number of pages you expect to use. Include review labor and taxes. A partly used pack has a higher effective cost per page.",
  },
  {
    q: "How should we budget for staff time if we already own Acrobat?",
    a: "A license covers software. Time a representative repair, including reading order, descriptions, tables and a final test. Multiply that time by the staff rate.",
  },
  {
    q: "What are the federal ADA Title II and HHS Section 504 PDF deadlines?",
    a: "The DOJ web rule uses entity type and population. The HHS Section 504 rule uses recipient status and employee count. Confirm coverage and dates with the responsible agency before planning a deadline.",
  },
  {
    q: "How much does the largest self-serve pack cost?",
    a: "The Department pack provides 5,000 pages for $899 before applicable tax. Check your own transaction limit and approval process before buying.",
  },
  {
    q: "Does PDFtoUA charge extra for scanned PDFs, complex tables, or fillable forms?",
    a: "Each processed page uses one credit. A scan or complex form can require more staff review time even at the same credit rate.",
  },
  {
    q: "Do unused pages expire at the end of our fiscal year or semester?",
    a: "No. All four one-time packs (Starter $24, Pro $89, Office $349, Department $899) stay in your account permanently until used, and unused monthly pages on the $49/month Agency / Team plan also roll over forever.",
  },
];

export default function PdfCostCalculatorPage() {
  const breadcrumbs = [
    { name: "Home", path: "/" },
    { name: "PDF Backlog Cost Calculator", path: PATH },
  ];

  return (
    <div className="flex flex-col gap-16 pb-12 pt-8 sm:gap-24 sm:pt-12">
      <JsonLd data={buildBreadcrumbSchema(breadcrumbs)} />
      <JsonLd
        data={buildSoftwareApplicationSchema({
          name: "PDFtoUA ADA Title II & HHS 504 PDF Backlog Cost Calculator",
          description:
            "Interactive backlog calculator comparing ADA Title II and HHS Section 504 PDF remediation pricing across PDFtoUA, manual agencies, Adobe Acrobat Pro labor, and enterprise annual suites.",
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
            ADA Title II &amp; HHS 504 PDF backlog calculator.
            <span className="text-ink-6"> Model your real cost and deadline.</span>
          </h1>
          <p className={`mt-5 max-w-[44rem] ${LEAD}`}>
            Enter a page count and compare page packs, in-house Acrobat labor and an optional vendor quote.
            Include new versions and repeat work in your estimate.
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
            What to include in your estimate
          </h2>
          <p className={BODY}>Compare the same files and acceptance criteria. Use a current written quote for external work.</p>
        </div>
        <SeoDataTable
          table={{
            caption: "Planning inputs for a PDF project",
            headers: ["Method", "Direct cost", "Additional work"],
            rows: [
              ["PDFtoUA", "A 300-page pack costs $89 before tax", "Check converted content and publish the files."],
              ["In-house repair", "Staff hours multiplied by your hourly rate", "Include training, software licenses and independent review."],
              ["Specialist service", "Use a quote covering your document types", "Confirm correction rounds, turnaround and manual testing."],
            ],
          }}
        />

        <p className="mt-4 text-[13.5px] text-ink-6">
          Comparing specific tools? Read our honest side-by-side reviews of{" "}
          <Link href="/alternatives/docaccessible" className={INLINE_LINK}>
            DocAccessible
          </Link>
          ,{" "}
          <Link href="/alternatives/docaccess" className={INLINE_LINK}>
            CivicPlus DocAccess
          </Link>
          ,{" "}
          <Link href="/alternatives/adobe-acrobat-accessibility" className={INLINE_LINK}>
            Adobe Acrobat Pro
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
          title={["Every pack, transparent.", "Prices before applicable taxes."]}
          lead="Try 1 complete document free (up to 5 pages), then buy non-expiring packs or our $49/month Agency plan."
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
                lead="How small towns, colleges, agencies, and clinics model ADA Title II and HHS Section 504 PDF budgets."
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
          { href: "/alternatives/docaccessible", label: "Compare DocAccessible and PDFtoUA", note: "Check file formats and billing units" },
          { href: "/guides/ada-title-ii-april-2027-checklist", label: "ADA Title II 2027/2028 checklist", note: "Shrink your backlog before spending" },
          { href: "/guides/hhs-section-504-healthcare-clinic-pdfs", label: "HHS Section 504 clinic PDF guide", note: "May 2027/2028 rules for blank intake forms" },
          { href: "/trust", label: "Trust, privacy & VPAT 2.5Rev", note: "Encryption, 14-day auto-delete & subprocessors" },
        ]}
      />
    </div>
  );
}
