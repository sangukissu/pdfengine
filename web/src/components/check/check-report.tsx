"use client";

import { useRef, useState } from "react";
import { CheckIcon, FileUpIcon, LoaderIcon, LockIcon, MinusIcon, WarningIcon, XIcon } from "@/components/icons";
import type { BrowserCheckItem, BrowserCheckResult } from "@/lib/a11y/browser-check";
import { MAX_PAGES_PER_JOB } from "@/lib/a11y/limits";
import type { PendingChoice } from "@/lib/a11y/pending-file";
import { ArrowChip, FIELD_SM, FOCUS, H2, HELP, PRIMARY, ProgressBar, RAISED, StatusPill } from "@/components/app/ui";

const MAX_BYTES = 50 * 1024 * 1024;

export function fileProblem(file: File): string | null {
  if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
    return "That isn't a PDF. Choose a .pdf file.";
  }
  if (file.size <= 0) return "That PDF is empty.";
  if (file.size > MAX_BYTES) return "That PDF is over 50 MB. Split it into smaller files and check each one.";
  return null;
}

function plural(n: number, one: string, many = `${one}s`) {
  return `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
}

/** The big place to put a PDF. Clicking, Enter or a drop all pick the file. */
export function DropStage({
  heading,
  sub,
  busy,
  progress,
  busyLabel,
  onFile,
  onHover,
}: {
  heading: string;
  sub: string;
  busy: boolean;
  /** 0..1 while reading pages; null for an indeterminate bar. */
  progress: number | null;
  busyLabel: string;
  onFile: (file: File) => void;
  onHover?: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        aria-label="Choose a PDF file to check"
        tabIndex={-1}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) onFile(f);
        }}
      />
      <div
        role="button"
        tabIndex={0}
        aria-label="Choose a PDF to check"
        aria-disabled={busy}
        onPointerEnter={onHover}
        onFocus={onHover}
        onKeyDown={(e) => {
          if (busy) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onClick={() => {
          if (!busy) inputRef.current?.click();
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (!busy) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setDragging(false);
          if (busy) return;
          const f = e.dataTransfer.files?.[0];
          if (f) onFile(f);
        }}
        className={`${RAISED} plate-dots group flex flex-col items-center justify-center px-5 py-11 text-center transition-[background-color,box-shadow] duration-150 sm:px-8 sm:py-14 ${FOCUS} ${
          dragging ? "bg-surface-2! shadow-[0_0_0_2px_var(--primary)]!" : "hover:bg-surface-2/40"
        }`}
      >
        <div aria-live="polite" className="flex w-full max-w-md flex-col items-center">
          {busy ? (
            <>
              <span className="plate-corners-xs grid size-12 place-items-center bg-surface-2 text-primary">
                <LoaderIcon size={20} className="size-5 animate-spin motion-reduce:animate-none" />
              </span>
              <p className="mt-4 text-[17px] font-medium tracking-[-0.02em] text-ink">{busyLabel}</p>
              <div className="mt-4 w-full max-w-xs">
                <ProgressBar value={progress} label="Checking the PDF" />
              </div>
              <p className="mt-3 inline-flex items-center gap-1.5 text-[13.5px] leading-[1.5] text-ink-6">
                <LockIcon size={14} className="size-3.5" />
                On your device. Nothing is uploaded yet.
              </p>
            </>
          ) : (
            <>
              <span className="plate-corners-xs grid size-12 place-items-center bg-surface-2 text-ink-3 transition-transform duration-200 group-hover:-translate-y-0.5 motion-reduce:transition-none">
                <FileUpIcon size={20} className="size-5" />
              </span>
              <p className="mt-4 text-balance text-[19px] font-medium tracking-[-0.025em] text-ink sm:text-[21px]">
                {heading}
              </p>
              <p className="mt-1.5 text-[14px] text-ink-5">{sub}</p>
              <span className={`${PRIMARY} mt-6`}>
                Choose a PDF
                <ArrowChip />
              </span>
            </>
          )}
        </div>
      </div>
    </>
  );
}

function CheckMark({ state }: { state: BrowserCheckItem["state"] }) {
  return (
    <span aria-hidden="true" className="mt-[2px] grid size-[18px] shrink-0 place-items-center rounded-full bg-surface">
      {state === "pass" ? (
        <CheckIcon size={12} className="size-3 text-good" />
      ) : state === "fail" ? (
        <XIcon size={12} className="size-3 text-bad" />
      ) : (
        <MinusIcon size={12} className="size-3 text-ink-6" />
      )}
    </span>
  );
}

/** What the check found, and for each problem what the fix does. */
export function CheckReport({ result, className = "" }: { result: BrowserCheckResult; className?: string }) {
  const applicable = result.checks.filter((c) => c.state !== "na");
  const passed = applicable.filter((c) => c.state === "pass").length;
  const clean = result.failing === 0;
  const scannedAll = result.pagesWithoutText.length === result.pageCount;
  const ordered = [...result.checks].sort(
    (a, b) => (a.state === "fail" ? 0 : a.state === "pass" ? 1 : 2) - (b.state === "fail" ? 0 : b.state === "pass" ? 1 : 2)
  );

  return (
    <div className={`${RAISED} p-5 sm:p-6 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <StatusPill tone={clean ? "good" : "warn"}>
          {clean ? "Quick check · Basic checks pass" : `Quick check · ${plural(result.failing, "problem")} found`}
        </StatusPill>
        <span className="max-w-full truncate text-[13px] text-ink-6">
          {result.filename} · {plural(result.pageCount, "page")}
        </span>
      </div>

      <h3 className={`mt-4 ${H2}`}>
        {clean ? (
          <>
            All {applicable.length} basic checks pass.
            <span className="text-ink-6"> The full PDF/UA-1 audit runs next and may still find deeper tag or font issues.</span>
          </>
        ) : (
          <>
            {passed} of {applicable.length} basic checks pass.
            <span className="text-ink-6"> Here&apos;s what a screen reader runs into.</span>
          </>
        )}
      </h3>

      <ul className="mt-5 grid gap-2 sm:grid-cols-2">
        {ordered.map((c) => (
          <li key={c.key} className="plate-corners-xs flex items-start gap-2.5 bg-surface-2 px-3.5 py-2.5 text-[13.5px]">
            <CheckMark state={c.state} />
            <div className="min-w-0">
              <p className="font-medium text-ink">
                {c.name}
                {c.state === "na" && <span className="sr-only"> (doesn&apos;t apply)</span>}
                {c.state === "fail" && <span className="sr-only"> (fails)</span>}
              </p>
              <p className="mt-0.5 text-[12.5px] leading-[1.45] text-ink-6">{c.found}</p>
              {c.state === "fail" && <p className="mt-1 text-[12.5px] leading-[1.45] text-ink-3">{c.fix}</p>}
            </div>
          </li>
        ))}
      </ul>

      {result.notes && result.notes.length > 0 && (
        <div
          role="note"
          aria-label="Before you pay"
          className="plate-corners-xs mt-4 flex items-start gap-2.5 border border-edge/[0.08] bg-surface-2 px-3.5 py-3 text-[12.5px] leading-[1.5] text-ink-3"
        >
          <WarningIcon size={16} className="mt-[2px] size-4 shrink-0 text-warn" />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            {result.notes.map((note, idx) => (
              <p key={idx}>{note}</p>
            ))}
          </div>
        </div>
      )}

      <div className="mt-5 flex flex-col gap-2 text-[13.5px] leading-[1.5] text-ink-5">
        {!scannedAll && result.wordCount > 0 && (
          <p>
            <span className="text-ink">
              {plural(result.wordCount, "word")} and {plural(result.numberCount, "number")}.
            </span>{" "}
            After the fix we count them again in the new file and show you how many match.
          </p>
        )}
        <p className="inline-flex items-center gap-1.5 text-ink-6">
          <LockIcon size={14} className="size-3.5 shrink-0" />
          Quick check on your device — your file hasn&apos;t been uploaded yet.
        </p>
      </div>
    </div>
  );
}

