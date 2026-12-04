"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2 } from "lucide-react";
import { PLAN_LIST, type PlanCode, type PricingPlan } from "@/data/plans";
import { PLATE, PRIMARY_PLAIN_SM, RAISED, SECONDARY_SM } from "@/components/app/ui";

function PlanCard({
  plan,
  busy,
  disabled,
  onBuy,
}: {
  plan: PricingPlan;
  busy: boolean;
  disabled: boolean;
  onBuy: () => void;
}) {
  const monthly = plan.billing === "monthly";
  const featured = Boolean(plan.badge);
  const idleLabel = `Buy ${plan.pages} pages${monthly ? " / mo" : ""}`;

  return (
    <li className={`${RAISED} flex flex-col p-5 sm:p-6`}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="whitespace-nowrap text-[15.5px] font-medium tracking-[-0.015em] text-ink">{plan.name}</h3>
        <span className="shrink-0 whitespace-nowrap rounded-full bg-surface-2 px-2 py-0.5 text-[11.5px] font-medium text-ink-5">
          {plan.badge ? "Popular" : monthly ? "Monthly" : "One-time"}
        </span>
      </div>

      <div className="mt-4 flex items-baseline gap-1.5">
        <span className="text-[38px] font-medium leading-none tracking-[-0.045em] text-ink tabular-nums">
          ${plan.priceUsd}
        </span>
        <span className="text-[13.5px] text-ink-6">{monthly ? "/ month" : "one-time"}</span>
      </div>

      <p className="mt-1.5 text-[14px] text-ink-5">
        {plan.pages} pages{monthly ? " a month" : ""} · {plan.perPage.replace(" / page", " a page")}
      </p>
      <p className="mt-3 text-[14px] leading-[1.55] text-ink-5">{plan.tagline}</p>

      <div className="my-5 h-px bg-edge/[0.07]" aria-hidden="true" />

      <ul className="flex flex-1 flex-col gap-2.5 text-[14px] leading-[1.5] text-ink-3">
        {plan.features.map((feat) => (
          <li key={feat} className="flex items-start gap-2.5">
            <Check className="mt-[3px] size-4 shrink-0 text-ink-6" aria-hidden="true" />
            <span>{feat}</span>
          </li>
        ))}
      </ul>

      <button
        type="button"
        disabled={disabled}
        aria-busy={busy}
        onClick={onBuy}
        className={`${featured ? PRIMARY_PLAIN_SM : SECONDARY_SM} mt-6 inline-grid! h-10! w-full place-items-center`}
      >
        <span className="invisible col-start-1 row-start-1 flex items-center gap-2" aria-hidden="true">
          <Loader2 className="size-4" />
          Opening checkout…
        </span>
        <span className="invisible col-start-1 row-start-1" aria-hidden="true">
          {idleLabel}
        </span>
        <span className="col-start-1 row-start-1 inline-flex items-center justify-center gap-2">
          {busy ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Opening checkout…
            </>
          ) : (
            idleLabel
          )}
        </span>
      </button>
    </li>
  );
}

export function PricingGrid({
  documentId,
  compact = false,
}: {
  documentId?: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const busyRef = useRef(false);
  const [loadingPlan, setLoadingPlan] = useState<PlanCode | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function startCheckout(planCode: PlanCode) {
    if (busyRef.current) return;
    busyRef.current = true;
    setError(null);
    setLoadingPlan(planCode);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ planCode, documentId }),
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
      if (!res.ok) {
        throw new Error(data.error || "Checkout didn't open. Try again.");
      }
      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }
      if (data.devGranted && data.redirectUrl) {
        router.push(data.redirectUrl);
        router.refresh();
        return;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout didn't open. Try again.");
    } finally {
      busyRef.current = false;
      setLoadingPlan(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {error && (
        <p role="alert" className="px-1 text-[14px] text-bad">
          {error}
        </p>
      )}

      <div className={`${PLATE} p-1.5 sm:p-2`}>
        <ul className={`grid gap-1.5 sm:gap-2 ${compact ? "md:grid-cols-2" : "md:grid-cols-2 lg:grid-cols-4"}`}>
          {PLAN_LIST.map((plan) => (
            <PlanCard
              key={plan.code}
              plan={plan}
              busy={loadingPlan === plan.code}
              disabled={loadingPlan !== null}
              onBuy={() => void startCheckout(plan.code)}
            />
          ))}
        </ul>
      </div>

      <p className="px-1 text-center text-[13.5px] leading-[1.55] text-ink-6">
        One page of a PDF uses one page. If a document can&apos;t be fixed, your pages return automatically.
      </p>
    </div>
  );
}
