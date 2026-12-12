import { ImageResponse } from "next/og";
import { FREE_TRIAL_PAGES, PACKS } from "@/data/plans";
import { SITE_NAME } from "@/data/site";
import { ogImageUrl, type OgSection } from "@/lib/seo/metadata";
import { lookupOgCard } from "@/lib/seo/og-cards";
import { BRAND, NEUTRAL } from "@/lib/ui/brand";

/*
 * Dynamic 1200x630 share cards drawn on request strictly for allowlisted site routes (/og or /og?p=/guides/...),
 * cached at Cloudflare's edge via caches.default (24h TTL + 7d SWR). Unknown paths return 404 before touching
 * resvg/satori, eliminating arbitrary text spoofing and cache-busting CPU abuse.
 */

const LABEL: Record<OgSection, string> = {
  home: "PDF accessibility",
  guide: "Guide",
  error: "PDF accessibility error",
  research: "Research",
  examples: "Real files",
  compare: "Compare",
  tool: "Free tool",
  page: "PDF accessibility",
};

const cheapest = Math.min(...PACKS.map((p) => p.perPageUsd));
const OFFER = `First PDF free, up to ${FREE_TRIAL_PAGES} pages · then from $${cheapest.toFixed(2)} a page`;
const CACHE_CONTROL = "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800";

async function getCfContext() {
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    return await getCloudflareContext({ async: true });
  } catch {
    return null;
  }
}

/** A static file from public/: the Worker's ASSETS binding in production, the dev server otherwise. */
async function asset(path: string, origin: string): Promise<ArrayBuffer> {
  const url = new URL(path, origin);
  const cf = await getCfContext();
  const assets = (cf?.env as { ASSETS?: { fetch: (u: URL) => Promise<Response> } } | undefined)?.ASSETS;
  if (assets) {
    const res = await assets.fetch(url);
    if (res.ok) return res.arrayBuffer();
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`og asset ${path}: ${res.status}`);
  return res.arrayBuffer();
}

// Cache only resolved plain buffers/strings (never an in-flight I/O Promise) so
// concurrent cold-start requests on Cloudflare Workers never share an IoContext.
let cachedFiles: { regular: ArrayBuffer; bold: ArrayBuffer; logo: string } | null = null;
async function loadFiles(origin: string) {
  if (cachedFiles) return cachedFiles;
  const [regular, bold, logo] = await Promise.all([
    asset("/fonts/og/inrond-500.ttf", origin),
    asset("/fonts/og/inrond-600.ttf", origin),
    asset("/brand/logo-mark-256.png", origin),
  ]);
  cachedFiles = {
    regular,
    bold,
    logo: `data:image/png;base64,${Buffer.from(logo).toString("base64")}`,
  };
  return cachedFiles;
}

function fitTitle(raw: string): string {
  const t = raw.replace(/\s+/g, " ").trim();
  return t.length > 110 ? `${t.slice(0, 107).trimEnd()}…` : t;
}

function edgeCache(): Cache | null {
  try {
    return (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default ?? null;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const card = lookupOgCard(url.searchParams.get("p"));
  if (!card) {
    return new Response("Not found", {
      status: 404,
      headers: { "Cache-Control": "public, max-age=3600" },
    });
  }

  // Canonical cache key ignores any extra junk query params (?p=/&spam=123 -> same cached card).
  const cache = edgeCache();
  const cacheKey = new Request(new URL(ogImageUrl(card.path), url.origin).toString(), { method: "GET" });
  if (cache) {
    const hit = await cache.match(cacheKey);
    if (hit) return hit;
  }

  const title = fitTitle(card.title);
  const size = title.length <= 36 ? 72 : title.length <= 64 ? 58 : 50;
  const { regular, bold, logo } = await loadFiles(url.origin);

  const img = new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          padding: "56px 64px",
          background: "#ffffff",
          fontFamily: "Inrond",
          color: NEUTRAL.ink,
          position: "relative",
        }}
      >
        <img
          src={logo}
          width={330}
          height={330}
          alt=""
          style={{ position: "absolute", right: 64, top: 146 }}
        />

        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <img src={logo} width={52} height={52} alt="" />
          <div style={{ fontSize: 30, fontWeight: 600, letterSpacing: "-0.02em" }}>{SITE_NAME}</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center", maxWidth: 700 }}>
          <div
            style={{
              display: "flex",
              fontSize: 22,
              fontWeight: 600,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: BRAND[500],
            }}
          >
            {LABEL[card.section]}
          </div>
          <div
            style={{
              display: "flex",
              marginTop: 20,
              fontSize: size,
              fontWeight: 600,
              lineHeight: 1.05,
              letterSpacing: "-0.035em",
              wordBreak: "break-word",
            }}
          >
            {title}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            paddingTop: 24,
            borderTop: `1px solid ${NEUTRAL.line}`,
            fontSize: 21,
            fontWeight: 500,
            color: NEUTRAL.ink5,
            maxWidth: 1072,
          }}
        >
          <div style={{ display: "flex" }}>PDF/UA-1 · WCAG 2.1 AA</div>
          <div style={{ display: "flex", color: NEUTRAL.ink }}>{OFFER}</div>
        </div>

        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 10, background: BRAND[500] }} />
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: "Inrond", data: regular, weight: 500, style: "normal" },
        { name: "Inrond", data: bold, weight: 600, style: "normal" },
      ],
      headers: { "Cache-Control": CACHE_CONTROL },
    }
  );

  // Materialize bytes once so Cloudflare's edge cache stores a clean static PNG response.
  const png = await img.arrayBuffer();
  const response = new Response(png, {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": CACHE_CONTROL,
    },
  });

  if (cache) {
    const cf = await getCfContext();
    const putPromise = cache.put(cacheKey, response.clone()).catch(() => {});
    if (cf?.ctx?.waitUntil) {
      cf.ctx.waitUntil(putPromise);
    } else {
      await putPromise;
    }
  }

  return response;
}
