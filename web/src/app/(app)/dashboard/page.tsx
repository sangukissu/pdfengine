import type { Metadata } from "next";
import Link from "next/link";
import { Download, FileText } from "lucide-react";
import { getBindings } from "@/lib/cf/bindings";
import { requireSession } from "@/lib/accounts/session";
import { ensureWallet } from "@/lib/accounts/credits";
import { listUserDocuments, serializeDocumentSummaryForClient } from "@/lib/a11y/documents";
import {
  COLUMN,
  FOCUS,
  INLINE_LINK,
  Notice,
  PageHeader,
  PLATE,
  RAISED,
  SECONDARY_SM,
  StatusPill,
} from "@/components/app/ui";
import { describeStatus, plural, shortDate } from "@/components/app/doc-status";
import { DropZone, UploadButton } from "@/components/app/upload-button";
import { DeleteDocument } from "@/components/app/delete-document";
import { PaidNotice } from "@/components/app/paid-notice";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Documents" };

type Doc = ReturnType<typeof serializeDocumentSummaryForClient>;

/** States where the next step is the user's. */
const NEEDS_YOU = new Set(["review", "review_ready", "audited", "previewing"]);

function errorsLine(d: Doc): string | null {
  if (d.beforeFailedChecks === null || d.beforeFailedChecks === undefined) return null;
  if (d.status === "verified") return `${plural(d.beforeFailedChecks, "error")} fixed`;
  if (d.beforeFailedChecks === 0) return "No errors found";
  return `${plural(d.beforeFailedChecks, "error")} found`;
}

function DocumentRow({ d }: { d: Doc }) {
  const status = describeStatus(d);
  const meta = [plural(d.pageCount, "page"), shortDate(d.createdAt), errorsLine(d)].filter(Boolean).join(" · ");
  const canDownload = d.status === "verified" && (d.hasZip || d.hasOutputs);
  return (
    <li
      className={`${RAISED} relative flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3.5 transition-colors hover:bg-surface-2/60 sm:flex-nowrap sm:px-5`}
    >
      <span
        aria-hidden="true"
        className="plate-corners-xs hidden size-10 shrink-0 place-items-center bg-surface-2 text-ink-5 sm:grid"
      >
        <FileText className="size-[18px]" />
      </span>
      <div className="min-w-0 flex-1 basis-[60%] sm:basis-auto">
        <Link
          href={`/documents/${d.id}`}
          className={`block truncate rounded text-[15px] font-medium text-ink after:absolute after:inset-0 after:content-[''] ${FOCUS}`}
        >
          {d.filename}
        </Link>
        <p className="mt-0.5 truncate text-[13.5px] text-ink-6">{meta}</p>
      </div>
      <div className="relative z-10 flex shrink-0 items-center gap-2">
        <StatusPill tone={status.tone}>{status.label}</StatusPill>
        {canDownload && (
          <a href={`/api/documents/${d.id}/download?format=${d.hasZip ? "zip" : "pdf"}`} className={SECONDARY_SM}>
            <Download className="size-4" aria-hidden="true" />
            Download
          </a>
        )}
        <DeleteDocument documentId={d.id} filename={d.filename} />
      </div>
    </li>
  );
}

export default async function DocumentsPage() {
  const session = await requireSession("/dashboard");
  const bindings = await getBindings();
  const wallet = bindings ? await ensureWallet(bindings.db, session.user.id) : { pageCredits: 0 };
  const rows = bindings ? await listUserDocuments(bindings.db, session.user.id, 50) : [];
  const docs = rows.map(serializeDocumentSummaryForClient);
  const waiting = docs.filter((d) => NEEDS_YOU.has(d.status) && d.triageTier !== "red").length;

  const aside =
    docs.length === 0
      ? "Upload a PDF to start."
      : waiting > 0
        ? `${waiting} ${waiting === 1 ? "needs" : "need"} you.`
        : "All caught up.";

  return (
    <div className={`${COLUMN} flex flex-col gap-6 pt-4 sm:gap-8 sm:pt-8`}>
      <PageHeader heading="Documents." aside={aside} action={docs.length > 0 ? <UploadButton /> : undefined} />
      <PaidNotice startBalance={wallet.pageCredits} />

      {wallet.pageCredits < 1 && docs.length > 0 && (
        <Notice tone="neutral" role="status">
          You have no pages left. Fixing a document uses one page for each page in it.{" "}
          <Link href="/credits" className={INLINE_LINK}>
            Buy pages
          </Link>
        </Notice>
      )}

      {docs.length === 0 ? (
        <DropZone />
      ) : (
        <section aria-label="Your documents" className={`${PLATE} p-1.5`}>
          <ul className="flex flex-col gap-1.5">
            {docs.map((d) => (
              <DocumentRow key={d.id} d={d} />
            ))}
          </ul>
        </section>
      )}

      {docs.length > 0 && (
        <p className="text-center text-[13.5px] text-ink-6">Drop a PDF anywhere on this page to upload it.</p>
      )}
    </div>
  );
}
