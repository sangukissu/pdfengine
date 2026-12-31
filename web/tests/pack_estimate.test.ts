import test from "node:test";
import assert from "node:assert/strict";
import { estimatePacks } from "../src/lib/seo/pack-estimate.ts";

test("estimate mixes page packs and never directs a multi-pack buyer to a single-pack checkout", () => {
  for (const [pages, cost] of [[5, 24], [60, 24], [61, 48], [300, 89], [301, 113],
    [600, 178], [1500, 349], [5000, 899], [5001, 923], [30000, 5394]] as const) {
    assert.equal(estimatePacks(pages).cost, cost, String(pages));
  }
  assert.equal(estimatePacks(301).leftoverPages, 59);
  assert.equal(estimatePacks(600).ctaHref, "/pricing");
  assert.match(estimatePacks(300).ctaHref, /credits/);
  assert.throws(() => estimatePacks(NaN));
  assert.throws(() => estimatePacks(30001));
});
