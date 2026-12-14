"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ImageIcon,
  LoaderIcon,
  PlusIcon,
  SearchIcon,
  ZoomInIcon,
} from "@/components/icons";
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
import { BlockEditorCard } from "@/components/studio/block-editor-card";
import { FiguresBulkTriage, needsDescription } from "@/components/studio/figures-bulk-triage";
import { DetailsTab } from "@/components/studio/details-tab";
import { FormTab } from "@/components/studio/form-tab";
import { FixPanel, type FixOptions } from "@/components/studio/fix-panel";
import { DownloadsPanel } from "@/components/studio/downloads-panel";
import { PaperPreview } from "@/components/studio/paper-preview";
import { PdfPageCanvas } from "@/components/studio/pdf-page-canvas";
import { buildScriptFreeWebFormHtml } from "@/components/studio/studio-helpers";
import {
  ArrowChip,
  FIELD_SM,
  FOCUS,
  GHOST_SM,
  H2,
  ICON_BTN_SM,
  Notice,
  ON_PLATE_SM,
  PageHeader,
  PLATE,
  PRIMARY_SM,
  ProgressBar,
  SEGMENT,
  SEGMENT_OFF,
  SEGMENT_ON,
  SEGMENTS,
  type Tone,
} from "@/components/app/ui";
import { Dialog } from "@/components/app/dialog";
import { DeleteDocument } from "@/components/app/delete-document";
import { UploadButton } from "@/components/app/upload-button";
import { plural } from "@/components/app/doc-status";
import { blockedReason, failureMessage } from "@/components/app/doc-copy";
import { fidelitySummary, pageReviewNotes } from "@/lib/a11y/fidelity";
import { deliveryNotes } from "@/lib/a11y/delivery";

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
  sourceSha256?: string | null;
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
  parentDocumentId?: string | null;
  pageRangeStart?: number | null;
  pageRangeEnd?: number | null;
  ownerRestrictionAck?: boolean;
  errorCode?: string | null;
  errorMessage: string | null;
  updatedAt?: string;
}

type TabKey = "text" | "images" | "details" | "form" | "read";
type Stage = "stuck" | "checking" | "blocked" | "fix" | "fixing" | "review" | "building" | "done" | "failed";
type InsertKind = "paragraph" | "heading" | "list" | "table" | "math" | "code";
type Message = { tone: Tone; text: string };

const WIDE = "mx-auto w-full max-w-[1320px] px-4 sm:px-6";
const BUSY = new Set(["auditing", "processing", "compiling"]);
const INSERT_LABEL: Record<InsertKind, string> = {
  paragraph: "Paragraph",
  heading: "Heading",
  list: "List",
  table: "Table",
  math: "Formula",
  code: "Code",
};

function stageOf(doc: ClientDocument, hasAst: boolean): Stage {
  switch (doc.status) {
    case "uploading":
      return "stuck";
    case "auditing":
      return "checking";
    case "audited":
    case "previewing":
      return doc.triageTier === "red" || doc.triage?.can_remediate === false ? "blocked" : "fix";
    case "processing":
      return "fixing";
    case "review":
    case "review_ready":
      return "review";
    case "compiling":
      return "building";
    case "verified":
      return "done";
    default:
      return "failed";
  }
}

const STEPS = ["Fix", "Check", "Download"] as const;

function Steps({ current }: { current: number }) {
  return (
    <ol aria-label="Steps" className="flex items-center gap-1.5 text-[13.5px]">
      {STEPS.map((label, i) => {
        const done = i < current;
        const now = i === current;
        return (
          <li key={label} aria-current={now ? "step" : undefined} className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className={`grid size-6 place-items-center rounded-full text-[12px] font-medium ${
                done ? "bg-ink text-surface" : now ? "bg-surface-4 text-ink" : "bg-surface-3 text-ink-6"
              }`}
            >
              {done ? <CheckIcon size={14} className="size-3.5" /> : i + 1}
            </span>
            <span className={now ? "font-medium text-ink" : done ? "text-ink-4" : "text-ink-6"}>
              {label}
              {done && <span className="sr-only"> (done)</span>}
            </span>
            {i < STEPS.length - 1 && <span aria-hidden="true" className="mx-1 h-px w-5 bg-ink-8 sm:w-8" />}
          </li>
        );
      })}
    </ol>
  );
}

function remediateError(code: string | undefined): string {
  switch (code) {
    case "TRIAGE_RED_BLOCKED":
      return "This PDF can't be fixed automatically. Nothing was charged.";
    case "OWNER_RESTRICTION_ACK_REQUIRED":
      return "Confirm you have the right to change this PDF.";
    case "ALREADY_COMPLIANT":
      return "This PDF already passes.";
    case "PAGE_RANGE_LIMIT_EXCEEDED":
      return "Choose up to 50 pages.";
    case "FREE_TRIAL_PAGE_LIMIT":
      return "Your free trial covers 1 complete document up to 5 pages.";
    case "INVALID_PAGE_RANGE":
      return "Check the page numbers.";
    default:
      return "Couldn't start. Try again.";
  }
}

/** "Heading H2" → "Heading 2". */

