import { SiteHeaderClient } from "./site-header-client";

/**
 * Pure static marketing header — intentionally avoids auth session lookups,
 * request headers, or database reads so all 81 public marketing & SEO routes
 * pre-render as static HTML served from Cloudflare's edge asset cache.
 *
 * Clicking "Sign in" redirects already-authenticated users straight to `/dashboard`,
 * and "Get started" routes straight to `/fix`.
 */
export function SiteHeader() {
  return <SiteHeaderClient signedIn={false} credits={null} />;
}
