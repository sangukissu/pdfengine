"use client";

import { useState } from "react";
import Link from "next/link";
import { CircleCheckIcon, CircleXIcon, FileIcon } from "@/components/icons";
import {
  FOCUS,
  INLINE_LINK,
  PLATE,
  RAISED,
  SEGMENT,
  SEGMENTS,
  SEGMENT_OFF,
  SEGMENT_ON,
} from "@/components/app/ui";

interface BenchmarkSample {
  id: string;
  label: string;
  title: string;
  source: string;
  pages: number;
  beforeFailed: number;
  afterFailed: number;
  afterPassed: number;
  fidelity: string;
  outputs: string;
  checks: readonly {
    name: string;
    before: string;
    after: string;
  }[];
}

const SAMPLES: readonly BenchmarkSample[] = [
  {
    id: "ao88",
    label: "Court Form (AO 88)",
    title: "Subpoena to Appear and Testify (U.S. Courts Form AO 88)",
    source: "United States Courts · 3 pages · Interactive AcroForm",
    pages: 3,
    beforeFailed: 859,
    afterFailed: 0,
    afterPassed: 18306,
    fidelity: "1,428 of 1,435 words · 29 of 29 numbers matched",
    outputs: "PDF/UA-1 + WCAG 2.1 AA HTML + Script-free HTML5 Web Form",
    checks: [
      {
        name: "Structure tags & PDF/UA-1 metadata",
        before: "Untagged form stream; missing XMP pdfuaid:part=1",
        after: "Complete <Document> tree, XMP PDF/UA-1 & DisplayDocTitle",
      },
      {
        name: "Interactive form fields (Clause 7.18)",
        before: "Unlabeled widgets outside <Form> tags; broken tab order",
        after: "Tagged <Form> widgets, descriptive /TU tooltips & /Tabs /S",
      },
      {
        name: "Nested legal outlines & headings",
        before: "Flat paragraphs with manual spacing & skipped hierarchy",
        after: "Strict H1–H3 nesting and recursive <L>/<LI> legal outline lists",
      },
      {
        name: "Control border & text contrast",
        before: "Hairline light borders failing WCAG 1.4.11",
        after: ">= 17.7:1 body text and >= 7.2:1 enclosed field borders",
      },
    ],
  },
  {
    id: "nasa",
    label: "1976 NASA Scan",
    title: "NASTRAN Technical Report (NASA CR-2674, 1976)",
    source: "NASA Technical Reports Server · Image-only scan",
    pages: 1,
    beforeFailed: 346,
    afterFailed: 0,
    afterPassed: 1982,
    fidelity: "Scanned page (no original text layer — verified side by side in Studio)",
    outputs: "PDF/UA-1 + WCAG 2.1 AA HTML + Canvas HTML",
    checks: [
      {
        name: "Selectable Unicode text (WCAG 1.4.5)",
        before: "Picture of text — screen readers announce a blank page",
        after: "Full Vision OCR with embedded Unicode fonts & /ToUnicode CMaps",
      },
      {
        name: "Structure tree & headings",
        before: "0 structure tags, 0 headings, no catalog language",
        after: "Sequential headings, paragraphs & BCP-47 language metadata",
      },
      {
        name: "Text contrast (WCAG 1.4.3)",
        before: "Faded 1976 grey photocopy background noise",
        after: "Crisp high-contrast reflowed typography (>= 17.7:1)",
      },
      {
        name: "ISO 14289-1 validation gate",
        before: "346 failed ISO 14289-1 checks",
        after: "0 failed checks · 1,982 checks passed",
      },
    ],
  },
  {
    id: "syllabus",
    label: "20p University Syllabus",
    title: "Public University Biology Syllabus (20 Pages)",
    source: "Higher-Ed Benchmark · 32 headings · 122 links",
    pages: 20,
    beforeFailed: 1004,
    afterFailed: 0,
    afterPassed: 9400,
    fidelity: "99.8% word recall · 100% numeric recall across all 20 pages",
    outputs: "PDF/UA-1 + WCAG 2.1 AA HTML + Canvas Page snippet",
    checks: [
      {
        name: "Document structure & headings",
        before: "1,004 failed ISO 14289-1 checks; broken heading jumps",
        after: "32 sequentially nested headings + clickable PDF bookmarks",
      },
      {
        name: "Hyperlinks (Clause 7.18.5)",
        before: "Unnested link annotations missing /Contents descriptions",
        after: "122 tagged <Link> annotations with /Contents & /Tabs /S",
      },
      {
        name: "Figures & grading tables",
        before: "Unlabeled figure and missing table header scope",
        after: "Cropped figure queued in Studio + scoped table headers",
      },
      {
        name: "Canvas LMS readiness",
        before: "Red/orange Ally score on multi-page policy document",
        after: "Zero-error PDF/UA-1 plus paste-ready Canvas Page HTML",
      },
    ],
  },
];

export function SampleCheckerReport() {
  const [activeId, setActiveId] = useState<string>(SAMPLES[0]!.id);
  const current = SAMPLES.find((s) => s.id === activeId) ?? SAMPLES[0]!;

  return (
    <div className={`${PLATE} p-1.5 sm:p-2`}>
      <div className={`${RAISED} min-w-0 p-5 sm:p-6`}>
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-edge/[0.08] pb-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <FileIcon size={16} className="shrink-0 text-primary-text" />
            <p className="text-[14px] font-medium text-ink">
              Real audit snapshots (same pipeline as paid jobs)
            </p>
          </div>
          <div role="tablist" aria-label="Sample audited documents" className={`${SEGMENTS} max-w-full flex-wrap`}>
            {SAMPLES.map((sample) => {
              const selected = sample.id === current.id;
              return (
                <button
                  key={sample.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveId(sample.id)}
                  className={`${SEGMENT} ${selected ? SEGMENT_ON : SEGMENT_OFF}`}
                >
                  {sample.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h3 className="text-[18px] font-medium tracking-[-0.02em] text-ink">{current.title}</h3>
              <p className="mt-1 text-[13.5px] text-ink-6">{current.source}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1 text-[13px] font-medium tabular-nums text-bad">
                <CircleXIcon size={14} />
                Before: {current.beforeFailed.toLocaleString("en-US")} failed
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1 text-[13px] font-medium tabular-nums text-good">
                <CircleCheckIcon size={14} />
                After: {current.afterFailed} failed
              </span>
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {current.checks.map((item) => (
              <div
                key={item.name}
                className="rounded-xl border border-edge/[0.07] bg-surface-2 p-4"
              >
                <p className="text-[14px] font-medium text-ink">{item.name}</p>
                <p className="mt-2 flex items-start gap-2 text-[13px] leading-[1.45] text-ink-6">
                  <CircleXIcon size={14} className="mt-0.5 shrink-0 text-bad" />
                  <span>{item.before}</span>
                </p>
                <p className="mt-1.5 flex items-start gap-2 text-[13px] leading-[1.45] text-ink-3">
                  <CircleCheckIcon size={14} className="mt-0.5 shrink-0 text-good" />
                  <span>{item.after}</span>
                </p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-edge/[0.08] pt-4 text-[13px] text-ink-6">
            <div>
              <span className="font-medium text-ink-3">Fidelity:</span> {current.fidelity} ·{" "}
              <span className="font-medium text-ink-3">Outputs:</span> {current.outputs}
            </div>
            <Link href="/examples" className={`touch-target relative shrink-0 ${INLINE_LINK} ${FOCUS}`}>
              Inspect raw before &amp; after files
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
