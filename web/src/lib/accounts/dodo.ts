import { PLANS, type PlanCode } from "../../data/plans";

export const dodoMode = () => (process.env.DODO_PAYMENTS_MODE === "live" ? "live" : "test");

const baseUrl = () =>
  dodoMode() === "live" ? "https://live.dodopayments.com" : "https://test.dodopayments.com";

export function dodoConfigured(): boolean {
  return Boolean(process.env.DODO_PAYMENTS_API_KEY && process.env.DODO_PAYMENTS_WEBHOOK_SECRET);
}

export function dodoProductIdForPlan(planCode: PlanCode): string {
  return process.env[PLANS[planCode].dodoEnvKey]?.trim() || "";
}

async function dodoCall<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${baseUrl()}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${process.env.DODO_PAYMENTS_API_KEY}`,
      "Content-Type": "application/json",
      ...init.headers,
    },
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Dodo ${init.method ?? "GET"} ${path} failed (${res.status}): ${detail.slice(0, 300)}`);
  }
  return (await res.json()) as T;
}

export async function createDodoCheckout(input: {
  planCode: PlanCode;
  email?: string;
  name?: string;
  userId?: string;
  documentId?: string;
  returnUrl: string;
  cancelUrl: string;
}): Promise<{ session_id: string; checkout_url: string | null }> {
  const productId = dodoProductIdForPlan(input.planCode);
  if (!productId) {
    throw new Error(`Dodo product ID missing for plan "${input.planCode}" (${PLANS[input.planCode].dodoEnvKey})`);
  }

  return dodoCall("/checkouts", {
    method: "POST",
    body: JSON.stringify({
      product_cart: [{ product_id: productId, quantity: 1 }],
      ...(input.email ? { customer: { email: input.email, ...(input.name ? { name: input.name } : {}) } } : {}),
      return_url: input.returnUrl,
      cancel_url: input.cancelUrl,
      metadata: {
        plan_code: input.planCode,
        pages: String(PLANS[input.planCode].pages),
        ...(input.userId ? { user_id: input.userId } : {}),
        ...(input.documentId ? { document_id: input.documentId } : {}),
      },
    }),
  });
}

export function isDodoCheckoutUrl(url: string): boolean {
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === "https:" && (hostname === "dodopayments.com" || hostname.endsWith(".dodopayments.com"));
  } catch {
    return false;
  }
}

const TOLERANCE_SECONDS = 5 * 60;

function fromBase64(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/**
 * Standard Webhooks HMAC-SHA256 verification using WebCrypto (works on Cloudflare Workers & Node).
 */
export async function verifyDodoWebhook(
  rawBody: string,
  headers: Headers,
  overrideSecret?: string
): Promise<boolean> {
  const id = headers.get("webhook-id");
  const timestamp = headers.get("webhook-timestamp");
  const signatures = headers.get("webhook-signature");
  const secret = overrideSecret ?? process.env.DODO_PAYMENTS_WEBHOOK_SECRET;
  if (!id || !timestamp || !signatures || !secret) return false;

  const sent = Number(timestamp);
  if (!Number.isFinite(sent) || Math.abs(Date.now() / 1000 - sent) > TOLERANCE_SECONDS) return false;

  let keyBytes: Uint8Array<ArrayBuffer>;
  try {
    keyBytes = fromBase64(secret.startsWith("whsec_") ? secret.slice(6) : secret);
  } catch {
    return false;
  }

  const key = await crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"]
  );
  const content = new TextEncoder().encode(`${id}.${timestamp}.${rawBody}`);

  for (const entry of signatures.split(" ")) {
    const [version, signature] = entry.split(",");
    if (version !== "v1" || !signature) continue;
    let sigBytes: Uint8Array<ArrayBuffer>;
    try {
      sigBytes = fromBase64(signature);
    } catch {
      continue;
    }
    if (await crypto.subtle.verify("HMAC", key, sigBytes, content)) return true;
  }
  return false;
}
