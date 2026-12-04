"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Eye,
  FileUp,
  Info,
  Loader2,
  Lock,
  Scissors,
  X,
} from "lucide-react";
import type { AuditReport, TriageResult, VeraPdfSummary } from "@/lib/a11y/ast-schema";
import { PricingGrid } from "@/components/pricing-grid";
import {
  ArrowChip,
  FIELD_SM,
  FOCUS,
  H2,
  HELP,
  Notice,
  ON_PLATE,
  ON_PLATE_SM,
  PLATE,
  PRIMARY,
  PRIMARY_SM,
  ProgressBar,
  RAISED,
  SECONDARY_SM,
  SELECT_SM,
  StatusPill,
} from "@/components/app/ui";
import { PROBLEM, blockedReason, goodToKnow } from "@/components/app/doc-copy";
import { plural } from "@/components/app/doc-status";

interface AuditState {
  id: string;
  filename: string;
  audit: AuditReport;
}

interface SplitPartItem {
  id: string;
  partNumber: number;
  filename: string;
  pageCount: number;
  pageRangeStart: number;
  pageRangeEnd: number;
}

type UploadPhase = "idle" | "init" | "uploading" | "auditing";

const CHECK_NAME: Record<string, string> = {
  not_scanned: "Selectable text",
  tagged: "Document structure",
  language: "Language set",
  title: "Document title",
  headings: "Headings in order",
  alt_text: "Image descriptions",
  tables: "Table headers",
  fonts_links: "Readable text and links",
};

function uploadFileWithProgress(
  url: string,
  file: File,
  onProgress: (pct: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url, true);
    xhr.setRequestHeader("Content-Type", "application/pdf");

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && evt.total > 0) {
        onProgress(Math.min(100, Math.round((evt.loaded / evt.total) * 100)));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve();
        return;
      }
      let msg = "Couldn't upload that file. Check that it's a working PDF and try again.";
      try {
        const parsed = JSON.parse(xhr.responseText) as { error?: string };
        if (parsed.error) msg = parsed.error;
      } catch {}
      reject(new Error(msg));
    };

    xhr.onerror = () => reject(new Error("Upload interrupted. Check your connection and try again."));
    xhr.onabort = () => reject(new Error("Upload cancelled."));
    xhr.send(file);
  });
}

