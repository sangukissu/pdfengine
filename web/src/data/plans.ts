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
    tagline: "Zero subscription. Ideal for faculty fixing syllabi & scanned readings.",
    features: [
      "50 remediated pages (credits never expire)",
      "veraPDF 0-Error PDF/UA-1 verified download",
      "WCAG 2.1 AA HTML + Canvas LMS paste snippet",
      "Split-Screen Visual Review Studio",
      "Downloadable PDF/UA Compliance Certificate",
      "Automatic credit refund if veraPDF fails",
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
    tagline: "Built for university P-cards, libraries, and municipal PDF backlogs.",
    features: [
      "200 remediated pages (credits never expire)",
      "Full OCR for scanned PDFs + real figure cropping",
      "STEM LaTeX math + spoken screen-reader alt-text",
      "veraPDF 0-Error PDF/UA-1 + Canvas Ally 8/8 checks",
      "WCAG 2.1 AA HTML + WordPress/Canvas export",
      "Audit-ready Compliance Certificates (SHA-256)",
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
    tagline: "For instructional designers & municipal clerks with weekly uploads.",
    features: [
      "150 remediated pages added every month",
      "Unlimited re-compiles inside Review Studio",
      "Full ZIP export (PDF/UA + HTML + Canvas + Cert)",
      "Unused credits roll over — cancel anytime",
      "Automatic zero-error credit protection",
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
    tagline: "For web agencies, school districts, and teams clearing large archives.",
    features: [
      "600 remediated pages added every month",
      "Up to 50 pages per PDF with parallel Vision OCR",
      "Client-ready veraPDF Compliance Certificates",
      "10x–40x cheaper than $5–$25/page manual vendors",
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
