"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCopy,
  Download,
  Eye,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  ListTree,
  Loader2,
  Plus,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Volume2,
  X,
  XCircle,
  ZoomIn,
} from "lucide-react";
import {
  buildScreenReaderScript,
  type AuditReport,
  type Block,
  type DocumentAST,
  type FigureBlock,
  type FormFieldBlock,
  type HeadingBlock,
  type TriageResult,
  type VeraPdfSummary,
} from "@/lib/a11y/ast-schema";
import { PricingGrid } from "@/components/pricing-grid";
import { DeleteDocumentButton } from "@/components/delete-document-modal";
import { BlockEditorCard } from "@/components/studio/block-editor-card";
import { FiguresBulkTriage } from "@/components/studio/figures-bulk-triage";
import {
  BCP47_LANGUAGES,
  buildLiveHtmlPreview,
  buildScriptFreeWebFormHtml,
} from "@/components/studio/studio-helpers";

export interface ClientDocument {
  id: string;
  filename: string;
  fileSizeBytes: number;
  pageCount: number;
  status: string;
  pagesProcessed: number;
  creditsCharged: number;
  creditsRefunded: boolean;
  isScanned: boolean;
  isFormPdf: boolean;
  detectedLang: string;
  triageTier?: string | null;
  triageMode?: string | null;
  triage?: TriageResult | null;
  beforeFailedChecks?: number | null;
  beforeScore?: number | null;
  wordRecallMin: number | null;
  repairPassUsed: boolean;
  auditBefore: AuditReport | null;
  auditAfter: VeraPdfSummary | null;
  hasOutputs: boolean;
  hasZip?: boolean;
  hasWebForm?: boolean;
  outputVersion?: number;
  firstVerifiedAt?: string | null;
  pageRangeStart?: number | null;
  pageRangeEnd?: number | null;
  errorMessage: string | null;
}

type TabKey = "editor" | "metadata" | "figures" | "web_form" | "verify";

