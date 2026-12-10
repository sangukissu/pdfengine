import Link from "next/link";
import { SITE_NAME, SUPPORT_EMAIL } from "@/data/site";
import { BrandLogo } from "@/components/app/brand";
import { FOCUS, INLINE_LINK, SITE_COLUMN } from "@/components/app/ui";

const TOOLS = [
  { href: "/free-pdf-accessibility-checker", label: "Mac & Linux PDF/UA checker" },
  { href: "/pdf-to-accessible-html", label: "PDF to accessible HTML" },
  { href: "/canvas-ally-pdf-fixer", label: "Fix red Canvas Ally scores" },
  { href: "/accessible-pdf-forms", label: "Accessible PDF & web forms" },
  { href: "/pdf-remediation-cost-calculator", label: "Backlog cost calculator" },
  { href: "/examples", label: "Before and after files" },
  { href: "/pricing", label: "Pages & pricing" },
  { href: "/trust", label: "Trust, privacy & security" },
  { href: "/vpat", label: "VPAT 2.5Rev ACR" },
  { href: "/procurement", label: "Procurement & invoices" },
];

const ALTERNATIVES = [
  { href: "/alternatives", label: "All tools compared" },
  { href: "/alternatives/docaccessible", label: "vs. DocAccessible & Acrobat" },
  { href: "/alternatives/accessibility-on-demand", label: "vs. Accessibility On Demand" },
  { href: "/alternatives/pdfxt", label: "vs. PDFxt" },
  { href: "/alternatives/docaccess", label: "CivicPlus DocAccess alternative" },
  { href: "/alternatives/adobe-acrobat-accessibility", label: "Without Adobe Acrobat" },
  { href: "/alternatives/equidox", label: "Equidox alternative" },
  { href: "/alternatives/commonlook", label: "CommonLook alternative" },
  { href: "/alternatives/allyant-remediation-services", label: "Manual agencies alternative" },
];

const GUIDES = [
  { href: "/guides", label: "All 25 accessibility guides" },
  { href: "/research/2026-public-pdf-accessibility-study", label: "2026 Public PDF Study (100 PDFs)" },
  { href: "/guides/web-agency-pdf-remediation", label: "Web agencies ($49/mo plan)" },
  { href: "/guides/special-district-ada-title-ii-pdf-compliance", label: "Small towns & special districts" },
  { href: "/guides/hhs-section-504-healthcare-clinic-pdfs", label: "HHS Section 504 clinic PDFs" },
  { href: "/guides/scanned-course-syllabi", label: "Scanned syllabus to Canvas" },
  { href: "/guides/ada-title-ii-april-2027-checklist", label: "ADA Title II 2027/2028 checklist" },
  { href: "/guides/colorado-hb21-1110-pdf-compliance", label: "Colorado HB21-1110 guide" },
  { href: "/guides/wordpress", label: "WordPress PDF accessibility" },
];

const ERRORS = [
  { href: "/pdf-accessibility-errors", label: "All 30 PDF error fixes" },
  { href: "/pdf-accessibility-errors/tagged-pdf-failed", label: "Tagged PDF — Failed" },
  { href: "/pdf-accessibility-errors/path-or-text-object-not-tagged", label: "Untagged shapes & text" },
  { href: "/pdf-accessibility-errors/table-headers-missing-scope", label: "Table headers & Scope" },
  { href: "/pdf-accessibility-errors/heading-nesting-skipped-level", label: "Skipped heading levels" },
  { href: "/pdf-accessibility-errors/figure-missing-alt-text-or-bbox", label: "Figure alt text & BBox" },
  { href: "/pdf-accessibility-errors/scanned-image-only-pdf-failed", label: "Scanned image-only PDF" },
  { href: "/pdf-accessibility-errors/dynamic-xfa-form-not-accessible", label: "Dynamic XFA ('Please wait...')" },
];

function FooterColumn({ title, links }: { title: string; links: readonly { href: string; label: string }[] }) {
  return (
    <nav aria-label={title}>
      <p className="text-[13px] font-medium text-ink">{title}</p>
      <ul className="mt-4 flex flex-col gap-2">
        {links.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              className={`touch-target relative inline-block rounded py-0.5 text-[13.5px] text-ink-5 transition-colors hover:text-ink ${FOCUS}`}
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function SiteFooter() {
  return (
    <footer className="bg-surface">
      <div className={`${SITE_COLUMN} grid grid-cols-2 gap-x-8 gap-y-10 pb-14 pt-20 sm:pt-28 lg:grid-cols-[1.35fr_1fr_1fr_1fr_1fr]`}>
        <div className="col-span-2 lg:col-span-1">
          <BrandLogo href="/" />
          <p className="mt-4 max-w-[18rem] text-[14px] leading-[1.6] text-ink-5">
            Replace broken public PDFs with clean WCAG 2.1 AA web pages, Canvas LMS snippets, and rebuilt PDF/UA-1 files
            passing all 87 automated checks — plus Review Studio.
          </p>
          <p className="mt-4 text-[13.5px] text-ink-6">
            Questions?{" "}
            <a href={`mailto:${SUPPORT_EMAIL}`} className={INLINE_LINK}>
              {SUPPORT_EMAIL}
            </a>
          </p>
        </div>

        <FooterColumn title="Tools" links={TOOLS} />
        <FooterColumn title="Alternatives" links={ALTERNATIVES} />
        <FooterColumn title="Guides" links={GUIDES} />
        <FooterColumn title="PDF/UA Errors" links={ERRORS} />
      </div>

      <div className={SITE_COLUMN}>
        <div className="flex flex-col gap-2 border-t border-edge/[0.08] py-7 text-[13px] text-ink-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <p suppressHydrationWarning>© {new Date().getFullYear()} {SITE_NAME}.</p>
            <Link href="/terms" className={`rounded text-ink-5 hover:text-ink ${FOCUS}`}>
              Terms of Service
            </Link>
            <Link href="/privacy" className={`rounded text-ink-5 hover:text-ink ${FOCUS}`}>
              Privacy &amp; DPA
            </Link>
          </div>
          <p>First doc free (up to 5 pages). Packs from $24 · Agency $49/mo.</p>
        </div>
      </div>
    </footer>
  );
}
