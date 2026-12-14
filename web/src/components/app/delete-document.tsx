"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderIcon, TrashIcon } from "@/components/icons";
import { Dialog } from "./dialog";
import { GHOST_SM, ICON_BTN_SM, SECONDARY_SM } from "./ui";

export function DeleteDocument({
  documentId,
  filename,
  variant = "icon",
  label = "Delete",
  afterDelete = "refresh",
}: {
  documentId: string;
  filename: string;
  variant?: "icon" | "text";
  label?: string;
  afterDelete?: "refresh" | "documents";
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setError(null);
    setDeleting(true);
    try {
      const res = await fetch(`/api/documents/${encodeURIComponent(documentId)}`, { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || "Couldn't delete it. Try again.");
      }
      setOpen(false);
      if (afterDelete === "documents") {
        router.push("/dashboard");
      } else {
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't delete it. Try again.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      {variant === "icon" ? (
        <button type="button" onClick={() => setOpen(true)} aria-label={`Delete ${filename}`} title="Delete" className={ICON_BTN_SM}>
          <TrashIcon size={16} className="size-4" />
        </button>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className={GHOST_SM}>
          <TrashIcon size={16} className="size-4" />
          {label}
        </button>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} title="Delete your files now?" closeDisabled={deleting}>
        <p className="text-[14.5px] leading-[1.6] text-ink-5">
          This permanently deletes <span className="font-medium text-ink">{filename}</span> and its generated files.
          If you split the PDF, the original stays until you delete the last part. This can&apos;t be undone.
        </p>
        {error && (
          <p role="alert" className="mt-3 text-[14px] text-bad">
            {error}
          </p>
        )}
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={() => setOpen(false)} disabled={deleting} className={SECONDARY_SM}>
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void confirm()}
            disabled={deleting}
            className={`inline-flex h-9 items-center gap-2 rounded-full bg-[#c0362c] px-4 text-[14px] font-medium text-white transition-[opacity,scale] duration-150 hover:opacity-90 active:scale-[0.98] disabled:opacity-60 outline-none focus-visible:ring-[3px] focus-visible:ring-[#c0362c]/35`}
          >
            {deleting && <LoaderIcon size={16} className="size-4 animate-spin" />}
            Delete files now
          </button>
        </div>
      </Dialog>
    </>
  );
}
