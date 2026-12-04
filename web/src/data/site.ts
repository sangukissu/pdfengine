export const SITE_NAME =
  process.env.NEXT_PUBLIC_BRAND_NAME?.trim() || "A11yPDF";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000"
).replace(/\/+$/, "");

export const SUPPORT_EMAIL =
  process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || "support@a11ypdf.app";

export const SITE_TAGLINE =
  "Zero-Error PDF/UA-1 & WCAG 2.1 AA Accessibility Checker and Fixer";

export const SITE_DESCRIPTION =
  "Audit any PDF free with veraPDF (ISO 14289-1) and convert scanned or failing PDFs into 0-error PDF/UA-1 tagged PDFs and WCAG 2.1 AA HTML for Canvas LMS, WordPress, and ADA Title II compliance.";

export function absoluteUrl(path: string): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_URL}${clean}`;
}

/** US DOJ ADA Title II Phase 1 Deadline (50,000+ public entities, extended April 2026) */
export const ADA_DEADLINE_ISO = "2027-04-26T00:00:00Z";

export function getDaysUntilAdaDeadline(now: Date = new Date()): number {
  const diff = new Date(ADA_DEADLINE_ISO).getTime() - now.getTime();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}
