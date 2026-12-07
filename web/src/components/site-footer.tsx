import Link from "next/link";
import { SITE_NAME, SUPPORT_EMAIL } from "@/data/site";
import { BrandLogo } from "@/components/app/brand";
import { FOCUS, INLINE_LINK, SITE_COLUMN } from "@/components/app/ui";

const TOOLS = [
  { href: "/free-pdf-accessibility-checker", label: "PDF accessibility checker" },
  { href: "/pdf-to-accessible-html", label: "PDF to accessible HTML" },
  { href: "/canvas-ally-pdf-fixer", label: "Fix red Canvas Ally scores" },
  { href: "/accessible-pdf-forms", label: "Accessible PDF & web forms" },
  { href: "/pdf-remediation-cost-calculator", label: "Remediation cost calculator" },
  { href: "/examples", label: "Before and after files" },
  { href: "/pricing", label: "Pages & pricing" },
  { href: "/procurement", label: "Procurement & invoices" },
];

const ALTERNATIVES = [
  { href: "/alternatives", label: "All tools compared" },
  { href: "/alternatives/equidox", label: "Equidox alternative" },
  { href: "/alternatives/commonlook", label: "CommonLook alternative" },
  { href: "/alternatives/adobe-acrobat-accessibility", label: "Without Adobe Acrobat" },
  { href: "/alternatives/docaccess", label: "DocAccess alternative" },
  { href: "/alternatives/allyant-remediation-services", label: "Manual agencies alternative" },
  { href: "/alternatives/grackledocs", label: "GrackleDocs alternative" },
];

const GUIDES = [
  { href: "/guides", label: "All 16 accessibility guides" },
  { href: "/guides/ada-title-ii-april-2027-checklist", label: "ADA Title II 2027 checklist" },
  { href: "/guides/section-508-pdf-compliance", label: "Section 508 PDF guide" },
  { href: "/guides/eu-eaa-pdf-compliance", label: "European Accessibility Act" },
  { href: "/guides/aoda-pdf-compliance", label: "AODA Ontario PDF guide" },
  { href: "/guides/pdf-ua-vs-wcag", label: "PDF/UA-1 vs. WCAG 2.1 AA" },
  { href: "/guides/scanned-course-syllabi", label: "Scanned course syllabi" },
  { href: "/guides/municipal-board-agendas", label: "Board agendas & minutes" },
  { href: "/guides/canva-pdf-accessibility", label: "Canva PDF accessibility" },
];

const ERRORS = [
  { href: "/errors", label: "All 10 PDF/UA errors" },
  { href: "/errors/pdf-ua-identifier-missing", label: "PDF/UA identifier missing" },
  { href: "/errors/tagged-pdf-failed", label: "Tagged PDF — Failed" },
  { href: "/errors/path-or-text-object-not-tagged", label: "Path object not tagged" },
  { href: "/errors/table-headers-missing-scope", label: "Table headers / Scope" },
  { href: "/errors/heading-nesting-skipped-level", label: "Heading nesting skipped" },
  { href: "/errors/figure-missing-alt-text-or-bbox", label: "Figure alt text & BBox" },
  { href: "/errors/untagged-link-or-form-annotation", label: "Untagged links & forms" },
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
            Make any PDF accessible in minutes. Rebuilt to pass ISO 14289-1 (PDF/UA-1) and WCAG 2.1 AA, with
            side-by-side Studio review before you publish.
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
          <p suppressHydrationWarning>© {new Date().getFullYear()} {SITE_NAME}.</p>
          <p>$0.50 a page. Pages never expire.</p>
        </div>
      </div>
    </footer>
  );
}
