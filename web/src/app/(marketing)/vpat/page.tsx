import type { Metadata } from "next";
import Link from "next/link";
import { SITE_NAME, SITE_URL, SUPPORT_EMAIL } from "@/data/site";
import { SEO_LAST_UPDATED, SEO_UPDATED_LABEL } from "@/data/seo/types";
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
  SECONDARY,
  SITE_COLUMN,
} from "@/components/app/ui";

const PATH = "/vpat";

export const metadata: Metadata = buildSeoMetadata({
  path: PATH,
  title: "VPAT 2.5Rev Accessibility Conformance Report (WCAG 2.1 AA)",
  description:
    "Self-completed VPAT 2.5Rev (WCAG 2.1 Level A & AA) Accessibility Conformance Report for the PDFtoUA.com web application, browser checker, and Review Studio.",
});

const REPORT_METADATA = {
  caption: "VPAT 2.5Rev (WCAG Edition) — Product & Evaluation Details",
  headers: ["Field", "Details"],
  rows: [
    ["Name of Product / Version", `${SITE_NAME} Web Application (Marketing Site, /fix Checker & Review Studio)`],
    ["Report Date", SEO_LAST_UPDATED],
    ["Product URL", SITE_URL],
    ["Contact Information", SUPPORT_EMAIL],
    ["Evaluation Methods Used", "Keyboard-only navigation testing, automated axe-core WCAG 2.1/2.2 AA verification, semantic HTML/ARIA audit, and manual contrast inspection across light and dark modes."],
    ["Applicable Standards / Guidelines", "WCAG 2.1 Level A and Level AA (self-completed VPAT 2.5Rev WCAG Edition)."],
  ],
};

const WCAG_LEVEL_A_TABLE = {
  caption: "Table 1: Success Criteria, Level A (Self-Assessed)",
  headers: ["Criteria", "Conformance Level", "Remarks and Explanations"],
  rows: [
    ["1.1.1 Non-text Content", "Supports", "Decorative icons and showcase graphics carry aria-hidden='true'; informative images and cropped figures include descriptive alt text."],
    ["1.3.1 Info and Relationships", "Supports", "Semantic landmarks (<header>, <main>, <nav>, <footer>), strictly nested headings (h1–h3), associated <label> elements, and scoped <th> data tables are used across all routes."],
    ["1.3.2 Meaningful Sequence", "Supports", "DOM reading order matches visual flow across responsive single- and multi-column layouts."],
    ["1.4.1 Use of Color", "Supports", "Status pills, check marks, and alerts pair color with explicit text labels and icons; inline links carry underlines."],
    ["2.1.1 Keyboard", "Supports", "All navigation links, dialogs, tabs (arrow/Home/End support in Review Studio), accordions, form controls, and the /fix file picker are operable via keyboard alone."],
    ["2.1.2 No Keyboard Trap", "Supports", "Modal dialogs trap focus cleanly only while open and dismiss cleanly via Escape or the Cancel/Close buttons."],
    ["2.4.1 Bypass Blocks", "Supports", "Skip-to-main-content link, semantic landmarks, and logical heading hierarchy allow assistive technology users to bypass repeated navigation."],
    ["2.4.2 Page Titled", "Supports", "Every route publishes a unique, descriptive document <title>."],
    ["2.4.3 Focus Order", "Supports", "Interactive controls follow a predictable top-to-bottom, left-to-right focus sequence."],
    ["2.4.4 Link Purpose (In Context)", "Supports", "Links and action buttons use descriptive text rather than ambiguous 'click here' labels."],
    ["3.1.1 Language of Page", "Supports", "Root HTML document sets lang='en'."],
    ["3.3.1 Error Identification & 3.3.2 Labels", "Supports", "Form errors render with role='alert' and clear text; all inputs carry programmatic labels."],
    ["4.1.2 Name, Role, Value", "Supports", "Native HTML buttons, links, checkboxes, and ARIA tablists/radiogroups expose accurate accessible names, roles, and states."],
  ],
};

