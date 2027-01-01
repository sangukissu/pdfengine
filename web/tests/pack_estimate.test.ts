import test from "node:test";
import assert from "node:assert/strict";
import { compareQuote, laborCost, parseAmount, parsePages, purchaseFor, usd } from "../src/lib/seo/cost-estimate.ts";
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

test("one-time estimates distinguish single trials, batches and subscriptions", () => {
  assert.equal(purchaseFor(5, false).cost, 0);
  assert.equal(purchaseFor(5, true).cost, 24);
  assert.equal(purchaseFor(6, false).cost, 24);
  assert.equal(purchaseFor(61, true).cost, 48);
  assert.equal(purchaseFor(120, false).cost, 48);
  assert.equal(purchaseFor(200, false).cost, 89);
  assert.equal(purchaseFor(200, false).leftoverPages, 100);
  for (const bad of [0, -1, 1.5, 30001]) assert.throws(() => purchaseFor(bad, false));
});

test("invalid entries never silently change page count or staff rate", () => {
  for (const bad of ["", "0", "1.2", "-1", "1e2", "30001"]) assert.equal(parsePages(bad), null);
  assert.equal(parsePages("30000"), 30000);
  for (const bad of ["", "-1", "1.234", "1e2"]) assert.equal(parseAmount(bad), null);
  assert.equal(parseAmount("0"), 0);
  assert.equal(parseAmount(".25"), 0.25);
  assert.equal(parseAmount("175.50"), 175.5);
});

test("quote compares the project including staff to the cent in either direction", () => {
  const staff = laborCost(300, 2, 45);
  assert.deepEqual(staff, { hours: 10, cost: 450 });
  const total = purchaseFor(300, false).cost + staff.cost;
  assert.equal(usd(total / 300), "$1.80");
  assert.equal(laborCost(300, 8, 45).cost, 1800);
  assert.equal(laborCost(5, 0, 45).cost, 0);
  assert.equal(laborCost(1, 0.5, 45).cost, 0.38);
  assert.ok(compareQuote(539.01, total).includes("$0.01 above"));
  assert.ok(compareQuote(0, total).includes("$539.00 below"));
  assert.ok(compareQuote(539, total).includes("equals"));
});
