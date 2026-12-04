/**
 * What pages cost. Two ways to pay, no subscriptions:
 *  - per document: $0.50 a page, at least 6 pages ($3) a purchase, bought as a quantity of the
 *    "1 page" Dodo product. Pages left over stay in the account.
 *  - page packs that never expire, for repeat buyers and institutions. The largest fits a $5,000
 *    purchasing card.
 * Every page costs the same, scanned or not. Pages come back if a document can't be fixed.
 */

export const PAGE_PRICE_USD = 0.5;
/** The smallest per-document purchase: covers Dodo's fixed fee. */
export const MIN_PAGES_PER_PURCHASE = 6;
/** The largest per-document purchase. Bigger needs go through a pack. */
export const MAX_PAGES_PER_PURCHASE = 1000;
/** Dodo product id of the "1 page" product, bought with a quantity. */
export const PAGE_PRODUCT_ENV = "DODO_PRODUCT_PAGE";
/** Ledger plan code for pages bought one by one. */
export const PER_PAGE_CODE = "page";

export type PackCode = "pages_60" | "pages_300" | "pages_1500" | "pages_6000" | "pages_30000";

export interface PagePack {
  code: PackCode;
  pages: number;
  priceUsd: number;
  /** Shown as "$0.40 a page". */
  perPageUsd: number;
  /** Who it's for, one short line. */
  audience: string;
  dodoEnvKey: string;
}

export const PACKS: PagePack[] = [
  {
    code: "pages_60",
    pages: 60,
    priceUsd: 24,
    perPageUsd: 0.4,
    audience: "One person, a few documents",
    dodoEnvKey: "DODO_PRODUCT_PACK_60",
  },
  {
    code: "pages_300",
    pages: 300,
    priceUsd: 89,
    perPageUsd: 0.3,
    audience: "A course or a semester",
    dodoEnvKey: "DODO_PRODUCT_PACK_300",
  },
  {
    code: "pages_1500",
    pages: 1500,
    priceUsd: 349,
    perPageUsd: 0.23,
    audience: "An office or a consultant",
    dodoEnvKey: "DODO_PRODUCT_PACK_1500",
  },
  {
    code: "pages_6000",
    pages: 6000,
    priceUsd: 1200,
    perPageUsd: 0.2,
    audience: "A department's year",
    dodoEnvKey: "DODO_PRODUCT_PACK_6000",
  },
  {
    code: "pages_30000",
    pages: 30000,
    priceUsd: 4800,
    perPageUsd: 0.16,
    audience: "A whole college or city",
    dodoEnvKey: "DODO_PRODUCT_PACK_30000",
  },
];

/** Packs a person buys for themselves; the two largest are for institutions. */
export const PERSONAL_PACKS = PACKS.slice(0, 3);
export const INSTITUTION_PACKS = PACKS.slice(3);

export function getPack(code: string | null | undefined): PagePack | null {
  if (!code) return null;
  return PACKS.find((p) => p.code === code) ?? null;
}

export function getPackByDodoProductId(productId: string | null | undefined): PagePack | null {
  if (!productId) return null;
  return PACKS.find((p) => process.env[p.dodoEnvKey]?.trim() === productId) ?? null;
}

export function isPageProduct(productId: string | null | undefined): boolean {
  const configured = process.env[PAGE_PRODUCT_ENV]?.trim();
  return Boolean(productId && configured && productId === configured);
}

/** How many pages to buy so a document of `neededPages` can start, given the balance. */
export function pagesToBuy(neededPages: number, balance: number): number {
  const short = Math.max(0, neededPages - Math.max(0, balance));
  if (short === 0) return 0;
  return Math.min(MAX_PAGES_PER_PURCHASE, Math.max(MIN_PAGES_PER_PURCHASE, short));
}

export function pagesPriceUsd(pages: number): number {
  return Math.round(pages * PAGE_PRICE_USD * 100) / 100;
}

/** "$6", "$7.50", "$4,800". */
export function formatUsd(amount: number): string {
  const whole = Number.isInteger(amount);
  return `$${amount.toLocaleString("en-US", {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

/** A label for a ledger row's plan code. */
export function purchaseLabel(planCode: string | null | undefined, pages: number): string {
  const pack = getPack(planCode);
  if (pack) return `${pack.pages.toLocaleString("en-US")}-page pack`;
  if (planCode === PER_PAGE_CODE) return `${pages} ${pages === 1 ? "page" : "pages"}`;
  return "Pages";
}
