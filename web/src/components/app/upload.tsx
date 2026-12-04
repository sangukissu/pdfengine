"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { PENDING_FILE_EVENT } from "@/components/check/fix-flow-events";
import { savePendingFile } from "@/lib/a11y/pending-file";

/* Adding a PDF lives in the app shell, so it works from any screen: the dock's Upload button, the
 * Documents page or a file dropped anywhere on the window. The file stays in the browser and opens on
 * /fix, which checks it on this computer and shows the price. Nothing is uploaded until the job starts. */

export type UploadState =
  | { phase: "idle" }
  | { phase: "uploading"; filename: string; pct: number }
  | { phase: "checking"; filename: string }
  | { phase: "error"; filename: string | null; message: string };

interface UploadApi {
  state: UploadState;
  /** Opens the file picker. */
  pick: () => void;
  start: (file: File) => void;
  dismiss: () => void;
}

const UploadContext = createContext<UploadApi | null>(null);

const MAX_BYTES = 50 * 1024 * 1024;

function validate(file: File): string | null {
  if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
    return "That isn't a PDF. Choose a .pdf file.";
  }
  if (file.size <= 0) return "That PDF is empty.";
  if (file.size > MAX_BYTES) return "That PDF is over 50 MB. Split it into smaller files and upload those.";
  return null;
}

export function UploadProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<UploadState>({ phase: "idle" });
  const busy = state.phase === "uploading" || state.phase === "checking";

  const start = useCallback(
    async (file: File) => {
      if (busy) return;
      const problem = validate(file);
      if (problem) {
        setState({ phase: "error", filename: file.name, message: problem });
        return;
      }
      setState({ phase: "checking", filename: file.name });
      try {
        await savePendingFile(file);
        window.dispatchEvent(new Event(PENDING_FILE_EVENT));
        setState({ phase: "idle" });
        router.push("/fix");
      } catch {
        setState({
          phase: "error",
          filename: file.name,
          message: "This browser couldn't hold the file. Try again, or use another browser.",
        });
      }
    },
    [busy, router]
  );

  const pick = useCallback(() => {
    if (!busy) inputRef.current?.click();
  }, [busy]);

  const dismiss = useCallback(() => setState({ phase: "idle" }), []);

  // An error clears itself after a while; the dock keeps it until then.
  useEffect(() => {
    if (state.phase !== "error") return;
    const t = window.setTimeout(() => setState({ phase: "idle" }), 12_000);
    return () => window.clearTimeout(t);
  }, [state]);

  const api = useMemo(() => ({ state, pick, start: (f: File) => void start(f), dismiss }), [
    state,
    pick,
    start,
    dismiss,
  ]);

  return (
    <UploadContext.Provider value={api}>
      {children}
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void start(file);
        }}
      />
      <WindowDrop onFile={(f) => void start(f)} disabled={busy} />
    </UploadContext.Provider>
  );
}

export function useUpload(): UploadApi {
  const ctx = useContext(UploadContext);
  if (!ctx) throw new Error("useUpload must be used inside UploadProvider");
  return ctx;
}

/** Drop a PDF anywhere on the window. A sheet tells you it will be taken. */
function WindowDrop({ onFile, disabled }: { onFile: (file: File) => void; disabled: boolean }) {
  const [over, setOver] = useState(false);
  const depth = useRef(0);

  useEffect(() => {
    const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes("Files");
    const onEnter = (e: DragEvent) => {
      if (!hasFiles(e) || disabled) return;
      depth.current += 1;
      setOver(true);
    };
    const onLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth.current = Math.max(0, depth.current - 1);
      if (depth.current === 0) setOver(false);
    };
    const onOver = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault();
    };
    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth.current = 0;
      setOver(false);
      const file = e.dataTransfer?.files?.[0];
      if (file && !disabled) onFile(file);
    };
    window.addEventListener("dragenter", onEnter);
    window.addEventListener("dragleave", onLeave);
    window.addEventListener("dragover", onOver);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragenter", onEnter);
      window.removeEventListener("dragleave", onLeave);
      window.removeEventListener("dragover", onOver);
      window.removeEventListener("drop", onDrop);
    };
  }, [onFile, disabled]);

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-50 grid place-items-center bg-surface/80 p-6 transition-opacity duration-200 ${
        over ? "opacity-100" : "opacity-0"
      }`}
    >
      <div className="plate-corners grid w-full max-w-md place-items-center gap-2 bg-surface-2 px-8 py-14 text-center shadow-[0_0_0_1px_rgb(var(--edge-rgb)/0.08)]">
        <p className="text-[22px] font-medium tracking-[-0.03em] text-ink">Drop to upload</p>
        <p className="text-[14.5px] text-ink-5">We&apos;ll check it on this computer and show the price.</p>
      </div>
    </div>
  );
}