export function PdfCheckerWidget({
  heading = "Drop any PDF to check it for free",
  id,
}: {
  heading?: string;
  id?: string;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  const [dragging, setDragging] = useState(false);
  const [phase, setPhase] = useState<UploadPhase>("idle");
  const [uploadPct, setUploadPct] = useState(0);
  const [showColdStartHint, setShowColdStartHint] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AuditState | null>(null);

  const [selectedPreviewPage, setSelectedPreviewPage] = useState(1);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [previewVp, setPreviewVp] = useState<VeraPdfSummary | null>(null);
  const [lockedPreviewPage, setLockedPreviewPage] = useState<number | null>(null);

  const [rangeStart, setRangeStart] = useState(1);
  const [rangeEnd, setRangeEnd] = useState(1);
  const [ownerAck, setOwnerAck] = useState(false);
  const [splitting, setSplitting] = useState(false);
  const [splitParts, setSplitParts] = useState<SplitPartItem[] | null>(null);

  const [remediating, setRemediating] = useState(false);
  const [needsCredits, setNeedsCredits] = useState<{
    neededPages: number;
    remainingCredits: number;
  } | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  useEffect(() => {
    if (phase !== "auditing") {
      setShowColdStartHint(false);
      return;
    }
    const timer = setTimeout(() => setShowColdStartHint(true), 6000);
    return () => clearTimeout(timer);
  }, [phase]);

  async function handleFile(file: File) {
    setError(null);
    setResult(null);
    setPreviewHtml(null);
    setPreviewVp(null);
    setLockedPreviewPage(null);
    setNeedsCredits(null);
    setSplitParts(null);
    setOwnerAck(false);
    setDetailsOpen(false);
    setUploadPct(0);

    if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
      setError("Choose a PDF file.");
      return;
    }
    if (file.size <= 0) {
      setError("That file is empty.");
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      setError("Files can be up to 50 MB.");
      return;
    }

    setPhase("init");
    try {
      const initRes = await fetch("/api/documents/init", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ filename: file.name, sizeBytes: file.size }),
      });
      const initData = (await initRes.json().catch(() => ({}))) as {
        id?: string;
        uploadUrl?: string;
        error?: string;
      };
      if (!initRes.ok || !initData.id || !initData.uploadUrl) {
        throw new Error(initData.error || "Couldn't start the upload. Try again.");
      }

      setPhase("uploading");
      await uploadFileWithProgress(initData.uploadUrl, file, setUploadPct);

      setPhase("auditing");
      const auditRes = await fetch(`/api/documents/${encodeURIComponent(initData.id)}/audit`, {
        method: "POST",
      });
      const auditData = (await auditRes.json().catch(() => ({}))) as {
        audit?: AuditReport;
        document?: { filename?: string };
        error?: string;
      };
      if (!auditRes.ok || !auditData.audit) {
        throw new Error(auditData.error || "Couldn't check this PDF right now. Try again.");
      }

      const audit = auditData.audit;
      const totalPages = Math.max(1, audit.page_count || 1);
      const recPage = Math.min(Math.max(1, audit.triage?.recommended_preview_page ?? 1), totalPages);
      setSelectedPreviewPage(recPage);
      setRangeStart(1);
      setRangeEnd(Math.min(totalPages, audit.triage?.max_pages_per_job ?? 50));
      setResult({
        id: initData.id,
        filename: auditData.document?.filename || file.name,
        audit,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't check this PDF. Try again.");
    } finally {
      setPhase("idle");
    }
  }

  async function handleFreePreview() {
    if (!result || previewLoading) return;
    setError(null);
    setPreviewLoading(true);
    try {
      const pageToRequest = lockedPreviewPage ?? selectedPreviewPage;
      const res = await fetch(`/api/documents/${encodeURIComponent(result.id)}/preview`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ page: pageToRequest }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        previewHtml?: string;
        previewVerapdf?: VeraPdfSummary;
        verapdfAfter?: VeraPdfSummary;
        previewPage?: number;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Couldn't build the preview. Try again.");
      setPreviewHtml(data.previewHtml || null);
      setPreviewVp(data.verapdfAfter ?? data.previewVerapdf ?? null);
      setLockedPreviewPage(data.previewPage ?? pageToRequest);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't build the preview. Try again.");
    } finally {
      setPreviewLoading(false);
    }
  }

  async function handleSplitIntoParts() {
    if (!result || splitting) return;
    setError(null);
    setSplitting(true);
    try {
      const res = await fetch(`/api/documents/${encodeURIComponent(result.id)}/split`, {
        method: "POST",
      });
      const data = (await res.json().catch(() => ({}))) as {
        parts?: SplitPartItem[];
        error?: string;
      };
      if (!res.ok || !data.parts) {
        throw new Error(data.error || "Couldn't split this file into parts.");
      }
      setSplitParts(data.parts);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't split this file into parts.");
    } finally {
      setSplitting(false);
    }
  }

  async function handleUnlockAndRemediate(opts?: { allowHtmlConversion?: boolean }) {
    if (!result || remediating) return;
    setError(null);
    setRemediating(true);
    setNeedsCredits(null);

    try {
      const triage = result.audit.triage;
      const isLargePacket = triage?.mode === "large_packet_split" || result.audit.page_count > 50;

      const body: Record<string, unknown> = {};
      if (opts?.allowHtmlConversion) body.allowHtmlConversion = true;
      if (triage?.requires_owner_ack) body.acknowledgeOwnerRestricted = ownerAck;
      if (isLargePacket) {
        body.pageRangeStart = rangeStart;
        body.pageRangeEnd = rangeEnd;
      }

      const res = await fetch(`/api/documents/${encodeURIComponent(result.id)}/remediate`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => ({}))) as {
        requiresAuth?: boolean;
        requiresCredits?: boolean;
        neededPages?: number;
        remainingCredits?: number;
        error?: string;
      };

      if (res.status === 401 || data.requiresAuth) {
        router.push(`/sign-in?next=${encodeURIComponent(`/documents/${result.id}`)}`);
        return;
      }

      if (res.status === 402 || data.requiresCredits) {
        setNeedsCredits({
          neededPages: data.neededPages ?? selectedPageCount,
          remainingCredits: data.remainingCredits ?? 0,
        });
        return;
      }

      if (!res.ok) {
        throw new Error(data.error || "Couldn't start fixing this file. Try again.");
      }

      router.push(`/documents/${result.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't start fixing this file. Try again.");
    } finally {
      setRemediating(false);
    }
  }

  const audit = result?.audit;
  const triage: TriageResult | null = audit?.triage ?? null;
  const isBlocked = Boolean(
    triage?.tier === "red" || triage?.can_remediate === false || audit?.is_encrypted
  );
  const isAlreadyCompliant = Boolean(
    !isBlocked &&
      (triage?.mode === "already_compliant" ||
        (audit?.verapdf.is_compliant &&
          audit.verapdf.failed_checks === 0 &&
          audit.canvas_ally_checks.every((c) => c.passed)))
  );
  const isLargePacket = Boolean(
    !isBlocked &&
      audit &&
      (triage?.mode === "large_packet_split" || (audit.page_count >= 51 && audit.page_count <= 150))
  );
  const isReflowNotice = triage?.mode === "reflow_layout_notice";
  const requiresOwnerAck = Boolean(triage?.requires_owner_ack);
  const note = goodToKnow(triage?.mode);

  const totalPages = Math.max(1, audit?.page_count ?? 1);
  const maxJobPages = Math.min(50, triage?.max_pages_per_job ?? 50);
  const selectedPageCount = isLargePacket ? Math.max(0, rangeEnd - rangeStart + 1) : totalPages;
  const rangeValid =
    !isLargePacket ||
    (rangeStart >= 1 &&
      rangeEnd >= rangeStart &&
      rangeEnd <= totalPages &&
      selectedPageCount >= 1 &&
      selectedPageCount <= maxJobPages);

  const isBusy = phase !== "idle";
  const passedCount = audit ? audit.canvas_ally_checks.filter((c) => c.passed).length : 0;
  const totalCheckCount = audit?.canvas_ally_checks.length || 8;
  const canStartFix = !remediating && rangeValid && (!requiresOwnerAck || ownerAck);

  const statusText =
    phase === "init"
      ? "Starting upload…"
      : phase === "uploading"
        ? `Uploading your PDF (${uploadPct}%)…`
        : phase === "auditing"
          ? showColdStartHint
            ? "Still checking — the first check takes a few extra seconds…"
            : "Checking your PDF…"
          : "";

  const uniqueFindings = audit
    ? Array.from(
        new Map(
          audit.verapdf.failed_rules
            .filter((r) => r.plain_english)
            .map((r) => [r.plain_english, r])
        ).values()
      )
    : [];

  return (
    <div id={id} className={`${PLATE} scroll-mt-24 p-1.5 sm:p-2`}>
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        aria-label="Choose a PDF file to check"
        tabIndex={-1}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleFile(f);
          e.target.value = "";
        }}
      />

      {/* Drop stage */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Upload a PDF file for a free accessibility check"
        aria-disabled={isBusy}
        onKeyDown={(e) => {
          if (isBusy) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onClick={() => {
          if (!isBusy) inputRef.current?.click();
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (!isBusy) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (isBusy) return;
          const f = e.dataTransfer.files?.[0];
          if (f) void handleFile(f);
        }}
        className={`${RAISED} plate-dots group flex flex-col items-center justify-center px-5 py-11 text-center transition-[background-color,box-shadow] duration-150 sm:px-8 sm:py-14 ${FOCUS} ${
          dragging ? "bg-surface-2! shadow-[0_0_0_2px_var(--primary)]!" : "hover:bg-surface-2/40"
        }`}
      >
        <div aria-live="polite" className="flex w-full max-w-md flex-col items-center">
          {isBusy ? (
            <>
              <span className="plate-corners-xs grid size-12 place-items-center bg-surface-2 text-primary">
                <Loader2 className="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
              </span>
              <p className="mt-4 text-[17px] font-medium tracking-[-0.02em] text-ink">{statusText}</p>
              <div className="mt-4 w-full max-w-xs">
                <ProgressBar
                  value={phase === "uploading" ? uploadPct / 100 : null}
                  label={phase === "uploading" ? "PDF upload progress" : "Checking PDF"}
                />
              </div>
              <p className="mt-3 text-[13.5px] leading-[1.5] text-ink-6">
                {phase === "auditing"
                  ? "Reading structure, headings, tables, links and images."
                  : "Up to 50 MB, checked directly on our server."}
              </p>
            </>
          ) : (
            <>
              <span className="plate-corners-xs grid size-12 place-items-center bg-surface-2 text-ink-3 transition-transform duration-200 group-hover:-translate-y-0.5 motion-reduce:transition-none">
                <FileUp className="size-5" aria-hidden="true" />
              </span>
              <p className="mt-4 text-balance text-[19px] font-medium tracking-[-0.025em] text-ink sm:text-[21px]">
                {heading}
              </p>
              <p className="mt-1.5 text-[14px] text-ink-5">
                No account needed · Up to 50 MB · Instant report
              </p>
              <span className={`${PRIMARY} mt-6`}>
                Choose a PDF
                <ArrowChip />
              </span>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="mt-1.5">
          <Notice tone="bad" role="alert">
            {error}
          </Notice>
        </div>
      )}

      {result && audit && (
        <div className="mt-1.5 flex flex-col gap-1.5 sm:mt-2 sm:gap-2">
          {/* Blocked before spend */}
          {isBlocked && (
            <div role="region" aria-label="Cannot be fixed automatically" className={`${RAISED} p-5 sm:p-6`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <StatusPill tone="bad">Can&apos;t be fixed</StatusPill>
                <span className="text-[13px] text-ink-6">
                  {result.filename} · {plural(audit.page_count, "page")} · 0 pages used
                </span>
              </div>
              <h3 className={`mt-4 ${H2}`}>This file can&apos;t be fixed automatically.</h3>
              <p className="mt-2 max-w-[60ch] text-[14.5px] leading-[1.6] text-ink-5">
                {blockedReason(triage?.mode)}
              </p>
            </div>
          )}

          {/* Main result summary + action card */}
          {!isBlocked && (
            <div className="grid gap-1.5 sm:gap-2 lg:grid-cols-[minmax(0,1fr)_360px]">
              {/* Left: summary & checklist */}
              <div className={`${RAISED} p-5 sm:p-6`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <StatusPill tone={isAlreadyCompliant ? "good" : "warn"}>
                    {isAlreadyCompliant
                      ? "Already passes"
                      : `${plural(audit.verapdf.failed_checks, "error")} found`}
                  </StatusPill>
                  <span className="max-w-full truncate text-[13px] text-ink-6">
                    {result.filename} · {plural(audit.page_count, "page")}
                  </span>
                </div>

                <h3 className={`mt-4 ${H2}`}>
                  {isAlreadyCompliant ? (
                    <>
                      This PDF already passes.
                      <span className="text-ink-6"> Screen readers can read it as it is.</span>
                    </>
                  ) : (
                    <>
                      {passedCount} of {totalCheckCount} checks passed.
                      <span className="text-ink-6"> Score: {audit.score_0_100}%.</span>
                    </>
                  )}
                </h3>

                {note && (
                  <p className="mt-4 flex items-start gap-2.5 text-[14px] leading-[1.55] text-ink-5">
                    <Info className="mt-[3px] size-4 shrink-0 text-ink-6" aria-hidden="true" />
                    {note}
                  </p>
                )}

                {/* 8-point plain checklist */}
                <ul className="mt-5 grid gap-2 sm:grid-cols-2">
                  {audit.canvas_ally_checks.map((chk) => {
                    const plainProblem = !chk.passed ? PROBLEM[chk.key] : null;
                    return (
                      <li
                        key={chk.key}
                        className="plate-corners-xs flex items-start gap-2.5 bg-surface-2 px-3.5 py-2.5 text-[13.5px]"
                      >
                        <span
                          aria-hidden="true"
                          className="mt-[2px] grid size-[18px] shrink-0 place-items-center rounded-full bg-surface"
                        >
                          {chk.passed ? (
                            <Check className="size-3 text-good" strokeWidth={2.5} />
                          ) : (
                            <X className="size-3 text-bad" strokeWidth={2.5} />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="font-medium text-ink">{CHECK_NAME[chk.key] ?? chk.label}</p>
                          <p className="mt-0.5 text-[12.5px] leading-[1.45] text-ink-6">
                            {plainProblem ?? "Looks good."}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                {uniqueFindings.length > 0 && (
                  <div className="mt-4">
                    <button
                      type="button"
                      aria-expanded={detailsOpen}
                      onClick={() => setDetailsOpen((v) => !v)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[13px] font-medium text-ink-5 transition-colors hover:bg-surface-2 hover:text-ink ${FOCUS}`}
                    >
                      <ChevronDown
                        className={`size-3.5 transition-transform duration-200 ${detailsOpen ? "rotate-180" : ""}`}
                        aria-hidden="true"
                      />
                      {detailsOpen ? "Hide details" : `See ${plural(uniqueFindings.length, "issue")} in detail`}
                    </button>
                    <div
                      inert={!detailsOpen}
                      className={`grid overflow-clip transition-[grid-template-rows] duration-300 motion-reduce:transition-none ${
                        detailsOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                      }`}
                    >
                      <div className="min-h-0 overflow-clip">
                        <ul className="mt-2.5 flex max-h-60 flex-col gap-1.5 overflow-y-auto overscroll-contain pr-1">
                          {uniqueFindings.map((rule, idx) => (
                            <li
                              key={`${rule.clause}-${rule.test_number}-${idx}`}
                              className="plate-corners-xs flex items-baseline justify-between gap-3 bg-surface-2 px-3.5 py-2.5 text-[13px]"
                            >
                              <span className="min-w-0 text-ink-3">{rule.plain_english}</span>
                              <span className="shrink-0 text-[12px] text-ink-6 tabular-nums">
                                {plural(rule.failed_checks, "spot")}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Right: action panel */}
              <div className={`${RAISED} flex flex-col p-5 sm:p-6`}>
                {splitParts && splitParts.length > 0 ? (
                  <>
                    <h4 className="text-[17px] font-medium tracking-[-0.02em] text-ink">
                      Split into {splitParts.length} parts.
                    </h4>
                    <p className="mt-1.5 text-[14px] leading-[1.55] text-ink-5">
                      Open each part to fix it on its own. No re-upload needed.
                    </p>
                    <ul className="mt-4 flex flex-col gap-1.5">
                      {splitParts.map((part) => (
                        <li key={part.id}>
                          <Link
                            href={`/documents/${part.id}`}
                            className={`plate-corners-xs flex items-center justify-between gap-3 bg-surface-2 px-4 py-3 text-[14px] text-ink transition-colors hover:bg-surface-3 ${FOCUS}`}
                          >
                            <span className="font-medium">
                              Part {part.partNumber} · pp. {part.pageRangeStart}–{part.pageRangeEnd}
                            </span>
                            <ArrowRight className="size-4 text-ink-6" aria-hidden="true" />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <>
                    <h4 className="text-[17px] font-medium tracking-[-0.02em] text-ink">
                      {isAlreadyCompliant ? "Want a web page too?" : "Fix this PDF"}
                    </h4>
                    <p className="mt-1.5 text-[14px] leading-[1.55] text-ink-5">
                      {isAlreadyCompliant
                        ? `Turn all ${plural(totalPages, "page")} into an accessible web page.`
                        : `Uses ${plural(selectedPageCount, "page")} to rebuild the whole file, plus a web page and certificate.`}
                    </p>

                    {isLargePacket && (
                      <div className="mt-4 flex flex-col gap-3">
                        <p className="text-[13.5px] leading-[1.5] text-ink-3">
                          This file has {audit.page_count} pages. Pick up to {maxJobPages} pages at a time, or split it
                          into parts.
                        </p>
                        <div className="flex items-end gap-2">
                          <label className="text-[12.5px] font-medium text-ink-5">
                            From page
                            <input
                              type="number"
                              min={1}
                              max={totalPages}
                              value={rangeStart}
                              onChange={(e) => setRangeStart(Math.max(1, Number(e.target.value) || 1))}
                              className={`${FIELD_SM} mt-1 w-24! text-center`}
                            />
                          </label>
                          <label className="text-[12.5px] font-medium text-ink-5">
                            to
                            <input
                              type="number"
                              min={1}
                              max={totalPages}
                              value={rangeEnd}
                              onChange={(e) =>
                                setRangeEnd(Math.min(totalPages, Math.max(1, Number(e.target.value) || 1)))
                              }
                              className={`${FIELD_SM} mt-1 w-24! text-center`}
                            />
                          </label>
                        </div>
                        {!rangeValid && (
                          <p role="alert" className="text-[13px] text-bad">
                            Pick between 1 and {maxJobPages} pages (up to page {totalPages}).
                          </p>
                        )}
                        <button
                          type="button"
                          disabled={splitting}
                          onClick={() => void handleSplitIntoParts()}
                          className={`${SECONDARY_SM} w-fit`}
                        >
                          {splitting ? (
                            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                          ) : (
                            <Scissors className="size-4" aria-hidden="true" />
                          )}
                          Or split into {maxJobPages}-page parts
                        </button>
                      </div>
                    )}

                    {requiresOwnerAck && (
                      <label className="plate-corners-xs mt-4 flex items-start gap-3 bg-surface-2 p-3.5 text-[13.5px] leading-[1.5] text-ink-3">
                        <input
                          type="checkbox"
                          className="app-check mt-[2px]"
                          checked={ownerAck}
                          onChange={(e) => setOwnerAck(e.target.checked)}
                        />
                        <span>
                          I have the right to change this PDF.
                          <span className={`${HELP} block`}>Its owner has locked it against copying.</span>
                        </span>
                      </label>
                    )}

                    {/* Free 1-page sample picker */}
                    {!isAlreadyCompliant && totalPages > 1 && (
                      <div className="plate-corners-xs mt-4 bg-surface-2 p-3.5">
                        <label htmlFor="checker-preview-page" className="block text-[13px] font-medium text-ink-3">
                          Free 1-page preview
                        </label>
                        {lockedPreviewPage !== null ? (
                          <p className="mt-1.5 inline-flex items-center gap-1.5 text-[13px] text-ink-5">
                            <Lock className="size-3.5 text-good" aria-hidden="true" />
                            Preview locked to page {lockedPreviewPage} of {totalPages}
                          </p>
                        ) : (
                          <select
                            id="checker-preview-page"
                            value={selectedPreviewPage}
                            onChange={(e) => setSelectedPreviewPage(Number(e.target.value) || 1)}
                            className={`${SELECT_SM} mt-1.5 bg-surface!`}
                          >
                            {Array.from({ length: Math.min(totalPages, 150) }, (_, i) => i + 1).map((p) => (
                              <option key={p} value={p}>
                                Page {p}
                                {triage?.recommended_preview_page === p ? " (Recommended)" : ""}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    )}

                    <div className="mt-auto flex flex-col gap-2 pt-6">
                      {isAlreadyCompliant ? (
                        <button
                          type="button"
                          disabled={remediating}
                          onClick={() => void handleUnlockAndRemediate({ allowHtmlConversion: true })}
                          className={`${ON_PLATE} w-full`}
                        >
                          {remediating && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                          Make a web page ({plural(audit.page_count, "page")})
                        </button>
                      ) : isReflowNotice ? (
                        <>
                          <button
                            type="button"
                            disabled={previewLoading}
                            onClick={() => void handleFreePreview()}
                            className={`${PRIMARY} w-full justify-between!`}
                          >
                            {previewLoading
                              ? "Building preview…"
                              : lockedPreviewPage
                                ? `View page ${lockedPreviewPage} preview`
                                : `Preview page ${selectedPreviewPage} free`}
                            {previewLoading ? (
                              <span className="grid size-[33px] place-items-center">
                                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                              </span>
                            ) : (
                              <ArrowChip icon={Eye} />
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={!canStartFix}
                            onClick={() => void handleUnlockAndRemediate()}
                            className={`${SECONDARY_SM} h-10! w-full`}
                          >
                            {remediating && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                            Fix {plural(selectedPageCount, "page")}
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={!canStartFix}
                            onClick={() => void handleUnlockAndRemediate()}
                            className={`${PRIMARY} w-full justify-between!`}
                          >
                            {remediating
                              ? "Starting…"
                              : isLargePacket
                                ? `Fix pages ${rangeStart}–${rangeEnd}`
                                : `Fix ${plural(selectedPageCount, "page")}`}
                            {remediating ? (
                              <span className="grid size-[33px] place-items-center">
                                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                              </span>
                            ) : (
                              <ArrowChip />
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={previewLoading}
                            onClick={() => void handleFreePreview()}
                            className={`${SECONDARY_SM} h-10! w-full`}
                          >
                            {previewLoading ? (
                              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                            ) : (
                              <Eye className="size-4" aria-hidden="true" />
                            )}
                            {lockedPreviewPage
                              ? `Preview ready (page ${lockedPreviewPage})`
                              : `Preview page ${selectedPreviewPage} free`}
                          </button>
                        </>
                      )}
                      <p className="mt-1 text-[12.5px] leading-[1.45] text-ink-6">
                        If we can&apos;t fix it, your pages come right back.
                      </p>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Free 1-page preview panel */}
          {previewHtml && (
            <div className={`${RAISED} p-5 sm:p-6`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <StatusPill tone="good">
                    {previewVp?.is_compliant && previewVp.failed_checks === 0
                      ? `Page ${lockedPreviewPage ?? selectedPreviewPage} passed`
                      : `Page ${lockedPreviewPage ?? selectedPreviewPage} preview`}
                  </StatusPill>
                  <p className="text-[14px] text-ink-5">
                    Showing 1 sample page of {audit.page_count}
                  </p>
                </div>
                {!isBlocked && (
                  <button
                    type="button"
                    disabled={!canStartFix}
                    onClick={() => void handleUnlockAndRemediate()}
                    className={PRIMARY_SM}
                  >
                    Fix {plural(selectedPageCount, "page")}
                    <ArrowChip small />
                  </button>
                )}
              </div>

              <div className="plate-corners-xs mt-4 overflow-clip bg-white shadow-[0_0_0_1px_rgb(var(--edge-rgb)/0.08)]">
                <iframe
                  title={`Accessible preview of page ${lockedPreviewPage ?? selectedPreviewPage}`}
                  sandbox=""
                  srcDoc={previewHtml}
                  className="h-96 w-full bg-white"
                />
              </div>
              <p className="mt-2.5 text-[13px] leading-[1.5] text-ink-6">
                Free preview shows one page. Fixing the full file opens the editor and exports your accessible PDF, web
                page, Canvas copy and proof certificate.
              </p>
            </div>
          )}

          {/* Inline need-pages panel */}
          {needsCredits && (
            <div className={`${RAISED} p-5 sm:p-6`}>
              <h4 className="text-[18px] font-medium tracking-[-0.02em] text-ink">
                You need {plural(needsCredits.neededPages, "page")}.
                <span className="text-ink-6"> You currently have {needsCredits.remainingCredits}.</span>
              </h4>
              <p className="mt-1.5 text-[14px] leading-[1.55] text-ink-5">
                Pick a one-time pack that never expires, or a monthly plan for recurring work.
              </p>
              <div className="mt-5">
                <PricingGrid documentId={result.id} compact />
              </div>
            </div>
          )}

          {/* Reset button to check another PDF */}
          <div className="flex justify-center pt-1">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className={ON_PLATE_SM}
            >
              Check a different PDF
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
