"use client";

import { FileUp, Upload } from "lucide-react";
import { useUpload } from "./upload";
import { FOCUS, PRIMARY_PLAIN_SM } from "./ui";

export function UploadButton({ label = "Upload PDF" }: { label?: string }) {
  const { pick, state } = useUpload();
  const busy = state.phase === "uploading" || state.phase === "checking";
  return (
    <button type="button" onClick={pick} disabled={busy} className={PRIMARY_PLAIN_SM}>
      <Upload className="size-4" aria-hidden="true" />
      {label}
    </button>
  );
}

/** The first screen with nothing in it: one big place to put a PDF. */
export function DropZone() {
  const { pick, state } = useUpload();
  const busy = state.phase === "uploading" || state.phase === "checking";
  return (
    <button
      type="button"
      onClick={pick}
      disabled={busy}
      className={`plate-corners group flex w-full flex-col items-center justify-center gap-4 bg-surface-2 px-6 py-16 text-center transition-colors duration-150 hover:bg-surface-3 disabled:opacity-60 sm:py-24 ${FOCUS}`}
    >
      <span className="plate-corners-sm grid size-14 place-items-center bg-surface text-ink-3 shadow-[var(--plate-shadow),0_0_0_1px_rgb(var(--edge-rgb)/0.06)] transition-transform duration-200 group-hover:-translate-y-0.5 motion-reduce:transition-none">
        <FileUp className="size-6" aria-hidden="true" />
      </span>
      <span className="flex flex-col gap-1.5">
        <span className="text-[18px] font-medium tracking-[-0.02em] text-ink">Drop a PDF here, or choose one</span>
        <span className="text-[14.5px] text-ink-5">
          We check it for free and show you what&apos;s wrong. Up to 50 MB.
        </span>
      </span>
    </button>
  );
}
