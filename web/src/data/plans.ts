/**
 * What pages cost:
 *  - Free trial: 1 complete document conversion (up to 5 pages) per signed-in account.
 *  - Four one-time page packs that never expire, all under the $1,000 P-card single-transaction cap.
 *  - One monthly Agency / Team plan ($49/month for 200 pages/month with rollover, cancel anytime).
 * Strictly 1 page = 1 credit, scanned or not. Pages return automatically if a document can't be fixed.
 */

export const FREE_TRIAL_PAGES = 5;

/** Legacy per-page constants kept ONLY for in-flight Dodo webhook compatibility. */
export const PAGE_PRODUCT_ENV = "DODO_PRODUCT_PAGE";
export const PER_PAGE_CODE = "page";
/** @deprecated Pay-per-doc checkout retired in favor of 1 free doc (<=5p) + packs. */
export const PAGE_PRICE_USD = 0.5;
export const LEGACY_PACK_6000_ENV = "DODO_PRODUCT_PACK_6000";
export const LEGACY_PACK_6000_CODE = "pages_6000";

export type PackCode = "pages_60" | "pages_300" | "pages_1500" | "pages_5000";
export type SubscriptionCode = "agency_monthly";

export interface PagePack {
  code: PackCode;
  name: string;
  pages: number;
  priceUsd: number;
  /** Shown as "$0.40/page". */
  perPageUsd: number;
  /** Who it's for, one short line. */
  audience: string;
  dodoEnvKey: string;
}

export interface SubscriptionPlan {
  code: SubscriptionCode;
  name: string;
  pagesPerMonth: number;
  priceUsd: number;
  perPageUsd: number;
  audience: string;
  dodoEnvKey: string;
}

export const PACKS: PagePack[] = [
  {
    code: "pages_60",
    name: "Starter",
    pages: 60,
    priceUsd: 24,
    perPageUsd: 0.4,
    audience: "One person, a few documents",
    dodoEnvKey: "DODO_PRODUCT_PACK_60",
  },
  {
    code: "pages_300",
    name: "Pro",
    pages: 300,
    priceUsd: 89,
    perPageUsd: 0.3,
    audience: "A course or a semester",
    dodoEnvKey: "DODO_PRODUCT_PACK_300",
  },
  {
    code: "pages_1500",
    name: "Office",
    pages: 1500,
    priceUsd: 349,
    perPageUsd: 0.23,
    audience: "An office or a consultant",
    dodoEnvKey: "DODO_PRODUCT_PACK_1500",
  },
  {
    code: "pages_5000",
    name: "Department",
    pages: 5000,
    priceUsd: 899,
    perPageUsd: 0.18,
    audience: "A department's year — fits under $1,000 P-card limits",
    dodoEnvKey: "DODO_PRODUCT_PACK_5000",
  },
];

export const AGENCY_SUBSCRIPTION: SubscriptionPlan = {
  code: "agency_monthly",
  name: "Agency / Team",
  pagesPerMonth: 200,
  priceUsd: 49,
  perPageUsd: 0.245,
  audience: "For web agencies and teams with ongoing client PDFs",
  dodoEnvKey: "DODO_PRODUCT_AGENCY_MONTHLY",
};

/** Entry packs for individual and small-office buyers; Department is for institutional volume. */
export const PERSONAL_PACKS = PACKS.slice(0, 3);
export const INSTITUTION_PACKS = PACKS.slice(3);

export function getPack(code: string | null | undefined): PagePack | null {
  if (!code) return null;
  return PACKS.find((p) => p.code === code) ?? null;
}

export function getSubscriptionPlan(code: string | null | undefined): SubscriptionPlan | null {
  if (code === AGENCY_SUBSCRIPTION.code) return AGENCY_SUBSCRIPTION;
  return null;
}

export function getPackByDodoProductId(productId: string | null | undefined): PagePack | null {
  if (!productId) return null;
  return PACKS.find((p) => process.env[p.dodoEnvKey]?.trim() === productId) ?? null;
}

export function isAgencySubscriptionProduct(productId: string | null | undefined): boolean {
  const configured = process.env[AGENCY_SUBSCRIPTION.dodoEnvKey]?.trim();
  return Boolean(productId && configured && productId === configured);
}

/** Backward-compatible matcher for the retired 6,000-page pack so in-flight webhooks still settle. */
export function isLegacyPack6000Product(productId: string | null | undefined): boolean {
  const configured = process.env[LEGACY_PACK_6000_ENV]?.trim();
  return Boolean(productId && configured && productId === configured);
}

/** Backward-compatible matcher for retired single-page checkouts so in-flight webhooks still settle. */
export function isPageProduct(productId: string | null | undefined): boolean {
  const configured = process.env[PAGE_PRODUCT_ENV]?.trim();
  return Boolean(productId && configured && productId === configured);
}

/** Smallest one-time pack that covers the shortfall for a document, defaulting to Starter. */
export function recommendedPackForPages(neededPages: number, balance: number): PagePack {
  const short = Math.max(0, neededPages - Math.max(0, balance));
  return PACKS.find((p) => p.pages >= short) ?? PACKS[PACKS.length - 1]!;
}

/** "$24", "$0.40", "$0.245", "$899". */
export function formatUsd(amount: number): string {
  const whole = Number.isInteger(amount);
  const subCent = !whole && Math.round(amount * 100) !== amount * 100;
  return `$${amount.toLocaleString("en-US", {
    minimumFractionDigits: whole ? 0 : subCent ? 3 : 2,
    maximumFractionDigits: subCent ? 3 : 2,
  })}`;
}

/** A label for a ledger row's plan code. */
export function purchaseLabel(planCode: string | null | undefined, pages: number): string {
  const pack = getPack(planCode);
  if (pack) return `${pack.name} (${pack.pages.toLocaleString("en-US")}-page pack)`;
  if (planCode === AGENCY_SUBSCRIPTION.code) {
    return `${AGENCY_SUBSCRIPTION.name} (${pages.toLocaleString("en-US")} pages/mo)`;
  }
  if (planCode === LEGACY_PACK_6000_CODE) return "6,000-page pack";
  if (planCode === PER_PAGE_CODE) return `${pages} ${pages === 1 ? "page" : "pages"}`;
  return "Pages";
}
