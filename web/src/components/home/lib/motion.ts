"use client";

import { useSyncExternalStore } from "react";

const query = "(prefers-reduced-motion: reduce)";
const subscribe = (fn: () => void) => {
  const m = window.matchMedia(query);
  m.addEventListener("change", fn);
  return () => m.removeEventListener("change", fn);
};

/** Reduced motion: every demo shows its finished moment and stays there. */
export function useCalm() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
