import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheckIcon } from "@/components/icons";
import { SITE_NAME, SITE_URL, SUPPORT_EMAIL } from "@/data/site";
import { SEO_UPDATED_LABEL } from "@/data/seo/types";
import { buildSeoMetadata } from "@/lib/seo/metadata";
import { buildBreadcrumbSchema } from "@/lib/seo/schema";
import { Breadcrumbs, JsonLd, SeoDataTable } from "@/components/seo/seo-primitives";
import {
  BODY,
  EYEBROW,
  H1_DISPLAY,
  H2,
  INLINE_LINK,
  LEAD,
  PLATE,
  RAISED,
  SITE_COLUMN,
} from "@/components/app/ui";

const PATH = "/privacy";

export const metadata: Metadata = buildSeoMetadata({
  path: PATH,
  title: "Privacy Policy & Data Processing Terms (DPA)",
  description:
    "How PDFtoUA.com handles account details, uploaded public PDFs, 14-day automatic deletion, instant purge, zero AI model training, subprocessors, and click-through DPA terms.",
  keywords: [
    "pdftoua privacy policy",
    "pdf accessibility data processing addendum",
    "pdf remediation data retention",
  ],
});

const RETENTION_TABLE = {
  caption: "Exact data retention schedule across PDFtoUA.com",
  headers: ["Data category", "Where stored", "Retention window", "User deletion control"],
  rows: [
    [
      "Browser pre-check file bytes",
      "Your device only (never uploaded)",
      "Cleared when you leave /fix or clear the file",
      "Never leaves your browser",
    ],
    [
      "Uploaded PDFs, cropped figures, AST JSON & outputs",
      "Private Cloudflare R2 bucket + D1 metadata row",
      "Automatically deleted 14 days after creation",
      "Instant purge via \"Delete my files now\" in Studio or Dashboard",
    ],
    [
      "Abandoned uploads (never started)",
      "Private Cloudflare R2 + D1",
      "Automatically deleted after 1 hour",
      "Automatic cron purge",
    ],
    [
      "Account email, credit ledger & free-trial record",
      "Cloudflare D1 database",
      "While account is active + required accounting/anti-abuse retention",
      `Email ${SUPPORT_EMAIL} to request account closure/deletion`,
    ],
    [
      "Payment card & tax invoice details",
      "Dodo Payments (Merchant of Record)",
      "Per Dodo Payments legal & tax retention obligations",
      "Self-serve Billing Portal on /credits or Dodo support",
    ],
  ],
};

const SUBPROCESSOR_TABLE = {
  caption: "Authorized subprocessors for PDFtoUA.com",
  headers: ["Subprocessor", "Service & role", "Data categories", "Key privacy safeguard"],
  rows: [
    [
      "Cloudflare, Inc.",
      "Workers compute, D1 SQLite database, private R2 storage & isolated PDF engine containers",
      "Account records, uploaded PDFs & generated outputs (up to 14 days)",
      "TLS 1.3 in transit, AES-256 at rest, HMAC-signed short-lived access tokens",
    ],
    [
      "Google LLC (Gemini Paid API)",
      "Document structure extraction, Vision OCR & draft image descriptions",
      "Rendered page images and extracted text during active remediation jobs only",
      "Paid API terms: zero AI model training on customer inputs or outputs",
    ],
    [
      "Dodo Payments",
      "Merchant of Record (payments, sales tax/VAT, receipts & subscriptions)",
      "Billing email, billing address & payment credentials (never receives PDFs)",
      "PCI-compliant checkout and Customer Portal",
    ],
    [
      "Resend, Inc.",
      "Transactional email delivery",
      "Email sign-in OTP codes, receipts & invoice requests (never receives PDFs)",
      "TLS-encrypted transactional delivery only",
    ],
    [
      "Google / GitHub OAuth (Optional)",
      "Optional social sign-in (only if selected instead of email code)",
      "Basic OAuth profile email & display name",
      "Standard OAuth 2.0; unused unless explicitly chosen",
    ],
    [
      "Open Analytics",
      "Aggregate website traffic & conversion analytics",
      "Page URLs, referrers & basic browser telemetry (never receives PDF files or contents)",
      "Zero third-party ad networks or cross-site ad-pixel resale",
    ],
  ],
};

