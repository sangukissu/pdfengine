import type { R2BucketLike } from "../cf/bindings";
import { DocumentASTSchema, validateSlimAst } from "./ast-schema";

// Match the engine's download limit before materializing an old or oversized object.
const MAX_STORED_BYTES = 5 * 1024 * 1024;

export async function checkStoredReview(bucket: Pick<R2BucketLike, "get">, key: string) {
  const file = await bucket.get(key);
  if (!file) return "AST_MISSING";
  if (file.size > MAX_STORED_BYTES) return "AST_TOO_LARGE";
  const text = await file.text();
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return "AST_INVALID";
  }
  const parsed = DocumentASTSchema.safeParse(json);
  if (!parsed.success || !parsed.data.blocks.length) return "AST_INVALID";
  const slim = validateSlimAst(parsed.data);
  return slim.ok ? null : slim.code;
}
