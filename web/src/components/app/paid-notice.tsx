"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Notice } from "./ui";

/**
 * Back from checkout (`?paid=1`): waits up to 15 s for the pages to land, then refreshes the screen so
 * every balance on it is current.
 */
export function PaidNotice({ startBalance }: { startBalance: number }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "waiting" | "arrived" | "late">("idle");
  const [balance, setBalance] = useState(startBalance);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("paid") !== "1") return;
    params.delete("paid");
    const qs = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);

    setState("waiting");
    const startedAt = Date.now();
    let cancelled = false;
    const timer = setInterval(async () => {
      if (cancelled) return;
      try {
        const res = await fetch("/api/documents", { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as { wallet?: { pageCredits?: number } };
          const next = data.wallet?.pageCredits;
          if (typeof next === "number" && next > startBalance) {
            setBalance(next);
            setState("arrived");
            clearInterval(timer);
            router.refresh();
            return;
          }
        }
      } catch {}
      if (Date.now() - startedAt >= 15_000) {
        setState("late");
        clearInterval(timer);
      }
    }, 2000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [startBalance, router]);

  if (state === "idle") return null;
  return (
    <Notice tone={state === "arrived" ? "good" : state === "waiting" ? "busy" : "neutral"}>
      {state === "waiting"
        ? "Payment received. Adding your pages…"
        : state === "arrived"
          ? `Your pages are in. You have ${balance}.`
          : "Your pages are taking a moment. Refresh this page in a minute."}
    </Notice>
  );
}
