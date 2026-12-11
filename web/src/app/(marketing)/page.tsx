import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRightIcon } from "@/components/icons";
import { GET_STARTED_HREF, SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE, SUPPORT_EMAIL } from "@/data/site";
import { buildSeoMetadata } from "@/lib/seo/metadata";
import { buildFaqSchema, buildSoftwareApplicationSchema } from "@/lib/seo/schema";
import { JsonLd } from "@/components/seo/seo-primitives";
import { PricingGrid } from "@/components/pricing-grid";
import { LiveShowcase } from "@/components/marketing/live-showcase";
import { TownCanvas } from "@/components/marketing/town/town-canvas";
import { WhoItsFor } from "@/components/marketing/town/who-its-for";
import { CostScale } from "@/components/marketing/cost-scale";
import { FaqAccordion, type FaqItem } from "@/components/marketing/faq-accordion";
import { SectionHead } from "@/components/marketing/reveal";
import {
  ArrowChip,
  FOCUS,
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
      {/* Hero: the town written in its own documents, fixing itself from broken text into clean colour */}
      <section className="relative isolate overflow-clip sm:min-h-[clamp(740px,calc(100svh-56px),900px)]">
        <div className={`${SITE_COLUMN} relative pt-10 sm:pt-[clamp(40px,7vh,84px)]`}>
          <div className="relative mx-auto flex max-w-[52rem] flex-col items-center text-center">
            {/* The page's own ground behind the words, so they never sit on the painting */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -inset-x-24 -top-16 bottom-0 -z-10 sm:-bottom-24"
              style={{ background: "radial-gradient(closest-side, var(--surface) 72%, transparent)" }}
            />
            <h1 className="text-balance text-[clamp(42px,6.4vw,80px)] font-medium leading-[0.98] tracking-[-0.055em] text-ink">
              Make your PDFs accessible.
            </h1>

            <p className="mt-5 max-w-[37rem] text-pretty text-[16px] leading-[1.55] text-ink-6 sm:mt-6 sm:text-[18px]">
              <span className="text-ink">Upload a PDF, get back a PDF/UA-1 file and a clean web page.</span> Every file
              passes all 87 automated checks, and you review it side by side before you publish.
            </p>

            <div className="mt-7 flex w-full flex-col justify-center gap-2.5 sm:mt-8 sm:w-auto sm:flex-row">
              <Link href={GET_STARTED_HREF} className={PRIMARY}>
                Get started
                <ArrowChip />
              </Link>
              <Link href="#pricing" className={SECONDARY}>
                See pricing
              </Link>
            </div>

            <p className="mt-4 text-[13.5px] text-ink-6">Your first document is free, up to 5 pages. No sales call.</p>
          </div>
        </div>
        {/* Phones: the town stands under the words; wider screens: it fills the hero behind them */}
        <TownCanvas
          view="hero"
          eager
          className="relative mt-4 h-[400px] w-full sm:absolute sm:inset-0 sm:-z-10 sm:mt-0 sm:h-full"
        />
      </section>

      {/* Real before & after interactive showcase */}
      <LiveShowcase />

      {/* Who it's for: the town up close, one building per buyer, with the files that come back */}
      <WhoItsFor />

      {/* Drawn to scale — cost & time comparison */}
      <CostScale />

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

      {/* Closing: the same town at dusk, every window lit */}
      <section aria-labelledby="closing-title" className={SITE_COLUMN}>
        <div
          className="plate-corners relative isolate flex flex-col items-center overflow-hidden px-6 pt-14 text-center sm:pt-20"
          style={{
            minHeight: 660,
            background:
              "linear-gradient(180deg, #0a3a8e 0%, #1248a1 18%, #2254ae 36%, #4961b0 52%, #6c68ab 62%, #a16d95 72%, #ca757b 80%)",
          }}
        >
          <TownCanvas view="close" dusk className="absolute inset-0 -z-10 h-full w-full" />
          <h2 id="closing-title" className={`max-w-xl ${H2_DISPLAY}`} style={{ color: "#ffffff" }}>
            Fix your first PDF tonight.{" "}
            <span style={{ color: "rgba(255,255,255,0.7)" }}>The first document is on us.</span>
          </h2>
          <div className="mt-8 flex w-full flex-col justify-center gap-2.5 sm:w-auto sm:flex-row">
            <Link
              href={GET_STARTED_HREF}
              className={`inline-flex h-11 items-center justify-center gap-2 rounded-full bg-white px-6 text-[15px] font-medium transition-colors hover:bg-white/90 ${FOCUS}`}
              style={{ color: "#0b2a63" }}
            >
              Get started
              <ArrowRightIcon size={16} className="size-4" />
            </Link>
            <Link
              href="/examples"
              className={`inline-flex h-11 items-center justify-center rounded-full bg-white/15 px-6 text-[15px] font-medium text-white transition-colors hover:bg-white/25 ${FOCUS}`}
            >
              See real examples
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
