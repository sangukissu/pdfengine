"use client";

import { useState } from "react";
import { Check, ClipboardCopy, Download, FileCode2, FileText, Loader2, SquarePen } from "lucide-react";
import type { ComponentType } from "react";
import { H2, Notice, ON_PLATE_SM, PLATE, PRIMARY_PLAIN_SM, RAISED } from "@/components/app/ui";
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

function FileRow({
  icon: Icon,
  name,
  use,
  action,
}: {
  icon: ComponentType<{ className?: string }>;
  name: string;
  use: string;
  action: React.ReactNode;
}) {
  return (
    <li className={`${RAISED} flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3.5 sm:flex-nowrap sm:px-5`}>
      <span aria-hidden="true" className="plate-corners-xs hidden size-10 shrink-0 place-items-center bg-surface-2 text-ink-5 sm:grid">
        <Icon className="size-[18px]" />
      </span>
      <div className="min-w-0 flex-1 basis-[60%] sm:basis-auto">
        <p className="text-[15px] font-medium text-ink">{name}</p>
        <p className="mt-0.5 text-[13.5px] leading-[1.45] text-ink-6">{use}</p>
      </div>
      {action}
    </li>
  );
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
          You changed the document after these files were made. Rebuild them to include your changes.
        </Notice>
      )}

      <div className={`${PLATE} p-1.5`}>
        <div className="flex flex-wrap items-end justify-between gap-4 px-4 pb-4 pt-4 sm:px-5 sm:pt-5">
          <h2 id="downloads-heading" className={H2}>
            Your files are ready.
            {errorsFixed ? <span className="text-ink-6"> {plural(errorsFixed, "error")} fixed.</span> : null}
          </h2>
          <a href={`${base}?format=${hasZip ? "zip" : "pdf"}`} className={PRIMARY_PLAIN_SM}>
            <Download className="size-4" aria-hidden="true" />
            {hasZip ? "Download all" : "Download PDF"}
          </a>
        </div>

        <ul className="flex flex-col gap-1.5">
          <FileRow
            icon={FileText}
            name="Accessible PDF"
            use={
              hasWebForm
                ? "Works with screen readers, with interactive keyboard-accessible form fields."
                : "Works with screen readers. Use it anywhere you'd use the original."
            }
            action={
              <a href={`${base}?format=pdf`} className={ON_PLATE_SM}>
                Download
              </a>
            }
          />
          <FileRow
            icon={FileCode2}
            name="Web page"
            use="The same content as an HTML file, for a website or course page."
            action={
              <a href={`${base}?format=html`} className={ON_PLATE_SM}>
                Download
              </a>
            }
          />
          {hasWebForm && (
            <FileRow
              icon={SquarePen}
              name="Web form"
              use="A form people can fill in online, with any screen reader."
              action={
                <a href={`${base}?format=webform`} className={ON_PLATE_SM}>
                  Download
                </a>
              }
            />
          )}
          <FileRow
            icon={ClipboardCopy}
            name="For Canvas"
            use={
              hasImages
                ? "Paste it into a Canvas page. Canvas drops pasted images, so upload the PDF for those."
                : "Copy it, then paste it into a Canvas page."
            }
            action={
              <button
                type="button"
                onClick={() => void copyForCanvas()}
                className={`${ON_PLATE_SM} inline-grid! place-items-center`}
                aria-live="polite"
              >
                <span className="invisible col-start-1 row-start-1 inline-flex items-center gap-1.5" aria-hidden="true">
                  <Check className="size-4" />
                  Copied
                </span>
                <span className="col-start-1 row-start-1 inline-flex items-center justify-center gap-1.5">
                  {copied ? <Check className="size-4" aria-hidden="true" /> : null}
                  {copied ? "Copied" : "Copy"}
                </span>
              </button>
            }
          />
        </ul>
        <div className="flex flex-col gap-1 px-4 pb-3 pt-3.5 text-[13px] leading-[1.5] text-ink-6 sm:px-5">
          <p>
            Passes PDF/UA-1 (ISO 14289-1) with{" "}
            <span className="tabular-nums text-ink-3">{verification?.failedChecks ?? 0} failed checks</span>
            {verification && verification.passedChecks > 0 ? (
              <> ({verification.passedChecks.toLocaleString("en-US")} automated checks passed)</>
            ) : null}
            .
            {verification?.fidelity ? (
              <>
                {" "}
                <span className="text-ink-3">{fidelityCounts(verification.fidelity)}</span> match your original
                {skippedNote ? ` (${skippedNote})` : ""}.
              </>
            ) : verification?.isScanned ? (
              <> Scanned pages have no reliable text layer to count against; verify them side by side below.</>
            ) : null}
          </p>
          <p>
            {verification && verification.unreviewedFigures > 0
              ? `${plural(verification.unreviewedFigures, "image")} still ${verification.unreviewedFigures === 1 ? "needs" : "need"} human review — check image descriptions and reading order below before publishing.`
              : "Automated checks verify technical structure; review image descriptions, tables, and reading order below before publishing."}
          </p>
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
