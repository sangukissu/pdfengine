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
  "Course syllabi, scanned book chapters, lecture handouts, and Canvas pages",
  "Small-town agendas, board minutes, public notices, fee schedules, and policies",
  "Blank clinic intake forms, consent packets, and patient care guides (no PHI)",
  "Dual output: clean WCAG 2.1 AA web page, Canvas HTML snippet, fillable web form, and rebuilt PDF/UA-1",
];

const WORKFLOW_LINKS = [
  { href: "/research/2026-public-pdf-accessibility-study", title: "2026 Public PDF Study", note: "99 of 100 real public PDFs failed — open CSV" },
  { href: "/free-pdf-accessibility-checker", title: "Mac & Linux PDF/UA checker", note: "No Windows PAC 2026 install required" },
  { href: "/canvas-ally-pdf-fixer", title: "Fix red Canvas Ally scores", note: "Turn scanned syllabi into Canvas Pages & PDF/UA-1" },
  { href: "/pdf-to-accessible-html", title: "Replace PDFs with WCAG HTML", note: "Clean mobile web pages you host and own" },
  { href: "/accessible-pdf-forms", title: "Blank PDF to HTML web forms", note: "Fillable PDF/UA-1 + script-free WCAG forms" },
  { href: "/pdf-remediation-cost-calculator", title: "ADA Title II & HHS 504 calculator", note: "Model deadlines & compare packs vs. agencies" },
  { href: "/guides/hhs-section-504-healthcare-clinic-pdfs", title: "HHS Section 504 clinic guide", note: "May 2027/2028 rules for blank clinic forms" },
  { href: "/alternatives/docaccessible", title: "PDFtoUA vs. DocAccessible & Acrobat", note: "Honest 2026 self-serve comparison" },
  { href: "/trust", title: "Trust, privacy & VPAT 2.5Rev", note: "Zero AI training, 14-day purge & subprocessors" },
];

const HOME_FAQS: FaqItem[] = [
  {
    q: "What do I get when I fix a PDF?",
    a: "Dual outputs from one run: a rebuilt PDF/UA-1 file that passes all 87 automated ISO 14289-1 checks (with keyboard-fillable fields for forms), a clean mobile-friendly WCAG 2.1 AA web page, and a Canvas/CMS HTML snippet so you can replace broken PDFs instead of bolting on overlays. Form PDFs also export a standalone accessible HTML5 web form.",
  },
  {
    q: "Does this mean 100% automated ADA Title II or WCAG compliance?",
    a: "No — and be wary of any tool claiming 100% automated compliance. Matterhorn Protocol 1.1 defines 87 machine-checkable failure conditions and 47 checks requiring human judgment. PDFtoUA passes all 87 automated PDF/UA-1 checks and opens straight into side-by-side Review Studio so you verify reading order, tables, and alt text in about 2 minutes before publishing.",
  },
  {
    q: "Can I test a real PDF before paying?",
    a: "Yes. Sign in with a free account (no credit card required) to convert 1 complete document of up to 5 pages free — experiencing Review Studio, the rebuilt PDF/UA-1, WCAG 2.1 AA web page, and Canvas HTML snippet before buying a pack.",
  },
  {
    q: "Does it work on scanned PDFs where I can't highlight text?",
    a: "Yes. We read scanned pages via Vision OCR, pull out the text, headings, tables, and charts, exclude decorative stamps and letterheads, and show everything side by side with the scanned page in Review Studio so you can spot-check names, emails, and figures in minutes.",
  },
  {
    q: "What happens if a PDF can't be fixed or already passes?",
    a: "Password-locked PDFs, dynamic XFA forms, portfolios, blueprints, and files over 150 pages are blocked upfront at $0. Every job runs all 87 automated PDF/UA-1 checks first — if your file already passes or can't pass automated verification, your pages (or free trial) return automatically.",
  },
  {
    q: "Will my rebuilt PDF keep the exact graphic layout of a brochure or court form?",
    a: "No, and we tell you upfront. PDFtoUA uses Semantic Reflow Rebuild to replace broken print layouts with clean, mobile-friendly HTML and high-contrast PDF/UA-1. Do not use reflowed PDFs for legally locked court/IRS forms, signed contracts, or branded print brochures — see real before and after files on /examples first.",
  },
  {
    q: "Do I need an annual contract or sales call to buy pages?",
    a: "No. After your 1 free document (up to 5 pages), buy non-expiring packs from Starter ($24 / 60p) up to Department ($899 / 5,000p — safely under $1,000 P-card caps), or choose our $49/month Agency / Team plan (200 rolling pages/month, cancel anytime).",
  },
  {
    q: "What happens to my file — and can I upload student or patient records?",
    a: "Files stay on your device during the browser quick check. Uploaded files are encrypted in transit and at rest, processed via Google's paid Gemini API under zero-training terms, and auto-deleted after 14 days — or purged immediately with 'Delete my files now'. Public and instructional files only: never upload FERPA student records or HIPAA/PHI patient data.",
  },
  {
    q: "Can I edit image descriptions or headings after fixing?",
    a: "Yes. Inside Review Studio you can edit text, headings, table headers, image descriptions, and reading order, then rebuild your PDF, web page, and Canvas files as many times as needed at zero extra cost.",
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
              Replace broken PDFs with clean web pages and PDF/UA-1.
            </h1>

            <p className="mt-3.5 max-w-[44rem] text-pretty text-[15.5px] leading-[1.58] text-ink-5 sm:mt-4 sm:text-[16.5px]">
              Passes all 87 automated PDF/UA-1 checks + side-by-side Review Studio to verify reading order, tables, and
              alt text in 2 minutes. Export clean WCAG 2.1 AA HTML, Canvas LMS snippets, and rebuilt PDF/UA-1 — built
              for agencies, small towns, instructors, and clinics without sales calls.
            </p>

            <div className="mt-5 flex w-full flex-col justify-center gap-2.5 sm:mt-6 sm:w-auto sm:flex-row">
              <Link href={GET_STARTED_HREF} className={PRIMARY}>
                Try 1 document free (up to 5 pages)
                <ArrowChip />
              </Link>
              <Link href="#pricing" className={SECONDARY}>
                See pricing
              </Link>
            </div>

            <p className="mt-3 text-[13px] text-ink-6">
              1st document free (up to 5 pages, signed in) · Works on Mac, Linux &amp; Windows ·{" "}
              <Link href="/trust" className={INLINE_LINK}>
                Trust &amp; Privacy
              </Link>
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
          title={["First document free.", "Packs that fit under $1,000 P-cards."]}
          lead="Convert 1 complete document (up to 5 pages) free, then pick non-expiring packs from $24 or our $49/month Agency plan."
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
            Try your first document free (up to 5 pages) and inspect Review Studio, rebuilt PDF/UA-1, and Canvas HTML
            before buying a pack.
          </p>

          <div className="relative z-10 mt-8 flex w-full flex-col justify-center gap-2.5 sm:w-auto sm:flex-row">
            <Link
              href={GET_STARTED_HREF}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-white px-6 text-[14.5px] font-medium transition-colors hover:bg-white/90"
              style={{ color: "#14171a" }}
            >
              Try 1 document free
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
