export const SITE_NAME =
  process.env.NEXT_PUBLIC_BRAND_NAME?.trim() || "A11yPDF";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000"
).replace(/\/+$/, "");

export const SUPPORT_EMAIL =
  process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || "support@a11ypdf.app";

export const SITE_TAGLINE =
  "PDF remediation you can prove";

export const SITE_DESCRIPTION =
  "Every PDF rebuilt to pass PDF/UA, every word and number counted against your original, and a certificate for your records. $0.50 a page.";

/**
 * Where every "Get started" goes. /fix asks a signed-out visitor to sign in and brings them back,
 * so one link serves both.
 */
export const GET_STARTED_HREF = "/fix";

export function absoluteUrl(path: string): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_URL}${clean}`;
}
