"use client";

import { useState } from "react";
import {
  CheckIcon,
  DownloadIcon,
  FileCodeIcon,
  FolderArchiveIcon,
  LiveCopyIcon,
  LoaderIcon,
  PencilIcon,
  SquarePenIcon,
} from "@/components/icons";
import { GHOST_SM, Notice, ON_PLATE_SM, PLATE, PRIMARY_PLAIN_SM, RAISED } from "@/components/app/ui";
import { DeleteDocument } from "@/components/app/delete-document";
import { plural } from "@/components/app/doc-status";
import { fidelityCounts, fidelitySkipped, type Fidelity } from "@/lib/a11y/fidelity";
import type { DeliveryAudit } from "@/lib/a11y/delivery";
import { editorCopy } from "@/lib/a11y/editor-math";

export interface VerificationSummary {
  passedChecks: number;
  passedRules: number;
  failedChecks: number;
  fidelity: Fidelity | null;
  unreviewedFigures: number;
  reviewWarningsCount?: number;
  delivery?: DeliveryAudit;
  isScanned: boolean;
}

export function DownloadsPanel({
  documentId,
  filename,
  errorsFixed,
  hasZip,
  hasWebForm,
  hasImages,
  stale,
  rebuilding,
  onRebuild,
  verification,
  editing,
  onToggleEdit,
}: {
  documentId: string;
  filename: string;
  errorsFixed: number | null;
  hasZip: boolean;
  hasWebForm: boolean;
  hasImages: boolean;
  stale: boolean;
  rebuilding: boolean;
  onRebuild: () => void;
  verification?: VerificationSummary;
  editing?: boolean;
  onToggleEdit?: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [mathNotice, setMathNotice] = useState<"copied" | "unsupported" | null>(null);
  const base = `/api/documents/${encodeURIComponent(documentId)}/download`;

  async function copyForCanvas() {
    setCopyFailed(false);
    setMathNotice(null);
    setCopied(false);
    try {
      const res = await fetch(`${base}?format=canvas&inline=1`);
      if (!res.ok) throw new Error();
      const source = await res.text();
      let copy;
      try {
        copy = editorCopy(source);
      } catch {
        setMathNotice("unsupported");
        return;
      }
      await navigator.clipboard.writeText(copy.html);
      if (copy.math) setMathNotice("copied");
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopyFailed(true);
    }
  }

  const skippedNote = verification?.fidelity ? fidelitySkipped(verification.fidelity) : "";

  return (
    <section aria-labelledby="downloads-heading" className="flex flex-col gap-3">
      {stale && (
        <Notice
          tone="warn"
          action={
            <button type="button" onClick={onRebuild} disabled={rebuilding} className={PRIMARY_PLAIN_SM}>
              {rebuilding && <LoaderIcon size={16} className="size-4 animate-spin" />}
              Rebuild files
            </button>
          }
        >
          You edited this document after these files were built. Rebuild to update your downloads.
        </Notice>
      )}

      <div className={`${PLATE} p-1.5`}>
        <div className={`${RAISED} flex flex-col gap-3 px-4 py-3.5 sm:px-5 sm:py-4 lg:flex-row lg:items-center lg:justify-between`}>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span
                aria-hidden="true"
                className="inline-grid size-5 shrink-0 place-items-center rounded-full bg-good/15 text-good"
              >
                <CheckIcon size={14} className="size-3.5" />
              </span>
              <h2 id="downloads-heading" className="text-[16px] font-medium tracking-[-0.02em] text-ink">
                {verification?.reviewWarningsCount ? "Review before publishing" : "Ready to download"}
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-2.5 py-0.5 text-[12px] font-medium tabular-nums text-ink-3">
                {verification?.failedChecks ?? 0} automated PDF/UA-1 errors
                {errorsFixed ? <span className="text-ink-6">· {plural(errorsFixed, "error")} fixed</span> : null}
              </span>
            </div>

            <p className="mt-1.5 text-[13px] leading-[1.45] text-ink-6">
              {verification && verification.passedChecks > 0 ? (
                <span className="tabular-nums">{verification.passedChecks.toLocaleString("en-US")} checks passed</span>
              ) : (
                <span>ISO 14289-1 verified</span>
              )}
              {verification?.delivery ? (
                verification.delivery.pages_compared
                  ? <> · Saved files compared with text from {plural(verification.delivery.pages_compared, "source page")}</>
                  : <> · No reliable source text for comparison</>
              ) : verification?.fidelity ? (
                <>
                  {" · "}
                  <span className="text-ink-3">{fidelityCounts(verification.fidelity)}</span> matched at extraction
                  {skippedNote ? ` (${skippedNote})` : ""}
                </>
              ) : verification?.isScanned ? (
                <> · Scanned pages — verify side by side below</>
              ) : null}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <a href={`${base}?format=pdf`} className={PRIMARY_PLAIN_SM}>
              <DownloadIcon size={16} className="size-4" />
              Download PDF
            </a>
            <a href={`${base}?format=html`} className={ON_PLATE_SM} title="Standalone WCAG 2.1 AA HTML web page">
              <FileCodeIcon size={14} className="size-3.5 text-ink-5" />
              Web page
            </a>
            {hasWebForm && (
              <a href={`${base}?format=webform`} className={ON_PLATE_SM} title="Accessible fillable HTML web form">
                <SquarePenIcon size={14} className="size-3.5 text-ink-5" />
                Web form
              </a>
            )}
            <button
              type="button"
              onClick={() => void copyForCanvas()}
              className={ON_PLATE_SM}
              aria-live="polite"
              title={
                hasImages
                  ? "Copy clean HTML for a Canvas page (Canvas strips pasted images; upload the PDF for those)"
                  : "Copy clean HTML to paste into a Canvas page"
              }
            >
              <LiveCopyIcon
                size={14}
                active={copied}
                className={copied ? "size-3.5 text-good" : "size-3.5 text-ink-5"}
              />
              {copied ? "Copied" : "Canvas"}
            </button>
            {hasZip && (
              <a href={`${base}?format=zip`} className={ON_PLATE_SM} title="Download all formats as a single ZIP bundle">
                <FolderArchiveIcon size={14} className="size-3.5 text-ink-5" />
                All (.zip)
              </a>
            )}
          </div>
        </div>

        {hasWebForm && (
          <p className="px-3.5 pt-2 text-[13px] leading-normal text-ink-4 sm:px-4">
            Publish the <strong>Web form</strong> alongside the PDF. Some PDF viewers skip field labels
            when people use a screen reader. Check both versions with the keyboard before publishing.
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 pb-1.5 pt-2 text-[12.5px] leading-[1.45] text-ink-6 sm:px-4">
          <p
            className={
              verification && (verification.unreviewedFigures > 0 || (verification.reviewWarningsCount ?? 0) > 0)
                ? "text-warn"
                : undefined
            }
          >
            {verification && (verification.reviewWarningsCount ?? 0) > 0
              ? `${plural(verification.reviewWarningsCount ?? 0, "review note")}. Open Edit & rebuild to compare flagged pages with the original before publishing.`
              : verification && verification.unreviewedFigures > 0
                ? `${plural(verification.unreviewedFigures, "image")} still ${verification.unreviewedFigures === 1 ? "needs" : "need"} a description — open Edit to review before publishing.`
                : hasWebForm
                  ? "Passes all 87 automated PDF/UA-1 checks with fillable PDF fields and a web form. Review reading order, tables, and alt text before publishing."
                  : "Passes all 87 automated PDF/UA-1 checks. Review reading order, tables, and alt text in Review Studio before publishing."}
          </p>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {onToggleEdit && (
              <button type="button" onClick={onToggleEdit} className={`${GHOST_SM} shrink-0`}>
                <PencilIcon size={14} className="size-3.5" />
                {editing ? "Hide editor" : "Edit & rebuild"}
              </button>
            )}
            <DeleteDocument
              documentId={documentId}
              filename={filename}
              variant="text"
              label="Delete my files now"
              afterDelete="documents"
            />
          </div>
        </div>
      </div>

      <p className="px-1 text-[12px] text-ink-6">
        Files auto-delete after 14 days, or purge immediately anytime with <span className="text-ink-4">Delete my files now</span>.
      </p>

      {mathNotice && (
        <Notice tone={mathNotice === "copied" ? "warn" : "bad"} role="status">
          {mathNotice === "copied"
            ? "Copied equations in a paste-friendly format. Check the saved page before publishing. For native MathML, use the Web page or the Canvas snippet in the ZIP."
            : "Nothing copied. Your editor may remove parts of these equations. Use the Web page download to keep the original MathML."}
        </Notice>
      )}
      {copyFailed && (
        <Notice tone="bad" role="alert">
          Couldn&apos;t copy it. Try again.
        </Notice>
      )}
    </section>
  );
}
