"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { XIcon } from "@/components/icons";
import { ICON_BTN_SM } from "./ui";

/**
 * A modal on the native <dialog>: the browser traps focus, makes the page behind inert, closes on
 * Escape and hands focus back to whatever opened it. Set off by a crisp hairline ring — no heavy
 * elevated outer shadow.
 */
export function Dialog({
  open,
  onClose,
  title,
  children,
  wide = false,
  closeDisabled = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
  closeDisabled?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
      panelRef.current?.focus({ preventScroll: true });
    }
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!closeDisabled) onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current && !closeDisabled) onClose();
      }}
      className={`app-root plate-corners m-auto w-[calc(100%-2rem)] overflow-clip bg-surface p-0 text-ink-4 shadow-[0_0_0_1px_rgb(var(--edge-rgb)/0.14)] backdrop:bg-black/45 ${
        wide ? "max-w-5xl" : "max-w-md"
      }`}
    >
      {open && (
        <div ref={panelRef} tabIndex={-1} className="max-h-[85dvh] overflow-y-auto overscroll-contain p-5 outline-none sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <h2 className="pt-1 text-[18px] font-medium leading-snug tracking-[-0.02em] text-ink">{title}</h2>
            <button type="button" onClick={onClose} disabled={closeDisabled} aria-label="Close" className={ICON_BTN_SM}>
              <XIcon size={16} className="size-4" />
            </button>
          </div>
          <div className="mt-3">{children}</div>
        </div>
      )}
    </dialog>
  );
}
