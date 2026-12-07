import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRightIcon, CheckIcon, FileCheckIcon, InfoIcon } from "@/components/icons";
import { GET_STARTED_HREF, SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE, SUPPORT_EMAIL } from "@/data/site";
import { buildSeoMetadata } from "@/lib/seo/metadata";
import { buildFaqSchema, buildSoftwareApplicationSchema } from "@/lib/seo/schema";
import { JsonLd } from "@/components/seo/seo-primitives";
import { PricingGrid } from "@/components/pricing-grid";
import { LiveShowcase } from "@/components/marketing/live-showcase";
import { HowItWorks } from "@/components/marketing/how-it-works";
import { HeroWaveShowcase } from "@/components/marketing/hero-wave-showcase";
import { CostScale } from "@/components/marketing/cost-scale";
import { DitherPattern } from "@/components/marketing/dither-pattern";
import { FaqAccordion, type FaqItem } from "@/components/marketing/faq-accordion";
import { SectionHead } from "@/components/marketing/reveal";
import {
  ArrowChip,
  BODY,
  FOCUS,
  H2,
  H2_DISPLAY,
  INLINE_LINK,
  PRIMARY,
  SECONDARY,
  SITE_COLUMN,
} from "@/components/app/ui";

export const metadata: Metadata = {
  ...buildSeoMetadata({
    path: "/",
    title: `${SITE_NAME} — ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
  }),
  title: { absolute: `${SITE_NAME} — ${SITE_TAGLINE}` },
};

const HANDLES_WELL = [
  "Course syllabi, scanned book chapters, readings and STEM handouts",
  "City council agendas, school board minutes, public notices and policies",
  "Annual reports, handbooks, research papers and exported slide decks",
  "Includes an accessible PDF (with fillable fields for forms), clean web page, and Canvas copy",
];

const WORKFLOW_LINKS = [
  { href: "/research/2026-public-pdf-accessibility-study", title: "2026 Public PDF Study", note: "99 of 100 real public PDFs failed — open CSV" },
  { href: "/free-pdf-accessibility-checker", title: "PDF accessibility checker", note: "Full ISO 14289-1 audit in plain English" },
  { href: "/canvas-ally-pdf-fixer", title: "Fix red Canvas Ally scores", note: "Turn failing course PDFs green" },
  { href: "/pdf-to-accessible-html", title: "PDF to accessible web page", note: "Clean WCAG 2.1 AA HTML you own" },
  { href: "/accessible-pdf-forms", title: "Accessible PDF & web forms", note: "Fillable PDF/UA-1 + script-free HTML forms" },
  { href: "/pdf-remediation-cost-calculator", title: "PDF remediation cost calculator", note: "Compare PDFtoUA vs. agencies & Acrobat" },
  { href: "/guides", title: "All 26 accessibility guides", note: "Word, Docs, InDesign, ADA Title II & state laws" },
  { href: "/alternatives", title: "Compare remediation tools", note: "Equidox, CommonLook, Acrobat & DocAccess" },
  { href: "/pdf-accessibility-errors", title: "30 PDF accessibility error fixes", note: "Plain-English PAC 2024, Acrobat & Ally fixes" },
];

const HOME_FAQS: FaqItem[] = [
  {
    q: "What do I get when I fix a PDF?",
    a: "Three ready files: an accessible PDF that passes the PDF/UA-1 check (with interactive keyboard-accessible fields when your PDF is a form), a standalone WCAG 2.1 AA web page, and a copy to paste straight into Canvas. If your PDF is a form, you also get a standalone accessible web form.",
  },
  {
    q: "Does this cover ADA Title II, Section 508, AODA, and the EAA?",
    a: "Those laws all point to the same two technical standards: PDF/UA-1 (ISO 14289-1) and WCAG 2.1 AA. We rebuild your file to pass ISO 14289-1 with zero failed checks and export semantic WCAG 2.1 AA HTML. Automated validation verifies technical structure, not legal judgment—review image descriptions, tables, and reading order in the Studio before publishing.",
  },
  {
    q: "Why not just paste the PDF into ChatGPT?",
    a: "A chat model retypes your document, and it can drop or change words and numbers without telling you. It also can't hand you a tagged PDF that passes PDF/UA-1 or fillable accessible form fields. We rebuild the file, verify every PDF/UA-1 structural rule automatically, and on text PDFs count every word and number in the new file against your original before you download.",
  },
  {
    q: "Does it work on scanned PDFs where I can't highlight text?",
    a: "Yes. We read scanned pages, pull out the text, headings, tables, math and charts, and you review it side by side with the page. A scan has no text to count against, so for scans that side-by-side review is the check.",
  },
  {
    q: "What happens if a PDF can't be fixed?",
    a: "Some files (like password-locked PDFs, oversized blueprints or files over 150 pages) can't be rebuilt automatically, and you see that the moment you add one, before you pay. If a supported file ever fails our automatic verification, its pages return to your account.",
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
    a: "A file stays on your computer until you start a check or a fix. Then it's uploaded, read through Google's paid Gemini API, which doesn't use it to improve Google's products, and deleted after 30 days, or sooner if you delete it.",
  },
  {
    q: "Can I edit image descriptions or headings after fixing?",
    a: "Yes. After fixing, the editor lets you adjust text, headings, table headers, image descriptions and reading order, then rebuild your files as many times as you need at no extra cost.",
  },
];

export default function HomePage() {
  const faqSchema = buildFaqSchema(
    HOME_FAQS.map((item) => ({ q: item.q, a: typeof item.a === "string" ? item.a : "" }))
  );

  return (
    <div className="flex flex-col gap-24 pb-10 sm:gap-36">
      <JsonLd data={buildSoftwareApplicationSchema({ path: "/" })} />
      <JsonLd data={faqSchema} />
      {/* Hero: crisp headline stack seated above full-bleed sculpted scan-to-accessible showcase */}
      <section className="relative isolate flex min-h-[calc(100svh-56px)] flex-col justify-between overflow-clip">
        <div className={`${SITE_COLUMN} relative z-[2] pt-14 sm:pt-[clamp(34px,5.4vh,64px)]`}>
          <div className="mx-auto flex max-w-[52rem] flex-col items-center text-center">
            <h1 className="text-balance text-[clamp(38px,5.1vw,62px)] font-medium leading-[1.02] tracking-[-0.05em] text-ink">
              Make any PDF accessible in minutes.
            </h1>

            <p className="mt-3.5 max-w-[40rem] text-pretty text-[15.5px] leading-[1.58] text-ink-5 sm:mt-4 sm:text-[16.5px]">
              Upload a scanned or untagged PDF and get a screen-reader-ready PDF and WCAG 2.1 AA web page—verified for zero PDF/UA-1 errors, with side-by-side Studio review before you publish.
            </p>

            <div className="mt-5 flex w-full flex-col justify-center gap-2.5 sm:mt-6 sm:w-auto sm:flex-row">
              <Link href={GET_STARTED_HREF} className={PRIMARY}>
                Get started
                <ArrowChip />
              </Link>
              <Link href="#pricing" className={SECONDARY}>
                See pricing
              </Link>
            </div>

            <p className="mt-3 text-[13px] text-ink-6">
              Your first full PDF/UA check is on us.
            </p>
          </div>
        </div>
        <HeroWaveShowcase />
      </section>

      {/* Real before & after interactive showcase */}
      <LiveShowcase />

      {/* How it works — 3 clean native steps */}
      <HowItWorks />

      {/* Drawn to scale — cost & time comparison */}
      <CostScale />

      {/* Built for real documents + Honest scope boundary (restored on-topic SEO copy in flat style) */}
      <section id="scope" aria-labelledby="scope-title" className={`${SITE_COLUMN} scroll-mt-24`}>
        <SectionHead
          id="scope"
          title={["Built for real documents.", "Honest about the rest."]}
          lead="Designed for the everyday files sitting in your compliance backlog, with clear limits stated before you spend a page."
        />

        <div className="mt-10 grid gap-4 sm:mt-12 md:grid-cols-2">
          <article className="flex flex-col rounded-2xl border border-edge/[0.06] bg-surface-2 p-6 sm:p-8">
            <h3 className={H2}>What it handles well</h3>
            <ul className="mt-5 flex flex-col gap-3.5 text-[15px] leading-[1.55] text-ink-3">
              {HANDLES_WELL.map((line) => (
                <li key={line} className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className="mt-[3px] grid size-[18px] shrink-0 place-items-center rounded-full border border-edge/[0.07] bg-surface"
                  >
                    <CheckIcon size={12} className="size-3 text-good" />
                  </span>
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </article>

          <article className="flex flex-col rounded-2xl border border-edge/[0.06] bg-surface-2 p-6 sm:p-8">
            <h3 className={H2}>What we tell you upfront</h3>
            <div className="mt-4 flex flex-col gap-3.5">
              <p className={BODY}>
                Instead of patching brittle internal tags inside a broken PDF, {SITE_NAME} reads your text, tables,
                math, links and cropped images and builds a clean, readable, high-contrast accessible document and web
                page.
              </p>
              <p className={BODY}>
                If your file is a password-locked PDF, a large map or blueprint, or a poster whose millimeter-exact
                graphic layout cannot change, you see that the moment you add it, before you pay.
              </p>
            </div>
            <p className="mt-auto flex items-start gap-2.5 pt-6 text-[13.5px] leading-[1.5] text-ink-6">
              <InfoIcon size={16} className="mt-[3px] size-4 shrink-0 text-ink-6" />
              <span>
                <Link href="/examples" className={INLINE_LINK}>
                  See real before and after files
                </Link>{" "}
                to judge the rebuilt layout first.
              </span>
            </p>
          </article>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" aria-labelledby="home-pricing-title" className={`${SITE_COLUMN} scroll-mt-24`}>
        <SectionHead
          id="home-pricing"
          title={["Pay for the pages you fix.", "They never expire."]}
          lead="Pay $0.50 a page for one document, or buy a pack that fits on a department card."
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

              <div className="mt-8 rounded-2xl border border-edge/[0.07] bg-surface-2 p-5 sm:p-6">
                <p className="text-[15px] font-medium text-ink">Buying for a department?</p>
                <p className="mt-2 text-[14px] leading-[1.6] text-ink-5">
                  Pay by card, or ask for an invoice or a purchase order. The{" "}
                  <Link href="/procurement" className={INLINE_LINK}>
                    procurement page
                  </Link>{" "}
                  covers what we keep, for how long, and vendor forms.
                </p>
                <p className="mt-4 text-[13.5px] text-ink-6">
                  Questions before you start? Email{" "}
                  <a href={`mailto:${SUPPORT_EMAIL}`} className={INLINE_LINK}>
                    {SUPPORT_EMAIL}
                  </a>
                  .
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <FaqAccordion items={HOME_FAQS} idPrefix="home-faq" />
          </div>
        </div>
      </section>

      {/* Popular workflows & guides */}
      <section aria-labelledby="workflows-title" className={SITE_COLUMN}>
        <SectionHead
          id="workflows"
          title={["Guides for your workflow.", "Pick where you publish."]}
          lead="Step-by-step help for courses, municipal packets and replacing older tools."
        />

        <ul className="mt-10 grid overflow-hidden rounded-2xl border border-edge/[0.07] bg-surface-2 sm:mt-12 sm:grid-cols-2 lg:grid-cols-3">
          {WORKFLOW_LINKS.map((item) => (
            <li key={item.href} className="border-b border-r border-edge/[0.06] last:border-b-0">
              <Link
                href={item.href}
                className={`group flex h-full items-center justify-between gap-4 p-5 transition-colors hover:bg-surface sm:p-6 ${FOCUS}`}
              >
                <span className="min-w-0">
                  <span className="block text-[15px] font-medium text-ink">{item.title}</span>
                  <span className="mt-0.5 block text-[13.5px] text-ink-6">{item.note}</span>
                </span>
                <ArrowRightIcon
                  size={16}
                  className="size-4 shrink-0 text-ink-7 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-ink motion-reduce:transition-none"
                />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Closing CTA — dark charcoal with crisp Bayer dither top pattern (zero blur) */}
      <section aria-labelledby="closing-title" className={SITE_COLUMN}>
        <div
          className="relative flex flex-col items-center overflow-hidden border px-6 py-16 text-center text-white sm:py-24"
          style={{ backgroundColor: "#14171a", borderRadius: 28, borderColor: "rgba(255,255,255,0.09)" }}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              opacity: 0.42,
              maskImage: "linear-gradient(to bottom, #000 0%, transparent 62%)",
              WebkitMaskImage: "linear-gradient(to bottom, #000 0%, transparent 62%)",
            }}
          >
            <DitherPattern color="#0d8ea3" direction="down" cell={3} opacity={0.85} />
          </span>

          <span
            className="relative z-10 inline-grid size-12 place-items-center rounded-2xl border border-white/15 bg-white/10 text-white"
            aria-hidden="true"
          >
            <FileCheckIcon size={20} className="size-5" />
          </span>

          <h2
            id="closing-title"
            className={`relative z-10 mt-6 max-w-xl ${H2_DISPLAY}`}
            style={{ color: "#ffffff" }}
          >
            Start with one PDF. <span style={{ color: "rgba(255,255,255,0.58)" }}>Review and publish with confidence.</span>
          </h2>

          <p className="relative z-10 mt-4 max-w-md text-pretty text-[15.5px] leading-[1.6] text-white/75 sm:text-[16.5px]">
            Add a file and see every accessibility issue before you pay. Fixing it is $0.50 a page.
          </p>

          <div className="relative z-10 mt-8 flex w-full flex-col justify-center gap-2.5 sm:w-auto sm:flex-row">
            <Link
              href={GET_STARTED_HREF}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-white px-6 text-[14.5px] font-medium transition-colors hover:bg-white/90"
              style={{ color: "#14171a" }}
            >
              Get started
              <ArrowRightIcon size={16} className="size-4" />
            </Link>
            <Link
              href="/pricing"
              className="inline-flex h-11 items-center justify-center rounded-full border border-white/25 bg-white/10 px-6 text-[14.5px] font-medium text-white transition-colors hover:bg-white/15"
            >
              View pricing
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
