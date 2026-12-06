export const SITE_NAME =
  process.env.NEXT_PUBLIC_BRAND_NAME?.trim() || "A11yPDF";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000"
).replace(/\/+$/, "");

export const SUPPORT_EMAIL =
  process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || "support@a11ypdf.app";

export const SITE_TAGLINE =
  "Accessible PDFs and web pages, ready to review";

export const SITE_DESCRIPTION =
  "Rebuild scanned and untagged PDFs into PDF/UA-1 documents and WCAG 2.1 AA web pages, with side-by-side Studio review before you publish. $0.50 a page.";

/**
 * Where every "Get started" goes. /fix asks a signed-out visitor to sign in and brings them back,
 * so one link serves both.
 */
export const GET_STARTED_HREF = "/fix";

export function absoluteUrl(path: string): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_URL}${clean}`;
}