export function ReviewStudio({
  initialDoc,
  initialAst,
  initialCredits,
  initialFreeTrial = false,
}: {
  initialDoc: ClientDocument;
  initialAst: DocumentAST | null;
  initialCredits: number;
  initialFreeTrial?: boolean;
}) {
  const router = useRouter();

  const [doc, setDoc] = useState<ClientDocument>(initialDoc);
  const [ast, setAst] = useState<DocumentAST | null>(initialAst);
  const [credits, setCredits] = useState<number>(initialCredits);
  const [freeTrial, setFreeTrial] = useState<boolean>(initialFreeTrial);

  const [currentPage, setCurrentPage] = useState(1);
  const [view, setView] = useState<"original" | "accessible">("original");
  const [accessiblePdfPage, setAccessiblePdfPage] = useState(1);
  const [accessiblePdfPages, setAccessiblePdfPages] = useState<number>(Math.max(1, initialDoc.pageCount));
  const [editingDone, setEditingDone] = useState(false);
  const [mobileShowcaseTab, setMobileShowcaseTab] = useState<"accessible" | "original">("accessible");
  const [forceDraftPreview, setForceDraftPreview] = useState(false);
  const [imgFailedPage, setImgFailedPage] = useState<number | null>(null);
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);
  const [zoom, setZoom] = useState<{ src: string; caption: string } | null>(null);
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const [isDirty, setIsDirty] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error" | "oversize">("idle");
  const [editedSinceVerify, setEditedSinceVerify] = useState(false);
  const [paid, setPaid] = useState<"idle" | "waiting" | "arrived" | "late">("idle");
  const [starting, setStarting] = useState(false);
  const [building, setBuilding] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);

  const editSeq = useRef(0);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const stage = stageOf(doc, Boolean(ast));
  const editable = Boolean(ast) && (stage === "review" || (stage === "done" && editingDone));
  const hasRealPdf = stage === "done" && Boolean(doc.hasOutputs) && !editedSinceVerify && !forceDraftPreview;
  const accessiblePdfUrl = `/api/documents/${encodeURIComponent(doc.id)}/download?format=pdf&inline=1&v=${doc.outputVersion ?? 1}`;

  const figures = useMemo(() => ast?.blocks.filter((b): b is FigureBlock => b.type === "figure") ?? [], [ast]);
  const needCount = useMemo(() => figures.filter(needsDescription).length, [figures]);
  const [tab, setTab] = useState<TabKey>(() =>
    initialAst?.blocks.some((b) => b.type === "figure" && needsDescription(b)) ? "images" : "text"
  );

  // Edits that aren't saved yet stop the tab from closing.
  useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);

  // Back from checkout: wait up to 15 s for the new pages to land.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("paid") !== "1") return;
    params.delete("paid");
    const qs = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);

    setPaid("waiting");
    const startBalance = initialCredits;
    const startedAt = Date.now();
    let cancelled = false;
    const timer = setInterval(async () => {
      if (cancelled) return;
      try {
        const res = await fetch("/api/documents", { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as { wallet?: { pageCredits?: number } };
          const next = data.wallet?.pageCredits;
          if (typeof next === "number") {
            setCredits(next);
            if (next > startBalance) {
              setPaid("arrived");
              clearInterval(timer);
              return;
            }
          }
        }
      } catch {}
      if (Date.now() - startedAt >= 15_000) {
        setPaid("late");
        clearInterval(timer);
      }
    }, 2000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [initialCredits]);

  // While the engine works, follow the document; fetch the content once it's ready.
  useEffect(() => {
    if (!BUSY.has(doc.status)) return;
    const prevStatus = doc.status;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/documents/${encodeURIComponent(doc.id)}?includeAst=0`, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { document?: ClientDocument };
        const next = data.document;
        if (!next || next.status === prevStatus) {
          if (next) setDoc(next);
          return;
        }
        // Load the content before switching screens, so the editor never opens empty.
        if (["review", "review_ready", "verified"].includes(next.status) && !ast) {
          const full = await fetch(`/api/documents/${encodeURIComponent(doc.id)}`, { cache: "no-store" });
          if (full.ok) {
            const fullData = (await full.json()) as { ast?: DocumentAST | null };
            if (fullData.ast) {
              setAst(fullData.ast);
              if (fullData.ast.blocks.some((b) => b.type === "figure" && needsDescription(b))) setTab("images");
            }
          }
        }
        setDoc(next);
        setBuilding(false);
        if (next.status === "failed" || next.status === "audited") {
          // Refresh wallet balance & free-trial availability so refunded credits/trials appear immediately.
          fetch("/api/documents", { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : null))
            .then((walletData: { wallet?: { pageCredits?: number }; freeTrialAvailable?: boolean } | null) => {
              if (typeof walletData?.wallet?.pageCredits === "number") setCredits(walletData.wallet.pageCredits);
              if (typeof walletData?.freeTrialAvailable === "boolean") setFreeTrial(walletData.freeTrialAvailable);
            })
            .catch(() => {});
        }
        if (prevStatus === "compiling") {
          if (next.status === "verified" && !next.errorMessage) {
            setEditedSinceVerify(false);
            setEditingDone(false);
            setForceDraftPreview(false);
            setAccessiblePdfPage(1);
            setMessage(next.auditAfter?.delivery_audit?.findings.length
              ? null
              : { tone: "good", text: "Your files are ready." });
            window.scrollTo({ top: 0, behavior: "smooth" });
          } else if (next.errorMessage) {
            setMessage({ tone: "bad", text: failureMessage(next.errorCode) });
          }
        }
      } catch {}
    }, 2000);
    return () => clearInterval(timer);
  }, [doc.id, doc.status, ast]);

  // Good news clears itself; problems stay until the next action.
  useEffect(() => {
    if (message?.tone !== "good") return;
    const t = setTimeout(() => setMessage(null), 6000);
    return () => clearTimeout(t);
  }, [message]);

  const totalPages = useMemo(() => {
    const metaMax = ast?.pages_meta.reduce((m, p) => Math.max(m, p.page), 0) ?? 0;
    const blkMax = ast?.blocks.reduce((m, b) => Math.max(m, b.page), 0) ?? 0;
    return Math.max(1, doc.pageCount || 1, metaMax, blkMax);
  }, [ast, doc.pageCount]);

  const delivery = stage === "done" ? doc.auditAfter?.delivery_audit : undefined;
  const reviewWarnings = useMemo(
    () => [
      ...deliveryNotes(delivery),
      ...(ast?.pages_meta ?? []).flatMap((pm) =>
        pageReviewNotes(pm).map((text) => ({ page: pm.page, text }))
      ),
    ].sort((a, b) => a.page - b.page),
    [ast, delivery]
  );
  const flaggedPages = useMemo(() => {
    const set = new Set<number>(ast?.flagged_pages ?? []);
    for (const note of reviewWarnings) set.add(note.page);
    for (const b of ast?.blocks ?? []) if (b.type === "figure" && needsDescription(b)) set.add(b.page);
    return Array.from(set).sort((a, b) => a - b);
  }, [ast, reviewWarnings]);
  const currentPageWarnings = useMemo(
    () => reviewWarnings.filter((w) => w.page === currentPage),
    [reviewWarnings, currentPage]
  );

  const headings = useMemo(() => ast?.blocks.filter((b): b is HeadingBlock => b.type === "heading") ?? [], [ast]);
  // The web form's fields: the source PDF's own fillable fields when it has them (the engine
  // builds web-form.html from those), else the fields the reading found on the page.
  const formFields = useMemo(() => {
    const all = ast?.blocks.filter((b): b is FormFieldBlock => b.type === "form_field") ?? [];
    const fromSource = all.filter((f) => f.source_field);
    return fromSource.length ? fromSource : all;
  }, [ast]);
  const hasImages = figures.length > 0;
  const showFormTab = Boolean(ast?.document_mode === "web_form" || formFields.length > 0);

  const tabs = useMemo(() => {
    const list: Array<{ key: TabKey; label: string }> = [
      { key: "text", label: "Text" },
    ];
    if (hasImages) list.push({ key: "images", label: "Images" });
    list.push({ key: "details", label: "Details" });
    if (showFormTab) list.push({ key: "form", label: "Form" });
    list.push({ key: "read", label: "Reading order" });
    return list;
  }, [hasImages, showFormTab]);

  const activeBlock = useMemo(() => ast?.blocks.find((b) => b.id === activeBlockId) ?? null, [ast, activeBlockId]);
  const activeBox = useMemo(() => {
    if (!activeBlock || activeBlock.page !== currentPage) return null;
    if (activeBlock.type === "figure" && activeBlock.bbox && activeBlock.bbox.length === 4) return activeBlock.bbox;
    return null;
  }, [activeBlock, currentPage]);

  const pageBlocks = useMemo(() => {
    if (!ast) return [];
    const q = searchQuery.trim().toLowerCase();
    return ast.blocks.filter((b) => {
      if (b.page !== currentPage) return false;
      if (b.type === "form_field" && b.source_field) return false; // web form only, not on the page
      if (flaggedOnly) {
        const figureNeedsYou = b.type === "figure" && needsDescription(b);
        if (!figureNeedsYou && !flaggedPages.includes(b.page)) return false;
      }
      if (!q) return true;
      return JSON.stringify(b).toLowerCase().includes(q);
    });
  }, [ast, currentPage, flaggedOnly, flaggedPages, searchQuery]);

  const readingOrder = useMemo(() => (ast && tab === "read" ? buildScreenReaderScript(ast) : []), [ast, tab]);
  const formSrcDoc = useMemo(
    () => (ast && tab === "form" ? buildScriptFreeWebFormHtml(ast.title, ast.lang, formFields) : ""),
    [ast, formFields, tab]
  );

  // Autosave: a moment after the last edit, the draft is stored.
  useEffect(() => {
    if (!isDirty || !ast || !editable) return;
    const snapshot = ast;
    const seq = editSeq.current;
    const t = setTimeout(async () => {
      setSaveState("saving");
      try {
        const res = await fetch(`/api/documents/${encodeURIComponent(doc.id)}/ast`, {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ast: snapshot }),
        });
        if (!res.ok) {
          const problem = await res.json().catch(() => null);
          if (problem?.code === "AST_TOO_LARGE") {
            if (editSeq.current === seq) setSaveState("oversize");
            return;
          }
          throw new Error();
        }
        if (editSeq.current === seq) setIsDirty(false);
        setSaveState("saved");
      } catch {
        setSaveState("error");
      }
    }, 1500);
    return () => clearTimeout(t);
  }, [ast, isDirty, editable, doc.id]);

  async function refresh() {
    const res = await fetch(`/api/documents/${encodeURIComponent(doc.id)}`, { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as { document?: ClientDocument; ast?: DocumentAST | null };
    if (data.document) setDoc(data.document);
    if (data.ast) setAst(data.ast);
  }

  function mutateAst(updater: (prev: DocumentAST) => DocumentAST) {
    setAst((prev) => (prev ? updater(prev) : prev));
    editSeq.current += 1;
    setIsDirty(true);
    setSaveState("idle");
    if (doc.status === "verified" || doc.firstVerifiedAt) setEditedSinceVerify(true);
  }

  function updateBlock(blockId: string, next: Block) {
    mutateAst((prev) => ({ ...prev, blocks: prev.blocks.map((b) => (b.id === blockId ? next : b)) }));
  }

  function moveBlock(blockId: string, dir: -1 | 1) {
    mutateAst((prev) => {
      const idx = prev.blocks.findIndex((b) => b.id === blockId);
      const target = idx + dir;
      if (idx < 0 || target < 0 || target >= prev.blocks.length) return prev;
      const copy = [...prev.blocks];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item!);
      return { ...prev, blocks: copy };
    });
  }

  function deleteBlock(blockId: string) {
    mutateAst((prev) => ({ ...prev, blocks: prev.blocks.filter((b) => b.id !== blockId) }));
  }

  function insertBlock(kind: InsertKind) {
    const id = `blk_${Date.now().toString(36)}`;
    const page = currentPage;
    const run = (text: string) => ({ text, bold: false, italic: false, code: false });
    let block: Block;
    switch (kind) {
      case "heading":
        block = { type: "heading", id, page, level: 2, text: "New heading" };
        break;
      case "list":
        block = { type: "list", id, page, ordered: false, items: [{ indent: 0, runs: [run("")] }] };
        break;
      case "table":
        block = {
          type: "table",
          id,
          page,
          caption: null,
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
        block = { type: "math", id, page, latex: "", spoken_alt: "", display: true };
        break;
      case "code":
        block = { type: "code", id, page, language: null, code: "" };
        break;
      default:
        block = { type: "paragraph", id, page, runs: [run("")] };
    }
    // New blocks go after the last block of this page, so they read in place.
    mutateAst((prev) => {
      let at = -1;
      prev.blocks.forEach((b, i) => {
        if (b.page <= page) at = i;
      });
      const copy = [...prev.blocks];
      copy.splice(at + 1, 0, block);
      return { ...prev, blocks: copy };
    });
    setActiveBlockId(id);
    revealBlock(id);
  }

  function revealBlock(id: string) {
    requestAnimationFrame(() => {
      const el = document.getElementById(`studio-block-${id}`);
      if (!el) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
    });
  }

  function goToPage(page: number) {
    setImgFailedPage(null);
    setCurrentPage(Math.max(1, Math.min(totalPages, page)));
  }

  function jumpToBlock(blockId: string) {
    const found = ast?.blocks.find((b) => b.id === blockId);
    if (!found) return;
    goToPage(found.page);
    setActiveBlockId(found.id);
    setSearchQuery("");
    setFlaggedOnly(false);
    setTab("text");
    revealBlock(found.id);
  }

  function onTabKeyDown(e: React.KeyboardEvent, idx: number) {
    let next = idx;
    if (e.key === "ArrowRight") next = (idx + 1) % tabs.length;
    else if (e.key === "ArrowLeft") next = (idx - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = tabs.length - 1;
    else return;
    e.preventDefault();
    const t = tabs[next]!;
    setTab(t.key);
    tabRefs.current[t.key]?.focus();
  }

  async function startFix(opts: FixOptions) {
    setMessage(null);
    setStarting(true);
    try {
      const res = await fetch(`/api/documents/${encodeURIComponent(doc.id)}/remediate`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(opts),
      });
      const data = (await res.json().catch(() => ({}))) as {
        requiresCredits?: boolean;
        remainingCredits?: number;
        freeTrialUsed?: boolean;
        code?: string;
      };
      if (data.freeTrialUsed) setFreeTrial(false);
      if (res.status === 401) {
        router.push(`/sign-in?next=${encodeURIComponent(`/documents/${doc.id}`)}`);
        return;
      }
      if (typeof data.remainingCredits === "number") setCredits(data.remainingCredits);
      if (res.status === 402 || data.requiresCredits) {
        setMessage({ tone: "neutral", text: "You need more pages to fix this. Pick a pack below." });
        return;
      }
      if (res.status === 409) {
        setMessage({ tone: "neutral", text: "It's already being fixed." });
        await refresh();
        return;
      }
      if (!res.ok) {
        setMessage({ tone: "bad", text: remediateError(data.code) });
        return;
      }
      await refresh();
      window.scrollTo({ top: 0 });
    } catch {
      setMessage({ tone: "bad", text: "Couldn't start. Check your connection and try again." });
    } finally {
      setStarting(false);
    }
  }

  async function buildFiles() {
    if (!ast) return;
    if (!ast.title.trim()) {
      setMessage({ tone: "bad", text: "Add a title in Details before making your files." });
      return;
    }
    setMessage(null);
    setBuilding(true);
    try {
      const res = await fetch(`/api/documents/${encodeURIComponent(doc.id)}/compile`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ast }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        status?: string;
        verifiedZeroErrors?: boolean;
        code?: string;
        error?: string;
        issues?: Array<{ path?: Array<string | number>; message?: string }>;
      };
      if (res.status === 401) {
        router.push(`/sign-in?next=${encodeURIComponent(`/documents/${doc.id}`)}`);
        return;
      }
      if (res.status === 202 || data.status === "compiling") {
        // The build carries the latest edits, so there's nothing left to save.
        setIsDirty(false);
        setDoc((prev) => ({ ...prev, status: "compiling", errorMessage: null, errorCode: null }));
        window.scrollTo({ top: 0 });
        return;
      }
      if (!res.ok || !data.verifiedZeroErrors) {
        console.error("[studio] compile failed:", res.status, data);
        if (res.status === 402) {
          setBuilding(false);
          setMessage({ tone: "bad", text: data.error || "Start a new fix for this PDF." });
          return;
        }
        if (res.status === 400 && data.issues?.some((i) => i.path?.[0] === "title")) {
          setBuilding(false);
          setMessage({ tone: "bad", text: "Add a title in Details before making your files." });
          return;
        }
        if (data.code === "AST_TOO_LARGE") {
          setBuilding(false);
          setMessage({ tone: "bad", text: "This version exceeds the editor’s size limit. Your last save is unchanged. Shorten recent additions or try a smaller page range." });
          return;
        }
        if (res.status === 429 || data.code === "REBUILD_LIMIT_REACHED") {
          setBuilding(false);
          setMessage({
            tone: "bad",
            text: data.error || "This document has reached its rebuild limit. Start a new job on Fix PDF if needed.",
          });
          return;
        }
        throw new Error();
      }
      setIsDirty(false);
      setEditedSinceVerify(false);
      setEditingDone(false);
      setForceDraftPreview(false);
      setAccessiblePdfPage(1);
      await refresh();
      setMessage({ tone: "good", text: "Your files are ready." });
      setBuilding(false);
    } catch {
      setBuilding(false);
      setMessage({ tone: "bad", text: "Couldn't make your files. Try again." });
    }
  }

  const pageImage = `/api/documents/${encodeURIComponent(doc.id)}/asset?path=${encodeURIComponent(
    `pages/p${String(currentPage).padStart(3, "0")}.webp`
  )}`;

  const isPart = Boolean(doc.parentDocumentId && doc.pageRangeStart && doc.pageRangeEnd);
  const aside = isPart
    ? `Pages ${doc.pageRangeStart}–${doc.pageRangeEnd}`
    : plural(doc.pageCount, "page");
  const stepIndex = stage === "done" ? 2 : stage === "review" || stage === "building" ? 1 : 0;
  const showSteps = stage !== "blocked" && stage !== "stuck";
  const processedOf =
    doc.pageRangeStart && doc.pageRangeEnd ? doc.pageRangeEnd - doc.pageRangeStart + 1 : doc.pageCount;

  const saveLabel =
    saveState === "oversize" ? "Too large to save. Shorten recent additions." :
    saveState === "saving" ? "Saving…" : saveState === "error" ? "Couldn't save" : isDirty ? "Unsaved changes" : "Saved";

  const stripText =
    needCount > 0
      ? `${plural(needCount, "image")} ${needCount === 1 ? "needs" : "need"} a description.`
      : flaggedPages.length > 0
        ? `${plural(flaggedPages.length, "page")} to check.`
        : "Looks good. Change anything you like, then make your files.";

  const activeDisplayPage = view === "accessible" && hasRealPdf ? accessiblePdfPage : currentPage;
  const activeDisplayTotal = view === "accessible" && hasRealPdf ? accessiblePdfPages : totalPages;

  function stepDisplayPage(next: number) {
    if (view === "accessible" && hasRealPdf) {
      setAccessiblePdfPage(Math.max(1, Math.min(next, accessiblePdfPages)));
    } else {
      goToPage(next);
    }
  }

  const originalSheetContent = (
    <div className="plate-corners-sm grid place-items-center overflow-hidden bg-surface-3 p-2 sm:p-3">
      {imgFailedPage === currentPage ? (
        <div className="flex min-h-[380px] flex-col items-center justify-center gap-2 p-6 text-center">
          <ImageIcon size={28} className="size-7 text-ink-7" />
          <p className="text-[14px] text-ink-3">This page&apos;s picture isn&apos;t available.</p>
          <button type="button" onClick={() => setView("accessible")} className={GHOST_SM}>
            See the accessible version
          </button>
        </div>
      ) : (
        <div className="relative inline-block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={pageImage}
            alt={`Page ${currentPage} of the original`}
            onError={() => setImgFailedPage(currentPage)}
            className="block h-auto max-h-[calc(100dvh-15rem)] w-auto max-w-full rounded-[6px] bg-white shadow-[0_0_0_1px_rgb(var(--edge-rgb)/0.1)]"
          />
          {activeBox && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute rounded-[4px] shadow-[0_0_0_2px_var(--ink),0_0_0_9999px_rgb(0_0_0/0.22)]"
              style={{
                top: `${activeBox[0] / 10}%`,
                left: `${activeBox[1] / 10}%`,
                height: `${Math.max(2, (activeBox[2] - activeBox[0]) / 10)}%`,
                width: `${Math.max(2, (activeBox[3] - activeBox[1]) / 10)}%`,
              }}
            />
          )}
          <button
            type="button"
            onClick={() => setZoom({ src: pageImage, caption: `Original · Page ${currentPage} of ${totalPages}` })}
            aria-label={`Enlarge original page ${currentPage}`}
            className="touch-target absolute bottom-2 right-2 grid size-9 place-items-center rounded-full bg-black/65 text-white transition-colors hover:bg-black/80"
          >
            <ZoomInIcon size={16} className="size-4" />
          </button>
        </div>
      )}
    </div>
  );

  const doneShowcase = stage === "done" && doc.hasOutputs && !editingDone && (
    <section aria-label="Before and after comparison" className="flex flex-col gap-3">
      {/* Mobile switcher: show the real compiled Accessible PDF first */}
      <div className="flex items-center justify-between lg:hidden">
        <div className={SEGMENTS} role="group" aria-label="Compare pages">
          {(
            [
              ["accessible", "Accessible PDF"],
              ["original", "Original"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={mobileShowcaseTab === key}
              onClick={() => setMobileShowcaseTab(key)}
              className={`${SEGMENT} ${mobileShowcaseTab === key ? SEGMENT_ON : SEGMENT_OFF}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">
        {/* Left: Original PDF page */}
        <div
          className={`${PLATE} flex flex-col gap-1.5 p-1.5 ${
            mobileShowcaseTab === "original" ? "flex" : "hidden lg:flex"
          }`}
        >
          <div className="flex items-center justify-between gap-2 px-2 pt-1">
            <span className="text-[13.5px] font-medium text-ink-4">Original</span>
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => goToPage(currentPage - 1)}
                aria-label="Previous original page"
                className={ICON_BTN_SM}
              >
                <ChevronLeftIcon size={16} className="size-4" />
              </button>
              <span className="min-w-[5.5rem] text-center text-[13px] tabular-nums text-ink-3">
                Page {currentPage} of {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => goToPage(currentPage + 1)}
                aria-label="Next original page"
                className={ICON_BTN_SM}
              >
                <ChevronRightIcon size={16} className="size-4" />
              </button>
            </div>
          </div>
          {originalSheetContent}
        </div>

        {/* Right: REAL compiled PDF/UA-1 file rendered via pdf.js */}
        <div
          className={`${PLATE} min-w-0 flex-col gap-1.5 overflow-hidden p-1.5 ${
            mobileShowcaseTab === "accessible" ? "flex" : "hidden lg:flex"
          }`}
        >
          <div className="flex items-center justify-between gap-2 px-2 pt-1">
            <div className="flex items-center gap-2">
              <span className="text-[13.5px] font-medium text-ink">Accessible PDF</span>
              <span className="rounded-full bg-good/15 px-2 py-0.5 text-[11px] font-medium text-good">
                PDF/UA-1
              </span>
            </div>
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                disabled={accessiblePdfPage <= 1}
                onClick={() => setAccessiblePdfPage((p) => Math.max(1, p - 1))}
                aria-label="Previous accessible PDF page"
                className={ICON_BTN_SM}
              >
                <ChevronLeftIcon size={16} className="size-4" />
              </button>
              <span className="min-w-[5.5rem] text-center text-[13px] tabular-nums text-ink-3" aria-live="polite">
                Page {Math.min(accessiblePdfPage, accessiblePdfPages)} of {accessiblePdfPages}
              </span>
              <button
                type="button"
                disabled={accessiblePdfPage >= accessiblePdfPages}
                onClick={() => setAccessiblePdfPage((p) => Math.min(accessiblePdfPages, p + 1))}
                aria-label="Next accessible PDF page"
                className={ICON_BTN_SM}
              >
                <ChevronRightIcon size={16} className="size-4" />
              </button>
            </div>
          </div>
          <div className="plate-corners-sm flex w-full min-w-0 flex-col items-center overflow-hidden bg-surface-3 p-2 sm:p-3">
            {hasRealPdf ? (
              <PdfPageCanvas
                pdfUrl={accessiblePdfUrl}
                pageNumber={accessiblePdfPage}
                onPageCount={(n) => {
                  setAccessiblePdfPages(n);
                  setAccessiblePdfPage((p) => Math.min(p, Math.max(1, n)));
                }}
                onZoom={(src, caption) => setZoom({ src, caption })}
                onFallback={() => setForceDraftPreview(true)}
              />
            ) : ast ? (
              <PaperPreview ast={ast} documentId={doc.id} pageNumber={currentPage} totalPages={totalPages} />
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );

  const workspace = ast && (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-5">
      {/* The page as it was, or as it now reads. */}
      <section aria-label="Page" className={`${PLATE} flex min-w-0 flex-col gap-1.5 overflow-hidden p-1.5 lg:sticky lg:top-24 lg:self-start`}>
        <div className="flex flex-wrap items-center justify-between gap-2 px-1.5 pt-1">
          <div className={SEGMENTS} role="group" aria-label="Show">
            {(
              [
                ["original", "Original"],
                ["accessible", hasRealPdf ? "Accessible PDF" : "Live preview"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={view === key}
                onClick={() => setView(key)}
                className={`${SEGMENT} ${view === key ? SEGMENT_ON : SEGMENT_OFF}`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              disabled={activeDisplayPage <= 1}
              onClick={() => stepDisplayPage(activeDisplayPage - 1)}
              aria-label="Previous page"
              className={ICON_BTN_SM}
            >
              <ChevronLeftIcon size={16} className="size-4" />
            </button>
            <span className="min-w-[5.5rem] text-center text-[13.5px] tabular-nums text-ink-3" aria-live="polite">
              Page {activeDisplayPage} of {activeDisplayTotal}
            </span>
            <button
              type="button"
              disabled={activeDisplayPage >= activeDisplayTotal}
              onClick={() => stepDisplayPage(activeDisplayPage + 1)}
              aria-label="Next page"
              className={ICON_BTN_SM}
            >
              <ChevronRightIcon size={16} className="size-4" />
            </button>
          </div>
        </div>

        {flaggedPages.length > 0 && (
          <div className="flex flex-wrap items-center gap-1 px-2 pb-0.5">
            <span className="mr-1 text-[13px] text-ink-6">To check:</span>
            {flaggedPages.map((p) => (
              <button
                key={p}
                type="button"
                aria-current={currentPage === p ? "page" : undefined}
                aria-label={`Page ${p}`}
                onClick={() => goToPage(p)}
                className={`h-7 min-w-7 rounded-full px-2.5 text-[13px] font-medium tabular-nums transition-colors ${FOCUS} ${
                  currentPage === p ? "bg-surface-4 text-ink" : "bg-surface-3 text-ink-5 hover:bg-surface-4 hover:text-ink"
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        )}

        {view === "original" ? (
          originalSheetContent
        ) : (
          <div className="plate-corners-sm flex w-full min-w-0 flex-col items-center overflow-hidden bg-surface-3 p-2 sm:p-3">
            {hasRealPdf ? (
              <PdfPageCanvas
                pdfUrl={accessiblePdfUrl}
                pageNumber={accessiblePdfPage}
                onPageCount={(n) => {
                  setAccessiblePdfPages(n);
                  setAccessiblePdfPage((p) => Math.min(p, Math.max(1, n)));
                }}
                onZoom={(src, caption) => setZoom({ src, caption })}
                onFallback={() => setForceDraftPreview(true)}
              />
            ) : (
              <PaperPreview ast={ast} documentId={doc.id} pageNumber={currentPage} totalPages={totalPages} />
            )}
          </div>
        )}
      </section>

      {/* What you can change. */}
      <section aria-label="Edit" className={`${PLATE} flex min-w-0 flex-col gap-1 p-1.5`}>
        <div className="-mx-0.5 overflow-x-auto px-1.5 pb-1 pt-1">
          <div role="tablist" aria-label="Edit" className={SEGMENTS}>
            {tabs.map((t, idx) => {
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
                  onKeyDown={(e) => onTabKeyDown(e, idx)}
                  className={`${SEGMENT} ${selected ? SEGMENT_ON : SEGMENT_OFF}`}
                >
                  {t.label}
                  {t.key === "images" && needCount > 0 && (
                    <>
                      <span aria-hidden="true" className="size-1.5 rounded-full bg-warn" />
                      <span className="sr-only">({needCount} need a description)</span>
                    </>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div id={`studio-panel-${tab}`} role="tabpanel" aria-labelledby={`studio-tab-${tab}`} className="px-1.5 pb-2">
          {tab === "text" && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <div className="relative min-w-[200px] flex-1">
                  <SearchIcon size={16} className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-6" />
                  <input
                    type="search"
                    aria-label={`Search page ${currentPage}`}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={`Search page ${currentPage}`}
                    className={`${FIELD_SM} pl-9`}
                  />
                </div>
                {flaggedPages.length > 0 && (
                  <label className="inline-flex items-center gap-2 text-[13.5px] text-ink-3">
                    <input
                      type="checkbox"
                      className="app-check"
                      checked={flaggedOnly}
                      onChange={(e) => setFlaggedOnly(e.target.checked)}
                    />
                    Only what needs checking
                  </label>
                )}
              </div>

              {currentPageWarnings.length > 0 && (
                <Notice tone="warn">
                  {currentPageWarnings.map((w, idx) => (
                    <p key={idx}>{w.text}</p>
                  ))}
                </Notice>
              )}

              {pageBlocks.length === 0 ? (
                <p className="py-10 text-center text-[14px] text-ink-6">
                  {searchQuery || flaggedOnly ? "Nothing on this page matches." : `Page ${currentPage} is empty.`}
                </p>
              ) : (
                <div className="flex flex-col gap-1.5">
                  {pageBlocks.map((blk) => {
                    const at = ast.blocks.findIndex((b) => b.id === blk.id);
                    return (
                      <BlockEditorCard
                        key={blk.id}
                        documentId={doc.id}
                        block={blk}
                        isFirst={at === 0}
                        isLast={at === ast.blocks.length - 1}
                        isActive={activeBlockId === blk.id}
                        onFocus={() => setActiveBlockId(blk.id)}
                        onChange={(next) => updateBlock(blk.id, next)}
                        onMoveUp={() => moveBlock(blk.id, -1)}
                        onMoveDown={() => moveBlock(blk.id, 1)}
                        onDelete={() => deleteBlock(blk.id)}
                        onZoomImage={(src, caption) => setZoom({ src, caption })}
                      />
                    );
                  })}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-1 pt-1">
                <span className="mr-1 inline-flex items-center gap-1 text-[13px] text-ink-6">
                  <PlusIcon size={14} className="size-3.5" />
                  Add to page {currentPage}:
                </span>
                {(Object.keys(INSERT_LABEL) as InsertKind[]).map((kind) => (
                  <button key={kind} type="button" onClick={() => insertBlock(kind)} className={`${GHOST_SM} h-8! px-2.5! text-[13px]!`}>
                    {INSERT_LABEL[kind]}
                  </button>
                ))}
              </div>

              {totalPages > 1 && (
                <div className="flex items-center justify-between gap-2 pt-2">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => {
                      goToPage(currentPage - 1);
                      window.scrollTo({ top: 0 });
                    }}
                    className={ON_PLATE_SM}
                  >
                    <ChevronLeftIcon size={16} className="size-4" />
                    Page {Math.max(1, currentPage - 1)}
                  </button>
                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() => {
                      goToPage(currentPage + 1);
                      window.scrollTo({ top: 0 });
                    }}
                    className={ON_PLATE_SM}
                  >
                    Page {Math.min(totalPages, currentPage + 1)}
                    <ChevronRightIcon size={16} className="size-4" />
                  </button>
                </div>
              )}
            </div>
          )}

          {tab === "images" && (
            <FiguresBulkTriage
              documentId={doc.id}
              figures={figures}
              onUpdateFigure={(figId, patch) =>
                mutateAst((prev) => ({
                  ...prev,
                  blocks: prev.blocks.map((b) => (b.type === "figure" && b.id === figId ? { ...b, ...patch } : b)),
                }))
              }
              onBulkMarkDecorative={(ids) => {
                const idSet = new Set(ids);
                mutateAst((prev) => ({
                  ...prev,
                  blocks: prev.blocks.map((b) =>
                    b.type === "figure" && idSet.has(b.id) ? { ...b, is_decorative: true, needs_human_alt_review: false } : b
                  ),
                }));
              }}
              onZoomImage={(src, caption) => setZoom({ src, caption })}
              onJumpToPage={goToPage}
            />
          )}

          {tab === "details" && (
            <DetailsTab ast={ast} headings={headings} onChange={mutateAst} onJumpToHeading={jumpToBlock} />
          )}

          {tab === "form" && showFormTab && (
            <FormTab
              fields={formFields}
              previewSrcDoc={formSrcDoc}
              onAdd={() => {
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
                      label: "",
                      field_type: "text",
                      required: false,
                      options: [],
                      section: null,
                      help_text: null,
                      source_field: formFields.some((f) => f.source_field),
                      hide_label: false,
                    },
                  ],
                }));
              }}
              onUpdate={(next) => updateBlock(next.id, next)}
              onRemove={deleteBlock}
            />
          )}

          {tab === "read" && (
            <div className="flex flex-col gap-3">
              <p className="text-[14px] leading-[1.55] text-ink-5">
                Preview the order of the rebuilt content. Select a line to edit it. Test the downloaded PDF with a screen reader to verify navigation.
              </p>
              <ol className="flex flex-col">
                {readingOrder.map((line) => (
                  <li key={line.id}>
                    <button
                      type="button"
                      onClick={() => jumpToBlock(line.id)}
                      className={`flex w-full items-baseline gap-3 rounded-[10px] px-2.5 py-2 text-left transition-colors hover:bg-surface-3 ${FOCUS}`}
                    >
                      <span className="w-24 shrink-0 text-[12.5px] text-ink-6">{line.role}</span>
                      <span className="min-w-0 text-[14px] leading-[1.5] text-ink-3 [overflow-wrap:anywhere]">
                        {line.spoken.replace(/\s+/g, " ").trim()}
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </section>
    </div>
  );

  const strip = ast && (stage === "review" || (stage === "done" && (isDirty || editedSinceVerify))) && (
    <div
      className={`${PLATE} sticky top-3 z-20 flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 px-4 py-2.5 shadow-[0_0_0_1px_rgb(var(--edge-rgb)/0.1)] sm:px-5`}
    >
      <p className="min-w-0 text-[14.5px] text-ink-3">
        {stage === "done" ? "You've made changes." : stripText}
        {stage === "review" && needCount > 0 && tab !== "images" && (
          <button type="button" onClick={() => setTab("images")} className={`${GHOST_SM} ml-1 h-7! px-2! text-[13.5px]! text-ink!`}>
            Show them
          </button>
        )}
      </p>
      <div className="flex items-center gap-3">
        <span className={`text-[13px] ${saveState === "error" || saveState === "oversize" ? "text-bad" : "text-ink-6"}`} aria-live="polite">
          {saveState === "saving" && <LoaderIcon size={14} className="mr-1.5 inline size-3.5 animate-spin align-[-2px]" />}
          {saveLabel}
        </span>
        <button type="button" onClick={() => void buildFiles()} disabled={building} className={PRIMARY_SM}>
          {stage === "done" ? "Rebuild files" : "Make accessible files"}
          {building ? (
            <span className="grid size-7 place-items-center">
              <LoaderIcon size={14} className="size-3.5 animate-spin" />
            </span>
          ) : (
            <ArrowChip small />
          )}
        </button>
      </div>
    </div>
  );

  return (
    <div className={`${WIDE} flex flex-col gap-5 pt-4 sm:gap-6 sm:pt-8`}>
      <PageHeader
        crumb={{ href: "/dashboard", label: "Documents" }}
        heading={doc.filename}
        aside={aside}
        action={showSteps ? <Steps current={stepIndex} /> : undefined}
      />

      {paid !== "idle" && (
        <Notice tone={paid === "arrived" ? "good" : paid === "waiting" ? "busy" : "neutral"}>
          {paid === "waiting"
            ? "Payment received. Adding your pages…"
            : paid === "arrived"
              ? `Your pages are in. You have ${credits}.`
              : "Your pages are taking a moment. Refresh this page in a minute."}
        </Notice>
      )}

      {message && <Notice tone={message.tone}>{message.text}</Notice>}

      {reviewWarnings.length > 0 && (stage === "review" || stage === "done") && (
        <Notice
          tone="warn"
          action={
            <button
              type="button"
              onClick={() => {
                if (stage === "done") setEditingDone(true);
                goToPage(reviewWarnings[0]!.page);
                setTab("text");
              }}
              className={ON_PLATE_SM}
            >
              Review page {reviewWarnings[0]!.page}
            </button>
          }
        >
          {reviewWarnings.slice(0, 3).map((w, idx) => (
            <p key={idx}>
              Page {w.page}: {w.text}
            </p>
          ))}
          {reviewWarnings.length > 3 && (
            <p>{plural(reviewWarnings.length - 3, "more note")}. Select a flagged page to see its notes.</p>
          )}
        </Notice>
      )}

      {stage === "stuck" && (
        <section className={`${PLATE} flex flex-col items-start gap-4 p-6 sm:p-8`}>
          <h2 className={H2}>
            This upload didn&apos;t finish.
            <span className="text-ink-6"> Upload the file again.</span>
          </h2>
          <div className="flex flex-wrap gap-2">
            <UploadButton label="Upload again" />
            <DeleteDocument documentId={doc.id} filename={doc.filename} variant="text" label="Delete my files now" afterDelete="documents" />
          </div>
        </section>
      )}

      {stage === "checking" && (
        <section aria-live="polite" className={`${PLATE} flex flex-col gap-4 p-6 sm:p-8`}>
          <h2 className={H2}>Checking your PDF.</h2>
          <ProgressBar label="Checking your PDF" />
          <p className="text-[14px] text-ink-6">This takes a few seconds.</p>
        </section>
      )}

      {stage === "blocked" && (
        <section className={`${PLATE} flex flex-col items-start gap-4 p-6 sm:p-8`}>
          <h2 className={H2}>
            This PDF can&apos;t be fixed.
            <span className="text-ink-6"> {blockedReason(doc.triageMode ?? doc.triage?.mode)}</span>
          </h2>
          <p className="text-[14.5px] text-ink-5">Nothing was charged.</p>
          <div className="flex flex-wrap gap-2">
            <UploadButton label="Upload another PDF" />
            <DeleteDocument documentId={doc.id} filename={doc.filename} variant="text" label="Delete my files now" afterDelete="documents" />
          </div>
        </section>
      )}

      {stage === "failed" && (
        <Notice tone="bad">
          {failureMessage(doc.errorCode)}
          {doc.creditsRefunded
            ? " Its pages are back in your balance."
            : doc.creditsCharged === 0 && freeTrial
              ? " Your free document trial is still available."
              : ""}{" "}
          You can try again.
        </Notice>
      )}

      {(stage === "fix" || stage === "failed") && (
        <FixPanel
          documentId={doc.id}
          pageCount={doc.pageCount}
          firstPage={doc.parentDocumentId ? (doc.pageRangeStart ?? 1) : 1}
          errorsFound={doc.beforeFailedChecks ?? null}
          checks={doc.auditBefore?.canvas_ally_checks ?? []}
          mode={doc.triageMode ?? doc.triage?.mode ?? null}
          categories={doc.triage?.detected_categories}
          needsOwnerAck={Boolean(doc.triage?.requires_owner_ack)}
          ownerAckGiven={Boolean(doc.ownerRestrictionAck)}
          maxPagesPerJob={doc.triage?.max_pages_per_job ?? 50}
          credits={credits}
          freeTrial={freeTrial}
          isSplitPart={Boolean(doc.parentDocumentId)}
          retry={stage === "failed"}
          starting={starting}
          onFix={(opts) => void startFix(opts)}
        />
      )}

      {stage === "fixing" && (
        <section aria-live="polite" className={`${PLATE} flex flex-col gap-4 p-6 sm:p-8`}>
          <h2 className={H2}>
            Fixing your PDF.
            <span className="text-ink-6"> You can close this page. It keeps going.</span>
          </h2>
          <ProgressBar
            label="Fixing your PDF"
            value={processedOf > 0 && doc.pagesProcessed > 0 ? doc.pagesProcessed / processedOf : null}
          />
          <p className="text-[14px] tabular-nums text-ink-6">
            {doc.pagesProcessed > 0 ? `Page ${Math.min(doc.pagesProcessed, processedOf)} of ${processedOf}` : "Starting…"}
          </p>
        </section>
      )}

      {stage === "building" && (
        <section aria-live="polite" className={`${PLATE} flex flex-col gap-4 p-6 sm:p-8`}>
          <h2 className={H2}>
            Making your files.
            <span className="text-ink-6"> You can close this page. It keeps going.</span>
          </h2>
          <ProgressBar label="Making your files" />
          <p className="text-[14px] text-ink-6">We check every file before it&apos;s ready to download.</p>
        </section>
      )}

      {stage === "done" && doc.errorMessage && (
        <Notice tone="bad">Your latest changes couldn&apos;t be built. The files below are from before them.</Notice>
      )}

      {stage === "done" && doc.hasOutputs && (
        <DownloadsPanel
          documentId={doc.id}
          filename={doc.filename}
          errorsFixed={doc.beforeFailedChecks ?? null}
          hasZip={Boolean(doc.hasZip)}
          hasWebForm={Boolean(doc.hasWebForm)}
          hasImages={figures.some((f) => !f.is_decorative)}
          stale={editedSinceVerify}
          rebuilding={building}
          onRebuild={() => void buildFiles()}
          editing={editingDone}
          onToggleEdit={ast ? () => setEditingDone((v) => !v) : undefined}
          verification={{
            passedChecks: doc.auditAfter?.passed_checks ?? 0,
            passedRules: doc.auditAfter?.passed_rules ?? 0,
            failedChecks: doc.auditAfter?.failed_checks ?? 0,
            delivery,
            fidelity: fidelitySummary(ast?.pages_meta),
            unreviewedFigures: needCount,
            reviewWarningsCount: reviewWarnings.length,
            isScanned: Boolean(doc.isScanned),
          }}
        />
      )}

      {doneShowcase}

      {stage === "done" && editingDone && ast && (
        <h2 className={`${H2} mt-2 px-1`}>
          Edit.
          <span className="text-ink-6"> Change anything, then rebuild your files.</span>
        </h2>
      )}

      {stage === "review" && !ast && (
        <Notice tone="bad">Couldn&apos;t load this document. Reload the page.</Notice>
      )}

      {strip}
      {editable && workspace}

      {stage !== "stuck" && stage !== "blocked" && stage !== "done" && (
        <div className="flex justify-center pt-4">
          <DeleteDocument documentId={doc.id} filename={doc.filename} variant="text" label="Delete my files now" afterDelete="documents" />
        </div>
      )}

      <Dialog open={zoom !== null} onClose={() => setZoom(null)} title={zoom?.caption ?? "Image"} wide>
        {zoom && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={zoom.src} alt={zoom.caption} className="mx-auto block max-h-[75vh] w-auto max-w-full rounded-[6px] bg-white" />
        )}
      </Dialog>
    </div>
  );
}
