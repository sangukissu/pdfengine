/**
 * Pure Web-API internal R2 streaming gateway shared by:
 *  - `web/worker.ts` (prod Cloudflare Worker: intercepted BEFORE `next.fetch()` for <256 KB RAM)
 *  - `web/src/app/api/internal/r2/route.ts` (local `next dev`)
 */
import type { R2BucketLike } from "../cf/bindings";
import {
  MAX_PDF_UPLOAD_BYTES,
  hasPdfMagicWithin,
  hasUnsafeR2Path,
  isAllowedExactR2Key,
  isAllowedSubkey,
  verifyR2Token,
  verifySignedR2Token,
} from "./r2-signed";

type FixedLengthStreamCtor = new (
  expectedLength: number
) => TransformStream<Uint8Array, Uint8Array>;

function getFixedLengthStreamCtor(): FixedLengthStreamCtor | undefined {
  return (globalThis as unknown as { FixedLengthStream?: FixedLengthStreamCtor })
    .FixedLengthStream;
}

function inferContentType(key: string): string {
  const lower = key.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".json")) return "application/json; charset=utf-8";
  if (lower.endsWith(".html")) return "text/html; charset=utf-8";
  if (lower.endsWith(".zip")) return "application/zip";
  return "application/octet-stream";
}

function resolveAuthorizedKey(
  url: URL,
  methodOp: "get" | "put",
  env?: Record<string, unknown>
): { ok: true; key: string; maxBytes: number } | { ok: false; status: number; error: string } {
  const tokenParam = url.searchParams.get("token");

  if (tokenParam !== null) {
    let payload;
    try {
      payload = verifySignedR2Token(tokenParam, methodOp, env);
    } catch {
      return { ok: false, status: 500, error: "Storage signing secret not configured" };
    }
    if (!payload) {
      return { ok: false, status: 403, error: "Invalid or expired R2 token" };
    }

    if ("prefix" in payload) {
      const subkey = url.searchParams.get("subkey");
      if (!subkey || !isAllowedSubkey(subkey)) {
        return { ok: false, status: 403, error: "Forbidden or invalid R2 subkey" };
      }
      const key = `${payload.prefix}${subkey}`;
      if (!key.startsWith(payload.prefix) || hasUnsafeR2Path(key)) {
        return { ok: false, status: 403, error: "Forbidden R2 key path" };
      }
      return { ok: true, key, maxBytes: payload.maxBytes };
    }

    // Exact-key token must never accept subkey override
    if (url.searchParams.has("subkey")) {
      return { ok: false, status: 403, error: "Subkey not allowed for exact-key token" };
    }
    if (!isAllowedExactR2Key(payload.key)) {
      return { ok: false, status: 403, error: "Forbidden R2 key path" };
    }
    return { ok: true, key: payload.key, maxBytes: payload.maxBytes };
  }

  // Legacy V1 query-string format (?key=...&exp=...&sig=...)
  const key = url.searchParams.get("key") ?? "";
  const exp = url.searchParams.get("exp");
  const sig = url.searchParams.get("sig");
  let valid = false;
  try {
    valid = verifyR2Token(key, methodOp, exp, sig, env);
  } catch {
    return { ok: false, status: 500, error: "Storage signing secret not configured" };
  }
  if (!valid || !isAllowedExactR2Key(key)) {
    return { ok: false, status: 403, error: "Invalid or expired signature" };
  }
  return { ok: true, key, maxBytes: MAX_PDF_UPLOAD_BYTES };
}

