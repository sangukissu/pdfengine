import Link from "next/link";
import { ArrowRight, Check, Info } from "lucide-react";
import { SITE_NAME, SUPPORT_EMAIL, getDaysUntilAdaDeadline } from "@/data/site";
import { PdfCheckerWidget } from "@/components/pdf-checker-widget";
import { PricingGrid } from "@/components/pricing-grid";
import { HowItWorks } from "@/components/marketing/how-it-works";
import { CostScale } from "@/components/marketing/cost-scale";
import { FaqAccordion, type FaqItem } from "@/components/marketing/faq-accordion";
import { Reveal, SectionHead } from "@/components/marketing/reveal";
import { BrandMark } from "@/components/app/brand";
import {
  ArrowChip,
  BODY,
  FOCUS,
  H2,
  H2_DISPLAY,
  INLINE_LINK,
  LEAD,
  ON_PLATE,
  PLATE,
  PRIMARY,
  RAISED,
  SECONDARY,
  SITE_COLUMN,
} from "@/components/app/ui";

export const dynamic = "force-dynamic";

const TRUST_NOTES = [
  "Free check, nothing uploaded",
  "$0.50 a page, no subscription",
  "Pages back if a file can't be fixed",
];

const HANDLES_WELL = [
  "Course syllabi, scanned book chapters, readings and STEM handouts",
  "City council agendas, school board minutes, public notices and policies",
  "Annual reports, handbooks, research papers and exported slide decks",
  "Includes an accessible PDF, clean web page, Canvas copy and a certificate",
];

const WORKFLOW_LINKS = [
  { href: "/canvas-ally-pdf-fixer", title: "Fix red Canvas Ally scores", note: "Turn failing course PDFs green" },
  { href: "/pdf-to-accessible-html", title: "PDF to accessible web page", note: "Clean HTML for Canvas and WordPress" },
  { href: "/guides/scanned-course-syllabi", title: "Scanned syllabi & chapters", note: "Turn picture-only scans into real text" },
  { href: "/guides/municipal-board-agendas", title: "Municipal board agendas", note: "Fast weekly packets for clerks" },
  { href: "/alternatives/equidox", title: "Equidox alternative", note: "Self-serve packs with no sales calls" },
  { href: "/alternatives/adobe-acrobat-accessibility", title: "Without Adobe Acrobat", note: "Skip manual tag-tree repairs" },
];

const HOME_FAQS: FaqItem[] = [
  {
    q: "What do I get when I fix a PDF?",
    a: "Four ready files: an accessible PDF that passes the PDF/UA check, a standalone accessible web page, a copy to paste straight into Canvas, and a certificate with the check's report and how many words and numbers match your original. If your PDF is a form, you also get a fillable web form.",
  },
  {
    q: "Why not just paste the PDF into ChatGPT?",
    a: "A chat model retypes your document, and it can drop or change words and numbers without telling you. It also can't hand you a tagged PDF that passes the PDF/UA check. We rebuild the file, run veraPDF on it, and count every word and number in the new file against your original, so you see how many match before you download.",
  },
  {
    q: "Does it work on scanned PDFs where I can't highlight text?",
    a: "Yes. We read scanned pages, pull out the text, headings, tables, math and charts, and you review it side by side with the page. A scan has no text to count against, so for scans that side-by-side review is the check.",
  },
  {
    q: "What happens if a PDF can't be fixed?",
    a: "Some files (like password-locked PDFs, oversized blueprints or files over 150 pages) cannot be rebuilt automatically. The free check tells you before you spend anything. If a supported file ever fails our automatic verification, your pages return to your account automatically.",
  },
  {
    q: "Will my rebuilt PDF keep the exact graphic layout of a designed poster?",
    a: "No, and we tell you upfront. Instead of patching fragile internal tags inside a broken layout, we rebuild your content into a clean, readable, high-contrast document. See real before and after files on the examples page first.",
  },
  {
    q: "Do I need an annual contract or sales call to buy pages?",
    a: "No. Pay $0.50 a page for one document ($3 minimum), or buy a pack from $24 for 60 pages. Pages never expire and work on a department or personal card.",
  },
  {
    q: "What happens to my file?",
    a: "The free check runs in your browser, so the file never leaves your computer. When you fix one, it's uploaded, read through Google's paid Gemini API, which doesn't use it to improve Google's products, and deleted after 30 days, or sooner if you delete it.",
  },
  {
    q: "Can I edit image descriptions or headings after fixing?",
    a: "Yes. After fixing, the editor lets you adjust text, headings, table headers, image descriptions and reading order, then rebuild your files as many times as you need at no extra cost.",
  },
];

