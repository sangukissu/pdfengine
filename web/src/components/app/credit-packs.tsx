"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2 } from "lucide-react";
import { PLAN_LIST, type PlanCode, type PricingPlan } from "@/data/plans";
import { PRIMARY_PLAIN_SM, RAISED, SECONDARY_SM } from "./ui";

/** The smallest one-time pack that covers what's needed. */
export function packFor(neededPages: number): PlanCode {
  const oneTime = PLAN_LIST.filter((p) => p.billing === "one_time").sort((a, b) => a.pages - b.pages);
  return (oneTime.find((p) => p.pages >= neededPages) ?? oneTime[oneTime.length - 1] ?? PLAN_LIST[0]!).code;
}

function Pack({
  plan,
  recommended,
  busy,
  disabled,
  onBuy,
}: {
  plan: PricingPlan;
  recommended: boolean;
  busy: boolean;
  disabled: boolean;
  onBuy: () => void;
}) {
  const monthly = plan.billing === "monthly";
  return (
    <li className={`${RAISED} flex flex-col p-5`}>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-[15.5px] font-medium text-ink">{plan.name}</h3>
        <span className="text-[13px] text-ink-6">{monthly ? "Monthly" : "One-time"}</span>
      </div>
      <p className="mt-3 flex items-baseline gap-1.5">
        <span className="text-[30px] font-medium tracking-[-0.04em] text-ink">${plan.priceUsd}</span>
        {monthly && <span className="text-[14px] text-ink-6">/ month</span>}
      </p>
      <p className="mt-0.5 text-[14px] text-ink-5">
        {plan.pages} pages{monthly ? " a month" : ""} · {plan.perPage.replace(" / page", " a page")}
      </p>
      <p className="mt-3 text-[14px] leading-[1.5] text-ink-5">{plan.tagline}</p>
      <ul className="mt-4 flex flex-1 flex-col gap-2 text-[14px] text-ink-4">
        {plan.features.map((f) => (
          <li key={f} className="flex items-start gap-2">
            <Check className="mt-[3px] size-4 shrink-0 text-ink-6" aria-hidden="true" />
            <span>{f}</span>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={onBuy}
        disabled={disabled}
        aria-busy={busy}
        className={`${recommended ? PRIMARY_PLAIN_SM : SECONDARY_SM} mt-5 inline-grid! w-full place-items-center`}
      >
        <span className="invisible col-start-1 row-start-1 flex items-center gap-2" aria-hidden="true">
          <Loader2 className="size-4" />
          Opening checkout…
        </span>
        <span className="invisible col-start-1 row-start-1" aria-hidden="true">
          {`Buy ${plan.pages} pages${monthly ? " a month" : ""}`}
        </span>
        <span className="col-start-1 row-start-1 inline-flex items-center justify-center gap-2">
          {busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          {busy ? "Opening checkout…" : `Buy ${plan.pages} pages${monthly ? " a month" : ""}`}
        </span>
      </button>
    </li>
  );
}

export function CreditPacks({
  documentId,
  recommend,
  oneTimeOnly = false,
  returnTo,
}: {
  documentId?: string;
  recommend?: PlanCode;
  oneTimeOnly?: boolean;
  /** Where to land after paying when the purchase isn't for one document. */
  returnTo?: "credits";
}) {
  const router = useRouter();
  const [loading, setLoading] = useState<PlanCode | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function buy(code: PlanCode) {
    setError(null);
    setLoading(code);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ planCode: code, documentId, returnTo }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        checkoutUrl?: string;
        redirectUrl?: string;
        signInUrl?: string;
        devGranted?: boolean;
        error?: string;
      };
      if (res.status === 401 && data.signInUrl) {
        router.push(data.signInUrl);
        return;
      }
      if (!res.ok) throw new Error(data.error || "Checkout didn't open. Try again.");
      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }
      if (data.devGranted && data.redirectUrl) {
        router.push(data.redirectUrl);
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout didn't open. Try again.");
    } finally {
      setLoading(null);
    }
  }

  const plans = oneTimeOnly ? PLAN_LIST.filter((p) => p.billing === "one_time") : PLAN_LIST;

  return (
    <div className="flex flex-col gap-3">
      {error && (
        <p role="alert" className="px-1 text-[14px] text-bad">
          {error}
        </p>
      )}
      <ul className={`grid gap-1.5 ${plans.length > 2 ? "sm:grid-cols-2 xl:grid-cols-4" : "sm:grid-cols-2"}`}>
        {plans.map((plan) => (
          <Pack
            key={plan.code}
            plan={plan}
            recommended={plan.code === recommend}
            busy={loading === plan.code}
            disabled={loading !== null}
            onBuy={() => void buy(plan.code)}
          />
        ))}
      </ul>
      <p className="px-1 text-[13.5px] text-ink-6">
        One page of a PDF uses one page. If we can&apos;t fix a document, its pages come back to you.
      </p>
    </div>
  );
}
