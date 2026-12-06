"use client";

import { Check, Download, FileCode2, FileText, FileUp, GraduationCap, SquarePen } from "lucide-react";
import { SITE_COLUMN } from "@/components/app/ui";
import { DitherPattern } from "./dither-pattern";
import { SectionHead } from "./reveal";

/**
 * Step 01 decorative UI preview (aria-hidden): clean PDF drop stage + upfront page & price check.
 */
function DropAndCheckGraphic() {
  return (
    <div
      aria-hidden="true"
      className="flex min-h-[196px] w-full max-w-[20.5rem] flex-col justify-between rounded-xl border border-edge/[0.08] bg-surface p-3.5 text-left select-none"
    >
      <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-edge/15 bg-surface-2/60 px-4 py-4 text-center">
        <span className="grid size-8 place-items-center rounded-lg border border-edge/[0.08] bg-surface text-primary-text">
          <FileUp className="size-4" strokeWidth={1.9} />
        </span>
        <span className="mt-2 text-[12.5px] font-medium text-ink">Course-Syllabus.pdf</span>
        <span className="mt-0.5 text-[11px] text-ink-6">Checked before you pay</span>
      </div>

      <div className="mt-3 grid grid-cols-3 divide-x divide-edge/[0.07] border-t border-edge/[0.06] pt-2.5 text-center">
        <div>
          <div className="text-[12px] font-medium text-bad">Untagged</div>
          <div className="text-[10px] text-ink-6">Status</div>
        </div>
        <div>
          <div className="font-mono text-[12px] font-semibold text-ink tabular-nums">12</div>
          <div className="text-[10px] text-ink-6">Pages</div>
        </div>
        <div>
          <div className="font-mono text-[12px] font-semibold text-primary-text tabular-nums">$6.00</div>
          <div className="text-[10px] text-ink-6">To fix</div>
        </div>
      </div>
    </div>
  );
}

/**
 * Step 02 decorative UI preview (aria-hidden): miniature page figure beside editable alt-text box.
 */
