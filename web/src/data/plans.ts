export type PlanCode = "starter" | "department" | "pro" | "agency";

export interface PricingPlan {
  code: PlanCode;
  name: string;
  billing: "one_time" | "monthly";
  priceUsd: number;
  pages: number;
  perPage: string;
  badge?: string;
  tagline: string;
  features: string[];
  dodoEnvKey: string;
}

export const PLANS: Record<PlanCode, PricingPlan> = {
  starter: {
    code: "starter",
    name: "Starter Pack",
    billing: "one_time",
    priceUsd: 19,
    pages: 50,
    perPage: "$0.38 / page",
    tagline: "For a few documents. No subscription.",
    features: [
      "50 pages that never expire",
      "An accessible PDF and web page for each document",
      "A certificate you can keep as proof",
      "Pages back if a document can't be fixed",
    ],
    dodoEnvKey: "DODO_PRODUCT_STARTER",
  },
  department: {
    code: "department",
    name: "Department Pack",
    billing: "one_time",
    priceUsd: 49,
    pages: 200,
    perPage: "$0.25 / page",
    badge: "Most Popular",
    tagline: "For a course, an office or a pile of scans.",
    features: [
      "200 pages that never expire",
      "Scanned pages read and fixed",
      "Tables, math and forms kept",
      "An accessible PDF, web page and certificate for each",
    ],
    dodoEnvKey: "DODO_PRODUCT_DEPARTMENT",
  },
  pro: {
    code: "pro",
    name: "Pro Monthly",
    billing: "monthly",
    priceUsd: 39,
    pages: 150,
    perPage: "$0.26 / page",
    tagline: "For people who fix documents every week.",
    features: [
      "150 pages every month",
      "Unused pages roll over",
      "Edit and rebuild as often as you like",
      "Cancel anytime",
    ],
    dodoEnvKey: "DODO_PRODUCT_PRO",
  },
  agency: {
    code: "agency",
    name: "Agency & Gov",
    billing: "monthly",
    priceUsd: 99,
    pages: 600,
    perPage: "$0.17 / page",
    tagline: "For agencies, school districts and large archives.",
    features: [
      "600 pages every month",
      "Up to 50 pages per document at a time",
      "Certificates to hand to your clients",
      "Priority email support",
    ],
    dodoEnvKey: "DODO_PRODUCT_AGENCY",
  },
};

export const PLAN_LIST: PricingPlan[] = [
  PLANS.starter,
  PLANS.department,
  PLANS.pro,
  PLANS.agency,
];

export function getPlan(code: string | null | undefined): PricingPlan | null {
  if (!code) return null;
  const key = code.toLowerCase() as PlanCode;
  return PLANS[key] ?? null;
}

export function getPlanByDodoProductId(productId: string | null | undefined): PricingPlan | null {
  if (!productId) return null;
  for (const plan of PLAN_LIST) {
    const configured = process.env[plan.dodoEnvKey]?.trim();
    if (configured && configured === productId) return plan;
  }
  return null;
}
