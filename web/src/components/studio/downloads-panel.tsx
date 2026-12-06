"use client";

import { useState } from "react";
import {
  Check,
  ClipboardCopy,
  Download,
  FileCode2,
  FolderArchive,
  Loader2,
  Pencil,
  SquarePen,
} from "lucide-react";
import { GHOST_SM, Notice, ON_PLATE_SM, PLATE, PRIMARY_PLAIN_SM, RAISED } from "@/components/app/ui";
import { plural } from "@/components/app/doc-status";
import { fidelityCounts, fidelitySkipped, type Fidelity } from "@/lib/a11y/fidelity";

export interface VerificationSummary {
  passedChecks: number;
  passedRules: number;
  failedChecks: number;
  fidelity: Fidelity | null;
  unreviewedFigures: number;
  isScanned: boolean;
}

export function DownloadsPanel({
  documentId,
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
  const base = `/api/documents/${encodeURIComponent(documentId)}/download`;

  async function copyForCanvas() {
    setCopyFailed(false);
    try {
      const res = await fetch(`${base}?format=canvas&inline=1`);
      if (!res.ok) throw new Error();
      await navigator.clipboard.writeText(await res.text());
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
              {rebuilding && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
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
                <Check className="size-3.5" strokeWidth={2.7} />
              </span>
              <h2 id="downloads-heading" className="text-[16px] font-medium tracking-[-0.02em] text-ink">
                Ready to download
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-2.5 py-0.5 text-[12px] font-medium tabular-nums text-ink-3">
                {verification?.failedChecks ?? 0} PDF/UA-1 errors
                {errorsFixed ? <span className="text-ink-6">· {plural(errorsFixed, "error")} fixed</span> : null}
              </span>
            </div>

            <p className="mt-1.5 text-[13px] leading-[1.45] text-ink-6">
              {verification && verification.passedChecks > 0 ? (
                <span className="tabular-nums">{verification.passedChecks.toLocaleString("en-US")} checks passed</span>
              ) : (
                <span>ISO 14289-1 verified</span>
              )}
              {verification?.fidelity ? (
                <>
                  {" · "}
                  <span className="text-ink-3">{fidelityCounts(verification.fidelity)}</span> matched
                  {skippedNote ? ` (${skippedNote})` : ""}
                </>
              ) : verification?.isScanned ? (
                <> · Scanned pages — verify side by side below</>
              ) : null}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <a href={`${base}?format=pdf`} className={PRIMARY_PLAIN_SM}>
              <Download className="size-4" aria-hidden="true" />
              Download PDF
            </a>
            <a href={`${base}?format=html`} className={ON_PLATE_SM} title="Standalone WCAG 2.1 AA HTML web page">
              <FileCode2 className="size-3.5 text-ink-5" aria-hidden="true" />
              Web page
            </a>
            {hasWebForm && (
              <a href={`${base}?format=webform`} className={ON_PLATE_SM} title="Accessible fillable HTML web form">
                <SquarePen className="size-3.5 text-ink-5" aria-hidden="true" />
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
              {copied ? (
                <Check className="size-3.5 text-good" aria-hidden="true" />
              ) : (
                <ClipboardCopy className="size-3.5 text-ink-5" aria-hidden="true" />
              )}
              {copied ? "Copied" : "Canvas"}
            </button>
            {hasZip && (
              <a href={`${base}?format=zip`} className={ON_PLATE_SM} title="Download all formats as a single ZIP bundle">
                <FolderArchive className="size-3.5 text-ink-5" aria-hidden="true" />
                All (.zip)
              </a>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 pb-1.5 pt-2 text-[12.5px] leading-[1.45] text-ink-6 sm:px-4">
          <p className={verification && verification.unreviewedFigures > 0 ? "text-warn" : undefined}>
            {verification && verification.unreviewedFigures > 0
              ? `${plural(verification.unreviewedFigures, "image")} still ${verification.unreviewedFigures === 1 ? "needs" : "need"} a description — open Edit to review before publishing.`
              : hasWebForm
                ? "Includes interactive keyboard-accessible PDF fields and a web form. Review image descriptions and reading order before publishing."
                : "Automated checks verify technical structure; review image descriptions, tables, and reading order before publishing."}
          </p>
          {onToggleEdit && (
            <button type="button" onClick={onToggleEdit} className={`${GHOST_SM} shrink-0`}>
              <Pencil className="size-3.5" aria-hidden="true" />
              {editing ? "Hide editor" : "Edit & rebuild"}
            </button>
          )}
        </div>
      </div>

      {copyFailed && (
        <Notice tone="bad" role="alert">
          Couldn&apos;t copy it. Try again.
        </Notice>
      )}
    </section>
  );
}
