"use client";

import { useEffect, useRef } from "react";

/** Where a stretch [a, b] of the timeline is at progress p, from 0 to 1. */
export const seg = (p: number, a: number, b: number) => Math.min(1, Math.max(0, (p - a) / (b - a)));

/** Sets a CSS variable only when its value changes, so a frame that moves nothing restyles nothing. */
export const setVar = (el: { style: CSSStyleDeclaration } | null | undefined, name: string, value: number) => {
  if (!el) return;
  const v = value.toFixed(3);
  if (el.style.getPropertyValue(name) !== v) el.style.setProperty(name, v);
};

const reduce = "(prefers-reduced-motion: reduce)";

/**
 * Ties a demo to the scroll: progress runs from 0, when most of the element is on screen, to 1 a good stretch of scroll
 * later, while it's still in view, so the drawing plays as the reader scrolls through it and is finished before they
 * leave. Progress follows the scroll through a short spring (a wheel moves in steps) and never goes back: scrolling up
 * leaves the drawing finished.
 * Reduced motion, or arriving below the element, shows it finished at once.
 */
export function useScrub<T extends Element>(onProgress: (p: number) => void) {
  const ref = useRef<T>(null);
  const cb = useRef(onProgress);
  useEffect(() => {
    cb.current = onProgress;
  });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia(reduce).matches) {
      cb.current(1);
      return;
    }
    let target = 0;
    let shown = 0;
    let raf = 0;
    let last = 0;
    let done = false;

    const measure = () => {
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      if (r.bottom < 0) {
        target = shown = 1;
        return;
      }
      const start = Math.max(vh * 0.55, vh - 0.6 * r.height);
      const end = start - Math.max(vh * 0.4, r.height * 0.55);
      target = Math.max(target, Math.min(1, Math.max(0, (start - r.top) / (start - end))));
    };
    const tick = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      measure();
      shown += (target - shown) * (1 - Math.exp(-dt / 0.12));
      if (target - shown < 0.0008) shown = target;
      cb.current(shown);
      if (shown < target) raf = requestAnimationFrame(tick);
      else if (shown >= 1) stop();
    };
    const kick = () => {
      if (raf || done) return;
      last = performance.now() - 16;
      raf = requestAnimationFrame(tick);
    };
    const listen = (on: boolean) => {
      const fn = on ? window.addEventListener : window.removeEventListener;
      fn("scroll", kick, { passive: true } as AddEventListenerOptions);
      fn("resize", kick);
    };
    // Listen only while the element is near the screen; once finished, stop for good.
    const io = new IntersectionObserver(([entry]) => {
      listen(entry.isIntersecting);
      kick();
    });
    const stop = () => {
      done = true;
      io.disconnect();
      listen(false);
    };
    cb.current(0);
    io.observe(el);
    kick();
    return () => {
      cancelAnimationFrame(raf);
      raf = 0;
      stop();
    };
  }, []);

  return ref;
}
