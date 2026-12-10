/**
 * Upgrades plain HTTP requests on public hosts to HTTPS at the Cloudflare Worker edge.
 *
 * Without an edge redirect, browsers that don't auto-upgrade typed domains (such as iOS
 * Chrome/Safari before HSTS is cached) stay on `http://` — where `Strict-Transport-Security`
 * is ignored by browsers and Better Auth rejects `Origin: http://...` with 403 INVALID_ORIGIN.
 */

export function isLocalHostname(hostname: string): boolean {
  const clean = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (
    clean === "localhost" ||
    clean.endsWith(".localhost") ||
    clean === "::1" ||
    clean === "0.0.0.0" ||
    /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(clean)
  ) {
    return true;
  }
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(clean)) return true;
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(clean)) return true;
  const match172 = /^172\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/.exec(clean);
  if (match172) {
    const second = Number(match172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

export function redirectHttpToHttps(request: Request): Response | null {
  const url = new URL(request.url);
  if (url.protocol !== "http:" || isLocalHostname(url.hostname)) {
    return null;
  }
  url.protocol = "https:";
  const status = request.method === "GET" || request.method === "HEAD" ? 301 : 308;
  return Response.redirect(url.toString(), status);
}
