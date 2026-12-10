import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRightIcon, CircleCheckIcon } from "@/components/icons";
import examples from "@/data/examples.json";
import { GET_STARTED_HREF } from "@/data/site";
import { buildSeoMetadata } from "@/lib/seo/metadata";
import { buildBreadcrumbSchema } from "@/lib/seo/schema";
import { JsonLd } from "@/components/seo/seo-primitives";
import {
  ArrowChip,
  EYEBROW,
  FOCUS,
  H1_DISPLAY,
  H2,
  INLINE_LINK,
  LEAD,
  ON_PLATE_SM,
  PLATE,
  PRIMARY,
  RAISED,
  SITE_COLUMN,
} from "@/components/app/ui";

export const metadata: Metadata = buildSeoMetadata({
  path: "/examples",
  title: "Before & After PDF Examples: Forms, Scans, Syllabi, Agendas & Multilingual",
  description:
    "Inspect 6 real public PDFs remediated to 0 failed ISO 14289-1 (PDF/UA-1) checks: a U.S. Courts fillable form, 1976 NASA scan, 20-page syllabus, board agenda, K-12 Spanish form, and 2-column IRS guide.",
  keywords: [
    "accessible pdf examples before and after",
    "pdf/ua-1 remediation proof",
    "scanned pdf accessibility example",
    "accessible fillable pdf form example",
    "wcag 2.1 aa html from pdf example",
  ],
});

type Example = (typeof examples)[number];

function n(value: number): string {
  return value.toLocaleString("en-US");
}

function Fact({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="plate-corners-xs min-w-0 bg-surface-2 px-4 py-3">
      <p className="text-[12.5px] text-ink-6">{label}</p>
      <p className="mt-1 text-[17px] font-medium tracking-[-0.02em] text-ink tabular-nums">{value}</p>
      {note && <p className="mt-0.5 text-[12.5px] leading-[1.45] text-ink-6">{note}</p>}
    </div>
  );
}

function Shot({ src, label, alt }: { src: string; label: string; alt: string }) {
  return (
    <figure className="flex min-w-0 flex-col gap-2">
      <div className="plate-corners-xs overflow-hidden bg-white shadow-[var(--plate-ring)]">
        <Image
          src={src}
          alt={alt}
          width={640}
          height={828}
          className="h-auto w-full"
          sizes="(min-width: 1024px) 360px, 45vw"
        />
      </div>
      <figcaption className="px-1 text-[13px] text-ink-6">{label}</figcaption>
    </figure>
  );
}

