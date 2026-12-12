"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useState, useSyncExternalStore } from "react";

/**
 * The theme: System by default, or Light / Dark chosen in the app's top bar. Only the signed-in app follows it; the
 * public pages (the home, pricing, guides) are always light, since they share the home page's daylight look.
 */
export type ThemeChoice = "system" | "light" | "dark";
export const THEME_KEY = "pdftoua-theme";

/** The app's routes, the only ones that follow the theme choice. */
const APP_PATHS = "^/(dashboard|fix|credits|documents|admin|sign-in)(/|$)";
const inApp = (path: string) => new RegExp(APP_PATHS).test(path);

/** Runs before paint on a full page load, so a dark choice never flashes white. */
export const THEME_SCRIPT = `(function(){try{var c=localStorage.getItem("${THEME_KEY}");var d=new RegExp("${APP_PATHS}").test(location.pathname)&&(c==="dark"||((c!=="light")&&window.matchMedia("(prefers-color-scheme: dark)").matches));var r=document.documentElement;r.classList.toggle("dark",d);r.style.colorScheme=d?"dark":"light";}catch(e){}})();`;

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
  const dark = inApp(location.pathname) && (choice === "dark" || (choice === "system" && systemDark()));
  const root = document.documentElement;
  root.classList.toggle("dark", dark);
  root.style.colorScheme = dark ? "dark" : "light";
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

/** Mounted in the root layout: applies the theme and follows OS changes when set to System. */
export function ThemeSync() {
  const [choice] = useThemeChoice();
  const [, force] = useState(0);
  // moving between the app and the public pages without a reload switches between the choice and light
  const path = usePathname();

  useIsoLayoutEffect(() => {
    apply(choice);
  }, [choice, path]);

  useEffect(() => {
    if (choice !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      apply("system");
      force((n) => n + 1);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [choice]);

  return null;
}
