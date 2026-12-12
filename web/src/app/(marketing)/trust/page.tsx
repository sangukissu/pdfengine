import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheckIcon, WarningIcon } from "@/components/icons";
import { GET_STARTED_HREF, SITE_NAME, SUPPORT_EMAIL } from "@/data/site";
import { SEO_UPDATED_LABEL } from "@/data/seo/types";
import { buildSeoMetadata } from "@/lib/seo/metadata";
import { buildBreadcrumbSchema, buildFaqSchema } from "@/lib/seo/schema";
import { Breadcrumbs, JsonLd, SeoDataTable } from "@/components/seo/seo-primitives";
import { FaqAccordion } from "@/components/marketing/faq-accordion";
import {
  ArrowChip,
  BODY,
  EYEBROW,
  H1_DISPLAY,
  H2,
  H3,
  INLINE_LINK,
  LEAD,
  PLATE,
  PRIMARY,
  RAISED,
  SECONDARY,
  SITE_COLUMN,
} from "@/components/app/ui";

const PATH = "/trust";

export const metadata: Metadata = buildSeoMetadata({
  path: PATH,
  title: "Trust, Privacy, Security & Subprocessors",
  description:
    "Plain-English security and privacy guarantees for PDFtoUA: TLS 1.3 & encrypted R2 storage, zero AI model training, 14-day auto-deletion + instant Delete My Files Now, exact subprocessors, and FERPA/HIPAA boundaries.",
});

const PILLARS = [
  {
    title: "1. Encrypted in transit & at rest",
    paragraphs: [
      "Every connection to PDFtoUA.com is encrypted in transit over TLS 1.3 via Cloudflare's edge network. Your initial quick accessibility check runs 100% locally on your own device — nothing leaves your browser until you start a fix.",
      "When you run a job, uploaded PDFs, cropped figures, and rebuilt outputs are stored in a private Cloudflare R2 bucket encrypted at rest (AES-256). Access between the web worker and our isolated PDF engine uses short-lived, HMAC-signed per-document tokens with strict document-ID prefix isolation.",
    ],
  },
  {
    title: "2. Zero AI model training on your files",
    paragraphs: [
      "Document extraction and OCR run through Google's paid Gemini API tier. Under Google's Paid Services Terms, neither your uploaded pages nor our rebuilt outputs are used to train or improve Google's AI models.",
      "To be fully transparent: like standard paid cloud APIs, Google retains minimal transient logs briefly solely for abuse monitoring under its paid API terms (PDFtoUA does not use a Vertex AI Enterprise ZDR enclave). Do not upload regulated private records.",
    ],
  },
  {
    title: "3. Automatic 14-day deletion + instant manual purge",
    paragraphs: [
      "We keep uploaded PDFs and rebuilt outputs for 14 days so you have time to finish alt-text edits in Review Studio and re-download files without rushing over a weekend. After 14 days, an automated hourly purge deletes every R2 file and document record.",
      "Need your file gone immediately after downloading? Click 'Delete my files now' inside Review Studio or your Documents list to permanently purge the source PDF, cropped images, AST, and all rebuilt outputs from R2 and our database on the spot.",
    ],
  },
  {
    title: "4. Accessibility conformance (VPAT 2.5Rev ACR)",
    paragraphs: [
      "An accessibility platform should be accessible itself. We maintain a self-completed VPAT 2.5Rev (WCAG 2.1 Level A & AA) Accessibility Conformance Report documenting keyboard navigation, focus states, screen-reader landmarks, and contrast across PDFtoUA.com and Review Studio.",
      "Inspect our full live report online anytime — no sales call or NDA required — or email support@pdftoua.com if your school or municipality needs a signed procurement packet.",
    ],
  },
] as const;

const SUBPROCESSORS_TABLE = {
  caption: "Active PDFtoUA infrastructure & processing subprocessors (exact production stack)",
  headers: ["Subprocessor", "Role in PDFtoUA", "Data handled", "Key safeguard"],
  rows: [
    [
      "Cloudflare, Inc.",
      "Web Workers, D1 SQLite database, private R2 storage & isolated PDF engine containers",
      "Account metadata, uploaded PDFs & generated outputs (up to 14 days or until deleted)",
      "TLS 1.3 in transit, AES-256 at rest, private bucket with HMAC-signed tokens",
    ],
    [
      "Google LLC (Gemini Paid API)",
      "Document structure extraction, Vision OCR & draft image descriptions",
      "Rendered page images and extracted text during active remediation jobs only",
      "Paid-tier API terms: zero AI model training on customer inputs or outputs",
    ],
    [
      "Dodo Payments",
      "Merchant of Record (card checkout, global sales tax/VAT, itemized receipts & subscriptions)",
      "Billing email, billing address & payment details (never touches PDF files)",
      "PCI-compliant MoR checkout; self-serve Customer Portal for receipts & cancellations",
    ],
    [
      "Resend, Inc.",
      "Transactional email delivery",
      "6-digit sign-in codes, purchase receipts & invoice requests (never touches PDF files)",
      "Transactional-only delivery with TLS transport",
    ],
    [
      "Google / GitHub OAuth (Optional)",
      "Optional social sign-in (only when chosen instead of email code)",
      "Basic profile email & name for account sign-in",
      "Standard OAuth 2.0; never used unless you click Sign in with Google/GitHub",
    ],
    [
      "Open Analytics",
      "Aggregate website traffic & conversion analytics",
      "Page URLs, referrers & basic browser telemetry (never touches uploaded PDFs or file contents)",
      "Zero third-party ad networks or ad-pixel resale; write-only public ingest key",
    ],
  ],
};

