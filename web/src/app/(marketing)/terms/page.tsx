import type { Metadata } from "next";
import Link from "next/link";
import { WarningIcon } from "@/components/icons";
import { SITE_NAME, SITE_URL, SUPPORT_EMAIL } from "@/data/site";
import { SEO_UPDATED_LABEL } from "@/data/seo/types";
import { buildSeoMetadata } from "@/lib/seo/metadata";
import { buildBreadcrumbSchema } from "@/lib/seo/schema";
import { Breadcrumbs, JsonLd } from "@/components/seo/seo-primitives";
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

const PATH = "/terms";

export const metadata: Metadata = buildSeoMetadata({
  path: PATH,
  title: "Terms of Service — Acceptable Use, Billing & Compliance Boundaries",
  description:
    "Plain-English Terms of Service for PDFtoUA.com: private file handling with a strict ban on FERPA/HIPAA/PHI records, honest automated vs. human review boundaries, Dodo Payments billing, and liability limits.",
  keywords: [
    "pdftoua terms of service",
    "pdf accessibility software terms",
    "ferpa hipaa pdf upload policy",
  ],
});

interface LegalSection {
  id: string;
  heading: string;
  paragraphs: readonly string[];
  bullets?: readonly string[];
}

const TERMS_SECTIONS: readonly LegalSection[] = [
  {
    id: "acceptance",
    heading: "1. Acceptance of Terms & Scope of Service",
    paragraphs: [
      `These Terms of Service ("Terms") govern your access to and use of ${SITE_NAME} (${SITE_URL}) and its web application, browser pre-check tool, Review Studio, and file conversion services (collectively, the "Service"). By creating an account, clicking sign-in, uploading a file, or purchasing page credits or a subscription, you agree to be bound by these Terms and our Privacy Policy.`,
      `If you use the Service on behalf of a business, agency, school, municipality, clinic, or other organization, you represent that you have authority to bind that organization to these Terms (and "you" refers to both you and that organization). You must be at least 18 years old (or the age of majority in your jurisdiction) to use the Service.`,
    ],
  },
  {
    id: "prohibited-data",
    heading: "2. Prohibited Content & Strict Ban on Regulated Data (FERPA, HIPAA/PHI, PCI)",
    paragraphs: [
      `${SITE_NAME} keeps your uploaded files private and is built for general business, organizational, instructional, web, and blank-form PDFs containing zero regulated personal health or private student data. You are strictly prohibited from uploading, submitting, or processing any of the following:`,
    ],
    bullets: [
      "Protected Health Information (PHI) or identifiable patient records subject to HIPAA or state health-privacy laws. PDFtoUA is NOT a HIPAA Business Associate and does NOT execute Business Associate Agreements (BAAs). Healthcare organizations may upload only blank public forms and general patient education materials containing zero identifiable patient data.",
      "Private student education records protected under FERPA (such as student grades, transcripts, IEPs, disciplinary files, attendance records, or personally identifiable student IDs).",
      "Social Security numbers, passport/driver's license numbers, payment card numbers (PCI-DSS), bank account credentials, or other sensitive government or financial identifiers.",
      "Classified information, export-controlled (ITAR/EAR) technical data, Controlled Unclassified Information (CUI), or workloads requiring FedRAMP, CJIS, or SOC 2 Type II certification.",
      "Malware, exploit payloads, unlawful content, or copyrighted material that you do not own or lack legal authorization to copy, transform, or remediate.",
    ],
  },
  {
    id: "no-legal-advice",
    heading: "3. No Legal Advice & No \"100% Automated Compliance\" Guarantee",
    paragraphs: [
      "PDFtoUA provides automated structural PDF/UA-1 checking (evaluating the 87 machine-testable failure conditions of Matterhorn Protocol 1.1), semantic document conversion, and Review Studio tools to assist human review. PDFtoUA does NOT provide legal advice, does NOT guarantee legal compliance with ADA Title II, Section 504, Section 508, AODA, the European Accessibility Act (EAA), Colorado HB 21-1110, or any other statute, and does NOT issue legal compliance certifications.",
      "No automated software can verify the 47 Matterhorn 1.1 checks requiring human judgment — including contextual alt-text accuracy, complex multi-column reading order, table meaning, or OCR accuracy on scanned pages. You are solely responsible for inspecting every output in Review Studio (and testing with assistive technology where appropriate) before publishing or relying on any file.",
    ],
  },
  {
    id: "reflow-scope",
    heading: "4. Semantic Reflow Trade-Offs & Unsuitable Document Types",
    paragraphs: [
      "PDFtoUA extracts document structure and compiles fresh, high-contrast reflowed PDF/UA-1 files, WCAG 2.1 AA web pages, Canvas LMS snippets, and HTML5 web forms. It does NOT preserve millimeter-locked print coordinates, decorative poster artwork, proprietary XFA scripts, or cryptographic signatures.",
      "You must NOT use reflowed outputs where fixed visual geometry, optical scanning alignment, or cryptographic seals are legally or contractually required (including statutory court filings, IRS/tax forms with fixed boxes or barcodes, recorded deeds, executed contracts, or archival PDF/A records). Rebuilding a cryptographically signed PDF produces a new unsigned file.",
    ],
  },
  {
    id: "accounts-and-trial",
    heading: "5. Accounts, Free Document Trial & Acceptable Use",
    paragraphs: [
      "Each individual or organization receives one free complete document conversion (up to 5 pages) upon signing in, plus unlimited local browser quick checks. You agree to maintain accurate account information and safeguard access to your email sign-in codes and sessions.",
      "You may not create multiple accounts to bypass free-trial limits, spoof client-side page counts or file metadata, automate scraping or denial-of-service traffic against the Service, reverse-engineer private APIs, or resell raw API access without written consent. We may suspend or terminate accounts engaged in abuse or Terms violations without refund.",
    ],
  },
  {
    id: "billing-credits",
    heading: "6. Pricing, Credits, Subscriptions, Taxes & Refunds",
    paragraphs: [
      "All self-serve card purchases and subscriptions are sold and processed by Dodo Payments acting as Merchant of Record (MoR). By checking out, you also agree to Dodo Payments' Buyer Terms. Dodo Payments handles payment processing, receipts, and applicable sales tax or VAT collection/remittance.",
    ],
    bullets: [
      "Page credits: Billing is strictly 1 page = 1 credit (digital or scanned). One-time packs (Starter, Pro, Office, Department) never expire while your account remains active and in good standing.",
      "Agency / Team subscription: Renews monthly (200 pages/month) until cancelled. You may cancel anytime in one click via the self-serve Billing Portal on /credits; cancellation stops future renewals while preserving all unused rolled-over credits already paid for.",
      "Automatic credit protection: If a job fails automated structural verification before first verified output, is blocked upfront as unsupported, or is detected as already passing automated PDF/UA-1 checks, spent credits (or your free trial) return automatically.",
      "Refunds & tax exemption: Because compute and AI costs are incurred immediately on successful conversions, consumed page credits are non-refundable once a verified output is generated, except where required by applicable law or verified technical defect. Tax-exempt U.S. schools, municipalities, and nonprofits may email support@pdftoua.com with their exemption certificate for tax removal/refund through Dodo Payments or request direct invoice/PO billing via /procurement.",
    ],
  },
  {
    id: "intellectual-property",
    heading: "7. Your Content, Output Ownership & Limited Processing License",
    paragraphs: [
      "You retain 100% ownership of every PDF you upload and every output file you download from the Service (rebuilt PDF/UA-1, standalone HTML5 web page, Canvas snippet, HTML5 web form, and ZIP bundle). Downloaded files contain zero vendor scripts, zero licensing watermarks, and zero recurring hosting lock-in.",
      "You represent and warrant that you own or hold valid legal authorization to upload and transform every submitted file (including files carrying PDF owner-permission flags). You grant PDFtoUA a strictly limited, non-exclusive, revocable license to host, transmit to our disclosed subprocessors, and process your uploaded files solely to provide the Service and maintain security until deletion.",
    ],
  },
  {
    id: "retention-and-deletion",
    heading: "8. 14-Day File Retention and Early Deletion",
    paragraphs: [
      "Uploaded PDFs, cropped figures, intermediate document JSON, and generated outputs are scheduled for automatic deletion 14 days after creation. You can request earlier deletion by clicking \"Delete my files now\" inside Review Studio or your dashboard. Non-content account, billing ledger, and free-trial claim metadata are retained as needed for accounting, tax, fraud prevention, and trial enforcement.",
      "PDFtoUA is a conversion workflow tool, not permanent cloud backup storage. Always download and archive your finished outputs promptly.",
    ],
  },
  {
    id: "warranty-disclaimer",
    heading: "9. Disclaimer of Warranties",
    paragraphs: [
      `TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, THE SERVICE AND ALL OUTPUTS ARE PROVIDED "AS IS" AND "AS AVAILABLE," WITHOUT WARRANTIES OF ANY KIND, WHETHER EXPRESS, IMPLIED, OR STATUTORY — INCLUDING IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, TITLE, NON-INFRINGEMENT, UNINTERRUPTED OR ERROR-FREE OPERATION, OR ACCURACY OF OCR, AI-DRAFTED DESCRIPTIONS, OR LEGAL ACCESSIBILITY CONFORMANCE.`,
    ],
  },
  {
    id: "limitation-of-liability",
    heading: "10. Limitation of Liability",
    paragraphs: [
      `TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, IN NO EVENT SHALL ${SITE_NAME.toUpperCase()} OR ITS OPERATOR(S), CONTRACTORS, OR SUPPLIERS BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, EXEMPLARY, OR PUNITIVE DAMAGES — INCLUDING LOST PROFITS, LOST REVENUE, LOST DATA, BUSINESS INTERRUPTION, REPUTATIONAL HARM, OR ANY REGULATORY FINES, STATUTORY PENALTIES, DEMAND LETTERS, ACCESSIBILITY LAWSUITS, OR LEGAL FEES — EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGES.`,
      `TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, OUR TOTAL AGGREGATE LIABILITY FOR ALL CLAIMS ARISING OUT OF OR RELATING TO THESE TERMS OR THE SERVICE SHALL NOT EXCEED THE GREATER OF (A) THE TOTAL FEES ACTUALLY PAID BY YOU FOR THE SERVICE IN THE TWELVE (12) MONTHS IMMEDIATELY PRECEDING THE EVENT GIVING RISE TO THE CLAIM, OR (B) ONE HUNDRED U.S. DOLLARS ($100 USD). Some jurisdictions do not allow certain warranty disclaimers or liability caps; in those jurisdictions, liability is limited to the fullest extent permitted by law.`,
    ],
  },
  {
    id: "indemnification",
    heading: "11. Indemnification",
    paragraphs: [
      `You agree to defend, indemnify, and hold harmless ${SITE_NAME} and its operator(s) from and against any third-party claims, damages, liabilities, regulatory penalties, costs, and reasonable attorneys' fees arising out of or relating to: (a) your upload or processing of prohibited or regulated data (including HIPAA/PHI, FERPA student records, SSNs, or unauthorized copyrighted files) in violation of Section 2; (b) your breach of these Terms or applicable law; or (c) your publication, distribution, or legal accessibility claims regarding any output file.`,
    ],
  },
  {
    id: "changes-and-general",
    heading: "12. Changes, Severability & Contact",
    paragraphs: [
      "We may update the Service or revise these Terms from time to time by posting an updated version on this page with a revised \"Last updated\" date. Material changes take effect upon posting for new orders and upon continued use of the Service. If any provision of these Terms is held unenforceable, the remaining provisions remain in full force and effect. These Terms, together with our Privacy Policy, constitute the entire agreement regarding the Service.",
      `Questions about these Terms, refunds, tax-exempt billing, or authorization issues? Email ${SUPPORT_EMAIL}.`,
    ],
  },
];

