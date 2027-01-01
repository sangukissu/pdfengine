import type { Metadata } from "next";
import Link from "next/link";
import { SITE_NAME, SUPPORT_EMAIL } from "@/data/site";
import { buildSeoMetadata } from "@/lib/seo/metadata";
import { buildBreadcrumbSchema } from "@/lib/seo/schema";
import { JsonLd } from "@/components/seo/seo-primitives";
import { InvoiceForm } from "@/components/marketing/invoice-form";
import { BODY, H1_DISPLAY, H2, H3, INLINE_LINK, LEAD, PLATE, RAISED, SITE_COLUMN } from "@/components/app/ui";

export const metadata: Metadata = buildSeoMetadata({
  path: "/procurement",
  title: "Procurement: P-cards, invoices, POs & data retention",
  description:
    "Self-serve packs from $24 to $899 before tax, direct invoices/POs, tax-exempt checkout guidance, 14-day auto-deletion + early deletion, and zero AI model training.",
});

const FACTS = [
  {
    title: "What we keep, and for how long",
    body: [
      "A file stays on your computer during the browser quick check until you start a fix.",
      "When you fix a PDF we keep the original, the rebuilt outputs, and our reading of it for 14 days so you can edit in Review Studio and re-download. After 14 days they auto-delete — or click 'Delete my files now' to request earlier deletion and check for confirmation.",
    ],
  },
  {
    title: "How pages are read (Zero AI training)",
    body: [
      "Each page is read through Google's paid Gemini API tier. Under Google's paid services terms, Google does not use your inputs or outputs to train or improve its AI models.",
      "Your files stay private, auto-delete after 14 days (or sooner on demand), and are never used for AI training. Do not upload sensitive personal records — no patient health info (HIPAA/PHI), private student records (FERPA), or SSNs. Full subprocessor table and VPAT 2.5Rev ACR live on /trust.",
    ],
  },
  {
    title: "P-cards, tax exemption & invoices",
    body: [
      "Card checkout runs on Dodo Payments, our Merchant of Record, which handles sales tax and emails itemized receipts. Every self-serve pack — up to Department (5,000 pages for $899) — has a listed price below $1,000 before tax. Check your local purchasing rules.",
      "Tax-exempt U.S. school, town, or nonprofit? Email support@pdftoua.com with your exemption certificate for tax removal or refund, or request a direct invoice/PO below.",
    ],
  },
  {
    title: "Standards & honest verification",
    body: [
      `${SITE_NAME} rebuilds public PDFs into tagged ISO 14289-1 (PDF/UA-1) files, WCAG 2.1 AA web pages, and Canvas HTML snippets. Every rebuild passes all 87 automated PDF/UA-1 checks before download unlocks, and digital PDFs verify word and number counts in Studio.`,
      "Matterhorn 1.1 includes 47 checks requiring human judgment — always review image descriptions, tables, and reading order in Review Studio before publishing.",
    ],
  },
] as const;

export default function ProcurementPage() {
  return (
    <div className="flex flex-col gap-20 pb-10 pt-10 sm:gap-24 sm:pt-16">
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Procurement", path: "/procurement" },
        ])}
      />
      <section className={SITE_COLUMN}>
        <div className="mx-auto flex max-w-[44rem] flex-col items-center text-center">
          <h1 className={H1_DISPLAY}>
            Buying for a department.
            <span className="text-ink-6"> Card, invoice or PO.</span>
          </h1>
          <p className={`mt-5 max-w-[38rem] ${LEAD}`}>
            <span className="text-ink">No sales call and no contract.</span> What your purchasing office asks about{" "}
            {SITE_NAME}, plus{" "}
            <Link href="/trust" className={INLINE_LINK}>
              Trust &amp; Subprocessors
            </Link>{" "}
            and our{" "}
            <Link href="/vpat" className={INLINE_LINK}>
              VPAT 2.5Rev ACR
            </Link>
            .
          </p>
        </div>

        <div className={`${PLATE} mt-10 grid gap-1.5 p-1.5 sm:mt-12 sm:grid-cols-2 sm:gap-2 sm:p-2`}>
          {FACTS.map((fact) => (
            <article key={fact.title} className={`${RAISED} p-5 sm:p-6`}>
              <h2 className={H3}>{fact.title}</h2>
              {fact.body.map((line) => (
                <p key={line} className={`mt-2.5 ${BODY}`}>
                  {line}
                </p>
              ))}
            </article>
          ))}
        </div>
      </section>

      <section id="invoice" aria-labelledby="invoice-heading" className={`${SITE_COLUMN} scroll-mt-24`}>
        <div className={`${PLATE} grid gap-1.5 p-1.5 sm:gap-2 sm:p-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]`}>
          <div className="flex flex-col px-4 py-5 sm:px-5 sm:py-6">
            <h2 id="invoice-heading" className={H2}>
              Need an invoice or a PO?
              <span className="text-ink-6"> Ask here.</span>
            </h2>
            <p className={`mt-2.5 ${BODY}`}>
              We reply by email with an invoice you can pay by card or bank transfer. Once it&apos;s paid, the pages
              go to the account at the email you give.
            </p>
            <p className="mt-auto pt-6 text-[13.5px] leading-[1.55] text-ink-6">
              Rather pay by card now?{" "}
              <Link href="/pricing" className={INLINE_LINK}>
                See the packs
              </Link>
              . Other questions:{" "}
              <a href={`mailto:${SUPPORT_EMAIL}`} className={INLINE_LINK}>
                {SUPPORT_EMAIL}
              </a>
              .
            </p>
          </div>
          <div className={`${RAISED} p-5 sm:p-6`}>
            <InvoiceForm />
          </div>
        </div>
      </section>
    </div>
  );
}