export async function handleInternalR2(
  request: Request,
  bucket: R2BucketLike | null | undefined,
  env?: Record<string, unknown>
): Promise<Response> {
  const method = request.method.toUpperCase();
  if (method !== "GET" && method !== "PUT") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  const url = new URL(request.url);
  const methodOp = method === "GET" ? "get" : "put";
  const auth = resolveAuthorizedKey(url, methodOp, env);
  if (!auth.ok) {
    return Response.json({ error: auth.error }, { status: auth.status });
  }

  if (!bucket) {
    return Response.json({ error: "Storage unavailable" }, { status: 503 });
  }

  if (method === "GET") {
    const obj = await bucket.get(auth.key);
    if (!obj) {
      return Response.json({ error: "Object not found" }, { status: 404 });
    }
    return new Response(obj.body, {
      status: 200,
      headers: {
        "content-type": obj.httpMetadata?.contentType || inferContentType(auth.key),
        "content-length": String(obj.size),
        "cache-control": "private, no-store",
        "x-content-type-options": "nosniff",
      },
    });
  }

  // PUT: enforce strict integer Content-Length (1 <= len <= maxBytes)
  const rawContentLength = request.headers.get("content-length")?.trim() ?? "";
  if (!/^\d+$/.test(rawContentLength)) {
    return Response.json(
      { error: "Missing or invalid integer Content-Length header" },
      { status: 411 }
    );
  }
  const contentLength = Number(rawContentLength);
  if (!Number.isSafeInteger(contentLength) || contentLength < 1) {
    return Response.json(
      { error: "Content-Length must be a positive integer" },
      { status: 411 }
    );
  }
  if (contentLength > auth.maxBytes) {
    return Response.json(
      { error: `Payload size ${contentLength} exceeds limit of ${auth.maxBytes} bytes` },
      { status: 413 }
    );
  }

  if (!request.body) {
    return Response.json({ error: "Missing request body" }, { status: 400 });
  }

  const reader = request.body.getReader();
  const initialChunks: Uint8Array[] = [];
  let initialBytesRead = 0;
  let readerDone = false;

  // For source.pdf: inspect ONLY first <= 1,024 bytes BEFORE calling bucket.put()
  if (auth.key.endsWith("/source.pdf")) {
    const inspectLimit = Math.min(1024, contentLength);
    try {
      while (initialBytesRead < inspectLimit) {
        const { value, done } = await reader.read();
        if (done) {
          readerDone = true;
          break;
        }
        if (value && value.byteLength > 0) {
          if (initialBytesRead + value.byteLength > contentLength) {
            await reader.cancel().catch(() => {});
            return Response.json(
              { error: "Request body exceeds declared Content-Length" },
              { status: 413 }
            );
          }
          initialChunks.push(value);
          initialBytesRead += value.byteLength;
        }
      }
    } catch {
      await reader.cancel().catch(() => {});
      return Response.json({ error: "Failed to read upload stream" }, { status: 400 });
    }

    const headerLen = Math.min(initialBytesRead, 1024);
    const headerBuf = new Uint8Array(headerLen);
    let offset = 0;
    for (const chunk of initialChunks) {
      if (offset >= headerLen) break;
      const take = Math.min(chunk.byteLength, headerLen - offset);
      headerBuf.set(chunk.subarray(0, take), offset);
      offset += take;
    }

    if (!hasPdfMagicWithin(headerBuf, 1024)) {
      await reader.cancel().catch(() => {});
      return Response.json(
        { error: "Invalid PDF file: %PDF- header not found within first 1,024 bytes." },
        { status: 400 }
      );
    }

    if (readerDone && initialBytesRead !== contentLength) {
      return Response.json(
        { error: "Request body length does not match Content-Length header" },
        { status: 400 }
      );
    }
  }

  let bytesForwarded = 0;
  const exactStream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (initialChunks.length > 0) {
        const chunk = initialChunks.shift()!;
        bytesForwarded += chunk.byteLength;
        if (bytesForwarded > contentLength) {
          await reader.cancel().catch(() => {});
          controller.error(new Error("BODY_EXCEEDS_CONTENT_LENGTH"));
          return;
        }
        controller.enqueue(chunk);
        return;
      }

      if (readerDone) {
        if (bytesForwarded !== contentLength) {
          controller.error(new Error("BODY_LENGTH_MISMATCH"));
          return;
        }
        controller.close();
        return;
      }

      while (true) {
        const { value, done } = await reader.read();
        if (done) {
          readerDone = true;
          if (bytesForwarded !== contentLength) {
            controller.error(new Error("BODY_LENGTH_MISMATCH"));
            return;
          }
          controller.close();
          return;
        }
        if (value && value.byteLength > 0) {
          bytesForwarded += value.byteLength;
          if (bytesForwarded > contentLength) {
            await reader.cancel().catch(() => {});
            controller.error(new Error("BODY_EXCEEDS_CONTENT_LENGTH"));
            return;
          }
          controller.enqueue(value);
          return;
        }
      }
    },
    async cancel(reason) {
      initialChunks.length = 0;
      await reader.cancel(reason).catch(() => {});
    },
  });

  const contentType = request.headers.get("content-type")?.trim() || inferContentType(auth.key);
  const FLS = getFixedLengthStreamCtor();

  try {
    if (FLS) {
      const fls = new FLS(contentLength);
      const putPromise = bucket.put(auth.key, fls.readable, {
        httpMetadata: { contentType },
      });
      const pipePromise = exactStream.pipeTo(fls.writable);
      await Promise.all([pipePromise, putPromise]);
    } else {
      await bucket.put(auth.key, exactStream, {
        httpMetadata: { contentType },
      });
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("BODY_EXCEEDS_CONTENT_LENGTH")) {
      return Response.json(
        { error: "Request body exceeds declared Content-Length" },
        { status: 413 }
      );
    }
    if (msg.includes("BODY_LENGTH_MISMATCH")) {
      return Response.json(
        { error: "Request body length does not match Content-Length header" },
        { status: 400 }
      );
    }
    return Response.json({ error: "Failed to store object in R2" }, { status: 500 });
  }

  return Response.json({ ok: true, key: auth.key, size: contentLength }, { status: 200 });
}
