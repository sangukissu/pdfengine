/**
 * Short-lived HMAC-SHA256 signed URLs pointing to `/api/internal/r2` so the
 * browser (exact-key PUT) and PDF Engine Container (exact or doc-scoped prefix)
 * stream objects directly to/from Cloudflare R2 (`env.DOCS_BUCKET`) or local
 * `.data/r2/` without S3 keys or CORS setup.
 */
import crypto from "crypto";
import { SITE_URL } from "../../data/site";

export const MAX_PDF_UPLOAD_BYTES = 52_428_800; // 50 MiB

export const R2_SUBKEY_ALLOWLIST_RE =
  /^(source\.pdf|pages\/p\d{3}\.webp|figures\/[a-zA-Z0-9_-]+\.(png|webp|jpg)|ast\.json|preview\/p\d+\.html|outputs\/v\d+\/[a-zA-Z0-9._-]+)$/;

export const R2_PREFIX_RE = /^docs\/[a-zA-Z0-9_-]+\/$/;

const LEGACY_EXACT_KEY_RE = /^(sources|ast|outputs|figures)\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9._/-]+$/;
const DOC_EXACT_KEY_RE = /^docs\/([a-zA-Z0-9_-]+)\/(.+)$/;

export type ExactR2Op = "get" | "put";
export type PrefixR2Op = "get_prefix" | "put_prefix";
export type SignedR2Op = ExactR2Op | PrefixR2Op;

export interface ExactR2TokenPayload {
  v: 2;
  op: ExactR2Op;
  key: string;
  maxBytes: number;
  exp: number;
}

export interface PrefixR2TokenPayload {
  v: 2;
  op: PrefixR2Op;
  prefix: string;
  maxBytes: number;
  exp: number;
}

export type SignedR2TokenPayload = ExactR2TokenPayload | PrefixR2TokenPayload;

function readEnvString(env: Record<string, unknown> | undefined, key: string): string {
  const fromEnv = env && typeof env[key] === "string" ? (env[key] as string).trim() : "";
  if (fromEnv) return fromEnv;
  const fromProc = process.env[key]?.trim() || "";
  return fromProc;
}

export function isProductionRuntime(env?: Record<string, unknown>): boolean {
  const nodeEnv = readEnvString(env, "NODE_ENV");
  const environment = readEnvString(env, "ENVIRONMENT");
  return nodeEnv === "production" || environment === "production";
}

export function getR2SigningSecret(env?: Record<string, unknown>): string {
  const secret =
    readEnvString(env, "ENGINE_SHARED_SECRET") || readEnvString(env, "BETTER_AUTH_SECRET");
  if (secret) return secret;
  if (isProductionRuntime(env)) {
    throw new Error(
      "Fail-closed security error: ENGINE_SHARED_SECRET or BETTER_AUTH_SECRET must be set in production"
    );
  }
  return "a11ypdf-local-dev-r2-signing-secret";
}

export function hasUnsafeR2Path(value: string): boolean {
  if (!value) return true;
  if (value.includes("..") || value.includes("\\") || value.startsWith("/")) return true;
  if (value.includes("\0") || /[\x00-\x1f\x7f]/.test(value)) return true;
  return false;
}

export function isAllowedExactR2Key(key: string): boolean {
  if (hasUnsafeR2Path(key)) return false;
  const docMatch = DOC_EXACT_KEY_RE.exec(key);
  if (docMatch) {
    return R2_SUBKEY_ALLOWLIST_RE.test(docMatch[2]);
  }
  return LEGACY_EXACT_KEY_RE.test(key);
}

export function isAllowedSubkey(subkey: string): boolean {
  if (hasUnsafeR2Path(subkey)) return false;
  return R2_SUBKEY_ALLOWLIST_RE.test(subkey);
}

/**
 * ISO 32000-1 Section 7.5.2 / Appendix H: `%PDF-` magic header may appear
 * anywhere within the first 1,024 bytes of a valid PDF file.
 */
export function hasPdfMagicWithin(bytes: Uint8Array, maxBytes = 1024): boolean {
  const limit = Math.min(bytes.byteLength, maxBytes);
  if (limit < 5) return false;
  for (let i = 0; i <= limit - 5; i++) {
    if (
      bytes[i] === 0x25 && // %
      bytes[i + 1] === 0x50 && // P
      bytes[i + 2] === 0x44 && // D
      bytes[i + 3] === 0x46 && // F
      bytes[i + 4] === 0x2d // -
    ) {
      return true;
    }
  }
  return false;
}

function hmacSign(message: string, env?: Record<string, unknown>): string {
  return crypto
    .createHmac("sha256", getR2SigningSecret(env))
    .update(message)
    .digest("base64url");
}

function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

