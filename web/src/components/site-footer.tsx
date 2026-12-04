import Link from "next/link";
import { SITE_NAME, SUPPORT_EMAIL } from "@/data/site";
import { BrandLogo } from "@/components/app/brand";
import { FOCUS, INLINE_LINK, SITE_COLUMN } from "@/components/app/ui";

const TOOLS = [
  { href: "/free-pdf-accessibility-checker", label: "Free PDF checker" },
  { href: "/pdf-to-accessible-html", label: "PDF to accessible web page" },
  { href: "/canvas-ally-pdf-fixer", label: "Fix red Canvas Ally scores" },
  { href: "/pricing", label: "Pages & pricing" },
  { href: "/examples", label: "Before and after files" },
  { href: "/procurement", label: "Procurement & invoices" },
];

const ALTERNATIVES = [
  { href: "/alternatives/equidox", label: "Equidox alternative" },
  { href: "/alternatives/commonlook", label: "CommonLook alternative" },
  { href: "/alternatives/adobe-acrobat-accessibility", label: "Without Adobe Acrobat" },
  { href: "/alternatives/docaccess", label: "DocAccess alternative" },
];

const GUIDES = [
  { href: "/guides/ada-title-ii-april-2027-checklist", label: "ADA Title II 2027 checklist" },
  { href: "/guides/scanned-course-syllabi", label: "Scanned course syllabi" },
  { href: "/guides/municipal-board-agendas", label: "Board agendas & minutes" },
  { href: "/guides/eu-eaa-pdf-compliance", label: "European Accessibility Act" },
];

function FooterColumn({ title, links }: { title: string; links: readonly { href: string; label: string }[] }) {
  return (
    <nav aria-label={title}>
      <p className="text-[13px] font-medium text-ink">{title}</p>
      <ul className="mt-4 flex flex-col gap-2.5">
        {links.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              className={`touch-target relative inline-block rounded py-0.5 text-[14px] text-ink-5 transition-colors hover:text-ink ${FOCUS}`}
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
      <div className={`${SITE_COLUMN} grid grid-cols-2 gap-x-8 gap-y-10 pb-14 pt-20 sm:pt-28 lg:grid-cols-[1.5fr_1fr_1fr_1fr]`}>
        <div className="col-span-2 lg:col-span-1">
          <BrandLogo href="/" />
          <p className="mt-4 max-w-[19rem] text-[14px] leading-[1.6] text-ink-5">
            Turn scanned and broken PDFs into readable documents and web pages. Check any file free before you spend a
            page.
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
      </div>

      <div className={SITE_COLUMN}>
        <div className="flex flex-col gap-2 border-t border-edge/[0.08] py-7 text-[13px] text-ink-6 sm:flex-row sm:items-center sm:justify-between">
          <p suppressHydrationWarning>© {new Date().getFullYear()} {SITE_NAME}.</p>
          <p>Free checks, no account needed · Pages return automatically if a document can&apos;t be fixed.</p>
        </div>
      </div>
    </footer>
  );
}
