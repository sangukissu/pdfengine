export const SITE_NAME =
  process.env.NEXT_PUBLIC_BRAND_NAME?.trim() || "A11yPDF";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000"
).replace(/\/+$/, "");

export const SUPPORT_EMAIL =
  process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || "support@a11ypdf.app";

export const SITE_TAGLINE =
  "Check and fix inaccessible PDFs in minutes";

export const SITE_DESCRIPTION =
  "Check any PDF free with no account, review headings, tables, math and images in your browser, and download an accessible PDF, clean web page and compliance certificate.";

export function absoluteUrl(path: string): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_URL}${clean}`;
}

/** US DOJ ADA Title II Phase 1 Deadline (50,000+ public entities) */
export const ADA_DEADLINE_ISO = "2027-04-26T00:00:00Z";

export function getDaysUntilAdaDeadline(now: Date = new Date()): number {
  const diff = new Date(ADA_DEADLINE_ISO).getTime() - now.getTime();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}