function StudioReviewGraphic() {
  return (
    <div
      aria-hidden="true"
      className="flex min-h-[196px] w-full max-w-[20.5rem] flex-col justify-between rounded-xl border border-edge/[0.08] bg-surface p-3.5 text-left select-none"
    >
      <div className="flex items-center justify-between border-b border-edge/[0.06] pb-2 text-[11px]">
        <span className="font-medium text-ink">Image descriptions</span>
        <span className="text-[10.5px] text-ink-6">Side-by-side review</span>
      </div>

      <div className="my-2.5 grid flex-1 grid-cols-[88px_minmax(0,1fr)] gap-2.5">
        <div className="flex flex-col justify-between rounded-lg border border-edge/[0.08] bg-surface-2 p-2">
          <div className="space-y-1">
            <div className="h-1.5 w-4/5 rounded-full bg-ink/70" />
            <div className="h-1 w-full rounded-full bg-edge/15" />
          </div>
          <div className="my-1.5 rounded border border-primary/50 bg-surface p-1.5">
            <div className="flex h-7 items-end justify-between gap-1">
              <span className="w-full rounded-t-[1px] bg-primary/35" style={{ height: "40%" }} />
              <span className="w-full rounded-t-[1px] bg-primary/60" style={{ height: "65%" }} />
              <span className="w-full rounded-t-[1px] bg-primary/80" style={{ height: "80%" }} />
              <span className="w-full rounded-t-[1px] bg-primary" style={{ height: "100%" }} />
            </div>
          </div>
          <div className="text-center font-mono text-[9px] text-ink-6">Figure 1</div>
        </div>

        <div className="flex flex-col justify-between">
          <div className="rounded-lg border border-edge/[0.08] bg-surface-2/60 p-2 text-[11px] leading-[1.48] text-ink-2">
            Edit image descriptions, adjust headings, or mark decorative visuals right beside the original page.
          </div>
          <div className="mt-2 flex items-center justify-between text-[10.5px]">
            <span className="text-ink-6">Mark decorative</span>
            <span className="inline-flex items-center gap-1 font-medium text-good">
              <Check className="size-3" strokeWidth={2.6} />
              Saved
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

const EXPORT_FILES = [
  { name: "Accessible PDF", detail: "PDF/UA-1", Icon: FileText },
  { name: "Web page", detail: "WCAG 2.1 AA", Icon: FileCode2 },
  { name: "Web form", detail: "For forms", Icon: SquarePen },
  { name: "Canvas copy", detail: "Copy & paste", Icon: GraduationCap },
] as const;

/**
 * Step 03 decorative UI preview (aria-hidden): downloadable formats from DownloadsPanel.
 */
function DownloadsReadyGraphic() {
  return (
    <div
      aria-hidden="true"
      className="flex min-h-[196px] w-full max-w-[20.5rem] flex-col justify-between rounded-xl border border-edge/[0.08] bg-surface p-3.5 text-left select-none"
    >
      <div className="flex items-center justify-between border-b border-edge/[0.06] pb-2 text-[11px]">
        <span className="font-medium text-ink">Your files are ready</span>
        <span className="inline-flex items-center gap-1 font-medium text-primary-text">
          <Download className="size-3" />
          Download all
        </span>
      </div>

      <ul className="mt-1 flex flex-1 flex-col justify-between divide-y divide-edge/[0.06]">
        {EXPORT_FILES.map(({ name, detail, Icon }) => (
          <li key={name} className="flex items-center justify-between gap-2 py-2 text-[11.5px]">
            <span className="flex min-w-0 items-center gap-2 font-medium text-ink">
              <Icon className="size-3.5 shrink-0 text-primary-text" />
              <span className="truncate">{name}</span>
            </span>
            <span className="shrink-0 font-mono text-[10px] text-ink-6">{detail}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const STEPS = [
  {
    num: "01",
    title: "Upload and check free",
    body: "Add a PDF and see what accessibility issues it has, the page count, and exact cost before you pay a cent.",
    Graphic: DropAndCheckGraphic,
  },
  {
    num: "02",
    title: "Review only what needs eyes",
    body: "Approve image descriptions, mark decorative visuals, or adjust headings side by side with your original page.",
    Graphic: StudioReviewGraphic,
  },
  {
    num: "03",
    title: "Download ready files",
    body: "Export an accessible PDF (with interactive fields for forms), clean web page, and Canvas copy in one click.",
    Graphic: DownloadsReadyGraphic,
  },
] as const;

const WORKS_WITH = ["Canvas", "Blackboard", "WordPress", "Drupal", "CivicPlus", "NVDA · JAWS · VoiceOver"];

export function HowItWorks() {
  return (
    <section id="how-it-works" aria-labelledby="how-title" className={`${SITE_COLUMN} scroll-mt-24`}>
      <SectionHead
        id="how"
        title={["Three steps,", "from broken PDF to accessible files."]}
        lead="No desktop software to learn and no manual tag-tree editing. Review only what needs human eyes."
      />

      <ol className="m-0 mt-10 grid list-none gap-4 p-0 sm:mt-12 lg:grid-cols-3" data-ui="1">
        {STEPS.map(({ num, title, body, Graphic }) => (
          <li
            key={title}
            className="relative flex flex-col overflow-hidden rounded-2xl border border-edge/[0.06] bg-surface-2 pb-6"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-60 dark:opacity-35 [mask-image:radial-gradient(120%_110%_at_0%_0%,#000_0%,#000_16%,transparent_64%)]"
            >
              <DitherPattern color="teal" direction="up" cell={3} opacity={0.7} />
            </span>

            <div className="relative flex items-baseline gap-2.5 px-6 pt-5 pb-3">
              <span className="font-mono text-[13px] font-medium tabular-nums text-primary-text">{num}</span>
              <h3 className="text-[16px] font-medium tracking-[-0.02em] text-ink">{title}</h3>
            </div>

            <div className="relative flex flex-1 items-center justify-center px-5 py-3">
              <Graphic />
            </div>

            <p className="relative px-6 pt-2 text-[14px] leading-[1.6] text-ink-5">{body}</p>
          </li>
        ))}
      </ol>

      <div className="mt-9 flex flex-col items-center gap-2.5 sm:mt-10">
        <p className="text-[13px] text-ink-6">Ready for the platforms your team already publishes to</p>
        <ul
          aria-label="Compatible platforms"
          className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[14px] text-ink-4"
        >
          {WORKS_WITH.map((name, idx) => (
            <li key={name} className="flex items-center gap-5">
              {idx > 0 && (
                <span aria-hidden="true" className="text-ink-9">
                  ·
                </span>
              )}
              {name}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
