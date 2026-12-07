"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type SyntheticEvent } from "react";

/*
 * The dock: a dark bar floating at the bottom of every app screen, the same in light and dark and on a
 * phone or a desktop, in the thumb's reach with nothing behind a menu button.
 *
 *   one tooltip   above the bar, gliding to whichever item you point at or tab to
 *   faces         the bar can show another face (the account, an upload in progress); switching eases
 *                 the bar from one face's width to the other's while the faces cross-fade
 *
 * Plain CSS transitions; with reduced motion everything changes in place.
 */

export const DOCK_EASE = "cubic-bezier(0.32,0.72,0,1)";
export const DOCK_FOCUS = "outline-none focus-visible:ring-2 focus-visible:ring-white/50";
export const DOCK_ICON = "size-[18px] shrink-0";
export const DOCK_ITEM = `touch-target relative grid size-[38px] shrink-0 place-items-center rounded-full text-white/60 transition-[background-color,color,scale] duration-200 hover:bg-white/[0.09] hover:text-white active:scale-95 ${DOCK_FOCUS}`;
export const DOCK_TEXT = `touch-target relative inline-flex h-[38px] shrink-0 items-center gap-2 rounded-full px-3 text-[13.5px] font-medium text-white/80 transition-colors duration-200 hover:bg-white/[0.09] hover:text-white disabled:opacity-60 ${DOCK_FOCUS}`;

/** Dark and rounded, set off whatever is under it by two hairlines, not by a lift shadow or a blur. */
export const DOCK_BAR =
  "relative overflow-clip rounded-[26px] bg-[#252528] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08),0_0_0_1px_rgba(0,0,0,0.28)] motion-reduce:transition-none";

export function DockSep() {
  return <span aria-hidden="true" className="mx-1 h-4 w-px shrink-0 bg-white/[0.14]" />;
}

type Tip = { label: string; x: number } | null;

/** The dock's one tooltip. Spread `labelled(label)` on an item to name it on pointer and keyboard focus. */
export function useDockTooltip() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<Tip>(null);
  const [glide, setGlide] = useState(false);

  const leave = useCallback(() => {
    setTip(null);
    setGlide(false);
  }, []);

  const point = (label: string) => (e: SyntheticEvent<HTMLElement>) => {
    if ("pointerType" in e && (e as unknown as PointerEvent).pointerType === "touch") return;
    if (e.type === "focus") {
      try {
        if (!e.currentTarget.matches(":focus-visible")) return;
      } catch {}
    }
    const root = rootRef.current;
    if (!root) return;
    const r = e.currentTarget.getBoundingClientRect();
    const box = root.getBoundingClientRect();
    setGlide(tip !== null);
    setTip({ label, x: r.left + r.width / 2 - box.left });
  };

  const labelled = (label: string) => ({
    "aria-label": label,
    onPointerEnter: point(label),
    onPointerDown: leave,
    onFocus: point(label),
    onBlur: leave,
  });

  const tooltip = (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute bottom-full mb-2.5 -translate-x-1/2 motion-reduce:transition-none"
      style={{
        left: tip?.x ?? 0,
        opacity: tip ? 1 : 0,
        scale: tip ? "1" : "0.92",
        transition: `opacity 150ms ease-out, scale 220ms ${DOCK_EASE}${glide ? `, left 380ms ${DOCK_EASE}` : ""}`,
      }}
    >
      <span className="block whitespace-nowrap rounded-[12px] bg-[#1b1b1e] px-3 py-[7px] text-[13px] font-medium text-white shadow-[0_0_0_1px_rgba(0,0,0,0.28)] ring-1 ring-white/10">
        {tip?.label ?? " "}
      </span>
    </div>
  );

  return { rootRef, labelled, leave, tooltip };
}

/**
 * A bar with faces. The shown face sits in the flow and sets the bar's width; switching measures both
 * faces and eases the bar from one width to the other, then lets it follow its content again.
 */
export function useDockFaces<F extends string>(initial: F) {
  const [face, setFace] = useState<F>(initial);
  const [width, setWidth] = useState<number | null>(null);
  const refs = useRef(new Map<F, HTMLDivElement>());
  const timer = useRef(0);
  const frame = useRef(0);

  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      cancelAnimationFrame(frame.current);
    },
    []
  );

  const show = useCallback(
    (next: F) => {
      if (next === face) return;
      const from = refs.current.get(face)?.offsetWidth;
      const to = refs.current.get(next)?.offsetWidth;
      setFace(next);
      if (from == null || to == null) return;
      setWidth(from);
      frame.current = requestAnimationFrame(() => {
        frame.current = requestAnimationFrame(() => setWidth(to));
      });
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setWidth(null), 460);
    },
    [face]
  );

  const faceRef = (name: F) => (el: HTMLDivElement | null) => {
    if (el) refs.current.set(name, el);
    else refs.current.delete(name);
  };

  const faceClass = (name: F, aside: "left" | "right") =>
    `flex h-[52px] w-max items-center p-[7px] transition-[opacity,translate] duration-300 motion-reduce:transition-none ${
      face === name
        ? "relative opacity-100"
        : `pointer-events-none absolute left-0 top-0 opacity-0 ${aside === "right" ? "translate-x-3" : "-translate-x-3"}`
    }`;

  const barStyle: CSSProperties = width === null ? {} : { width, transition: `width 420ms ${DOCK_EASE}` };

  return { face, show, faceRef, faceClass, barStyle };
}