/** The pages to fix (at most 50 a job) and the owner's permission, when the file needs them. */
export function RangeAndAck({
  result,
  choice,
  onChange,
}: {
  result: BrowserCheckResult;
  choice: PendingChoice;
  onChange: (next: PendingChoice) => void;
}) {
  const tooLong = result.pageCount > MAX_PAGES_PER_JOB;
  const size = choice.end - choice.start + 1;
  const valid =
    Number.isInteger(choice.start) &&
    Number.isInteger(choice.end) &&
    choice.start >= 1 &&
    choice.end <= result.pageCount &&
    choice.end >= choice.start &&
    size <= MAX_PAGES_PER_JOB;

  return (
    <>
      {tooLong && (
        <div className="mt-5">
          <p className="text-[14px] leading-[1.55] text-ink-3">
            It has {result.pageCount} pages. We fix up to {MAX_PAGES_PER_JOB} at a time; check the file again for the
            rest.
          </p>
          <div className="mt-3 flex items-end gap-2">
            <label className="text-[13px] font-medium text-ink-5">
              From page
              <input
                type="number"
                min={1}
                max={result.pageCount}
                value={Number.isNaN(choice.start) ? "" : choice.start}
                onChange={(e) => onChange({ ...choice, start: e.target.valueAsNumber })}
                className={`${FIELD_SM} mt-1.5 w-24! text-center`}
              />
            </label>
            <label className="text-[13px] font-medium text-ink-5">
              to
              <input
                type="number"
                min={1}
                max={result.pageCount}
                value={Number.isNaN(choice.end) ? "" : choice.end}
                onChange={(e) => onChange({ ...choice, end: e.target.valueAsNumber })}
                className={`${FIELD_SM} mt-1.5 w-24! text-center`}
              />
            </label>
          </div>
          {!valid && (
            <p role="alert" className="mt-2 text-[13px] text-bad">
              Choose up to {MAX_PAGES_PER_JOB} pages between 1 and {result.pageCount}.
            </p>
          )}
        </div>
      )}

      {result.ownerRestricted && (
        <label className="plate-corners-xs mt-5 flex items-start gap-3 bg-surface-2 p-3.5 text-[14px] leading-[1.5] text-ink-3">
          <input
            type="checkbox"
            className="app-check mt-[2px]"
            checked={choice.ownerAck}
            onChange={(e) => onChange({ ...choice, ownerAck: e.target.checked })}
          />
          <span>
            I have the right to change this PDF.
            <span className={`${HELP} block`}>Its owner has locked it against copying.</span>
          </span>
        </label>
      )}
    </>
  );
}

export function defaultChoice(result: BrowserCheckResult): PendingChoice {
  return { start: 1, end: Math.min(result.pageCount, MAX_PAGES_PER_JOB), ownerAck: false };
}

/** Pages the choice covers, or 0 when it isn't valid yet. */
export function choicePages(result: BrowserCheckResult, choice: PendingChoice): number {
  const size = choice.end - choice.start + 1;
  const ok =
    Number.isInteger(choice.start) &&
    Number.isInteger(choice.end) &&
    choice.start >= 1 &&
    choice.end <= result.pageCount &&
    size >= 1 &&
    size <= MAX_PAGES_PER_JOB;
  return ok ? size : 0;
}
