"use client";

import { useEffect, useRef, useState } from "react";
import { FileText, Loader2, ZoomIn } from "lucide-react";
import { loadPdfJs } from "@/lib/a11y/browser-check";

type PdfDocProxy = Awaited<ReturnType<Awaited<ReturnType<typeof loadPdfJs>>["getDocument"]>["promise"]>;

/**
 * Renders the ACTUAL compiled PDF/UA-1 file (`accessible.pdf`) page-by-page onto a crisp
 * retina `<canvas>` using the already-bundled `pdfjs-dist` worker.
 */
export function PdfPageCanvas({
  pdfUrl,
  pageNumber,
  onPageCount,
  onZoom,
  onFallback,
}: {
  pdfUrl: string;
  pageNumber: number;
  onPageCount?: (count: number) => void;
  onZoom?: (dataUrl: string, caption: string) => void;
  onFallback?: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pdfRef = useRef<PdfDocProxy | null>(null);
  const [numPages, setNumPages] = useState<number>(0);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [rendering, setRendering] = useState(false);

  // Load the PDF bytes once per URL (reloads automatically when outputVersion changes).
  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    setNumPages(0);

    let loadedTask: ReturnType<Awaited<ReturnType<typeof loadPdfJs>>["getDocument"]> | null = null;
    (async () => {
      try {
        const res = await fetch(pdfUrl, { credentials: "same-origin", cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const buf = new Uint8Array(await res.arrayBuffer());
        if (cancelled) return;
        const pdfjs = await loadPdfJs();
        if (cancelled) return;
        const task = pdfjs.getDocument({ data: buf, enableXfa: false, stopAtErrors: false, verbosity: 0 });
        loadedTask = task;
        const doc = await task.promise;
        if (cancelled) {
          void task.destroy();
          return;
        }
        pdfRef.current = doc;
        setNumPages(doc.numPages);
        onPageCount?.(doc.numPages);
        setStatus("ready");
      } catch (err) {
        if (!cancelled) {
          console.error("[pdf-page-canvas] failed to load accessible PDF:", err);
          setStatus("error");
        }
      }
    })();

    return () => {
      cancelled = true;
      pdfRef.current = null;
      if (loadedTask) void loadedTask.destroy();
    };
  }, [pdfUrl]); // eslint-disable-line react-hooks/exhaustive-deps

  // Render the active page onto the retina canvas whenever pageNumber changes.
  useEffect(() => {
    const doc = pdfRef.current;
    const canvas = canvasRef.current;
    if (status !== "ready" || !doc || !canvas || numPages < 1) return;

    const clamped = Math.max(1, Math.min(pageNumber, numPages));
    let cancelled = false;
    let renderTask: { cancel: () => void; promise: Promise<void> } | null = null;
    setRendering(true);

    (async () => {
      try {
        const page = await doc.getPage(clamped);
        if (cancelled) return;
        const baseViewport = page.getViewport({ scale: 1 });
        // Render at high crispness (target ~1200px wide capped at 2.2x) so text is razor-sharp on retina & zoom.
        const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 2;
        const targetWidth = Math.min(1320, Math.max(840, baseViewport.width * 1.6)) * (dpr > 1 ? 1.25 : 1);
        const scale = Math.min(2.4, Math.max(1.2, targetWidth / Math.max(1, baseViewport.width)));
        const viewport = page.getViewport({ scale });

        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        renderTask = page.render({ canvasContext: ctx, viewport, canvas });
        await renderTask.promise;
        if (!cancelled) setRendering(false);
      } catch (err) {
        const name = (err as { name?: string } | null)?.name;
        if (!cancelled && name !== "RenderingCancelledException") {
          console.error("[pdf-page-canvas] render error:", err);
          setRendering(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      try {
        renderTask?.cancel();
      } catch {}
    };
  }, [status, numPages, pageNumber]);

  const clampedPage = numPages > 0 ? Math.max(1, Math.min(pageNumber, numPages)) : 1;

  function handleZoom() {
    const canvas = canvasRef.current;
    if (!canvas || !onZoom) return;
    try {
      const dataUrl = canvas.toDataURL("image/png");
      onZoom(dataUrl, `Accessible PDF · Page ${clampedPage} of ${numPages}`);
    } catch {}
  }

  if (status === "error") {
    return (
      <div className="flex min-h-[380px] flex-col items-center justify-center gap-2.5 p-6 text-center">
        <FileText className="size-7 text-ink-7" aria-hidden="true" />
        <p className="text-[14px] text-ink-4">Couldn&apos;t render the PDF preview here.</p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <a
            href={pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[13.5px] font-medium text-primary-text underline underline-offset-4"
          >
            Open PDF in a new tab
          </a>
          {onFallback && (
            <button
              type="button"
              onClick={onFallback}
              className="text-[13.5px] font-medium text-ink-5 underline underline-offset-4"
            >
              Show layout preview
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="relative inline-flex max-w-full items-center justify-center">
      {status === "loading" && (
        <div className="flex aspect-[8.5/11] w-[min(100%,460px)] flex-col items-center justify-center gap-2 rounded-[6px] bg-white text-ink-6 shadow-[0_0_0_1px_rgb(var(--edge-rgb)/0.1)]">
          <Loader2 className="size-5 animate-spin text-ink-5" aria-hidden="true" />
          <span className="text-[13px]">Rendering accessible PDF…</span>
        </div>
      )}
      <canvas
        ref={canvasRef}
        aria-label={`Accessible PDF page ${clampedPage}${numPages ? ` of ${numPages}` : ""}`}
        className={`block h-auto max-h-[calc(100dvh-15rem)] w-auto max-w-full rounded-[6px] bg-white shadow-[0_0_0_1px_rgb(var(--edge-rgb)/0.1)] transition-opacity duration-150 ${
          status === "ready" ? (rendering ? "opacity-70" : "opacity-100") : "hidden"
        }`}
      />
      {status === "ready" && onZoom && (
        <button
          type="button"
          onClick={handleZoom}
          aria-label={`Enlarge accessible PDF page ${clampedPage}`}
          className="touch-target absolute bottom-2 right-2 grid size-9 place-items-center rounded-full bg-black/65 text-white transition-colors hover:bg-black/80"
        >
          <ZoomIn className="size-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
