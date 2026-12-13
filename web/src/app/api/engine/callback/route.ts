import crypto from "crypto";
import { NextRequest } from "next/server";
import { getBindings } from "@/lib/cf/bindings";
import {
  processEngineCallback,
  type EngineCallbackPayload,
} from "@/lib/a11y/engine-callback";

export const dynamic = "force-dynamic";

function verifyEngineSecret(provided: string | null): boolean {
  const expected = process.env.ENGINE_SHARED_SECRET?.trim() || "";
  if (!expected) {
    if (process.env.NODE_ENV === "production" || process.env.ENVIRONMENT === "production") {
      return false;
    }
    return process.env.NODE_ENV === "development";
  }
  if (!provided) return false;
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(provided, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  if (!verifyEngineSecret(request.headers.get("x-engine-secret"))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const bindings = await getBindings();
  if (!bindings) return Response.json({ error: "DB unavailable" }, { status: 503 });

  const body = (await request.json().catch(() => null)) as EngineCallbackPayload | null;
  if (!body || typeof body !== "object") {
    return Response.json({ error: "Malformed JSON body" }, { status: 400 });
  }

  const result = await processEngineCallback(bindings.db, body, bindings.bucket);
  return Response.json(result.body, { status: result.status });
}