export default function PrivacyPage() {
  const breadcrumbs = [
    { name: "Home", path: "/" },
    { name: "Privacy Policy & DPA", path: PATH },
  ];

  return (
    <div className="flex flex-col gap-12 pb-16 pt-8 sm:gap-16 sm:pt-12">
      <JsonLd data={buildBreadcrumbSchema(breadcrumbs)} />

      <section className={SITE_COLUMN}>
        <Breadcrumbs items={breadcrumbs} />
        <div className="mt-8 max-w-[48rem]">
          <p className={EYEBROW}>Privacy &amp; DPA · Last updated {SEO_UPDATED_LABEL}</p>
          <h1 className={`mt-3.5 ${H1_DISPLAY}`}>Privacy Policy &amp; Data Processing Terms.</h1>
          <p className={`mt-5 max-w-[44rem] ${LEAD}`}>
            Exact, plain-English disclosure of what {SITE_NAME} ({SITE_URL}) collects, how uploaded public PDFs are
            processed with zero AI training, when files auto-delete (14 days or instantly on click), and our
            click-through Data Processing Terms for business and international buyers.
          </p>
        </div>

        <div className="mt-8 flex items-start gap-3.5 rounded-2xl border border-edge/[0.1] bg-surface-2 p-5 sm:p-6">
          <ShieldCheckIcon size={20} className="mt-0.5 size-5 shrink-0 text-primary-text" />
          <p className="min-w-0 flex-1 text-[14.5px] leading-[1.6] text-ink-4">
            <strong className="font-medium text-ink">No private student or patient records:</strong> Under our{" "}
            <Link href="/terms" className={INLINE_LINK}>
              Terms of Service
            </Link>
            , {SITE_NAME} is strictly for public, instructional, and blank-form documents. Never upload FERPA student
            records, HIPAA/PHI patient data, SSNs, or personal data of children under 16.
          </p>
        </div>
      </section>

      <article className={SITE_COLUMN}>
        <div className={`${PLATE} p-1.5 sm:p-2`}>
          <div className={`${RAISED} flex flex-col gap-10 p-6 sm:p-10`}>
            <section id="what-we-collect" aria-labelledby="collect-h" className="scroll-mt-24">
              <h2 id="collect-h" className={H2}>
                1. Information We Collect
              </h2>
              <ul className="mt-3.5 flex max-w-[48rem] list-disc flex-col gap-2.5 pl-5 text-[15px] leading-[1.65] text-ink-4">
                <li>
                  <strong className="font-medium text-ink">Local pre-check data (stays on your device):</strong>{" "}
                  Selecting a PDF on <code className="text-[13.5px]">/fix</code> runs our 9-point browser quick check
                  locally. Your PDF bytes are not uploaded unless you start a server audit or conversion.
                </li>
                <li>
                  <strong className="font-medium text-ink">Account &amp; authentication data:</strong> Your email
                  address (for 6-digit one-time sign-in codes), optional display name/email if you choose Google or
                  GitHub sign-in, and authenticated session tokens.
                </li>
                <li>
                  <strong className="font-medium text-ink">Uploaded PDFs &amp; generated outputs:</strong> Source PDFs,
                  cropped figure images, structured document JSON, and generated outputs (rebuilt PDF/UA-1, WCAG HTML,
                  Canvas snippet, web form, ZIP) stored privately in Cloudflare R2 while you review and download them.
                </li>
                <li>
                  <strong className="font-medium text-ink">Billing &amp; credit ledger records:</strong> Page credit
                  balance, purchase/debit history, Dodo Payments customer/subscription IDs, and non-content free-trial
                  claim metadata. Payment card numbers are collected and stored solely by Dodo Payments — {SITE_NAME}{" "}
                  never sees or stores raw card details.
                </li>
                <li>
                  <strong className="font-medium text-ink">Aggregate web analytics &amp; security logs:</strong> Basic
                  page-view and referral metrics collected via Open Analytics (never touches uploaded PDFs; zero ad
                  networks) plus standard Cloudflare edge logs used for rate limiting and abuse prevention.
                </li>
                <li>
                  <strong className="font-medium text-ink">Support &amp; invoice requests:</strong> Contact information
                  and document-volume details you voluntarily send via <code className="text-[13.5px]">/procurement</code>{" "}
                  or email to {SUPPORT_EMAIL}.
                </li>
              </ul>
            </section>

            <section id="how-we-use" aria-labelledby="use-h" className="scroll-mt-24">
              <h2 id="use-h" className={H2}>
                2. How We Use Information &amp; Zero AI Model Training
              </h2>
              <div className="mt-3 flex max-w-[48rem] flex-col gap-3">
                <p className={BODY}>
                  We use your information exclusively to authenticate your account, run requested accessibility audits
                  and document rebuilds, deliver downloads, manage credit balances and subscriptions, respond to
                  support/invoice requests, prevent fraud or trial abuse, and maintain platform security. We never sell
                  your personal data or uploaded documents.
                </p>
                <p className={BODY}>
                  <strong className="font-medium text-ink">Zero AI model training:</strong> Document extraction and
                  draft image descriptions run via Google LLC&apos;s <strong className="font-medium text-ink">Paid Gemini API</strong>,
                  which contractually does not use customer inputs or outputs to train Google&apos;s generative models.
                  For full transparency, Google&apos;s standard Paid API terms differ from Vertex AI Enterprise Zero Data
                  Retention (Google may retain brief transient abuse-monitoring logs under its Paid API terms).
                </p>
              </div>
            </section>

            <section id="retention" aria-labelledby="retention-h" className="scroll-mt-24">
              <h2 id="retention-h" className={H2}>
                3. Retention Schedule &amp; Instant File Deletion
              </h2>
              <p className={`mt-3 max-w-[48rem] ${BODY}`}>
                Uploaded documents and generated outputs are automatically purged <strong className="font-medium text-ink">14 days</strong>{" "}
                after creation. You can also click <strong className="font-medium text-ink">Delete my files now</strong>{" "}
                at any time in Review Studio or your dashboard to immediately remove your source PDF, cropped images,
                document JSON, and outputs from Cloudflare R2 and delete the document row from D1. (If a 51–150 page PDF
                was split into parts sharing one source file, the shared source PDF deletes as soon as the final sibling
                part is deleted.)
              </p>
              <div className="mt-4">
                <SeoDataTable table={RETENTION_TABLE} />
              </div>
            </section>

            <section id="subprocessors" aria-labelledby="subprocessors-h" className="scroll-mt-24">
              <h2 id="subprocessors-h" className={H2}>
                4. Active Subprocessors
              </h2>
              <p className={`mt-3 max-w-[48rem] ${BODY}`}>
                We share data only with the infrastructure and operational subprocessors listed below — never with data
                brokers or third-party advertising networks.
              </p>
              <div className="mt-4">
                <SeoDataTable table={SUBPROCESSOR_TABLE} />
              </div>
            </section>

            <section id="cookies" aria-labelledby="cookies-h" className="scroll-mt-24">
              <h2 id="cookies-h" className={H2}>
                5. Cookies &amp; Local Browser Storage
              </h2>
              <div className="mt-3 flex max-w-[48rem] flex-col gap-3">
                <p className={BODY}>
                  {SITE_NAME} uses strictly necessary authentication session cookies when you sign in, browser{" "}
                  <code className="text-[13.5px]">localStorage</code> for your light/dark theme choice, and temporary
                  local browser storage (<code className="text-[13.5px]">IndexedDB</code> /{" "}
                  <code className="text-[13.5px]">sessionStorage</code>) to hold your selected PDF during the client-side
                  pre-check before upload. We also run lightweight aggregate web analytics via Open Analytics. We do not
                  set third-party cross-site advertising cookies.
                </p>
              </div>
            </section>

            <section id="dpa" aria-labelledby="dpa-h" className="scroll-mt-24">
              <h2 id="dpa-h" className={H2}>
                6. Click-Through Data Processing Terms (DPA for Business &amp; EU/UK Users)
              </h2>
              <div className="mt-3 flex max-w-[48rem] flex-col gap-3">
                <p className={BODY}>
                  Where your organization uploads permitted public or business documents that incidentally contain
                  personal data (such as author names, office emails, or staff phone numbers on a public directory) and
                  applicable privacy laws (including GDPR, UK GDPR, or CCPA/CPRA) apply, these click-through Data
                  Processing Terms form part of our agreement:
                </p>
                <ul className="flex list-disc flex-col gap-2 pl-5 text-[15px] leading-[1.65] text-ink-4">
                  <li>
                    <strong className="font-medium text-ink">Roles &amp; documented instructions:</strong> You act as
                    Data Controller (or Business) and {SITE_NAME} acts as Data Processor (or Service Provider),
                    processing uploaded files solely on your documented instructions (uploading, auditing, rebuilding,
                    and deleting files via the app). We never sell or combine your document contents for independent
                    commercial purposes.
                  </li>
                  <li>
                    <strong className="font-medium text-ink">Security safeguards:</strong> We maintain TLS 1.3
                    encryption in transit, private Cloudflare R2 AES-256 encryption at rest, per-document authorization
                    checks, HMAC-signed short-lived internal transfer tokens, and strict sandboxed preview headers.
                  </li>
                  <li>
                    <strong className="font-medium text-ink">Authorized subprocessors:</strong> You grant general
                    authorization for the subprocessors listed in Section 4 above. We update this page before adding
                    new document-processing subprocessors.
                  </li>
                  <li>
                    <strong className="font-medium text-ink">Deletion &amp; incident notice:</strong> You may delete
                    uploaded documents immediately at any time (and all files auto-delete at 14 days). We will notify
                    affected account holders without undue delay upon becoming aware of a confirmed personal-data
                    security breach affecting stored files or account records.
                  </li>
                  <li>
                    <strong className="font-medium text-ink">International transfers &amp; honest scope note:</strong>{" "}
                    Our Cloudflare and Google Paid Gemini API infrastructure operates on global and U.S. servers. If
                    your organization is a regulated EU/UK entity legally prohibited from U.S. cloud transfers or
                    requiring a custom signed DPA/SCC negotiation, please use a local offline desktop tool instead.
                  </li>
                </ul>
              </div>
            </section>

            <section id="rights-and-contact" aria-labelledby="rights-h" className="scroll-mt-24">
              <h2 id="rights-h" className={H2}>
                7. Your Privacy Rights, Children&apos;s Privacy &amp; Contact
              </h2>
              <div className="mt-3 flex max-w-[48rem] flex-col gap-3">
                <p className={BODY}>
                  Depending on your location, you may have the right to access, correct, export, or delete your account
                  information, or object to certain processing. You can delete individual documents instantly inside the
                  app, or email{" "}
                  <a href={`mailto:${SUPPORT_EMAIL}`} className={INLINE_LINK}>
                    {SUPPORT_EMAIL}
                  </a>{" "}
                  from your account email to request full account deletion or data export (fulfilled within 30 days,
                  subject to legal/tax record retention).
                </p>
                <p className={BODY}>
                  {SITE_NAME} is intended for adult professionals and organizations and is not directed to children
                  under 16. We do not knowingly collect personal information from children. We may update this Privacy
                  Policy as our stack evolves by updating the date at the top of this page.
                </p>
              </div>
            </section>

            <section aria-labelledby="privacy-links-h" className="border-t border-edge/[0.08] pt-6">
              <h2 id="privacy-links-h" className="text-[16px] font-medium text-ink">
                Related security &amp; legal pages
              </h2>
              <p className="mt-2 text-[14.5px] leading-[1.6] text-ink-5">
                See our{" "}
                <Link href="/terms" className={INLINE_LINK}>
                  Terms of Service
                </Link>
                ,{" "}
                <Link href="/trust" className={INLINE_LINK}>
                  Trust &amp; Security overview
                </Link>
                ,{" "}
                <Link href="/vpat" className={INLINE_LINK}>
                  VPAT 2.5Rev ACR
                </Link>
                , and{" "}
                <Link href="/procurement" className={INLINE_LINK}>
                  Procurement &amp; invoice details
                </Link>
                .
              </p>
            </section>
          </div>
        </div>
      </article>
    </div>
  );
}