export default function HomePage() {
  const daysLeft = getDaysUntilAdaDeadline();

  return (
    <div className="flex flex-col gap-24 pb-10 pt-10 sm:gap-36 sm:pt-16">
      {/* Hero + Live Checker Plate */}
      <section className={SITE_COLUMN}>
        <div className="mx-auto flex max-w-[52rem] flex-col items-center text-center">
          <h1 className="text-balance text-[clamp(34px,7vw,56px)] font-medium leading-[1.04] tracking-[-0.045em] text-ink">
            <span className="block">Accessible PDFs that pass the PDF/UA check.</span>
            <span className="block text-ink-6">Every word and number checked against your original.</span>
          </h1>

          <p className="mt-5 max-w-[36rem] text-pretty text-[16px] leading-[1.6] text-ink-5 sm:mt-6 sm:text-[17px]">
            <span className="text-ink">$0.50 a page.</span> Check any PDF free on your computer, then get an accessible
            PDF, a web page for Canvas or WordPress, and a certificate with the check&apos;s report.
          </p>

          <div className="mt-8 flex w-full flex-col justify-center gap-2.5 sm:w-auto sm:flex-row">
            <a href="#checker" className={PRIMARY}>
              Check a PDF free
              <ArrowChip />
            </a>
            <Link href="#pricing" className={SECONDARY}>
              See pricing
            </Link>
          </div>

          <ul
            aria-label="Key assurances"
            className="mt-5 flex flex-col items-center justify-center gap-x-2.5 gap-y-1 text-[13.5px] text-ink-6 sm:flex-row sm:flex-wrap"
          >
            {TRUST_NOTES.map((note, idx) => (
              <li key={note} className="flex items-center gap-2.5">
                {idx > 0 && (
                  <span aria-hidden="true" className="hidden text-ink-9 sm:inline">
                    ·
                  </span>
                )}
                {note}
              </li>
            ))}
          </ul>
        </div>

        <div className="mx-auto mt-10 max-w-[980px] sm:mt-14">
          <PdfCheckerWidget id="checker" heading="Drop any PDF to check it for free" />
        </div>
      </section>

      {/* How it works — 3 animated plates */}
      <HowItWorks />

      {/* Drawn to scale — cost & time comparison */}
      <CostScale />

      {/* Built for real files + Honest scope boundary */}
      <section aria-labelledby="scope-title" className={SITE_COLUMN}>
        <SectionHead
          id="scope"
          title={["Built for real documents.", "Honest about the rest."]}
          lead="Designed for the everyday files sitting in your compliance backlog, with clear limits stated before you spend a page."
        />

        <div className="mt-10 grid gap-3 sm:mt-14 sm:gap-4 md:grid-cols-2">
          <Reveal as="article" className={`${PLATE} flex flex-col p-1.5 sm:p-2`}>
            <div className={`${RAISED} flex flex-1 flex-col p-6 sm:p-7`}>
              <h3 className={H2}>What it handles well</h3>
              <ul className="mt-5 flex flex-col gap-3.5 text-[15px] leading-[1.55] text-ink-3">
                {HANDLES_WELL.map((line) => (
                  <li key={line} className="flex items-start gap-3">
                    <span
                      aria-hidden="true"
                      className="mt-[3px] grid size-[18px] shrink-0 place-items-center rounded-full bg-surface-2"
                    >
                      <Check className="size-3 text-good" strokeWidth={2.5} />
                    </span>
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>

          <Reveal as="article" delay={80} className={`${PLATE} flex flex-col p-1.5 sm:p-2`}>
            <div className={`${RAISED} flex flex-1 flex-col p-6 sm:p-7`}>
              <h3 className={H2}>What we tell you upfront</h3>
              <div className="mt-4 flex flex-col gap-3.5">
                <p className={BODY}>
                  Instead of patching brittle internal tags inside a broken PDF, {SITE_NAME} reads your text, tables,
                  math, links and cropped images and builds a clean, readable, high-contrast accessible document and web
                  page.
                </p>
                <p className={BODY}>
                  If your file is a password-locked PDF, a large map or blueprint, or a poster whose millimeter-exact
                  graphic layout cannot change, the free check warns you before you spend a single page.
                </p>
              </div>
              <p className="mt-auto flex items-start gap-2.5 pt-6 text-[13.5px] leading-[1.5] text-ink-6">
                <Info className="mt-[3px] size-4 shrink-0 text-ink-6" aria-hidden="true" />
                <span>
                  <Link href="/examples" className={INLINE_LINK}>
                    See real before and after files
                  </Link>{" "}
                  to judge the rebuilt layout first.
                </span>
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" aria-labelledby="home-pricing-title" className={`${SITE_COLUMN} scroll-mt-24`}>
        <SectionHead
          id="home-pricing"
          title={["Pay for the pages you fix.", "They never expire."]}
          lead="Free checks, as many as you like. Pay $0.50 a page for one document, or buy a pack that fits on a department card."
        />
        <div className="mt-10 sm:mt-14">
          <PricingGrid />
        </div>
      </section>

      {/* FAQ — sticky split layout */}
      <section id="faq" aria-labelledby="home-faq-title" className={`${SITE_COLUMN} scroll-mt-24`}>
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            <div className="lg:sticky lg:top-24">
              <SectionHead
                id="home-faq"
                align="left"
                title={["Questions,", "answered."]}
                lead="How checking, editing, pages and refunds work, without the fine print."
              />

              <Reveal delay={120} className={`${PLATE} mt-8 p-1.5`}>
                <div className={`${RAISED} p-5 sm:p-6`}>
                  <p className="text-[15px] font-medium text-ink">
                    {daysLeft} days until the April 26, 2027 ADA Title II deadline.
                  </p>
                  <p className="mt-2 text-[14px] leading-[1.6] text-ink-5">
                    Applies to public universities, cities, counties and school districts serving 50,000+ residents.
                    European Accessibility Act rules are already active.
                  </p>
                  <p className="mt-4 text-[13.5px] text-ink-6">
                    Questions before you start? Email{" "}
                    <a href={`mailto:${SUPPORT_EMAIL}`} className={INLINE_LINK}>
                      {SUPPORT_EMAIL}
                    </a>
                    .
                  </p>
                </div>
              </Reveal>
            </div>
          </div>

          <Reveal delay={80} className="lg:col-span-7">
            <FaqAccordion items={HOME_FAQS} idPrefix="home-faq" />
          </Reveal>
        </div>
      </section>

      {/* Popular workflows & guides */}
      <section aria-labelledby="workflows-title" className={SITE_COLUMN}>
        <SectionHead
          id="workflows"
          title={["Guides for your workflow.", "Pick where you publish."]}
          lead="Step-by-step help for courses, municipal packets and replacing older tools."
        />

        <div className={`${PLATE} mt-10 p-1.5 sm:mt-12 sm:p-2`}>
          <ul className="grid gap-1.5 sm:grid-cols-2 sm:gap-2 lg:grid-cols-3">
            {WORKFLOW_LINKS.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={`${RAISED} group flex h-full items-center justify-between gap-4 p-4 transition-colors hover:bg-surface-2/60 sm:p-5 ${FOCUS}`}
                >
                  <span className="min-w-0">
                    <span className="block text-[15px] font-medium text-ink">{item.title}</span>
                    <span className="mt-0.5 block text-[13.5px] text-ink-6">{item.note}</span>
                  </span>
                  <ArrowRight
                    className="size-4 shrink-0 text-ink-7 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-ink motion-reduce:transition-none"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Closing CTA plate */}
      <section aria-labelledby="closing-title" className={SITE_COLUMN}>
        <div className={`${PLATE} p-1.5 sm:p-2`}>
          <div className={`${RAISED} plate-dots flex flex-col items-center px-6 py-16 text-center sm:py-24`}>
            <BrandMark size={48} />
            <h2 id="closing-title" className={`mt-7 max-w-[34rem] ${H2_DISPLAY}`}>
              Drop a PDF. <span className="text-ink-6">See what needs fixing in seconds.</span>
            </h2>
            <p className={`mt-4 max-w-[30rem] ${LEAD}`}>
              Free, on your computer. Nothing is uploaded until you choose to fix it.
            </p>
            <div className="mt-8 flex w-full flex-col justify-center gap-2.5 sm:w-auto sm:flex-row">
              <a href="#checker" className={PRIMARY}>
                Check a PDF free
                <ArrowChip />
              </a>
              <Link href="/pricing" className={ON_PLATE}>
                View pricing
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
