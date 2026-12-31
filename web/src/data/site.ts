export const SITE_NAME =
  process.env.NEXT_PUBLIC_BRAND_NAME?.trim() || "PDFtoUA";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://pdftoua.com"
).replace(/\/+$/, "");

export const SUPPORT_EMAIL =
  process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || "support@pdftoua.com";

export const SITE_TAGLINE =
  "PDF Remediation Software for Accessible PDFs and HTML";

export const SITE_DESCRIPTION =
  "Check PDFs for accessibility free in your browser. Rebuild scanned or untagged files as tagged PDF/UA-1 and accessible HTML, then review them side by side.";

/**
 * Where every "Get started" goes. /fix asks a signed-out visitor to sign in and brings them back,
 * so one link serves both.
 */
export const GET_STARTED_HREF = "/fix";

export function absoluteUrl(path: string): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_URL}${clean}`;
}
