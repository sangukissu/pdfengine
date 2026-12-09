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
  title: "ADA Title II & HHS 504 PDF Backlog Cost Calculator (2026)",
  description:
    "Model your ADA Title II (2027/2028) or HHS Section 504 PDF remediation backlog across manual agencies ($5–$25/p), Adobe Acrobat labor, CivicPlus DocAccess, and PDFtoUA ($0.18–$0.40/p).",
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
    q: "How much does PDF accessibility remediation cost per page in 2026?",
    a: "Outsourced human remediation agencies typically charge $5 to $8 per page for simple digital text documents, $10 to $25+ per page for scanned PDFs or complex tables, and $40 to $150+ per page for interactive fillable PDF forms. PDFtoUA gives every new account 1 complete document free (up to 5 pages), followed by non-expiring packs from $0.40 down to $0.18/page — or $49/month (200 rolling pages/mo) for agencies.",
  },
  {
    q: "Why is manual remediation in Adobe Acrobat Pro so expensive when we already own the license?",
    a: "Software license cost is small (~$240/year), but staff labor dominates total cost of ownership. Manually tagging and checking a single 20-page scanned or table-heavy PDF in Acrobat typically takes 2 to 6 hours — costing $90 to $270 in staff salary while still frequently failing strict PAC 2026 rules.",
  },
  {
    q: "What are the federal ADA Title II and HHS Section 504 PDF deadlines?",
    a: "DOJ ADA Title II web and document deadlines are April 26, 2027 for public entities serving 50,000+ residents (including public universities) and April 26, 2028 for small towns under 50,000 and special districts. HHS Section 504 healthcare clinic deadlines are May 11, 2027 (15+ employees) and May 10, 2028 (under 15 employees). Colorado's HB 21-1110 is already active today.",
  },
  {
    q: "Why does PDFtoUA cap its largest self-serve pack at $899?",
    a: "Standard university, school district, and municipal P-card single-transaction caps commonly sit at $1,000. Pricing our Department pack at $899 for 5,000 pages ($0.18/page) lets cardholders swipe without slow RFP or purchase-order approvals — while custom invoices and POs remain available above 5,000 pages.",
  },
  {
    q: "Does PDFtoUA charge extra for scanned PDFs, complex tables, or fillable forms?",
    a: "No. Every page is strictly 1 page = 1 credit whether it is digital text, a crooked scan, a multi-page budget table, or a blank fillable intake form — and every job includes rebuilt PDF/UA-1, WCAG 2.1 AA HTML, Canvas HTML, and Review Studio.",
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
            Select your organization type and page count to see your exact federal deadline, compare manual agency
            quotes ($5–$45/page), in-house Acrobat labor, and $3,000+/yr hosted overlays against PDFtoUA packs that fit
            under $1,000 P-card caps.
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
            Across small towns, higher education, web agencies, and clinics in late 2026, PDF remediation options break
            down into five clear pricing tiers. Use this table to justify P-card or budget requests cleanly.
          </p>
        </div>

        <SeoDataTable
          table={{
            caption: `Published & typical 2026 PDF remediation pricing tiers (updated ${SEO_LAST_UPDATED})`,
            headers: ["Remediation method", "Typical cost", "Turnaround", "Outputs & trade-offs"],
            rows: [
              [
                "PDFtoUA (self-serve semantic rebuild)",
                "1st doc free (<=5p); packs $24–$899 ($0.40–$0.18/p) or $49/mo Agency",
                "~1 min rebuild + 2-min Studio check",
                "Passes all 87 automated PDF/UA-1 checks + WCAG 2.1 AA HTML + Canvas HTML + Web Form. Reflowed layout.",
              ],
              [
                "DocAccessible (reflow SaaS)",
                "$29/mo (50 docs) to $49/mo (200 docs); 3 free docs/mo",
                "Minutes",
                "Per-document monthly subscription with hosted HTML view; less suited to standalone owned Canvas/form editing.",
              ],
              [
                "CivicPlus DocAccess (overlay viewer)",
                "$3,000/yr + $500 setup (small district) up to $32,650/yr",
                "Script embed",
                "Hosted HTML overlay leaves original broken PDF live; stops working when subscription lapses.",
              ],
              [
                "In-house Adobe Acrobat Pro",
                "~$240/yr seat + 8–25 min/page staff salary",
                "1–6 hours per 20-page file",
                "Hidden labor cost ($90–$270+ per 20p file); Acrobat checker misses strict PAC 2026 rules.",
              ],
              [
                "Manual remediation agencies (Allyant, etc.)",
                "$5–$25+/page; $40–$150+/page for forms",
                "3–10 business days",
                "Required for glossy branded brochures, dense maps & legally locked court/tax forms.",
              ],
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
          title={["Every pack, transparent.", "Under $1,000 P-card limits."]}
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
          { href: "/alternatives/docaccessible", label: "PDFtoUA vs. DocAccessible vs. Acrobat", note: "Honest 2026 comparison of self-serve tools" },
          { href: "/guides/ada-title-ii-april-2027-checklist", label: "ADA Title II 2027/2028 checklist", note: "Shrink your backlog before spending" },
          { href: "/guides/hhs-section-504-healthcare-clinic-pdfs", label: "HHS Section 504 clinic PDF guide", note: "May 2027/2028 rules for blank intake forms" },
          { href: "/trust", label: "Trust, privacy & VPAT 2.5Rev", note: "Encryption, 14-day auto-delete & subprocessors" },
        ]}
      />
    </div>
  );
}
