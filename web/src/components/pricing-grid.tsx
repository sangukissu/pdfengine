"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, ShieldCheck } from "lucide-react";
import { PLAN_LIST, type PlanCode } from "@/data/plans";

export function PricingGrid({
  documentId,
  compact = false,
}: {
  documentId?: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const [loadingPlan, setLoadingPlan] = useState<PlanCode | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function startCheckout(planCode: PlanCode) {
    setError(null);
    setLoadingPlan(planCode);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ planCode, documentId }),
      });
      const data = (await res.json()) as {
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
        throw new Error(data.error || "Unable to start checkout.");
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
      setError(err instanceof Error ? err.message : "Checkout failed.");
    } finally {
      setLoadingPlan(null);
    }
  }

  return (
    <div>
      {error && (
        <div
          role="alert"
          className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
        >
          {error}
        </div>
      )}

      <div className={`grid gap-5 ${compact ? "md:grid-cols-2" : "md:grid-cols-2 lg:grid-cols-4"}`}>
        {PLAN_LIST.map((plan) => {
          const isPopular = Boolean(plan.badge);
          const isLoading = loadingPlan === plan.code;
          return (
            <div
              key={plan.code}
              className={`relative flex flex-col rounded-2xl border p-6 ${
                isPopular
                  ? "border-blue-700 bg-blue-50/30 shadow-md ring-1 ring-blue-700"
                  : "border-slate-200 bg-white shadow-sm"
              }`}
            >
              {plan.badge && (
                <span className="absolute -top-3 left-5 rounded-full bg-blue-700 px-3 py-0.5 text-xs font-semibold text-white">
                  {plan.badge}
                </span>
              )}

              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-lg font-bold text-slate-950">{plan.name}</h3>
                <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                  {plan.billing === "one_time" ? "One-Time" : "Monthly"}
                </span>
              </div>

              <div className="mt-4 flex items-baseline gap-1.5">
                <span className="text-4xl font-extrabold tracking-tight text-slate-950">
                  ${plan.priceUsd}
                </span>
                <span className="text-sm font-medium text-slate-600">
                  {plan.billing === "monthly" ? "/ month" : "one-time"}
                </span>
              </div>

              <p className="mt-1 text-sm font-semibold text-blue-800">
                {plan.pages} pages ({plan.perPage})
              </p>
              <p className="mt-2 text-sm text-slate-600">{plan.tagline}</p>

              <ul className="mt-5 flex-1 space-y-2.5 text-sm text-slate-700">
                {plan.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                disabled={loadingPlan !== null}
                onClick={() => startCheckout(plan.code)}
                className={`mt-6 flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
                  isPopular
                    ? "bg-blue-700 text-white hover:bg-blue-800"
                    : "bg-slate-900 text-white hover:bg-slate-800"
                } disabled:opacity-60`}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Opening checkout…
                  </>
                ) : (
                  <>Buy {plan.pages} Pages — ${plan.priceUsd}</>
                )}
              </button>
            </div>
          );
        })}
      </div>

      <p className="mt-5 flex items-center justify-center gap-2 text-center text-xs font-medium text-slate-600">
        <ShieldCheck className="h-4 w-4 text-emerald-700" aria-hidden="true" />
        Zero-Error Credit Protection: If any document fails our veraPDF ISO 14289-1 verification gate, your page credits are refunded automatically.
      </p>
    </div>
  );
}