export function ReviewStudio({
  initialDoc,
  initialAst,
  initialCredits,
}: {
  initialDoc: ClientDocument;
  initialAst: DocumentAST | null;
  initialCredits: number;
}) {
  const router = useRouter();

  const [doc, setDoc] = useState<ClientDocument>(initialDoc);
  const [ast, setAst] = useState<DocumentAST | null>(initialAst);
  const [credits, setCredits] = useState<number>(initialCredits);
  const [tab, setTab] = useState<TabKey>("editor");

  // Left pane synchronized multi-page viewer state
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [leftView, setLeftView] = useState<"source" | "html">("source");
  const [imgFailedPage, setImgFailedPage] = useState<number | null>(null);
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);
  const [zoomModal, setZoomModal] = useState<{ src: string; caption: string } | null>(null);

  // Tab 1 filters
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [customLangInput, setCustomLangInput] = useState("");

  // Dirty / Stale-build / Payment polling / Action state
  const [isDirty, setIsDirty] = useState(false);
  const [editedSinceVerify, setEditedSinceVerify] = useState(false);
  const [paidPolling, setPaidPolling] = useState(false);
  const [paidConfirmed, setPaidConfirmed] = useState(false);

  const [saving, setSaving] = useState(false);
  const [compiling, setCompiling] = useState(initialDoc.status === "compiling");
  const [startingRemediate, setStartingRemediate] = useState(false);
  const [copiedCanvas, setCopiedCanvas] = useState(false);
  const [toast, setToast] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [showPaywall, setShowPaywall] = useState(false);

  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  // Unsaved edits browser beforeunload guard
  useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);

  // Esc closes zoom lightbox
  useEffect(() => {
    if (!zoomModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setZoomModal(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoomModal]);

  // ?paid=1 15-second wallet polling banner after Dodo checkout return
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("paid") !== "1") return;

    setPaidPolling(true);
    const startBalance = initialCredits;
    const startedAt = Date.now();
    let cancelled = false;

    const timer = setInterval(async () => {
      if (cancelled) return;
      try {
        const res = await fetch("/api/documents", { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as { wallet?: { pageCredits?: number } };
          const nextBal = data.wallet?.pageCredits;
          if (typeof nextBal === "number") {
            setCredits(nextBal);
            if (nextBal > startBalance) {
              setPaidConfirmed(true);
              setPaidPolling(false);
              clearInterval(timer);
              return;
            }
          }
        }
      } catch {}
      if (Date.now() - startedAt >= 15_000) {
        setPaidPolling(false);
        clearInterval(timer);
      }
    }, 2000);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [initialCredits]);

  // Poll while processing or compiling (skip AST payload until job finishes)
  useEffect(() => {
    if (doc.status !== "processing" && doc.status !== "compiling") return;
    const prevStatus = doc.status;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/documents/${encodeURIComponent(doc.id)}?includeAst=0`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          document?: ClientDocument;
          ast?: DocumentAST | null;
        };
        if (data.document) {
          setDoc(data.document);
          if (data.document.status !== "processing" && data.document.status !== "compiling") {
            setCompiling(false);
            if (prevStatus === "compiling") {
              if (data.document.status === "verified" && !data.document.errorMessage) {
                setEditedSinceVerify(false);
                setToast({
                  kind: "ok",
                  text: "Verified by veraPDF (ISO 14289-1): 0 Errors! All downloads are now unlocked.",
                });
              } else if (data.document.errorMessage) {
                setToast({ kind: "err", text: data.document.errorMessage });
              }
            }
            if (
              (data.document.status === "review" ||
                data.document.status === "review_ready" ||
                data.document.status === "verified") &&
              !ast
            ) {
              const fullRes = await fetch(`/api/documents/${encodeURIComponent(doc.id)}`, {
                cache: "no-store",
              });
              if (fullRes.ok) {
                const fullData = (await fullRes.json()) as { ast?: DocumentAST | null };
                if (fullData.ast) setAst(fullData.ast);
              }
            }
          }
        }
        if (data.ast) setAst(data.ast);
      } catch {}
    }, 2000);
    return () => clearInterval(timer);
  }, [doc.id, doc.status, ast]);

  const totalPages = useMemo(() => {
    const metaMax = ast?.pages_meta.reduce((m, p) => Math.max(m, p.page), 0) ?? 0;
    const blkMax = ast?.blocks.reduce((m, b) => Math.max(m, b.page), 0) ?? 0;
    return Math.max(1, doc.pageCount || 1, metaMax, blkMax);
  }, [ast, doc.pageCount]);

  const flaggedPages = useMemo(() => {
    const set = new Set<number>(ast?.flagged_pages ?? []);
    for (const pm of ast?.pages_meta ?? []) {
      if (pm.low_recall_warning) set.add(pm.page);
    }
    for (const b of ast?.blocks ?? []) {
      if (b.type === "figure" && !b.is_decorative && (b.needs_human_alt_review || !b.alt_text.trim())) {
        set.add(b.page);
      }
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [ast]);

  const headings = useMemo(
    () => ast?.blocks.filter((b): b is HeadingBlock => b.type === "heading") ?? [],
    [ast]
  );
  const figures = useMemo(
    () => ast?.blocks.filter((b): b is FigureBlock => b.type === "figure") ?? [],
    [ast]
  );
  const formFields = useMemo(
    () => ast?.blocks.filter((b): b is FormFieldBlock => b.type === "form_field") ?? [],
    [ast]
  );
  const showWebFormTab = Boolean(ast?.document_mode === "web_form" || formFields.length > 0);

  const visibleTabs = useMemo(() => {
    const list: Array<{ key: TabKey; label: string }> = [
      { key: "editor", label: "Page & Content Editor" },
      { key: "metadata", label: "Headings & Metadata" },
      { key: "figures", label: `Figures (${figures.length})` },
    ];
    if (showWebFormTab) {
      list.push({ key: "web_form", label: `Web Form (${formFields.length})` });
    }
    list.push({ key: "verify", label: "Screen-Reader & Verify" });
    return list;
  }, [figures.length, formFields.length, showWebFormTab]);

  const activeBlock = useMemo(
    () => ast?.blocks.find((b) => b.id === activeBlockId) ?? null,
    [ast, activeBlockId]
  );

  const activeBbox = useMemo(() => {
    if (!activeBlock || activeBlock.page !== currentPage) return null;
    if (activeBlock.type === "figure" && activeBlock.bbox && activeBlock.bbox.length === 4) {
      return activeBlock.bbox;
    }
    return null;
  }, [activeBlock, currentPage]);

  const pageBlocks = useMemo(() => {
    if (!ast) return [];
    const q = searchQuery.trim().toLowerCase();
    return ast.blocks.filter((b) => {
      if (b.page !== currentPage) return false;
      if (flaggedOnly) {
        const isFlaggedFigure =
          b.type === "figure" && !b.is_decorative && (b.needs_human_alt_review || !b.alt_text.trim());
        const isFlaggedPage = flaggedPages.includes(b.page);
        if (!isFlaggedFigure && !isFlaggedPage) return false;
      }
      if (!q) return true;
      return JSON.stringify(b).toLowerCase().includes(q);
    });
  }, [ast, currentPage, flaggedOnly, flaggedPages, searchQuery]);

  const screenReaderLines = useMemo(
    () => (ast ? buildScreenReaderScript(ast) : []),
    [ast]
  );

  const liveHtmlSrcDoc = useMemo(
    () => (ast ? buildLiveHtmlPreview(ast, currentPage) : ""),
    [ast, currentPage]
  );

  const webFormSrcDoc = useMemo(
    () => (ast ? buildScriptFreeWebFormHtml(ast.title, ast.lang, formFields) : ""),
    [ast, formFields]
  );

  function mutateAst(updater: (prev: DocumentAST) => DocumentAST) {
    setAst((prev) => {
      if (!prev) return prev;
      return updater(prev);
    });
    setIsDirty(true);
    if (doc.status === "verified" || doc.firstVerifiedAt) {
      setEditedSinceVerify(true);
    }
  }

  function updateBlock(blockId: string, nextBlock: Block) {
    mutateAst((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) => (b.id === blockId ? nextBlock : b)),
    }));
  }

  function moveBlock(blockId: string, dir: -1 | 1) {
    mutateAst((prev) => {
      const idx = prev.blocks.findIndex((b) => b.id === blockId);
      if (idx < 0) return prev;
      const target = idx + dir;
      if (target < 0 || target >= prev.blocks.length) return prev;
      const copy = [...prev.blocks];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item!);
      return { ...prev, blocks: copy };
    });
  }

  function deleteBlock(blockId: string) {
    mutateAst((prev) => ({
      ...prev,
      blocks: prev.blocks.filter((b) => b.id !== blockId),
    }));
  }

  function insertBlock(kind: "paragraph" | "heading" | "list" | "table" | "math" | "code") {
    const id = `blk_${Date.now().toString(36)}`;
    let newBlock: Block;
    switch (kind) {
      case "heading":
        newBlock = { type: "heading", id, page: currentPage, level: 2, text: "New Section Heading" };
        break;
      case "list":
        newBlock = {
          type: "list",
          id,
          page: currentPage,
          ordered: false,
          items: [{ indent: 0, runs: [{ text: "New list item", bold: false, italic: false, code: false }] }],
        };
        break;
      case "table":
        newBlock = {
          type: "table",
          id,
          page: currentPage,
          caption: "New Table",
          header_rows: 1,
          has_row_headers: false,
          rows: [
            [
              { text: "Column 1", colspan: 1, rowspan: 1 },
              { text: "Column 2", colspan: 1, rowspan: 1 },
            ],
            [
              { text: "", colspan: 1, rowspan: 1 },
              { text: "", colspan: 1, rowspan: 1 },
            ],
          ],
        };
        break;
      case "math":
        newBlock = {
          type: "math",
          id,
          page: currentPage,
          latex: "a^2 + b^2 = c^2",
          spoken_alt: "a squared plus b squared equals c squared",
          display: true,
        };
        break;
      case "code":
        newBlock = {
          type: "code",
          id,
          page: currentPage,
          language: "text",
          code: "",
        };
        break;
      default:
        newBlock = {
          type: "paragraph",
          id,
          page: currentPage,
          runs: [{ text: "", bold: false, italic: false, code: false }],
        };
    }
    mutateAst((prev) => ({ ...prev, blocks: [...prev.blocks, newBlock] }));
    setActiveBlockId(id);
  }

  function jumpToBlock(blockId: string) {
    const found = ast?.blocks.find((b) => b.id === blockId);
    if (!found) return;
    setCurrentPage(found.page);
    setActiveBlockId(found.id);
    setTab("editor");
  }

  function handleTabKeyDown(e: React.KeyboardEvent, idx: number) {
    let nextIdx = idx;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % visibleTabs.length;
    else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + visibleTabs.length) % visibleTabs.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = visibleTabs.length - 1;
    else return;

    e.preventDefault();
    const nextTab = visibleTabs[nextIdx]!;
    setTab(nextTab.key);
    tabRefs.current[nextTab.key]?.focus();
  }

  async function handleStartRemediation() {
    setToast(null);
    setStartingRemediate(true);
    setShowPaywall(false);
    try {
      const res = await fetch(`/api/documents/${encodeURIComponent(doc.id)}/remediate`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = (await res.json().catch(() => ({}))) as {
        requiresCredits?: boolean;
        remainingCredits?: number;
        error?: string;
      };
      if (res.status === 402 || data.requiresCredits) {
        if (typeof data.remainingCredits === "number") setCredits(data.remainingCredits);
        setShowPaywall(true);
        return;
      }
      if (!res.ok) throw new Error(data.error || "Could not start remediation.");
      if (typeof data.remainingCredits === "number") setCredits(data.remainingCredits);

      const getRes = await fetch(`/api/documents/${encodeURIComponent(doc.id)}`, {
        cache: "no-store",
      });
      if (getRes.ok) {
        const refreshed = (await getRes.json()) as {
          document?: ClientDocument;
          ast?: DocumentAST | null;
        };
        if (refreshed.document) setDoc(refreshed.document);
        if (refreshed.ast) setAst(refreshed.ast);
      }
    } catch (err) {
      setToast({
        kind: "err",
        text: err instanceof Error ? err.message : "Failed to start extraction.",
      });
    } finally {
      setStartingRemediate(false);
    }
  }

  async function handleSaveAst() {
    if (!ast) return;
    setToast(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/documents/${encodeURIComponent(doc.id)}/ast`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ast }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to save edits.");
      setIsDirty(false);
      setToast({ kind: "ok", text: "Review Studio edits saved." });
    } catch (err) {
      setToast({ kind: "err", text: err instanceof Error ? err.message : "Save failed." });
    } finally {
      setSaving(false);
    }
  }

  async function handleCompileAndVerify() {
    if (!ast) return;
    setToast(null);
    setCompiling(true);
    try {
      const res = await fetch(`/api/documents/${encodeURIComponent(doc.id)}/compile`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ast }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        status?: string;
        verifiedZeroErrors?: boolean;
        error?: string;
      };

      if (res.status === 202 || data.status === "compiling") {
        setIsDirty(false);
        setDoc((prev) => ({ ...prev, status: "compiling", errorMessage: null }));
        setToast({
          kind: "ok",
          text: "Compiling & verifying with veraPDF (ISO 14289-1)… Downloads will unlock automatically when complete.",
        });
        return;
      }

      if (!res.ok || !data.verifiedZeroErrors) {
        throw new Error(data.error || "Compilation did not pass veraPDF 0-error check.");
      }

      setIsDirty(false);
      setEditedSinceVerify(false);
      const refreshed = await fetch(`/api/documents/${encodeURIComponent(doc.id)}`, {
        cache: "no-store",
      });
      if (refreshed.ok) {
        const rData = (await refreshed.json()) as { document?: ClientDocument };
        if (rData.document) setDoc(rData.document);
      }
      setToast({
        kind: "ok",
        text: "Verified by veraPDF (ISO 14289-1): 0 Errors! All downloads are now unlocked.",
      });
      setCompiling(false);
    } catch (err) {
      setCompiling(false);
      setToast({
        kind: "err",
        text: err instanceof Error ? err.message : "Compilation failed.",
      });
    }
  }

  async function handleCopyCanvasHtml() {
    try {
      const res = await fetch(
        `/api/documents/${encodeURIComponent(doc.id)}/download?format=canvas&inline=1`
      );
      if (!res.ok) throw new Error("Failed to fetch Canvas snippet");
      const html = await res.text();
      await navigator.clipboard.writeText(html);
      setCopiedCanvas(true);
      setTimeout(() => setCopiedCanvas(false), 2500);
    } catch {
      setToast({ kind: "err", text: "Could not copy Canvas HTML snippet." });
    }
  }

  const pageAssetUrl = `/api/documents/${encodeURIComponent(doc.id)}/asset?path=${encodeURIComponent(
    `pages/p${String(currentPage).padStart(3, "0")}.webp`
  )}`;

  const currentLangInList = ast
    ? BCP47_LANGUAGES.some((l) => l.code === ast.lang)
    : true;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="min-w-0">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-950"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Dashboard
          </Link>
          <h1 className="mt-1 truncate text-xl font-extrabold text-slate-950 sm:text-2xl">
            {doc.filename}
          </h1>
          <p className="mt-0.5 text-xs text-slate-600">
            {doc.pageCount} page{doc.pageCount === 1 ? "" : "s"}
            {doc.pageRangeStart && doc.pageRangeEnd
              ? ` (Range pp. ${doc.pageRangeStart}–${doc.pageRangeEnd})`
              : ""}{" "}
            • Credits: <strong>{credits}</strong> • Status:{" "}
            <strong className="uppercase">{doc.status.replace("_", " ")}</strong>
            {doc.outputVersion ? ` • v${doc.outputVersion}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {ast && (
            <>
              <button
                type="button"
                disabled={saving || compiling}
                onClick={handleSaveAst}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-900 hover:bg-slate-50 disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {isDirty ? "Save Draft *" : "Saved"}
              </button>
              <button
                type="button"
                disabled={compiling || doc.status === "compiling"}
                onClick={handleCompileAndVerify}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-800 disabled:opacity-50"
              >
                {compiling || doc.status === "compiling" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {compiling || doc.status === "compiling"
                  ? "Compiling & Verifying…"
                  : "Compile & Verify (0 Errors)"}
              </button>
            </>
          )}
          <DeleteDocumentButton
            documentId={doc.id}
            filename={doc.filename}
            onDeleted={() => router.push("/dashboard")}
          />
        </div>
      </div>

      {/* ?paid=1 Wallet Polling Banner */}
      {(paidPolling || paidConfirmed) && (
        <div
          role="status"
          aria-live="polite"
          className={`mt-4 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-semibold ${
            paidConfirmed
              ? "border-emerald-300 bg-emerald-50 text-emerald-950"
              : "border-blue-200 bg-blue-50 text-blue-950"
          }`}
        >
          {paidPolling ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin text-blue-700" aria-hidden="true" />
              <span>Payment received! Syncing your new page credits (up to 15s)…</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
              <span>Credits added! Your new balance is {credits} pages.</span>
            </>
          )}
        </div>
      )}

      {/* Stale-Build Post-Compile Edit Banner */}
      {editedSinceVerify && (
        <div
          role="status"
          className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"
        >
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <span>
              Edits made since last verified compile — Re-Compile before downloading updated files.
            </span>
          </div>
          <button
            type="button"
            disabled={compiling}
            onClick={handleCompileAndVerify}
            className="rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-800"
          >
            Re-Compile Now
          </button>
        </div>
      )}

      {/* Toast / Error Alert */}
      {toast && (
        <div
          role={toast.kind === "err" ? "alert" : "status"}
          className={`mt-4 flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm font-semibold ${
            toast.kind === "err"
              ? "border-red-200 bg-red-50 text-red-900"
              : "border-emerald-200 bg-emerald-50 text-emerald-900"
          }`}
        >
          {toast.kind === "err" ? (
            <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Verified Downloads Bar */}
      {doc.status === "verified" && doc.hasOutputs && (
        <div className="mt-4 rounded-xl border border-emerald-300 bg-emerald-50/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-6 w-6 text-emerald-700" aria-hidden="true" />
              <div>
                <p className="text-sm font-extrabold text-emerald-950">
                  Verified 0 Errors — ISO 14289-1 (PDF/UA-1) &amp; WCAG 2.1 AA Ready
                </p>
                <p className="text-xs text-emerald-900">
                  {doc.beforeFailedChecks ?? doc.auditBefore?.verapdf?.failed_checks ?? "All"}{" "}
                  errors → 0 errors.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={`/api/documents/${doc.id}/download?format=pdf`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                PDF/UA-1
              </a>
              <a
                href={`/api/documents/${doc.id}/download?format=html`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700 bg-white px-3 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-50"
              >
                <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
                WCAG HTML
              </a>
              {doc.hasWebForm && (
                <a
                  href={`/api/documents/${doc.id}/download?format=webform`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700 bg-white px-3 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-50"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                  Web Form HTML
                </a>
              )}
              <button
                type="button"
                onClick={handleCopyCanvasHtml}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-900 hover:bg-slate-50"
              >
                {copiedCanvas ? (
                  <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                ) : (
                  <ClipboardCopy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {copiedCanvas ? "Copied Canvas HTML" : "Copy Canvas LMS HTML"}
              </button>
              <a
                href={`/api/documents/${doc.id}/download?format=certificate`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-900 hover:bg-slate-50"
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                Certificate
              </a>
              {doc.hasZip && (
                <a
                  href={`/api/documents/${doc.id}/download?format=zip`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800"
                >
                  <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                  All ZIP
                </a>
              )}
            </div>
          </div>

          {figures.length > 0 && (
            <p className="mt-2.5 text-xs text-slate-700">
              <strong>Canvas LMS Tip:</strong> Canvas strips base64 images on paste. For documents
              with figures ({figures.length}), upload the verified <strong>PDF/UA-1</strong>{" "}
              directly (100% Canvas Ally score with all figures embedded), or upload{" "}
              <code>figures/</code> from the ZIP bundle to Canvas Files.
            </p>
          )}
        </div>
      )}

      {/* Pre-Extraction / Processing / Failed State */}
      {!ast && (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-8 text-center">
          {doc.status === "processing" || doc.status === "compiling" ? (
            <>
              <Loader2 className="mx-auto h-10 w-10 animate-spin text-blue-700" aria-hidden="true" />
              <h2 className="mt-3 text-lg font-extrabold text-slate-950">
                {doc.status === "compiling"
                  ? "Compiling & Verifying PDF/UA-1…"
                  : `Extracting Structured Content (${doc.pagesProcessed}/${doc.pageCount} pages)…`}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                This page refreshes automatically every 2 seconds. You can safely stay on this tab.
              </p>
            </>
          ) : (
            <>
              <Sparkles className="mx-auto h-10 w-10 text-blue-700" aria-hidden="true" />
              <h2 className="mt-3 text-lg font-extrabold text-slate-950">
                Ready to Extract &amp; Remediate ({doc.pageCount} pages)
              </h2>
              {doc.errorMessage && (
                <p role="alert" className="mt-2 text-sm font-semibold text-red-700">
                  {doc.errorMessage}
                </p>
              )}
              <button
                type="button"
                disabled={startingRemediate}
                onClick={handleStartRemediation}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {startingRemediate ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                )}
                Start Extraction ({doc.pageCount} Credits)
              </button>
              {showPaywall && (
                <div className="mt-6 text-left">
                  <PricingGrid documentId={doc.id} compact />
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* =====================================================================
          SPLIT-SCREEN MULTI-PAGE REVIEW STUDIO (Left: Source/HTML, Right: 5 Tabs)
      ===================================================================== */}
      {ast && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          {/* LEFT PANE: Synchronized Multi-Page Source Viewer & Live HTML Toggle */}
          <section
            aria-label="Source page and live HTML viewer"
            className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 lg:col-span-5"
          >
            {/* View Mode Toggle + Page Nav */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div
                role="group"
                aria-label="Viewer mode"
                className="inline-flex rounded-lg border border-slate-300 bg-slate-100 p-0.5 text-xs font-bold"
              >
                <button
                  type="button"
                  onClick={() => setLeftView("source")}
                  className={`rounded-md px-2.5 py-1 ${
                    leftView === "source"
                      ? "bg-white text-slate-950 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Source Page
                </button>
                <button
                  type="button"
                  onClick={() => setLeftView("html")}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 ${
                    leftView === "html"
                      ? "bg-white text-slate-950 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Eye className="h-3 w-3" aria-hidden="true" />
                  Live HTML Output
                </button>
              </div>

              <div className="flex items-center gap-1.5 text-xs">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => {
                    setImgFailedPage(null);
                    setCurrentPage((p) => Math.max(1, p - 1));
                  }}
                  aria-label="Previous page"
                  className="rounded-md border border-slate-300 p-1 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <span className="font-bold text-slate-900">
                  Page {currentPage} of {totalPages}
                </span>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => {
                    setImgFailedPage(null);
                    setCurrentPage((p) => Math.min(totalPages, p + 1));
                  }}
                  aria-label="Next page"
                  className="rounded-md border border-slate-300 p-1 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Clickable Flagged-Page Pills */}
            {flaggedPages.length > 0 && (
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-amber-900">Flagged:</span>
                {flaggedPages.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => {
                      setImgFailedPage(null);
                      setCurrentPage(p);
                    }}
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      currentPage === p
                        ? "bg-amber-700 text-white"
                        : "bg-amber-100 text-amber-950 hover:bg-amber-200"
                    }`}
                  >
                    ⚠ p.{p}
                  </button>
                ))}
              </div>
            )}

            {/* Viewer Canvas */}
            <div className="mt-3 flex-1">
              {leftView === "source" ? (
                <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                  {imgFailedPage === currentPage ? (
                    <div className="flex h-[520px] flex-col items-center justify-center p-6 text-center text-xs text-slate-600">
                      <ImageIcon className="h-8 w-8 text-slate-400" aria-hidden="true" />
                      <p className="mt-2 font-semibold text-slate-800">
                        Page {currentPage} preview image not available in storage.
                      </p>
                      <p className="mt-1">
                        Switch to <strong>Live HTML Output</strong> above to inspect your
                        structured content.
                      </p>
                    </div>
                  ) : (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={pageAssetUrl}
                        alt={`Original PDF page ${currentPage} of ${totalPages}`}
                        onError={() => setImgFailedPage(currentPage)}
                        className="w-full object-contain"
                      />
                      {/* Subtle Active-Block Bbox Overlay */}
                      {activeBbox && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute border-2 border-blue-600 bg-blue-500/15"
                          style={{
                            top: `${activeBbox[0] / 10}%`,
                            left: `${activeBbox[1] / 10}%`,
                            height: `${Math.max(2, (activeBbox[2] - activeBbox[0]) / 10)}%`,
                            width: `${Math.max(2, (activeBbox[3] - activeBbox[1]) / 10)}%`,
                          }}
                        />
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setZoomModal({
                            src: pageAssetUrl,
                            caption: `${doc.filename} — Page ${currentPage} of ${totalPages}`,
                          })
                        }
                        aria-label={`Zoom page ${currentPage}`}
                        className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-lg bg-slate-900/80 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-950"
                      >
                        <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                        Zoom
                      </button>
                    </>
                  )}
                </div>
              ) : (
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                  <iframe
                    title={`Live WCAG HTML Preview — Page ${currentPage}`}
                    sandbox=""
                    srcDoc={liveHtmlSrcDoc}
                    className="h-[540px] w-full bg-white"
                  />
                </div>
              )}
            </div>
          </section>

          {/* RIGHT PANE: 5 WAI-ARIA Accessible Tabs */}
          <section
            aria-label="Document accessibility editor"
            className="rounded-2xl border border-slate-200 bg-white p-4 lg:col-span-7"
          >
            {/* WAI-ARIA Tablist with ArrowLeft / ArrowRight / Home / End */}
            <div
              role="tablist"
              aria-label="Review Studio sections"
              className="flex flex-wrap gap-1 border-b border-slate-200 pb-3"
            >
              {visibleTabs.map((t, idx) => {
                const selected = tab === t.key;
                return (
                  <button
                    key={t.key}
                    ref={(el) => {
                      tabRefs.current[t.key] = el;
                    }}
                    id={`studio-tab-${t.key}`}
                    role="tab"
                    type="button"
                    aria-selected={selected}
                    aria-controls={`studio-panel-${t.key}`}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setTab(t.key)}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition focus:outline-none focus:ring-2 focus:ring-blue-700 ${
                      selected
                        ? "bg-blue-700 text-white"
                        : "text-slate-700 hover:bg-slate-100 hover:text-slate-950"
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            {/* TAB 1: Page & Content Editor */}
            {tab === "editor" && (
              <div
                id="studio-panel-editor"
                role="tabpanel"
                aria-labelledby="studio-tab-editor"
                className="mt-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search
                        className="pointer-events-none absolute top-2 left-2 h-3.5 w-3.5 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        aria-label="Search blocks on this page"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search page blocks…"
                        className="w-44 rounded-md border border-slate-300 bg-white py-1 pr-2 pl-7 text-xs"
                      />
                    </div>
                    <label className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                      <input
                        type="checkbox"
                        checked={flaggedOnly}
                        onChange={(e) => setFlaggedOnly(e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-slate-400 text-blue-700"
                      />
                      Flagged Only
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    <span className="font-semibold text-slate-600">+ Insert:</span>
                    {(["paragraph", "heading", "list", "table", "math", "code"] as const).map(
                      (kind) => (
                        <button
                          key={kind}
                          type="button"
                          onClick={() => insertBlock(kind)}
                          className="inline-flex items-center gap-0.5 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold capitalize text-slate-800 hover:bg-slate-100"
                        >
                          <Plus className="h-3 w-3" aria-hidden="true" />
                          {kind}
                        </button>
                      )
                    )}
                  </div>
                </div>

                {pageBlocks.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-600">
                    No blocks on Page {currentPage} match your filter.
                  </div>
                ) : (
                  <div
                    tabIndex={0}
                    role="region"
                    aria-label="Editable blocks on current page"
                    className="max-h-[620px] space-y-3 overflow-y-auto pr-1 focus:outline-none focus:ring-2 focus:ring-blue-700"
                  >
                    {pageBlocks.map((blk) => {
                      const globalIdx = ast.blocks.findIndex((b) => b.id === blk.id);
                      return (
                        <BlockEditorCard
                          key={blk.id}
                          documentId={doc.id}
                          block={blk}
                          isFirst={globalIdx === 0}
                          isLast={globalIdx === ast.blocks.length - 1}
                          isActive={activeBlockId === blk.id}
                          onFocus={() => setActiveBlockId(blk.id)}
                          onChange={(next) => updateBlock(blk.id, next)}
                          onMoveUp={() => moveBlock(blk.id, -1)}
                          onMoveDown={() => moveBlock(blk.id, 1)}
                          onDelete={() => deleteBlock(blk.id)}
                          onZoomImage={(src, caption) => setZoomModal({ src, caption })}
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: Headings & Metadata (35+ BCP-47 Languages + Custom + Outline) */}
            {tab === "metadata" && (
              <div
                id="studio-panel-metadata"
                role="tabpanel"
                aria-labelledby="studio-tab-metadata"
                className="mt-4 space-y-5"
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-xs font-bold text-slate-800">
                    Document Title (PDF/UA DisplayDocTitle)
                    <input
                      type="text"
                      value={ast.title}
                      onChange={(e) => mutateAst((p) => ({ ...p, title: e.target.value }))}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-950"
                    />
                  </label>
                  <label className="block text-xs font-bold text-slate-800">
                    Author (optional)
                    <input
                      type="text"
                      value={ast.author || ""}
                      onChange={(e) =>
                        mutateAst((p) => ({ ...p, author: e.target.value || null }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-950"
                    />
                  </label>

                  <label className="block text-xs font-bold text-slate-800">
                    Primary Language (BCP-47 / ISO 639)
                    <select
                      value={currentLangInList ? ast.lang : "__custom__"}
                      onChange={(e) => {
                        if (e.target.value !== "__custom__") {
                          mutateAst((p) => ({ ...p, lang: e.target.value }));
                        }
                      }}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950"
                    >
                      {BCP47_LANGUAGES.map((l) => (
                        <option key={l.code} value={l.code}>
                          {l.label}
                        </option>
                      ))}
                      <option value="__custom__">
                        Custom BCP-47 ({currentLangInList ? "enter below" : ast.lang})
                      </option>
                    </select>
                  </label>

                  <label className="block text-xs font-bold text-slate-800">
                    Custom BCP-47 Tag (e.g. <code>es-419</code>, <code>sr-Cyrl</code>)
                    <div className="mt-1 flex gap-1.5">
                      <input
                        type="text"
                        value={customLangInput}
                        onChange={(e) => setCustomLangInput(e.target.value)}
                        placeholder={ast.lang}
                        className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-950"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const clean = customLangInput.trim();
                          if (clean.length >= 2 && clean.length <= 16) {
                            mutateAst((p) => ({ ...p, lang: clean }));
                            setCustomLangInput("");
                          }
                        }}
                        className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
                      >
                        Apply
                      </button>
                    </div>
                  </label>

                  <label className="block text-xs font-bold text-slate-800">
                    Page Orientation
                    <select
                      value={ast.orientation || "portrait"}
                      onChange={(e) =>
                        mutateAst((p) => ({
                          ...p,
                          orientation: e.target.value as DocumentAST["orientation"],
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950"
                    >
                      <option value="portrait">Portrait (US Letter)</option>
                      <option value="landscape">Landscape (Wide Tables)</option>
                      <option value="slides_16_9">Presentation 16:9</option>
                    </select>
                  </label>

                  <label className="block text-xs font-bold text-slate-800">
                    Document Mode
                    <select
                      value={ast.document_mode || "standard"}
                      onChange={(e) =>
                        mutateAst((p) => ({
                          ...p,
                          document_mode: e.target.value as DocumentAST["document_mode"],
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950"
                    >
                      <option value="standard">Standard Document</option>
                      <option value="wide_table">Wide Financial / Budget Table</option>
                      <option value="slides">Slide Deck</option>
                      <option value="web_form">Accessible Web Form + Reference PDF</option>
                    </select>
                  </label>
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800">
                  <input
                    type="checkbox"
                    checked={Boolean(ast.has_toc)}
                    onChange={(e) => mutateAst((p) => ({ ...p, has_toc: e.target.checked }))}
                    className="h-4 w-4 rounded border-slate-400 text-blue-700"
                  />
                  Include Tagged Table of Contents (#outline)
                </label>

                <div className="border-t border-slate-200 pt-4">
                  <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-950">
                    <ListTree className="h-4 w-4 text-blue-700" aria-hidden="true" />
                    Clickable Document Outline ({headings.length} headings)
                  </h2>
                  {headings.length === 0 ? (
                    <p className="mt-2 text-xs text-slate-600">
                      No body headings yet. Add H2/H3 headings in the Page &amp; Content Editor.
                    </p>
                  ) : (
                    <ul className="mt-2 max-h-72 space-y-1 overflow-y-auto">
                      {headings.map((h) => (
                        <li
                          key={h.id}
                          style={{ paddingLeft: `${Math.max(0, h.level - 2) * 14}px` }}
                        >
                          <button
                            type="button"
                            onClick={() => jumpToBlock(h.id)}
                            className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs hover:bg-blue-50"
                          >
                            <span className="font-semibold text-slate-900">
                              <span className="mr-1.5 font-mono text-[11px] text-blue-700">
                                H{h.level}
                              </span>
                              {h.text}
                            </span>
                            <span className="text-[11px] text-slate-500">p.{h.page}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: Figures Bulk Triage */}
            {tab === "figures" && (
              <div
                id="studio-panel-figures"
                role="tabpanel"
                aria-labelledby="studio-tab-figures"
                className="mt-4"
              >
                <FiguresBulkTriage
                  documentId={doc.id}
                  figures={figures}
                  onUpdateFigure={(figId, patch) => {
                    mutateAst((prev) => ({
                      ...prev,
                      blocks: prev.blocks.map((b) =>
                        b.type === "figure" && b.id === figId ? { ...b, ...patch } : b
                      ),
                    }));
                  }}
                  onBulkMarkDecorative={(ids) => {
                    const idSet = new Set(ids);
                    mutateAst((prev) => ({
                      ...prev,
                      blocks: prev.blocks.map((b) =>
                        b.type === "figure" && idSet.has(b.id)
                          ? { ...b, is_decorative: true, needs_human_alt_review: false }
                          : b
                      ),
                    }));
                  }}
                  onZoomImage={(src, caption) => setZoomModal({ src, caption })}
                  onJumpToPage={(page) => {
                    setImgFailedPage(null);
                    setCurrentPage(page);
                  }}
                />
              </div>
            )}

            {/* TAB 4: Web Form Preview (Shown when web_form mode or FormFieldBlocks exist) */}
            {tab === "web_form" && showWebFormTab && (
              <div
                id="studio-panel-web_form"
                role="tabpanel"
                aria-labelledby="studio-tab-web_form"
                className="mt-4 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs text-slate-700">
                    Edit extracted fields for your script-free WCAG 2.1 AA HTML5{" "}
                    <code>web-form.html</code>.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      const id = `ff_${Date.now().toString(36)}`;
                      mutateAst((prev) => ({
                        ...prev,
                        blocks: [
                          ...prev.blocks,
                          {
                            type: "form_field",
                            id,
                            page: currentPage,
                            field_name: id,
                            label: "New Field",
                            field_type: "text",
                            required: false,
                            options: [],
                            section: "General",
                            help_text: null,
                          },
                        ],
                      }));
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-bold text-slate-900 hover:bg-slate-50"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add Field
                  </button>
                </div>

                <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
                  {formFields.map((ff) => (
                    <div
                      key={ff.id}
                      className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs sm:grid-cols-2"
                    >
                      <label className="font-semibold text-slate-800">
                        Label
                        <input
                          type="text"
                          value={ff.label}
                          onChange={(e) => updateBlock(ff.id, { ...ff, label: e.target.value })}
                          className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1"
                        />
                      </label>
                      <label className="font-semibold text-slate-800">
                        Type
                        <select
                          value={ff.field_type}
                          onChange={(e) =>
                            updateBlock(ff.id, {
                              ...ff,
                              field_type: e.target.value as FormFieldBlock["field_type"],
                            })
                          }
                          className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1"
                        >
                          {[
                            "text",
                            "textarea",
                            "checkbox",
                            "radio",
                            "select",
                            "date",
                            "signature",
                            "email",
                            "tel",
                            "number",
                          ].map((ft) => (
                            <option key={ft} value={ft}>
                              {ft}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="font-semibold text-slate-800">
                        Section
                        <input
                          type="text"
                          value={ff.section || ""}
                          onChange={(e) =>
                            updateBlock(ff.id, { ...ff, section: e.target.value || null })
                          }
                          className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1"
                        />
                      </label>
                      <label className="font-semibold text-slate-800">
                        Help Text
                        <input
                          type="text"
                          value={ff.help_text || ""}
                          onChange={(e) =>
                            updateBlock(ff.id, { ...ff, help_text: e.target.value || null })
                          }
                          className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1"
                        />
                      </label>
                      {(ff.field_type === "radio" || ff.field_type === "select") && (
                        <label className="font-semibold text-slate-800 sm:col-span-2">
                          Options (comma-separated)
                          <input
                            type="text"
                            value={ff.options.join(", ")}
                            onChange={(e) =>
                              updateBlock(ff.id, {
                                ...ff,
                                options: e.target.value
                                  .split(",")
                                  .map((s) => s.trim())
                                  .filter(Boolean),
                              })
                            }
                            className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1"
                          />
                        </label>
                      )}
                      <div className="flex items-center justify-between sm:col-span-2">
                        <label className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                          <input
                            type="checkbox"
                            checked={ff.required}
                            onChange={(e) =>
                              updateBlock(ff.id, { ...ff, required: e.target.checked })
                            }
                            className="h-3.5 w-3.5 rounded border-slate-400 text-blue-700"
                          />
                          Required field
                        </label>
                        <button
                          type="button"
                          onClick={() => deleteBlock(ff.id)}
                          className="text-xs font-semibold text-red-700 hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    Sandboxed Script-Free HTML5 Form Preview
                  </h3>
                  <div className="mt-1.5 overflow-hidden rounded-xl border border-slate-200 bg-white">
                    <iframe
                      title="Accessible HTML5 Web Form Preview"
                      sandbox=""
                      srcDoc={webFormSrcDoc}
                      className="h-80 w-full bg-white"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: Screen-Reader & Verify */}
            {tab === "verify" && (
              <div
                id="studio-panel-verify"
                role="tabpanel"
                aria-labelledby="studio-tab-verify"
                className="mt-4 space-y-5"
              >
                {/* Before / After veraPDF Scorecard */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-red-200 bg-red-50/50 p-3.5">
                    <p className="text-xs font-bold uppercase text-red-800">Before Remediation</p>
                    <p className="mt-1 text-2xl font-extrabold text-red-950">
                      {doc.beforeFailedChecks ?? doc.auditBefore?.verapdf?.failed_checks ?? "—"}{" "}
                      <span className="text-xs font-semibold">veraPDF failures</span>
                    </p>
                  </div>
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
                    <p className="text-xs font-bold uppercase text-emerald-800">After Compile</p>
                    <p className="mt-1 text-2xl font-extrabold text-emerald-950">
                      {doc.auditAfter
                        ? `${doc.auditAfter.failed_checks} failures`
                        : "Not compiled yet"}
                    </p>
                  </div>
                </div>

                {/* Clickable Linear Screen-Reader Transcript */}
                <div>
                  <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-950">
                    <Volume2 className="h-4 w-4 text-blue-700" aria-hidden="true" />
                    Clickable Screen-Reader Reading Order ({screenReaderLines.length} nodes)
                  </h2>
                  <div
                    tabIndex={0}
                    role="region"
                    aria-label="Screen-reader reading order list"
                    className="mt-2 max-h-96 overflow-y-auto pr-1 focus:outline-none focus:ring-2 focus:ring-blue-700"
                  >
                    <ol className="space-y-1.5">
                      {screenReaderLines.map((line) => (
                        <li key={line.id}>
                          <button
                            type="button"
                            onClick={() => jumpToBlock(line.id)}
                            className="flex w-full items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-left text-xs hover:border-blue-400 hover:bg-blue-50/40"
                          >
                            <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                              {line.role}
                            </span>
                            <span className="text-slate-900">{line.spoken}</span>
                          </button>
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Keyboard-Accessible Zoom Lightbox */}
      {zoomModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
          onClick={() => setZoomModal(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={zoomModal.caption}
            className="relative max-h-[90vh] max-w-4xl overflow-auto rounded-2xl bg-white p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between gap-4">
              <p className="text-xs font-bold text-slate-900">{zoomModal.caption}</p>
              <button
                type="button"
                onClick={() => setZoomModal(null)}
                aria-label="Close zoom preview"
                className="rounded-lg border border-slate-300 p-1.5 text-slate-700 hover:bg-slate-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={zoomModal.src}
              alt={zoomModal.caption}
              className="max-h-[78vh] w-auto object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
