import Link from "next/link";
import { SITE_NAME, SUPPORT_EMAIL } from "@/data/site";

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200 bg-slate-50 text-slate-700">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        <div>
          <p className="text-base font-bold text-slate-950">{SITE_NAME}</p>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Zero-error ISO 14289-1 (PDF/UA-1) &amp; WCAG 2.1 Level AA remediation verified
            programmatically with veraPDF before delivery.
          </p>
          <p className="mt-3 text-xs text-slate-500">
            Support:{" "}
            <a href={`mailto:${SUPPORT_EMAIL}`} className="underline hover:text-slate-900">
              {SUPPORT_EMAIL}
            </a>
          </p>
        </div>

        <div>
          <p className="text-sm font-semibold text-slate-950">Tools</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link href="/free-pdf-accessibility-checker" className="hover:text-slate-950 hover:underline">
                Free PDF Accessibility Checker
              </Link>
            </li>
            <li>
              <Link href="/pdf-to-accessible-html" className="hover:text-slate-950 hover:underline">
                PDF to Accessible HTML Converter
              </Link>
            </li>
            <li>
              <Link href="/canvas-ally-pdf-fixer" className="hover:text-slate-950 hover:underline">
                Canvas Ally Red Score Fixer
              </Link>
            </li>
            <li>
              <Link href="/pricing" className="hover:text-slate-950 hover:underline">
                Credit Packs &amp; Pricing
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <p className="text-sm font-semibold text-slate-950">Alternatives</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link href="/alternatives/equidox" className="hover:text-slate-950 hover:underline">
                Equidox Self-Serve Alternative
              </Link>
            </li>
            <li>
              <Link href="/alternatives/commonlook" className="hover:text-slate-950 hover:underline">
                CommonLook Alternative
              </Link>
            </li>
            <li>
              <Link href="/alternatives/adobe-acrobat-accessibility" className="hover:text-slate-950 hover:underline">
                Adobe Acrobat Tag-Tree Alternative
              </Link>
            </li>
            <li>
              <Link href="/alternatives/docaccess" className="hover:text-slate-950 hover:underline">
                DocAccess Alternative
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <p className="text-sm font-semibold text-slate-950">ADA Title II &amp; EAA Guides</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link href="/guides/ada-title-ii-april-2027-checklist" className="hover:text-slate-950 hover:underline">
                ADA Title II April 2027 Checklist
              </Link>
            </li>
            <li>
              <Link href="/guides/scanned-course-syllabi" className="hover:text-slate-950 hover:underline">
                Fix Scanned Course Syllabi
              </Link>
            </li>
            <li>
              <Link href="/guides/municipal-board-agendas" className="hover:text-slate-950 hover:underline">
                Municipal Board Agendas (PDF/UA)
              </Link>
            </li>
            <li>
              <Link href="/guides/eu-eaa-pdf-compliance" className="hover:text-slate-950 hover:underline">
                EU Accessibility Act (EAA) PDFs
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-slate-200 py-4 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} {SITE_NAME}. Every paid PDF is verified by veraPDF (ISO 14289-1) — automatic credit refund if 0-error check fails.
      </div>
    </footer>
  );
}