export function mintSignedR2Token(
  input:
    | { op: ExactR2Op; key: string; maxBytes?: number; exp: number }
    | { op: PrefixR2Op; prefix: string; maxBytes?: number; exp: number },
  env?: Record<string, unknown>
): string {
  const exp = Math.floor(input.exp);
  if (!Number.isFinite(exp) || exp <= 0) {
    throw new Error("Invalid token expiration");
  }
  const maxBytes = input.maxBytes ?? MAX_PDF_UPLOAD_BYTES;
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) {
    throw new Error("Invalid maxBytes for R2 token");
  }

  let payload: SignedR2TokenPayload;
  if (input.op === "get" || input.op === "put") {
    if (!isAllowedExactR2Key(input.key)) {
      throw new Error(`Invalid R2 key: ${input.key}`);
    }
    payload = { v: 2, op: input.op, key: input.key, maxBytes, exp };
  } else if (input.op === "get_prefix" || input.op === "put_prefix") {
    if (hasUnsafeR2Path(input.prefix) || !R2_PREFIX_RE.test(input.prefix)) {
      throw new Error(`Invalid R2 prefix (must be docs/<docId>/): ${input.prefix}`);
    }
    payload = { v: 2, op: input.op, prefix: input.prefix, maxBytes, exp };
  } else {
    throw new Error("Unsupported R2 token op");
  }

  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = hmacSign(payloadB64, env);
  return `${payloadB64}.${sig}`;
}

export function verifySignedR2Token(
  token: string | null | undefined,
  requiredMethod?: "get" | "put",
  env?: Record<string, unknown>
): SignedR2TokenPayload | null {
  // Always validate secret first so production fails closed even on malformed tokens
  const secret = getR2SigningSecret(env);
  if (!token || typeof token !== "string") return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;
  if (!payloadB64 || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(payloadB64)
    .digest("base64url");
  if (!timingSafeEqualStr(expectedSig, sig)) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== "object") return null;
  const rec = parsed as Record<string, unknown>;
  if (rec.v !== 2) return null;

  const exp = Number(rec.exp);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return null;

  const maxBytes = Number(rec.maxBytes);
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) return null;

  const op = rec.op;
  if (op === "get" || op === "put") {
    if (requiredMethod && op !== requiredMethod) return null;
    if (typeof rec.key !== "string" || !isAllowedExactR2Key(rec.key)) return null;
    return { v: 2, op, key: rec.key, maxBytes, exp };
  }

  if (op === "get_prefix" || op === "put_prefix") {
    if (requiredMethod === "get" && op !== "get_prefix") return null;
    if (requiredMethod === "put" && op !== "put_prefix") return null;
    if (
      typeof rec.prefix !== "string" ||
      hasUnsafeR2Path(rec.prefix) ||
      !R2_PREFIX_RE.test(rec.prefix)
    ) {
      return null;
    }
    return { v: 2, op, prefix: rec.prefix, maxBytes, exp };
  }

  return null;
}

export function buildSignedInternalR2Url(
  origin: string | null,
  key: string,
  op: ExactR2Op,
  ttlSeconds = 900,
  maxBytes = MAX_PDF_UPLOAD_BYTES,
  env?: Record<string, unknown>
): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const token = mintSignedR2Token({ op, key, maxBytes, exp }, env);
  const base = (origin || SITE_URL).replace(/\/+$/, "");
  return `${base}/api/internal/r2?token=${encodeURIComponent(token)}`;
}

/**
 * Server-only prefix-scoped URL (NEVER send to browsers!).
 * Engine appends `&subkey=<relativePath>` (e.g. `&subkey=pages/p001.webp`).
 */
export function buildSignedPrefixR2Url(
  origin: string | null,
  docId: string,
  op: PrefixR2Op,
  ttlSeconds = 1200,
  maxBytes = MAX_PDF_UPLOAD_BYTES,
  env?: Record<string, unknown>
): string {
  if (!/^[a-zA-Z0-9_-]+$/.test(docId)) {
    throw new Error("Invalid documentId for prefix R2 URL");
  }
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const prefix = `docs/${docId}/`;
  const token = mintSignedR2Token({ op, prefix, maxBytes, exp }, env);
  const base = (origin || SITE_URL).replace(/\/+$/, "");
  return `${base}/api/internal/r2?token=${encodeURIComponent(token)}`;
}

// =============================================================================
// Legacy V1 HMAC helpers (kept for backward compatibility & existing tests)
// =============================================================================

export function signR2Token(
  key: string,
  op: ExactR2Op,
  expUnix: number,
  env?: Record<string, unknown>
): string {
  return hmacSign(`${op}:${key}:${expUnix}`, env);
}

export function verifyR2Token(
  key: string,
  op: ExactR2Op,
  expStr: string | null,
  sig: string | null,
  env?: Record<string, unknown>
): boolean {
  // Always check secret first so production fails closed
  const secret = getR2SigningSecret(env);
  if (!key || !expStr || !sig) return false;
  if (hasUnsafeR2Path(key)) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${op}:${key}:${exp}`)
    .digest("base64url");
  return timingSafeEqualStr(expected, sig);
}
