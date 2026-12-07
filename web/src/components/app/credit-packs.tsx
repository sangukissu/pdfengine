"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderIcon } from "@/components/icons";
import {
  MIN_PAGES_PER_PURCHASE,
  PACKS,
  formatUsd,
  pagesPriceUsd,
  pagesToBuy,
  type PackCode,
  type PagePack,
} from "@/data/plans";
import { ArrowChip, PRIMARY, PRIMARY_PLAIN_SM, RAISED, SECONDARY_SM } from "./ui";

export type CheckoutBody =
  | { pack: PackCode; documentId?: string; returnTo?: "credits" | "fix" }
  | { pages: number; documentId?: string; returnTo?: "credits" | "fix" };

/** Opens Dodo checkout for a pack or a number of pages; signs in first when needed. */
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
  const label = `Buy ${pack.pages.toLocaleString("en-US")} pages`;
  return (
    <li className={`${RAISED} flex flex-col p-5`}>
      <h3 className="text-[15.5px] font-medium text-ink">{pack.pages.toLocaleString("en-US")} pages</h3>
      <p className="mt-3 flex items-baseline gap-1.5">
        <span className="text-[30px] font-medium tracking-[-0.04em] text-ink tabular-nums">{formatUsd(pack.priceUsd)}</span>
        <span className="text-[14px] text-ink-6">{formatUsd(pack.perPageUsd)} a page</span>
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

/** Page packs that never expire. Pass `packs` to show a subset. */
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
      <ul className={`grid gap-1.5 sm:grid-cols-2 ${packs.length >= 5 ? "lg:grid-cols-5" : packs.length === 3 ? "lg:grid-cols-3" : ""}`}>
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

/** Pay for exactly the pages one document still needs ($0.50 a page, at least 6). */
export function BuyPagesButton({
  neededPages,
  balance,
  documentId,
}: {
  neededPages: number;
  balance: number;
  documentId: string;
}) {
  const { buy, loading, error } = useCheckout();
  const pages = Math.max(MIN_PAGES_PER_PURCHASE, pagesToBuy(neededPages, balance));
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={() => void buy("pages", { pages, documentId })}
        disabled={loading !== null}
        className={`${PRIMARY} w-full justify-between!`}
      >
        {loading ? "Opening checkout…" : `Pay ${formatUsd(pagesPriceUsd(pages))} and fix it`}
        {loading ? (
          <span className="grid size-[33px] place-items-center">
            <LoaderIcon size={16} className="size-4 animate-spin" />
          </span>
        ) : (
          <ArrowChip />
        )}
      </button>
      {error && (
        <p role="alert" className="text-[13px] text-bad">
          {error}
        </p>
      )}
    </div>
  );
}
