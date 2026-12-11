"use client";

import { useEffect, useRef } from "react";
import { paintTown, type Place } from "./paint-town";

/** Which part of the town a canvas shows. */
export type TownView = "hero" | "hall" | "school" | "clinic" | "town" | "close";

/** Cover a canvas with one part of the painting, given as [x0, x1, y0, y1] fractions. */
const crop =
  ([x0, x1, y0, y1]: readonly [number, number, number, number]): Place =>
  (W, H, ar) => {
    const w = Math.max(W / (x1 - x0), (H * ar) / (y1 - y0));
    const h = w / ar;
    return { x: W / 2 - (w * (x0 + x1)) / 2, y: H / 2 - (h * (y0 + y1)) / 2, w, h };
  };

/** The hero: the painting fills the width and stands on the bottom edge; the sky above it is the page's. */
const hero: Place = (W, H, ar) => {
  const phone = W < 640;
  // Phones crop the empty sky off the top; wider screens keep it for the words.
  const h = Math.max(W / ar, phone ? H / 0.76 : H * 0.88);
  const w = h * ar;
  const x = Math.min(0, Math.max(W - w, W / 2 - w * 0.53));
  return { x, y: phone ? H - h : H - h + h * 0.04, w, h };
};

/** The closing plate: closer than the hero, the sky band kept for the words, the lake at the bottom. */
const close: Place = (W, H, ar) => {
  // Phones stack the words taller, so the town sits lower and smaller under them.
  const w = W < 640 ? Math.max(W * 2.1, H * 0.75 * ar) : Math.max(W * 1.15, H * ar * 1.05);
  const h = w / ar;
  return { x: W / 2 - w * 0.53, y: H - h * 0.95, w, h };
};

const VIEWS: Record<TownView, { place: Place; cell: (W: number) => number; origin: readonly [number, number] }> = {
  hero: { place: hero, cell: (W) => (W < 640 ? 3.9 : 5.4), origin: [0.5, 0.8] },
  hall: { place: crop([0.37, 0.69, 0.32, 0.8]), cell: (W) => (W < 640 ? 4 : 6), origin: [0.5, 0.55] },
  school: { place: crop([0.6, 0.99, 0.36, 0.78]), cell: (W) => (W < 640 ? 4 : 6), origin: [0.5, 0.55] },
  clinic: { place: crop([0.14, 0.48, 0.44, 0.82]), cell: (W) => (W < 640 ? 4 : 6), origin: [0.5, 0.6] },
  town: { place: crop([0.03, 0.97, 0.32, 0.86]), cell: (W) => (W < 640 ? 3.6 : 5.4), origin: [0.5, 0.55] },
  close: { place: close, cell: (W) => (W < 640 ? 3.9 : 5.4), origin: [0.5, 0.75] },
};

/**
 * A canvas of the town written in its own documents. Day in the light theme, dusk in the dark one
 * (or always dusk). It fixes itself when it first comes into view (and again when the view changes); theme switches and resizes
 * redraw it finished. Hidden from assistive tech: it is a picture of the page's claim, not content.
 */
export function TownCanvas({
  view,
  dusk = false,
  eager = false,
  className = "",
}: {
  view: TownView;
  /** Always the dusk painting, whatever the theme. */
  dusk?: boolean;
  /** Start right away instead of when scrolled near. */
  eager?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isDark = () => dusk || root.classList.contains("dark");
    let ctl: AbortController | null = null;
    let dark = isDark();
    let width = 0;
    let height = 0;
    let played = false;

    const run = (animate: boolean) => {
      ctl?.abort();
      ctl = new AbortController();
      dark = isDark();
      width = el.clientWidth;
      height = el.clientHeight;
      const v = VIEWS[view];
      paintTown(el, {
        src: dark ? "/town/town-dusk.webp" : "/town/town-day.webp",
        dark,
        cell: v.cell(width),
        place: v.place,
        origin: v.origin,
        animate: animate && !reduce,
        signal: ctl.signal,
        onShown: () => {
          el.dataset.shown = "";
        },
      }).catch(() => {});
    };

    // First paint: now, or once the canvas is near the viewport.
    let io: IntersectionObserver | null = null;
    const start = () => {
      played = true;
      run(true);
    };
    if (eager) start();
    else {
      io = new IntersectionObserver(
        ([entry]) => {
          if (entry?.isIntersecting) {
            io?.disconnect();
            start();
          }
        },
        { rootMargin: "0px 0px -15% 0px" }
      );
      io.observe(el);
    }

    // Theme switches swap the painting; resizes redraw at the new size. Both arrive finished.
    const mo = new MutationObserver(() => {
      if (played && isDark() !== dark) run(false);
    });
    mo.observe(root, { attributes: true, attributeFilter: ["class"] });
    let timer = 0;
    const ro = new ResizeObserver(() => {
      // Redraw on a new width, or if the first paint found no room yet.
      if (!played || (Math.abs(el.clientWidth - width) < 2 && height > 0)) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => run(false), 160);
    });
    ro.observe(el);

    return () => {
      ctl?.abort();
      io?.disconnect();
      mo.disconnect();
      ro.disconnect();
      window.clearTimeout(timer);
    };
  }, [view, dusk, eager]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className={`block opacity-0 transition-opacity duration-500 data-shown:opacity-100 motion-reduce:transition-none ${className}`}
    />
  );
}
