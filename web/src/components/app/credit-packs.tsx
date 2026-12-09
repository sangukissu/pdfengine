"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRightIcon, CheckIcon, LoaderIcon } from "@/components/icons";
import {
  AGENCY_SUBSCRIPTION,
  PACKS,
  formatUsd,
  type PackCode,
  type PagePack,
  type SubscriptionCode,
} from "@/data/plans";
import { PRIMARY_PLAIN_SM, RAISED, SECONDARY_SM } from "./ui";

export type CheckoutBody =
  | { pack: PackCode; documentId?: string; returnTo?: "credits" | "fix" }
  | { subscription: SubscriptionCode; documentId?: string; returnTo?: "credits" | "fix" };

/** Opens Dodo checkout for a one-time pack or the Agency / Team monthly subscription. */
export function useCheckout() {
  const router = useRouter();
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function buy(key: string, body: CheckoutBody) {
    if (loading) return;
    setError(null);
    setLoading(key);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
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

  return { buy, loading, error };
}

function BusyLabel({ busy, label }: { busy: boolean; label: string }) {
  return (
    <>
      <span className="invisible col-start-1 row-start-1 flex items-center gap-2" aria-hidden="true">
        <LoaderIcon size={16} className="size-4" />
        Opening checkout…
      </span>
      <span className="invisible col-start-1 row-start-1" aria-hidden="true">
        {label}
      </span>
      <span className="col-start-1 row-start-1 inline-flex items-center justify-center gap-2">
        {busy && <LoaderIcon size={16} className="size-4 animate-spin" />}
        {busy ? "Opening checkout…" : label}
      </span>
    </>
  );
}

export function PackCard({
  pack,
  featured,
  busy,
  disabled,
  onBuy,
}: {
  pack: PagePack;
  featured: boolean;
  busy: boolean;
  disabled: boolean;
  onBuy: () => void;
}) {
  const label = `Buy ${pack.name} (${pack.pages.toLocaleString("en-US")}p)`;
  return (
    <li className={`${RAISED} flex flex-col p-5`}>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-[15.5px] font-medium text-ink">{pack.name}</h3>
        <span className="text-[13px] text-ink-6 tabular-nums">{pack.pages.toLocaleString("en-US")} pages</span>
      </div>
      <p className="mt-3 flex items-baseline gap-1.5">
        <span className="text-[30px] font-medium tracking-[-0.04em] text-ink tabular-nums">
          {formatUsd(pack.priceUsd)}
        </span>
        <span className="text-[14px] text-ink-6">{formatUsd(pack.perPageUsd)}/page</span>
      </p>
      <p className="mt-2 flex-1 text-[14px] leading-[1.5] text-ink-5">{pack.audience}</p>
      <button
        type="button"
        onClick={onBuy}
        disabled={disabled}
        aria-busy={busy}
        className={`${featured ? PRIMARY_PLAIN_SM : SECONDARY_SM} mt-5 inline-grid! w-full place-items-center`}
      >
        <BusyLabel busy={busy} label={label} />
      </button>
    </li>
  );
}

/** One-time page packs that never expire. Pass `packs` to show a subset. */
export function CreditPacks({
  documentId,
  returnTo,
  packs = PACKS,
  featured,
}: {
  documentId?: string;
  /** Where to land after paying when the purchase isn't for one document. */
  returnTo?: "credits";
  packs?: PagePack[];
  featured?: PackCode;
}) {
  const { buy, loading, error } = useCheckout();
  return (
    <div className="flex flex-col gap-3">
      {error && (
        <p role="alert" className="px-1 text-[14px] text-bad">
          {error}
        </p>
      )}
      <ul
        className={`grid gap-1.5 sm:grid-cols-2 ${packs.length >= 4 ? "lg:grid-cols-4" : packs.length === 3 ? "lg:grid-cols-3" : ""}`}
      >
        {packs.map((pack) => (
          <PackCard
            key={pack.code}
            pack={pack}
            featured={pack.code === featured}
            busy={loading === pack.code}
            disabled={loading !== null}
            onBuy={() => void buy(pack.code, { pack: pack.code, documentId, returnTo })}
          />
        ))}
      </ul>
    </div>
  );
}

/** Monthly Agency / Team subscription card ($49/month for 200 rolling pages/month). */
export function AgencySubscriptionCard({
  active,
  pastDue,
  hasCustomer,
  featured = false,
  returnTo = "credits",
}: {
  active: boolean;
  pastDue: boolean;
  hasCustomer: boolean;
  featured?: boolean;
  returnTo?: "credits" | "fix";
}) {
  const { buy, loading, error } = useCheckout();
  const busy = loading === AGENCY_SUBSCRIPTION.code;

  return (
    <div className={`${RAISED} flex flex-col justify-between gap-5 p-5 sm:flex-row sm:items-center sm:p-6`}>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-[16px] font-medium text-ink">{AGENCY_SUBSCRIPTION.name}</h3>
          <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-[12px] font-medium text-ink-4">
            {AGENCY_SUBSCRIPTION.pagesPerMonth} pages / month · rollover forever
          </span>
          {active && (
            <span className="inline-flex items-center gap-1 rounded-full bg-good/15 px-2.5 py-0.5 text-[12px] font-medium text-good">
              <CheckIcon size={12} className="size-3" />
              Active plan
            </span>
          )}
          {pastDue && (
            <span className="rounded-full bg-warn/15 px-2.5 py-0.5 text-[12px] font-medium text-warn">
              Payment attention needed
            </span>
          )}
        </div>
        <p className="mt-2 flex items-baseline gap-2">
          <span className="text-[30px] font-medium tracking-[-0.04em] text-ink tabular-nums">
            {formatUsd(AGENCY_SUBSCRIPTION.priceUsd)}
          </span>
          <span className="text-[14px] text-ink-6">
            / month ({formatUsd(AGENCY_SUBSCRIPTION.perPageUsd)}/page)
          </span>
        </p>
        <p className="mt-1.5 max-w-[54ch] text-[14px] leading-[1.55] text-ink-5">
          {AGENCY_SUBSCRIPTION.audience}. Unused monthly pages stay in your wallet even if you cancel, and you can top
          up with any one-time pack anytime.
        </p>
        {error && (
          <p role="alert" className="mt-2 text-[13.5px] text-bad">
            {error}
          </p>
        )}
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {active || pastDue ? (
          hasCustomer ? (
            <BillingPortalButton label="Manage or cancel plan" />
          ) : null
        ) : (
          <button
            type="button"
            onClick={() => void buy(AGENCY_SUBSCRIPTION.code, { subscription: AGENCY_SUBSCRIPTION.code, returnTo })}
            disabled={loading !== null}
            aria-busy={busy}
            className={`${featured ? PRIMARY_PLAIN_SM : SECONDARY_SM} inline-grid! place-items-center`}
          >
            <BusyLabel busy={busy} label="Start Agency plan ($49/mo)" />
          </button>
        )}
      </div>
    </div>
  );
}

/** Opens the hosted Dodo Customer Portal for receipts, card updates, and 1-click cancellation. */
export function BillingPortalButton({ label = "Receipts & billing portal" }: { label?: string }) {
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function openPortal() {
    if (opening) return;
    setError(null);
    setOpening(true);
    try {
      const res = await fetch("/api/billing/portal", { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as { portalUrl?: string; error?: string };
      if (!res.ok || !data.portalUrl) {
        throw new Error(data.error || "Couldn't open billing portal.");
      }
      window.location.href = data.portalUrl;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't open billing portal.");
    } finally {
      setOpening(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-1.5">
      <button type="button" onClick={() => void openPortal()} disabled={opening} className={SECONDARY_SM}>
        {opening ? <LoaderIcon size={15} className="size-3.5 animate-spin" /> : <ArrowUpRightIcon size={15} className="size-3.5" />}
        {opening ? "Opening portal…" : label}
      </button>
      {error && (
        <p role="alert" className="text-[12.5px] text-bad">
          {error}
        </p>
      )}
    </div>
  );
}
