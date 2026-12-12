export const SITE_NAME =
  process.env.NEXT_PUBLIC_BRAND_NAME?.trim() || "PDFtoUA";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://pdftoua.com"
).replace(/\/+$/, "");

export const SUPPORT_EMAIL =
  process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || "support@pdftoua.com";

export const SITE_TAGLINE =
  "Replace broken PDFs with WCAG 2.1 AA web pages & PDF/UA-1";

export const SITE_DESCRIPTION =
  "Passes all 87 automated PDF/UA-1 checks + side-by-side Review Studio to verify reading order, tables, and alt text in 2 minutes. Rebuilt PDF/UA-1, WCAG 2.1 AA HTML, and Canvas snippets — first document (up to 5 pages) free.";

/**
 * Where every "Get started" goes. /fix asks a signed-out visitor to sign in and brings them back,
 * so one link serves both.
 */
export const GET_STARTED_HREF = "/fix";

export function absoluteUrl(path: string): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_URL}${clean}`;
}
