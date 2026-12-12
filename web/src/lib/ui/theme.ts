"use client";

import { useCallback, useEffect, useLayoutEffect, useSyncExternalStore } from "react";

/**
 * The theme: System by default, or Light / Dark chosen in the app's top bar. Only the signed-in app follows it; the
 * public pages (the home, pricing, guides) are always light, since they share the home page's daylight look.
 */
export type ThemeChoice = "system" | "light" | "dark";
export const THEME_KEY = "pdftoua-theme";

/** Runs before paint on a full page load, so a dark choice never flashes white. */
export const THEME_SCRIPT = `(function(){try{var c=localStorage.getItem("${THEME_KEY}");var d=c==="dark"||(c!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;r.classList.toggle("dark",d);r.style.colorScheme=d?"dark":"light";}catch(e){}})();`;

function readChoice(): ThemeChoice {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

function systemDark(): boolean {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function apply(choice: ThemeChoice) {
  const dark = choice === "dark" || (choice === "system" && systemDark());
  const root = document.documentElement;
  root.classList.toggle("dark", dark);
  root.style.colorScheme = dark ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#161616" : "#ffffff");
}

const listeners = new Set<() => void>();
function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => e.key === THEME_KEY && cb();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function useThemeChoice(): [ThemeChoice, (next: ThemeChoice) => void] {
  const choice = useSyncExternalStore(subscribe, readChoice, () => "system" as ThemeChoice);
  const set = useCallback((next: ThemeChoice) => {
    try {
      if (next === "system") localStorage.removeItem(THEME_KEY);
      else localStorage.setItem(THEME_KEY, next);
    } catch {}
    apply(next);
    listeners.forEach((l) => l());
  }, []);
  return [choice, set];
}

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Only mounted for a signed-in account. Leaving the app restores daylight without changing the saved choice. */
export function ThemeSync() {
  const [choice] = useThemeChoice();

  useIsoLayoutEffect(() => {
    apply(choice);
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () => apply(choice);
    if (choice === "system") media.addEventListener("change", sync);
    return () => {
      media.removeEventListener("change", sync);
      apply("light");
    };
  }, [choice]);

  return null;
}