export default function TermsPage() {
  const breadcrumbs = [
    { name: "Home", path: "/" },
    { name: "Terms of Service", path: PATH },
  ];

  return (
    <div className="flex flex-col gap-12 pb-16 pt-8 sm:gap-16 sm:pt-12">
      <JsonLd data={buildBreadcrumbSchema(breadcrumbs)} />

      <section className={SITE_COLUMN}>
        <Breadcrumbs items={breadcrumbs} />
        <div className="mt-8 max-w-[48rem]">
          <p className={EYEBROW}>Legal · Last updated {SEO_UPDATED_LABEL}</p>
          <h1 className={`mt-3.5 ${H1_DISPLAY}`}>Terms of Service.</h1>
          <p className={`mt-5 max-w-[44rem] ${LEAD}`}>
            Plain-English terms for using {SITE_NAME}. Short version: your files stay private and auto-delete after 14
            days, never upload regulated personal records (no FERPA, HIPAA/PHI, or SSNs), you own your downloaded
            outputs forever, and automated checks are not legal advice.
          </p>
        </div>

        {/* High-visibility summary callout */}
        <div
          role="note"
          aria-label="Key legal boundaries summary"
          className="mt-8 flex items-start gap-3.5 rounded-2xl border border-warn/40 bg-surface-2 p-5 sm:p-6"
        >
          <WarningIcon size={20} className="mt-0.5 size-5 shrink-0 text-warn" />
          <p className="min-w-0 flex-1 text-[14.5px] leading-[1.6] text-ink-4">
            <strong className="font-medium text-ink">Important boundaries:</strong> Never upload private student
            records (FERPA), patient data (HIPAA/PHI), or SSNs. Always review outputs in Review Studio before publishing
            — automated PDF/UA-1 validation does not constitute legal advice or a 100% automated compliance guarantee.
            See also our{" "}
            <Link href="/privacy" className={INLINE_LINK}>
              Privacy Policy &amp; DPA
            </Link>{" "}
            and{" "}
            <Link href="/trust" className={INLINE_LINK}>
              Trust &amp; Security page
            </Link>
            .
          </p>
        </div>
      </section>

      <article className={SITE_COLUMN}>
        <div className={`${PLATE} p-1.5 sm:p-2`}>
          <div className={`${RAISED} flex flex-col gap-10 p-6 sm:p-10`}>
            {TERMS_SECTIONS.map((section) => (
              <section key={section.id} id={section.id} aria-labelledby={`${section.id}-h`} className="scroll-mt-24">
                <h2 id={`${section.id}-h`} className={H2}>
                  {section.heading}
                </h2>
                <div className="mt-3 flex max-w-[48rem] flex-col gap-3">
                  {section.paragraphs.map((p, idx) => (
                    <p key={idx} className={BODY}>
                      {p}
                    </p>
                  ))}
                </div>
                {section.bullets && (
                  <ul className="mt-3.5 flex max-w-[48rem] list-disc flex-col gap-2 pl-5 text-[15px] leading-[1.65] text-ink-4">
                    {section.bullets.map((b, idx) => (
                      <li key={idx}>{b}</li>
                    ))}
                  </ul>
                )}
              </section>
            ))}

            <section aria-labelledby="terms-contact-h" className="border-t border-edge/[0.08] pt-6">
              <h2 id="terms-contact-h" className="text-[16px] font-medium text-ink">
                Related documents
              </h2>
              <p className="mt-2 text-[14.5px] leading-[1.6] text-ink-5">
                Read our{" "}
                <Link href="/privacy" className={INLINE_LINK}>
                  Privacy Policy &amp; Data Processing Terms
                </Link>
                ,{" "}
                <Link href="/trust" className={INLINE_LINK}>
                  Trust &amp; Security overview
                </Link>
                ,{" "}
                <Link href="/vpat" className={INLINE_LINK}>
                  VPAT 2.5Rev ACR
                </Link>
                , or email{" "}
                <a href={`mailto:${SUPPORT_EMAIL}`} className={INLINE_LINK}>
                  {SUPPORT_EMAIL}
                </a>
                .
              </p>
            </section>
          </div>
        </div>
      </article>
    </div>
  );
}
