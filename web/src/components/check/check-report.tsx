"use client";

import { useRef, useState } from "react";
import { CheckIcon, FileUpIcon, LoaderIcon, LockIcon, MinusIcon, WarningIcon, XIcon } from "@/components/icons";
import type { BrowserCheckItem, BrowserCheckResult } from "@/lib/a11y/browser-check";
import { MAX_PAGES_PER_JOB } from "@/lib/a11y/limits";
import type { PendingChoice } from "@/lib/a11y/pending-file";
import { ArrowChip, FIELD_SM, FOCUS, HELP, INLINE_LINK, PRIMARY, ProgressBar, RAISED, StatusPill } from "@/components/app/ui";

const MAX_BYTES = 50 * 1024 * 1024;

export function fileProblem(file: File): string | null {
  if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
    return "That isn't a PDF. Choose a .pdf file.";
  }
  if (file.size <= 0) return "That PDF is empty.";
  if (file.size > MAX_BYTES) return "That PDF is over 50 MB. Split it into smaller files and check each one.";
  return null;
}

export function plural(n: number, one: string, many = `${one}s`) {
  return `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
}

/** The big place to put a PDF. Clicking, Enter or a drop all pick the file. */
export function DropStage({
  busy,
  progress,
  busyLabel,
  onFile,
  onHover,
}: {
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
        aria-label="Choose a PDF to check on this device, up to 50 MB"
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
                Checking on this device. No upload.
              </p>
            </>
          ) : (
            <>
              <span className="plate-corners-xs grid size-12 place-items-center bg-surface-2 text-ink-3 transition-transform duration-200 group-hover:-translate-y-0.5 motion-reduce:transition-none">
                <FileUpIcon size={20} className="size-5" />
              </span>
              <p className="mt-4 text-balance text-[19px] font-medium tracking-[-0.025em] text-ink sm:text-[21px]">
                <span className="hidden sm:inline">Drop a PDF here</span>
                <span className="sm:hidden">Quick check</span>
              </p>
              <p className="mt-1.5 text-[14px] text-ink-5">
                <span className="hidden sm:inline">Quick check on</span><span className="sm:hidden">On</span> this device · Up to 50 MB
              </p>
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

/** Show the scope of the local result before the user chooses whether to upload. */
export function CheckSummary({ result, busy, onClear }: {
  result: BrowserCheckResult;
  busy: boolean;
  onClear: () => void;
}) {
  const clean = result.failing === 0;
  return (
    <div className={`${RAISED} min-w-0 p-4 sm:p-6`}>
      <div className="flex items-center justify-between gap-3 text-[14px]">
        <div className="flex min-w-0 items-baseline gap-2">
          <span className="truncate font-medium text-ink" title={result.filename}>{result.filename}</span>
          <span className="shrink-0 text-ink-6">{plural(result.pageCount, "page")}</span>
        </div>
        {!busy && (
          <button type="button" onClick={onClear} className={`touch-target relative shrink-0 rounded-sm text-[13px] ${INLINE_LINK} ${FOCUS}`}>
            Change PDF
          </button>
        )}
      </div>
      <div role="status" className="mt-4">
        <StatusPill tone={clean ? "good" : "warn"}>
          {clean ? "Basic checks passed" : `${plural(result.failing, "issue")} found`}
        </StatusPill>
        <p className="mt-2.5 text-pretty text-[14px] leading-[1.5] text-ink-5">
          {busy ? "These are the basic checks from your device." : (
            <>
              Checked on your device without uploading.{" "}
              {clean ? "Fix PDF runs all 87 automated PDF/UA-1 checks and may find more issues." : "We run all 87 automated PDF/UA-1 checks when you start the fix."}
            </>
          )}
        </p>
      </div>
      {!busy && result.notes && result.notes.length > 0 && (
        <div role="note" aria-label="Before fixing" className="mt-4 flex items-start gap-2.5 border-t border-edge/[0.08] pt-3 text-[13px] leading-[1.5] text-ink-3">
          <WarningIcon size={16} className="mt-0.5 shrink-0 text-warn" />
          <div className="grid gap-1.5">
            {result.notes.map((note) => <p key={note}>{note}</p>)}
          </div>
        </div>
      )}
    </div>
  );
}

function CheckList({ checks }: { checks: BrowserCheckItem[] }) {
  return (
    <ul className="mt-3 grid gap-2 sm:grid-cols-2">
      {checks.map((c) => (
        <li key={c.key} className="plate-corners-xs flex items-start gap-2.5 bg-surface-2 px-3.5 py-3 text-[13.5px]">
          <CheckMark state={c.state} />
          <div className="min-w-0">
            <p className="font-medium text-ink">
              {c.name}
              <span className="sr-only"> ({c.state === "fail" ? "failed" : c.state === "pass" ? "passed" : "not applicable"})</span>
            </p>
            <p className="mt-0.5 break-words text-[13px] leading-[1.45] text-ink-5">{c.found}</p>
            {c.state === "fail" && <p className="mt-1 text-[13px] leading-[1.45] text-ink-3">{c.fix}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function CheckReport({ result }: { result: BrowserCheckResult }) {
  const failed = result.checks.filter(c => c.state === "fail");
  const passed = result.checks.filter(c => c.state === "pass");
  const skipped = result.checks.filter(c => c.state === "na");
  const otherChecks = failed.length ? [...passed, ...skipped] : skipped;
  const otherLabel = [
    failed.length && passed.length ? `${passed.length} passed` : "",
    skipped.length ? `${skipped.length} not applicable` : "",
  ].filter(Boolean).join(" · ");

  return (
    <div className={`${RAISED} min-w-0 p-4 sm:p-6`}>
      <h2 className="text-[17px] font-medium tracking-[-0.02em] text-ink">
        {failed.length ? "What needs fixing" : "What we checked"}
      </h2>
      <CheckList checks={failed.length ? failed : passed} />
      {otherChecks.length > 0 && (
        <details className="mt-4 text-[13.5px] text-ink-5">
          <summary className={`cursor-pointer rounded-sm py-1 hover:text-ink ${FOCUS}`}>
            {otherLabel}
          </summary>
          <CheckList checks={otherChecks} />
        </details>
      )}
      {result.wordCount > 0 && result.pagesWithoutText.length !== result.pageCount && (
        <p className="mt-4 text-[13px] leading-[1.5] text-ink-6">
          We’ll compare {plural(result.wordCount, "word")} and {plural(result.numberCount, "number")} with the rebuilt PDF.
        </p>
      )}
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
        <div>
          <p className="text-[14px] leading-[1.55] text-ink-3">
            Choose up to {MAX_PAGES_PER_JOB} pages to fix at a time.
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
        <label className="plate-corners-xs flex items-start gap-3 bg-surface-2 p-3.5 text-[14px] leading-[1.5] text-ink-3">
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