function ExampleCard({ ex }: { ex: Example }) {
  const base = `/examples/${ex.slug}`;
  const f = ex.fidelity;
  const skipped = f ? f.pagesTotal - f.pagesCompared : 0;
  const files = [
    { href: `${base}/original.pdf`, label: "Original PDF" },
    { href: `${base}/accessible.pdf`, label: "Accessible PDF" },
    { href: `${base}/page.html`, label: "Web page" },
    ...(ex.files.webForm ? [{ href: `${base}/web-form.html`, label: "Web form" }] : []),
  ];

  return (
    <article
      id={ex.slug}
      aria-labelledby={`${ex.slug}-title`}
      className={`${PLATE} scroll-mt-24 p-1.5 sm:p-2`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 px-4 pb-4 pt-4 sm:px-5 sm:pt-5">
        <div className="min-w-0">
          <p className="text-[13px] text-ink-6">
            {ex.kind} · {n(ex.pages)} {ex.pages === 1 ? "page" : "pages"} · {ex.origin}
          </p>
          <h2 id={`${ex.slug}-title`} className={`mt-1.5 ${H2}`}>
            {ex.title}
          </h2>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-good/25 bg-good/10 px-3 py-1 text-[12.5px] font-medium text-good">
          <CircleCheckIcon size={14} />
          0 failed PDF/UA-1 checks
        </span>
      </div>

      <div className="grid gap-1.5 sm:gap-2 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className={`${RAISED} grid min-w-0 grid-cols-1 gap-3 p-3 sm:grid-cols-2 sm:gap-4 sm:p-4`}>
          <Shot
            src={`${base}/original.png`}
            label={`Original, page ${ex.shownPage}`}
            alt={`Page ${ex.shownPage} of the original ${ex.kind.toLowerCase()}`}
          />
          <Shot
            src={`${base}/accessible.png`}
            label={`Fixed, page ${ex.shownPage}`}
            alt={`Page ${ex.shownPage} of the accessible rebuilt ${ex.kind.toLowerCase()}`}
          />
        </div>

        <div className={`${RAISED} flex min-w-0 flex-col gap-2 p-3 sm:p-4`}>
          <Fact
            label="PDF/UA-1 (ISO 14289-1) failed checks"
            value={`${n(ex.before.failedChecks)} → ${n(ex.after.failedChecks)}`}
            note={`${n(ex.after.passedChecks)} checks pass in the fixed file.`}
          />
          {f ? (
            <Fact
              label="Words and numbers matched against the original"
              value={`${n(f.wordsMatched)} of ${n(f.wordsTotal)} words${f.numbersTotal ? `, ${n(f.numbersMatched ?? 0)} of ${n(f.numbersTotal)} numbers` : ""}`}
              note={
                skipped > 0
                  ? `Counted on ${n(f.pagesCompared)} of ${n(f.pagesTotal)} pages. The ${n(skipped)} scanned ${skipped === 1 ? "page has" : "pages have"} no reliable text to count against, so they're checked by eye in Studio.`
                  : `Verified across all ${n(f.pagesTotal)} ${f.pagesTotal === 1 ? "page" : "pages"}.`
              }
            />
          ) : (
            <Fact
              label="Words and numbers"
              value="Image-only scan (OCR)"
              note="No original text layer to count against; verified side by side in Studio."
            />
          )}
          {ex.slug === "subpoena-form" && (
            <p className="plate-corners-xs border border-edge/[0.08] bg-surface-2 px-3.5 py-2.5 text-[12.5px] leading-[1.5] text-ink-5">
              <strong className="font-medium text-ink">Scope note:</strong> Reflow &amp; HTML web-form benchmark only —
              do not submit a reflowed PDF where court or tax rules mandate fixed original box geometry.
            </p>
          )}
          <div className="mt-auto pt-2">
            <p className="mb-2 text-[12px] font-medium text-ink-6">Download &amp; inspect unedited outputs</p>
            <ul className="flex flex-wrap gap-2">
              {files.map((file) => (
                <li key={file.href}>
                  <a
                    href={file.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`touch-target relative ${ON_PLATE_SM} ${FOCUS}`}
                  >
                    {file.label}
                    <ArrowUpRightIcon size={14} className="size-3.5 text-ink-6" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </article>
  );
}

export default function ExamplesPage() {
  const totalBefore = examples.reduce((sum, ex) => sum + ex.before.failedChecks, 0);
  const totalPassed = examples.reduce((sum, ex) => sum + ex.after.passedChecks, 0);

  return (
    <div className="flex flex-col gap-16 pb-10 pt-10 sm:gap-20 sm:pt-16">
      <JsonLd data={buildBreadcrumbSchema([{ name: "Home", path: "/" }, { name: "Examples", path: "/examples" }])} />

      <section className={SITE_COLUMN}>
        <div className="mx-auto flex max-w-[46rem] flex-col items-center text-center">
          <p className={EYEBROW}>
            {examples.length} Real Public Documents · {n(totalBefore)} → 0 Failed Checks · {n(totalPassed)} Checks Passed
          </p>
          <h1 className={`mt-3.5 ${H1_DISPLAY}`}>
            Before and after.
            <span className="text-ink-6"> Real files, as they came out.</span>
          </h1>
          <p className={`mt-5 max-w-[40rem] ${LEAD}`}>
            <span className="text-ink">Real government, university, K-12, and scanned PDFs—never retouched by hand.</span>{" "}
            Download the original PDF, the verified PDF/UA-1 output, the WCAG 2.1 AA web page, and the HTML5 web form
            below and drop them straight into PAC 2026 or your screen reader. Want broader numbers? See our{" "}
            <Link href="/research/2026-public-pdf-accessibility-study" className={INLINE_LINK}>
              2026 audit of 100 public PDFs
            </Link>
            .
          </p>

          {/* Quick Jump Pills by PDF Type */}
          <nav aria-label="Jump to document type" className="mt-7 flex flex-wrap justify-center gap-2">
            {examples.map((ex) => (
              <a
                key={ex.slug}
                href={`#${ex.slug}`}
                className={`touch-target relative rounded-full border border-edge/[0.1] bg-surface-2 px-3.5 py-1.5 text-[13px] font-medium text-ink-3 transition-colors hover:border-primary/40 hover:text-ink ${FOCUS}`}
              >
                {ex.kind}
              </a>
            ))}
          </nav>
        </div>
      </section>

      <section aria-label="Before and after examples" className={`${SITE_COLUMN} flex flex-col gap-6`}>
        {examples.map((ex) => (
          <ExampleCard key={ex.slug} ex={ex} />
        ))}
      </section>

      <section className={SITE_COLUMN}>
        <div className={`${PLATE} p-1.5 sm:p-2`}>
          <div className={`${RAISED} flex flex-col items-start justify-between gap-5 p-6 sm:flex-row sm:items-center sm:p-8`}>
            <div className="min-w-0">
              <p className={H2}>
                Now test your own PDF.
                <span className="text-ink-6"> Review before you publish.</span>
              </p>
              <p className="mt-2 text-[14.5px] leading-[1.6] text-ink-5">
                Your first complete document (up to 5 pages) is free. Non-expiring packs run $24–$899 ($0.18–$0.40/page).
              </p>
            </div>
            <Link href={GET_STARTED_HREF} className={`${PRIMARY} shrink-0`}>
              Get started
              <ArrowChip />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
