#!/usr/bin/env node
/**
 * Submits all URLs from https://pdftoua.com/sitemap.xml to IndexNow (Bing, ChatGPT Search,
 * Yandex, Seznam, Naver) immediately after deploy.
 *
 * Usage:
 *   node scripts/ping-indexnow.mjs
 *   INDEXNOW_KEY=<custom-key> SITE_URL=https://pdftoua.com node scripts/ping-indexnow.mjs
 */

const SITE_URL = (process.env.SITE_URL || "https://pdftoua.com").replace(/\/+$/, "");
const HOST = new URL(SITE_URL).host;
const INDEXNOW_KEY = (process.env.INDEXNOW_KEY || "4f8a2e9c7b1d6034e5a9f2c8d1b7e409").trim();
const KEY_LOCATION = `${SITE_URL}/${INDEXNOW_KEY}.txt`;

async function main() {
  const sitemapUrl = `${SITE_URL}/sitemap.xml`;
  console.log(`[indexnow] Fetching ${sitemapUrl}...`);
  const res = await fetch(sitemapUrl);
  if (!res.ok) {
    throw new Error(`Failed to fetch sitemap (${res.status}): ${sitemapUrl}`);
  }
  const xml = await res.text();
  const urlList = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g), (m) => m[1].trim()).filter(Boolean);
  if (urlList.length === 0) {
    throw new Error("No <loc> entries found in sitemap.xml");
  }

  console.log(`[indexnow] Submitting ${urlList.length} URLs for host ${HOST}...`);
  const submitRes = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({
      host: HOST,
      key: INDEXNOW_KEY,
      keyLocation: KEY_LOCATION,
      urlList,
    }),
  });

  const body = await submitRes.text().catch(() => "");
  if (!submitRes.ok) {
    throw new Error(`IndexNow rejected submission (${submitRes.status}): ${body.slice(0, 300)}`);
  }
  console.log(`[indexnow] Success (HTTP ${submitRes.status}) — ${urlList.length} URLs submitted.`);
}

main().catch((err) => {
  console.error("[indexnow] Error:", err instanceof Error ? err.message : err);
  process.exit(1);
});
