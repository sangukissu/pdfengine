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
  title: "Procurement: invoices, POs, data retention",
  description:
    "Pay by card, invoice or purchase order. Files are deleted after 30 days, and pages are read through Google's paid Gemini API, which doesn't use them to improve Google's products.",
});

const FACTS = [
  {
    title: "What we keep, and for how long",
    body: [
      "A file stays on your computer until you start a check or a fix on our server.",
      "When you fix a PDF we keep the original, the fixed files and our reading of it for 30 days, so you can edit and download again. Then they're deleted automatically. You can delete a document sooner from your account.",
    ],
  },
  {
    title: "How pages are read",
    body: [
      "Each page is read through Google's Gemini API on a paid account. Under Google's terms for paid services, Google doesn't use what we send or what comes back to improve its products.",
      "Google keeps a log for a limited time, only to catch misuse of its service.",
    ],
  },
  {
    title: "Paying",
    body: [
      "Checkout runs on Dodo Payments, our merchant of record, which handles sales tax and emails the receipt. Every self-serve pack, up to 6,000 pages for $1,200, stays well under typical purchasing card limits.",
      "Invoices and purchase orders: use the form below. Vendor registration and tax forms on request.",
    ],
  },
  {
    title: "Standards & verification",
    body: [
      `${SITE_NAME} rebuilds every document into a tagged ISO 14289-1 (PDF/UA-1) file and semantic WCAG 2.1 AA HTML—the technical standards behind ADA Title II, Section 508, AODA, and the European Accessibility Act (EAA). Every PDF passes automated structural validation with zero failed checks before download, and text PDFs show exact original-to-rebuilt word and number counts in the Studio.`,
      "Automated validation checks technical structure, not legal compliance. Review image descriptions and reading order in the Studio before you publish.",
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
            <span className="text-ink">No sales call and no contract.</span> What your purchasing and IT offices usually
            ask about {SITE_NAME}, answered on one page.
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
