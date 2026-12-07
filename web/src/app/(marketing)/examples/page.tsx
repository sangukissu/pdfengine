import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRightIcon } from "@/components/icons";
import examples from "@/data/examples.json";
import { GET_STARTED_HREF } from "@/data/site";
import { buildSeoMetadata } from "@/lib/seo/metadata";
import { buildBreadcrumbSchema } from "@/lib/seo/schema";
import { JsonLd } from "@/components/seo/seo-primitives";
import { ArrowChip, FOCUS, H1_DISPLAY, H2, LEAD, ON_PLATE_SM, PLATE, PRIMARY, RAISED, SITE_COLUMN } from "@/components/app/ui";

export const metadata: Metadata = buildSeoMetadata({
  path: "/examples",
  title: "Before and after: real PDFs, fixed",
  description:
    "Public documents run through the same steps as a paid job: the original, the accessible PDF, and the web page, with full PDF/UA-1 verification results and word and number counts.",
});

type Example = (typeof examples)[number];

function n(value: number): string {
  return value.toLocaleString("en-US");
}

function Fact({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="plate-corners-xs bg-surface-2 px-4 py-3">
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
        <Image src={src} alt={alt} width={640} height={828} className="h-auto w-full" sizes="(min-width: 1024px) 360px, 45vw" />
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
    <article aria-labelledby={`${ex.slug}-title`} className={`${PLATE} p-1.5 sm:p-2`}>
      <div className="px-4 pb-4 pt-4 sm:px-5 sm:pt-5">
        <p className="text-[13px] text-ink-6">
          {ex.kind} · {n(ex.pages)} {ex.pages === 1 ? "page" : "pages"} · {ex.origin}
        </p>
        <h2 id={`${ex.slug}-title`} className={`mt-1.5 ${H2}`}>
          {ex.title}
        </h2>
      </div>

      <div className="grid gap-1.5 sm:gap-2 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className={`${RAISED} grid grid-cols-2 gap-3 p-3 sm:gap-4 sm:p-4`}>
          <Shot
            src={`${base}/original.png`}
            label={`Original, page ${ex.shownPage}`}
            alt={`Page ${ex.shownPage} of the original PDF`}
          />
          <Shot
            src={`${base}/accessible.png`}
            label={`Fixed, page ${ex.shownPage}`}
            alt={`Page ${ex.shownPage} of the accessible PDF`}
          />
        </div>

        <div className={`${RAISED} flex flex-col gap-2 p-3 sm:p-4`}>
          <Fact
            label="PDF/UA-1 (ISO 14289-1) failed checks"
            value={`${n(ex.before.failedChecks)} → ${n(ex.after.failedChecks)}`}
            note={`${n(ex.after.passedChecks)} checks pass in the fixed file.`}
          />
          {f ? (
            <Fact
              label="Words and numbers that match the original"
              value={`${n(f.wordsMatched)} of ${n(f.wordsTotal)} words${f.numbersTotal ? `, ${n(f.numbersMatched ?? 0)} of ${n(f.numbersTotal)} numbers` : ""}`}
              note={
                skipped > 0
                  ? `Counted on ${n(f.pagesCompared)} of ${n(f.pagesTotal)} pages. The ${n(skipped)} scanned ${skipped === 1 ? "page has" : "pages have"} no reliable text to count against, so they're checked by eye in the editor.`
                  : undefined
              }
            />
          ) : (
            <Fact label="Words and numbers" value="Scanned" note="No reliable text to count against; checked by eye in the editor." />
          )}
          <ul className="mt-auto flex flex-wrap gap-1.5 pt-2">
            {files.map((file) => (
              <li key={file.href}>
                <a href={file.href} target="_blank" rel="noopener noreferrer" className={`${ON_PLATE_SM} ${FOCUS}`}>
                  {file.label}
                  <ArrowUpRightIcon size={14} className="size-3.5 text-ink-6" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </article>
  );
}

export default function ExamplesPage() {
  return (
    <div className="flex flex-col gap-16 pb-10 pt-10 sm:gap-20 sm:pt-16">
      <JsonLd data={buildBreadcrumbSchema([{ name: "Home", path: "/" }, { name: "Examples", path: "/examples" }])} />
      <section className={SITE_COLUMN}>
        <div className="mx-auto flex max-w-[44rem] flex-col items-center text-center">
          <h1 className={H1_DISPLAY}>
            Before and after.
            <span className="text-ink-6"> Real files, as they came out.</span>
          </h1>
          <p className={`mt-5 max-w-[38rem] ${LEAD}`}>
            <span className="text-ink">Public documents, fixed by the same steps as a paid job.</span> Open the original,
            the accessible PDF, and the web page—and inspect them directly in your validator or screen reader. Nothing was touched up by hand.
          </p>
        </div>
      </section>

      <section aria-label="Examples" className={`${SITE_COLUMN} flex flex-col gap-4`}>
        {examples.map((ex) => (
          <ExampleCard key={ex.slug} ex={ex} />
        ))}
      </section>

      <section className={SITE_COLUMN}>
        <div className={`${PLATE} p-1.5 sm:p-2`}>
          <div className={`${RAISED} flex flex-col items-start justify-between gap-5 p-6 sm:flex-row sm:items-center sm:p-8`}>
            <div>
              <p className={H2}>
                Now fix yours.
                <span className="text-ink-6"> Review before you publish.</span>
              </p>
              <p className="mt-2 text-[14.5px] leading-[1.6] text-ink-5">$0.50 a page. Your first full PDF/UA check is on us.</p>
            </div>
            <Link href={GET_STARTED_HREF} className={PRIMARY}>
              Get started
              <ArrowChip />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