const TRUST_FAQS: { q: string; a: string }[] = [
  {
    q: "Does PDFtoUA sign a HIPAA Business Associate Agreement (BAA)?",
    a: "No. PDFtoUA is built strictly for public-facing documents, instructional materials, and blank clinic forms or patient care guides that contain zero Protected Health Information (PHI). Never upload completed patient intake forms, medical records, or personally identifiable health data.",
  },
  {
    q: "Can schools upload student grades, IEPs, or transcripts (FERPA)?",
    a: "No. Use PDFtoUA for public syllabi, course readings, handouts, policies, handbooks, and blank forms. Do not upload private student education records protected under FERPA (such as grade rosters, IEPs, student IDs, or transcripts).",
  },
  {
    q: "Does PDFtoUA have a SOC 2 Type II audit or HECVAT?",
    a: "We are a focused self-serve tool for standard business, website, course, and blank-form PDFs and do not carry a SOC 2 Type II audit. If your campus or city requires enterprise vendor security audits or SOC 2 for central IT procurement, we tell you upfront so you do not lose weeks in review. Everything needed for standard low-risk documents is published right here.",
  },
  {
    q: "What happens immediately when I click 'Delete my files now'?",
    a: "Clicking 'Delete my files now' (with confirmation) immediately deletes the uploaded source PDF, cropped figure images, document JSON, and every rebuilt output (PDF/UA-1, HTML, Canvas snippet, web form, ZIP) from Cloudflare R2 storage and removes the document row from our D1 database. Usage/billing records keep only non-content metadata.",
  },
  {
    q: "Does passing automated PDF/UA-1 checks equal 100% automated ADA/WCAG compliance?",
    a: "No — and any vendor promising 100% automated compliance is misleading you. Matterhorn Protocol 1.1 defines 87 machine-checkable failure conditions and 47 checks requiring human judgment. PDFtoUA passes all 87 automated checks and gives you side-by-side Review Studio to verify reading order, tables, and alt text in about 2 minutes.",
  },
];