const WCAG_LEVEL_AA_TABLE = {
  caption: "Table 2: Success Criteria, Level AA (Self-Assessed)",
  headers: ["Criteria", "Conformance Level", "Remarks and Explanations"],
  rows: [
    ["1.4.3 Contrast (Minimum)", "Supports", "Body text, muted secondary text, links, and status badges meet >= 4.5:1 contrast (>= 3:1 for large headings) across both light and dark themes."],
    ["1.4.4 Resize Text & 1.4.10 Reflow", "Supports", "Marketing pages, /fix, /credits, and Review Studio reflow down to 320 CSS px without 2D scrolling; wide data tables wrap in keyboard-scrollable containers."],
    ["1.4.11 Non-text Contrast", "Supports", "Form borders, focus rings, toggles, and interactive controls maintain >= 3:1 contrast against adjacent surfaces."],
    ["1.4.12 Text Spacing & 1.4.13 Hover/Focus Content", "Supports", "Layouts adapt cleanly to increased text spacing; tooltips dismiss on Escape and avoid touch-pinned hover states."],
    ["2.4.6 Headings and Labels", "Supports", "Section headings and form controls clearly describe their topic or purpose."],
    ["2.4.7 Focus Visible", "Supports", "All focusable elements display a high-contrast 3px :focus-visible ring."],
    ["4.1.3 Status Messages", "Supports", "Upload progress, check states, checkout polling, and copy confirmations announce via aria-live='polite' or role='alert'."],
    ["Review Studio Canvas Preview", "Partially Supports", "The side-by-side visual PDF page preview renders a visual reference of the original source PDF; full accessible text, editing controls, and a plain-text reading order preview are available beside it via keyboard and screen reader."],
  ],
};

export default function VpatPage() {
  const breadcrumbs = [
    { name: "Home", path: "/" },
    { name: "Trust & Privacy", path: "/trust" },
    { name: "VPAT 2.5Rev ACR", path: PATH },
  ];

  return (
    <div className="flex flex-col gap-14 pb-12 pt-8 sm:gap-20 sm:pt-12">
      <JsonLd data={buildBreadcrumbSchema(breadcrumbs)} />

      <section className={SITE_COLUMN}>
        <Breadcrumbs items={breadcrumbs} />
        <div className="mt-8 max-w-[48rem]">
          <p className={EYEBROW}>Accessibility Conformance Report · {SEO_UPDATED_LABEL}</p>
          <h1 className={`mt-3.5 ${H1_DISPLAY}`}>
            VPAT 2.5Rev Accessibility Conformance Report.
          </h1>
          <p className={`mt-5 max-w-[44rem] ${LEAD}`}>
            Self-completed WCAG 2.1 Level A &amp; AA Accessibility Conformance Report (ACR) covering the{" "}
            <span className="text-ink">{SITE_NAME} web application</span> — including public pages, the `/fix`
            accessibility checker, and Review Studio.
          </p>
          <p className="mt-4 text-[13.5px] leading-[1.6] text-ink-5">
            Need a signed PDF copy for school or municipal procurement files? Print this page to PDF directly or email{" "}
            <a href={`mailto:${SUPPORT_EMAIL}`} className={INLINE_LINK}>
              {SUPPORT_EMAIL}
            </a>{" "}
            and we will reply with a signed copy.
          </p>
        </div>

        <SeoDataTable table={REPORT_METADATA} />
      </section>

      <section aria-labelledby="vpat-level-a" className={SITE_COLUMN}>
        <h2 id="vpat-level-a" className={H2}>
          WCAG 2.1 Level A conformance
        </h2>
        <p className={`mt-2.5 max-w-[46rem] ${BODY}`}>
          Terms follow ITI VPAT 2.5Rev definitions: <strong>Supports</strong> means the functionality meets the
          criterion without known defects; <strong>Partially Supports</strong> means some functionality does not meet
          the criterion and an accessible alternative is documented.
        </p>
        <SeoDataTable table={WCAG_LEVEL_A_TABLE} />
      </section>

      <section aria-labelledby="vpat-level-aa" className={SITE_COLUMN}>
        <h2 id="vpat-level-aa" className={H2}>
          WCAG 2.1 Level AA conformance
        </h2>
        <SeoDataTable table={WCAG_LEVEL_AA_TABLE} />
      </section>

      <section aria-labelledby="vpat-feedback" className={SITE_COLUMN}>
        <div className={`${PLATE} p-1.5 sm:p-2`}>
          <div className={`${RAISED} flex flex-col gap-3 p-5 sm:p-6`}>
            <h2 id="vpat-feedback" className={H2}>
              Report an accessibility barrier
            </h2>
            <p className={BODY}>
              If you encounter any keyboard, screen-reader, magnification, or contrast barrier anywhere on {SITE_NAME},
              email{" "}
              <a href={`mailto:${SUPPORT_EMAIL}`} className={INLINE_LINK}>
                {SUPPORT_EMAIL}
              </a>{" "}
              with the page URL and assistive technology used. We prioritize accessibility fixes directly.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-2">
              <Link href="/trust" className={SECONDARY}>
                Back to Trust &amp; Privacy
              </Link>
              <Link href="/procurement" className={SECONDARY}>
                Procurement &amp; invoices
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
