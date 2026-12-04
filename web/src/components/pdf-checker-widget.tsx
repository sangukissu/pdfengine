"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Ban,
  CheckCircle2,
  Eye,
  FileText,
  Layers,
  Loader2,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Upload,
  XCircle,
} from "lucide-react";
import type { AuditReport, TriageResult, VeraPdfSummary } from "@/lib/a11y/ast-schema";
import { PricingGrid } from "@/components/pricing-grid";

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
      let msg = "Upload failed. Please check that your file is a valid PDF.";
      try {
        const parsed = JSON.parse(xhr.responseText) as { error?: string };
        if (parsed.error) msg = parsed.error;
      } catch {}
      reject(new Error(msg));
    };

    xhr.onerror = () => {
      reject(new Error("Network error while uploading PDF. Please try again."));
    };

    xhr.onabort = () => {
      reject(new Error("Upload was cancelled."));
    };

    xhr.send(file);
  });
}

function warningText(w: string | { title?: string; message?: string }): string {
  if (typeof w === "string") return w;
  return w.message || w.title || "";
}

export function PdfCheckerWidget({
  heading = "Drop any PDF for an instant free veraPDF + Canvas Ally audit",
}: {
  heading?: string;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  const [dragging, setDragging] = useState(false);
  const [phase, setPhase] = useState<UploadPhase>("idle");
  const [uploadPct, setUploadPct] = useState(0);
  const [showColdStartHint, setShowColdStartHint] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AuditState | null>(null);

  // Sample-page preview state (1 free page, locked once generated)
  const [selectedPreviewPage, setSelectedPreviewPage] = useState(1);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [previewVp, setPreviewVp] = useState<VeraPdfSummary | null>(null);
  const [lockedPreviewPage, setLockedPreviewPage] = useState<number | null>(null);

  // Pre-spend Yellow controls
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

  // Calm cold-start announcement if /audit takes >6 seconds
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
    setUploadPct(0);

    if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
      setError("Please select a valid .pdf file.");
      return;
    }
    if (file.size <= 0) {
      setError("This PDF file is empty.");
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      setError("Maximum file size is 50 MB.");
      return;
    }

    setPhase("init");
    try {
      // Step 1: Init streaming upload + warm Fast Lane container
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
        throw new Error(initData.error || "Could not start upload. Please try again.");
      }

      // Step 2: Stream PDF directly via XHR PUT with live 0–100% progress
      setPhase("uploading");
      await uploadFileWithProgress(initData.uploadUrl, file, setUploadPct);

      // Step 3: Trigger Fast Lane veraPDF + Pre-Spend Triage audit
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
        throw new Error(
          auditData.error || "Could not audit this PDF right now. Please try again."
        );
      }

      const audit = auditData.audit;
      const totalPages = Math.max(1, audit.page_count || 1);
      const recPage = Math.min(
        Math.max(1, audit.triage?.recommended_preview_page ?? 1),
        totalPages
      );
      setSelectedPreviewPage(recPage);
      setRangeStart(1);
      setRangeEnd(Math.min(totalPages, audit.triage?.max_pages_per_job ?? 50));
      setResult({
        id: initData.id,
        filename: auditData.document?.filename || file.name,
        audit,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not audit this PDF. Please try again."
      );
    } finally {
      setPhase("idle");
    }
  }

  async function handleFreePreview() {
    if (!result) return;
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
      if (!res.ok) throw new Error(data.error || "Preview failed. Please try again.");
      setPreviewHtml(data.previewHtml || null);
      setPreviewVp(data.verapdfAfter ?? data.previewVerapdf ?? null);
      setLockedPreviewPage(data.previewPage ?? pageToRequest);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate preview.");
    } finally {
      setPreviewLoading(false);
    }
  }

  async function handleSplitIntoParts() {
    if (!result) return;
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
        throw new Error(data.error || "Could not split this document into parts.");
      }
      setSplitParts(data.parts);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to split document.");
    } finally {
      setSplitting(false);
    }
  }

  async function handleUnlockAndRemediate(opts?: { allowHtmlConversion?: boolean }) {
    if (!result) return;
    setError(null);
    setRemediating(true);
    setNeedsCredits(null);

    try {
      const triage = result.audit.triage;
      const isLargePacket =
        triage?.mode === "large_packet_split" || result.audit.page_count > 50;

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
        throw new Error(data.error || "Remediation failed to start.");
      }

      router.push(`/documents/${result.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start remediation.");
    } finally {
      setRemediating(false);
    }
  }

  const audit = result?.audit;
  const triage: TriageResult | null = audit?.triage ?? null;
  const isRedBlocked = Boolean(
    triage?.tier === "red" || triage?.can_remediate === false || audit?.is_encrypted
  );
  const isAlreadyCompliant = Boolean(
    !isRedBlocked &&
      (triage?.mode === "already_compliant" ||
        (audit?.verapdf.is_compliant &&
          audit.verapdf.failed_checks === 0 &&
          audit.canvas_ally_checks.every((c) => c.passed)))
  );
  const isYellow = Boolean(!isRedBlocked && !isAlreadyCompliant && triage?.tier === "yellow");
  const isLargePacket = Boolean(
    !isRedBlocked &&
      audit &&
      (triage?.mode === "large_packet_split" ||
        (audit.page_count >= 51 && audit.page_count <= 150))
  );
  const isReflowNotice = triage?.mode === "reflow_layout_notice";
  const isWebFormHybrid = triage?.mode === "web_form_hybrid";
  const requiresOwnerAck = Boolean(triage?.requires_owner_ack);

  const totalPages = Math.max(1, audit?.page_count ?? 1);
  const maxJobPages = Math.min(50, triage?.max_pages_per_job ?? 50);
  const selectedPageCount = isLargePacket
    ? Math.max(0, rangeEnd - rangeStart + 1)
    : totalPages;
  const rangeValid =
    !isLargePacket ||
    (rangeStart >= 1 &&
      rangeEnd >= rangeStart &&
      rangeEnd <= totalPages &&
      selectedPageCount >= 1 &&
      selectedPageCount <= maxJobPages);

  const isBusy = phase !== "idle";

  const statusAnnouncement =
    phase === "init"
      ? "Preparing secure streaming upload…"
      : phase === "uploading"
        ? `Uploading PDF (${uploadPct}%)…`
        : phase === "auditing"
          ? showColdStartHint
            ? "Waking our isolated PDF/UA validation container — first audit can take 10–20 seconds…"
            : "Running veraPDF (ISO 14289-1) & pre-spend triage checks…"
          : "";

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-lg sm:p-7">
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        aria-label="Choose a PDF file to audit accessibility"
        tabIndex={-1}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleFile(f);
          e.target.value = "";
        }}
      />

      <div
        role="button"
        tabIndex={0}
        aria-label="Upload a PDF file to audit accessibility"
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
        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition focus:outline-none focus:ring-2 focus:ring-blue-700 focus:ring-offset-2 ${
          dragging
            ? "border-blue-700 bg-blue-50"
            : "border-slate-300 bg-slate-50/70 hover:border-blue-600 hover:bg-blue-50/40"
        }`}
      >
        <div aria-live="polite" className="w-full max-w-md">
          {isBusy ? (
            <div className="flex flex-col items-center">
              <Loader2 className="h-10 w-10 animate-spin text-blue-700" aria-hidden="true" />
              <p className="mt-3 text-base font-semibold text-slate-900">
                {statusAnnouncement}
              </p>
              {phase === "uploading" && (
                <div className="mt-3 w-full">
                  <div
                    role="progressbar"
                    aria-label="PDF upload progress"
                    aria-valuenow={uploadPct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200"
                  >
                    <div
                      className="h-full rounded-full bg-blue-700 transition-all duration-150"
                      style={{ width: `${uploadPct}%` }}
                    />
                  </div>
                  <p className="mt-1 text-xs font-medium text-slate-600">{uploadPct}% uploaded</p>
                </div>
              )}
              {phase === "auditing" && (
                <p className="mt-1 text-sm text-slate-600">
                  {showColdStartHint
                    ? "Your file is safely uploaded. Our ISO 14289-1 validator is warming up and will finish shortly."
                    : "Checking tag tree, text layer quality, headings, tables, forms, alt-text, and Unicode fonts."}
                </p>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-100 text-blue-700">
                <Upload className="h-6 w-6" aria-hidden="true" />
              </div>
              <p className="mt-3 text-base font-bold text-slate-950">{heading}</p>
              <p className="mt-1 text-sm text-slate-600">
                No account needed • Up to 50 MB streaming upload • Real ISO 14289-1 machine validation
              </p>
              <span className="mt-4 inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800">
                <FileText className="h-4 w-4" aria-hidden="true" />
                Choose PDF File
              </span>
            </div>
          )}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-900"
        >
          <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {result && audit && (
        <div className="mt-6 space-y-6 border-t border-slate-200 pt-6">
          {/* =================================================================
              TIER 1: RED — BLOCKED BEFORE SPEND (0 Credits, ZERO Fix CTA)
          ================================================================= */}
          {isRedBlocked && (
            <div
              role="region"
              aria-label="Document blocked before spend"
              className="rounded-xl border-2 border-red-300 bg-red-50 p-5"
            >
              <div className="flex items-start gap-3.5">
                <Ban className="mt-0.5 h-8 w-8 shrink-0 text-red-700" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-red-700 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-white">
                      Blocked Before Spend • 0 Credits Charged
                    </span>
                    <span className="text-xs font-semibold text-slate-700">
                      {result.filename} • {audit.page_count} page
                      {audit.page_count === 1 ? "" : "s"}
                    </span>
                  </div>
                  <h3 className="mt-2 text-xl font-extrabold text-red-950">
                    {triage?.headline || "This PDF cannot be automatically remediated"}
                  </h3>
                  <p className="mt-1.5 text-sm text-red-900">
                    {triage?.explanation ||
                      "We blocked remediation before charging any credits because this document type cannot be reliably converted to a 0-error PDF/UA-1 file."}
                  </p>
                  {triage && triage.warnings.length > 0 && (
                    <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-red-900">
                      {triage.warnings.map((w, i) => (
                        <li key={i}>{warningText(w)}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* =================================================================
              TIER 2: YELLOW — GUIDED PRE-SPEND DISCLOSURE (ABOVE CTA)
          ================================================================= */}
          {isYellow && triage && (
            <div
              role="region"
              aria-label="Pre-spend remediation guidance"
              className="rounded-xl border-2 border-amber-300 bg-amber-50 p-5 text-amber-950"
            >
              <div className="flex items-start gap-3">
                <AlertTriangle
                  className="mt-0.5 h-6 w-6 shrink-0 text-amber-700"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1 space-y-3">
                  <div>
                    <span className="rounded-full bg-amber-700 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-white">
                      Guided Mode • Read Before Spending Credits
                    </span>
                    <h3 className="mt-1.5 text-lg font-extrabold text-amber-950">
                      {triage.headline || "Special Handling Required"}
                    </h3>
                    {triage.explanation && (
                      <p className="mt-1 text-sm text-amber-900">{triage.explanation}</p>
                    )}
                  </div>

                  {isWebFormHybrid && (
                    <div className="rounded-lg border border-amber-300 bg-white/80 p-3 text-xs text-slate-800">
                      <p className="font-bold text-slate-950">
                        HTML5 Web Form + Tagged Reference PDF (Not an In-Place Fillable AcroForm)
                      </p>
                      <p className="mt-0.5">
                        We extract your form fields into a 100% script-free WCAG 2.1 AA HTML5{" "}
                        <code>&lt;form&gt;</code> (<code>web-form.html</code>) ready for CMS upload
                        plus a 0-error PDF/UA-1 readable reference copy.
                      </p>
                    </div>
                  )}

                  {isReflowNotice && (
                    <div className="rounded-lg border border-amber-300 bg-white/80 p-3 text-xs text-slate-800">
                      <p className="font-bold text-slate-950">
                        Reflowable Accessible Layout Disclosure
                      </p>
                      <p className="mt-0.5">
                        Graphic-heavy flyers and Canva/InDesign brochures are rebuilt into a clean,
                        readable, 0-error PDF/UA-1 &amp; HTML layout (not pixel-identical graphic
                        artwork). Try the <strong>Free 1-Page Preview</strong> first to confirm the
                        layout before spending credits.
                      </p>
                    </div>
                  )}

                  {isLargePacket && (
                    <div className="rounded-lg border border-amber-300 bg-white p-4 text-sm text-slate-900">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-bold text-slate-950">
                          Large Packet ({audit.page_count} pages) — Choose a 1–{maxJobPages} Page
                          Range or Split into Parts
                        </p>
                        <button
                          type="button"
                          disabled={splitting}
                          onClick={handleSplitIntoParts}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-700 bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-950 hover:bg-amber-200 focus:outline-none focus:ring-2 focus:ring-amber-700 disabled:opacity-60"
                        >
                          {splitting ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          Split into 50-Page Parts
                        </button>
                      </div>

                      <div className="mt-3 flex flex-wrap items-end gap-3">
                        <label className="flex flex-col text-xs font-semibold text-slate-700">
                          Start Page
                          <input
                            type="number"
                            min={1}
                            max={totalPages}
                            value={rangeStart}
                            onChange={(e) => setRangeStart(Math.max(1, Number(e.target.value) || 1))}
                            className="mt-1 w-24 rounded-md border border-slate-300 px-2.5 py-1.5 text-sm font-semibold text-slate-950 focus:border-blue-700 focus:outline-none focus:ring-1 focus:ring-blue-700"
                          />
                        </label>
                        <label className="flex flex-col text-xs font-semibold text-slate-700">
                          End Page
                          <input
                            type="number"
                            min={1}
                            max={totalPages}
                            value={rangeEnd}
                            onChange={(e) =>
                              setRangeEnd(Math.min(totalPages, Math.max(1, Number(e.target.value) || 1)))
                            }
                            className="mt-1 w-24 rounded-md border border-slate-300 px-2.5 py-1.5 text-sm font-semibold text-slate-950 focus:border-blue-700 focus:outline-none focus:ring-1 focus:ring-blue-700"
                          />
                        </label>
                        <p
                          className={`text-xs font-bold ${
                            rangeValid ? "text-emerald-800" : "text-red-700"
                          }`}
                        >
                          {rangeValid
                            ? `Selected: ${selectedPageCount} page${selectedPageCount === 1 ? "" : "s"} (${selectedPageCount} credits)`
                            : `Select between 1 and ${maxJobPages} pages (start ≤ end ≤ ${totalPages}).`}
                        </p>
                      </div>

                      {splitParts && splitParts.length > 0 && (
                        <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3">
                          <p className="text-xs font-bold text-emerald-950">
                            Created {splitParts.length} parts (sharing your uploaded PDF — zero
                            re-upload needed):
                          </p>
                          <ul className="mt-2 space-y-1.5">
                            {splitParts.map((part) => (
                              <li
                                key={part.id}
                                className="flex flex-wrap items-center justify-between gap-2 text-xs"
                              >
                                <span className="font-semibold text-slate-900">
                                  Part {part.partNumber}: Pages {part.pageRangeStart}–
                                  {part.pageRangeEnd} ({part.pageCount} credits)
                                </span>
                                <Link
                                  href={`/documents/${part.id}`}
                                  className="inline-flex items-center gap-1 rounded-md bg-blue-700 px-2.5 py-1 font-bold text-white hover:bg-blue-800"
                                >
                                  Open Part {part.partNumber}
                                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}

                  {requiresOwnerAck && (
                    <label className="flex items-start gap-2.5 rounded-lg border border-amber-400 bg-white p-3 text-xs text-slate-900">
                      <input
                        type="checkbox"
                        checked={ownerAck}
                        onChange={(e) => setOwnerAck(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-400 text-blue-700 focus:ring-blue-700"
                      />
                      <span>
                        <strong>Owner-Restricted PDF Authorization:</strong> I confirm I am the
                        copyright owner or legally authorized (e.g. under ADA Title II / Chafee
                        accessibility exceptions) to remediate this copy-restricted PDF.
                      </span>
                    </label>
                  )}

                  {triage.warnings.length > 0 && (
                    <ul className="list-disc space-y-1 pl-5 text-xs text-amber-900">
                      {triage.warnings.map((w, i) => (
                        <li key={i}>{warningText(w)}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* =================================================================
              TOP SCORECARD BANNER + CTAs (Hidden Fix CTA on Red Block)
          ================================================================= */}
          {!isRedBlocked && (
            <div
              className={`flex flex-col gap-4 rounded-xl border p-5 sm:flex-row sm:items-center sm:justify-between ${
                isAlreadyCompliant
                  ? "border-emerald-300 bg-emerald-50"
                  : isYellow
                    ? "border-amber-200 bg-white"
                    : "border-red-200 bg-red-50/70"
              }`}
            >
              <div className="flex items-start gap-3.5">
                {isAlreadyCompliant ? (
                  <ShieldCheck
                    className="mt-0.5 h-8 w-8 shrink-0 text-emerald-700"
                    aria-hidden="true"
                  />
                ) : (
                  <ShieldAlert
                    className={`mt-0.5 h-8 w-8 shrink-0 ${
                      isYellow ? "text-amber-700" : "text-red-700"
                    }`}
                    aria-hidden="true"
                  />
                )}
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    {result.filename} • {audit.page_count} page
                    {audit.page_count === 1 ? "" : "s"}
                  </p>
                  <h3
                    className={`mt-0.5 text-xl font-extrabold ${
                      isAlreadyCompliant
                        ? "text-emerald-900"
                        : isYellow
                          ? "text-slate-950"
                          : "text-red-900"
                    }`}
                  >
                    {isAlreadyCompliant
                      ? "0 veraPDF Errors — Already PDF/UA-1 Compliant!"
                      : `FAILS ADA Title II / PDF/UA-1 — ${audit.verapdf.failed_checks} Failed Checks`}
                  </h3>
                  <p className="mt-1 text-sm text-slate-700">
                    Canvas Ally &amp; WCAG Readiness Score:{" "}
                    <strong className={isAlreadyCompliant ? "text-emerald-800" : "text-red-800"}>
                      {audit.score_0_100}%
                    </strong>{" "}
                    ({audit.canvas_ally_checks.filter((c) => c.passed).length}/
                    {audit.canvas_ally_checks.length || 8} core checkpoints passed)
                  </p>
                </div>
              </div>

              {/* CTAs */}
              {isAlreadyCompliant ? (
                <div className="flex flex-col gap-2 sm:shrink-0">
                  <button
                    type="button"
                    disabled={remediating}
                    onClick={() => void handleUnlockAndRemediate({ allowHtmlConversion: true })}
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-emerald-700 bg-white px-4 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-100 disabled:opacity-60"
                  >
                    {remediating ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    Convert to WCAG HTML Anyway ({audit.page_count} credits)
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-2 sm:shrink-0">
                  {isReflowNotice ? (
                    <>
                      <button
                        type="button"
                        disabled={previewLoading}
                        onClick={handleFreePreview}
                        className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-blue-800 disabled:opacity-60"
                      >
                        {previewLoading ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                        {lockedPreviewPage
                          ? `View Locked Preview (Page ${lockedPreviewPage})`
                          : `Free Preview Page ${selectedPreviewPage} First`}
                      </button>
                      <button
                        type="button"
                        disabled={
                          remediating || !rangeValid || (requiresOwnerAck && !ownerAck)
                        }
                        onClick={() => void handleUnlockAndRemediate()}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-900 hover:bg-slate-50 disabled:opacity-50"
                      >
                        {remediating ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        Fix {selectedPageCount} Page{selectedPageCount === 1 ? "" : "s"} (
                        {selectedPageCount} Credits)
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={
                          remediating || !rangeValid || (requiresOwnerAck && !ownerAck)
                        }
                        onClick={() => void handleUnlockAndRemediate()}
                        className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-blue-800 disabled:opacity-50"
                      >
                        {remediating ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        )}
                        {isLargePacket
                          ? `Fix Pages ${rangeStart}–${rangeEnd} (${selectedPageCount} Credits)`
                          : `Fix All ${selectedPageCount} Page${selectedPageCount === 1 ? "" : "s"} (0 Errors)`}
                      </button>
                      <button
                        type="button"
                        disabled={previewLoading}
                        onClick={handleFreePreview}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
                      >
                        {previewLoading ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        {lockedPreviewPage
                          ? `Preview Locked to Page ${lockedPreviewPage}`
                          : `Preview Page ${selectedPreviewPage} Fixed (Free)`}
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Sample-Page Selector for Free 1-Page Proof Preview */}
          {!isRedBlocked && !isAlreadyCompliant && totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="preview-page-select" className="font-bold text-slate-900">
                  Free 1-Page Proof Sample:
                </label>
                {lockedPreviewPage !== null ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-900">
                    <Lock className="h-3 w-3" aria-hidden="true" />
                    Locked to Page {lockedPreviewPage} of {totalPages}
                  </span>
                ) : (
                  <>
                    <select
                      id="preview-page-select"
                      value={selectedPreviewPage}
                      onChange={(e) => setSelectedPreviewPage(Number(e.target.value) || 1)}
                      className="rounded-md border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-1 focus:ring-blue-700"
                    >
                      {Array.from({ length: Math.min(totalPages, 150) }, (_, i) => i + 1).map(
                        (p) => (
                          <option key={p} value={p}>
                            Page {p}
                            {triage?.recommended_preview_page === p ? " (Recommended)" : ""}
                          </option>
                        )
                      )}
                    </select>
                    <span className="text-slate-600">
                      Pick any 1 representative page to test free before buying credits.
                    </span>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Additional Audit Warnings */}
          {!isRedBlocked &&
            audit.warnings.map((w) => (
              <div
                key={w.code}
                className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
              >
                <AlertTriangle
                  className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-bold">{w.title}</p>
                  <p className="mt-0.5 text-amber-900">{w.message}</p>
                </div>
              </div>
            ))}

          {/* 8-Point Canvas Ally Checklist + veraPDF Failed Rules */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 p-4">
              <h4 className="text-sm font-bold text-slate-950">
                Canvas Ally &amp; WCAG 2.1 AA Checklist
              </h4>
              <ul className="mt-3 space-y-2.5">
                {audit.canvas_ally_checks.map((chk) => (
                  <li key={chk.key} className="flex items-start gap-2.5 text-sm">
                    {chk.passed ? (
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                        aria-hidden="true"
                      />
                    ) : (
                      <XCircle
                        className="mt-0.5 h-4 w-4 shrink-0 text-red-700"
                        aria-hidden="true"
                      />
                    )}
                    <div>
                      <p className="font-semibold text-slate-900">{chk.label}</p>
                      <p className="text-xs text-slate-600">{chk.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-slate-200 p-4">
              <h4 className="text-sm font-bold text-slate-950">
                veraPDF ISO 14289-1 Violations ({audit.verapdf.failed_rules.length} rules)
              </h4>
              {audit.verapdf_skipped_reason ? (
                <p className="mt-3 text-sm text-slate-700">
                  Deep veraPDF validation was skipped ({audit.verapdf_skipped_reason}).
                </p>
              ) : audit.verapdf.failed_rules.length === 0 ? (
                <p className="mt-3 text-sm text-emerald-800">
                  Zero ISO 14289-1 structural failures detected by veraPDF.
                </p>
              ) : (
                <div
                  tabIndex={0}
                  role="region"
                  aria-label="veraPDF failed rules list"
                  className="mt-3 max-h-80 overflow-y-auto pr-1 focus:outline-none focus:ring-2 focus:ring-blue-700"
                >
                  <ul className="space-y-2.5">
                    {audit.verapdf.failed_rules.map((rule, idx) => (
                      <li
                        key={`${rule.clause}-${rule.test_number}-${idx}`}
                        className="rounded-lg border border-red-100 bg-red-50/50 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-red-900">
                            Clause {rule.clause} (Test {rule.test_number})
                          </span>
                          <span className="rounded bg-red-100 px-1.5 py-0.5 font-semibold text-red-800">
                            {rule.failed_checks} failure{rule.failed_checks === 1 ? "" : "s"}
                          </span>
                        </div>
                        <p className="mt-1 font-medium text-slate-900">{rule.plain_english}</p>
                        <p className="mt-0.5 text-slate-600">{rule.description}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>

          {/* Free 1-Page Live Proof Preview */}
          {previewHtml && (
            <div className="rounded-xl border border-emerald-300 bg-emerald-50/40 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-3 py-0.5 text-xs font-bold text-white">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Page {lockedPreviewPage ?? selectedPreviewPage} Verified:{" "}
                    {previewVp?.is_compliant && previewVp.failed_checks === 0
                      ? "0 veraPDF Errors (ISO 14289-1)"
                      : "Preview Ready"}
                  </span>
                  <h4 className="mt-1.5 text-base font-bold text-slate-950">
                    Live Accessible Preview (Page {lockedPreviewPage ?? selectedPreviewPage} of{" "}
                    {audit.page_count})
                  </h4>
                </div>
                {!isRedBlocked && (
                  <button
                    type="button"
                    disabled={remediating || !rangeValid || (requiresOwnerAck && !ownerAck)}
                    onClick={() => void handleUnlockAndRemediate()}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-50"
                  >
                    <Lock className="h-4 w-4" aria-hidden="true" />
                    Unlock {selectedPageCount}-Page Download
                  </button>
                )}
              </div>

              <div className="mt-4 overflow-hidden rounded-lg border border-slate-200 bg-white">
                <iframe
                  title={`Page ${lockedPreviewPage ?? selectedPreviewPage} Accessible WCAG 2.1 AA Preview`}
                  sandbox=""
                  srcDoc={previewHtml}
                  className="h-96 w-full bg-white"
                />
              </div>
              <p className="mt-2 text-xs text-slate-600">
                Free preview is locked to 1 sample page per document. Unlocking credits gives you
                the multi-page Review Studio + downloadable 0-error PDF/UA-1, WCAG 2.1 AA HTML,
                Canvas LMS paste snippet, optional HTML5 Web Form, and SHA-256 Compliance
                Certificate.
              </p>
            </div>
          )}

          {/* Inline Credit Paywall */}
          {needsCredits && (
            <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-5">
              <h4 className="text-lg font-bold text-slate-950">
                You need {needsCredits.neededPages} page credit
                {needsCredits.neededPages === 1 ? "" : "s"} to remediate this PDF (current balance:{" "}
                {needsCredits.remainingCredits})
              </h4>
              <p className="mt-1 text-sm text-slate-700">
                Pick a one-time credit pack (no subscription required) or monthly plan — unused
                pages never expire, and credits auto-refund if initial veraPDF verification fails.
              </p>
              <div className="mt-5">
                <PricingGrid documentId={result.id} compact />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