export default function TrustPage() {
  const breadcrumbs = [
    { name: "Home", path: "/" },
    { name: "Trust & Privacy", path: PATH },
  ];

  return (
    <div className="flex flex-col gap-16 pb-12 pt-8 sm:gap-20 sm:pt-12">
      <JsonLd data={buildBreadcrumbSchema(breadcrumbs)} />
      <JsonLd data={buildFaqSchema(TRUST_FAQS)} />

      <section className={SITE_COLUMN}>
        <Breadcrumbs items={breadcrumbs} />
        <div className="mt-8 max-w-[48rem]">
          <p className={EYEBROW}>Trust &amp; Privacy · {SEO_UPDATED_LABEL}</p>
          <h1 className={`mt-3.5 ${H1_DISPLAY}`}>
            Plain-English security, privacy, and compliance boundaries.
          </h1>
          <p className={`mt-5 max-w-[44rem] ${LEAD}`}>
            Built for self-serve web agencies, small towns, college instructors, and clinics —{" "}
            <span className="text-ink">your uploaded PDFs stay private</span>, with exact encryption, 14-day deletion,
            subprocessor, and regulated-data boundaries published openly on one page.
          </p>
        </div>

        {/* Bold FERPA / HIPAA / PHI scope boundary */}
        <div
          role="note"
          aria-label="Acceptable document scope: FERPA and HIPAA boundary"
          className="mt-8 flex items-start gap-3.5 rounded-2xl border border-warn/40 bg-surface-2 p-5 sm:p-6"
        >
          <WarningIcon size={20} className="mt-0.5 size-5 shrink-0 text-warn" />
          <div className="min-w-0 flex-1">
            <h2 className="text-[16px] font-medium tracking-[-0.015em] text-ink">
              Your files stay private — never upload HIPAA/PHI, FERPA, or SSNs
            </h2>
            <p className="mt-1.5 text-[14.5px] leading-[1.6] text-ink-4">
              Uploaded files are private to your account (deleted after 14 days or immediately on request) and work
              great for website PDFs, internal handbooks, course syllabi, readings, town agendas, policies, and{" "}
              <strong className="font-medium text-ink">blank</strong> clinic intake forms or care guides.{" "}
              <strong className="font-medium text-ink">
                Do not upload sensitive personal records — no patient health info (HIPAA/PHI), private student records
                (FERPA), Social Security numbers, or confidential legal filings.
              </strong>{" "}
              We do not execute HIPAA Business Associate Agreements (BAAs). See our full{" "}
              <Link href="/terms" className={INLINE_LINK}>
                Terms of Service
              </Link>{" "}
              and{" "}
              <Link href="/privacy#dpa" className={INLINE_LINK}>
                Privacy Policy &amp; click-through DPA
              </Link>
              .
            </p>
          </div>
        </div>

        {/* 4 Core Trust Pillars */}
        <div className={`${PLATE} mt-8 grid gap-1.5 p-1.5 sm:grid-cols-2 sm:gap-2 sm:p-2`}>
          {PILLARS.map((pillar) => (
            <article key={pillar.title} className={`${RAISED} flex flex-col p-5 sm:p-6`}>
              <h2 className={H3}>{pillar.title}</h2>
              {pillar.paragraphs.map((p) => (
                <p key={p} className={`mt-2.5 ${BODY}`}>
                  {p}
                </p>
              ))}
              {pillar.title.includes("VPAT") && (
                <div className="mt-5 flex flex-wrap gap-2.5 pt-1">
                  <Link href="/vpat" className={SECONDARY}>
                    View VPAT 2.5Rev ACR
                  </Link>
                </div>
              )}
            </article>
          ))}
        </div>
      </section>

      {/* Subprocessor table */}
      <section aria-labelledby="subprocessors-heading" className={SITE_COLUMN}>
        <div className="max-w-[46rem]">
          <h2 id="subprocessors-heading" className={H2}>
            Active subprocessors
          </h2>
          <p className={`mt-3 ${BODY}`}>
            {SITE_NAME} runs on a lean, pure-Cloudflare architecture with zero third-party ad trackers, zero analytics
            pixel resale, and zero separate database brokers. Every active service that handles account or document data
            is listed below.
          </p>
        </div>

        <SeoDataTable table={SUBPROCESSORS_TABLE} />
      </section>

      {/* Honest compliance positioning */}
      <section aria-labelledby="honesty-heading" className={SITE_COLUMN}>
        <div className={`${PLATE} p-1.5 sm:p-2`}>
          <div className={`${RAISED} flex flex-col gap-4 p-5 sm:p-7`}>
            <div className="flex items-center gap-2.5">
              <ShieldCheckIcon size={20} className="size-5 shrink-0 text-primary-text" />
              <h2 id="honesty-heading" className={H2}>
                Why we never promise &ldquo;100% automated compliance&rdquo;
              </h2>
            </div>
            <p className={BODY}>
              The PDF Association&apos;s Matterhorn Protocol 1.1 defines{" "}
              <strong className="font-medium text-ink">136 failure conditions across 31 checkpoints</strong>: 87 can be
              verified automatically by software, 47 require human judgment (such as whether alt text accurately
              explains a chart or whether visual reading order makes sense on a noisy scan), and 2 have no specific test.
            </p>
            <p className={BODY}>
              Every PDFtoUA rebuild passes all{" "}
              <strong className="font-medium text-ink">87 automated PDF/UA-1 checks</strong> before download unlocks,
              and opens straight into <strong className="font-medium text-ink">Review Studio</strong> so you can verify
              reading order, tables, and image descriptions in about 2 minutes before publishing — plus download a clean
              WCAG 2.1 AA web page and Canvas HTML snippet so you can replace broken PDFs altogether.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-2">
              <Link href={GET_STARTED_HREF} className={PRIMARY}>
                Try 1 document free (up to 5 pages)
                <ArrowChip />
              </Link>
              <Link href="/procurement" className={SECONDARY}>
                Invoices, POs &amp; tax-exempt billing
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section aria-labelledby="trust-faq-heading" className={SITE_COLUMN}>
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-5">
            <h2
              id="trust-faq-heading"
              className="text-balance text-[28px] font-medium leading-[1.1] tracking-[-0.035em] text-ink sm:text-[36px]"
            >
              Security &amp; legal questions, <span className="text-ink-6">answered plainly.</span>
            </h2>
            <p className={`mt-4 max-w-[30rem] ${LEAD}`}>
              Need clarification before using a P-card or agency card? Email{" "}
              <a href={`mailto:${SUPPORT_EMAIL}`} className={INLINE_LINK}>
                {SUPPORT_EMAIL}
              </a>
              .
            </p>
          </div>
          <div className="lg:col-span-7">
            <FaqAccordion items={TRUST_FAQS} idPrefix="trust-faq" />
          </div>
        </div>
      </section>
    </div>
  );
}
