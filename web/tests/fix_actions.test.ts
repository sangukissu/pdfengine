import assert from "node:assert/strict";
import test from "node:test";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FixActions } from "../src/components/check/fix-actions.tsx";

type Props = ComponentProps<typeof FixActions>;

function actions(pageCount: number, balance: number, overrides: Partial<Props> = {}) {
  const noop = () => {};
  return renderToStaticMarkup(createElement(FixActions, {
    stage: { kind: "ready" },
    balance,
    freeTrial: true,
    result: { pageCount, ownerRestricted: false } as Props["result"],
    choice: { start: 1, end: pageCount, ownerAck: false },
    onChange: noop, onFix: noop, onBuy: noop, onRetryPayment: noop,
    ...overrides,
  }));
}

test("One fix action per document, with an audit only as part of the fix", () => {
  const paid = actions(7, 122);
  const pack = actions(7, 0);
  const trial = actions(5, 0);
  for (const html of [paid, pack, trial]) {
    assert.equal(html.match(/<button/g)?.length, 1);
    assert.doesNotMatch(html, /free audit|check without fixing/i);
  }
  assert.match(paid, /Fix 7 pages/);
  assert.doesNotMatch(paid, /Starter|5 pages/);
  assert.match(pack, /53 pages left/);
  assert.match(pack, /Buy &amp; fix for \$24/);
  assert.match(trial, /Fix 5 pages free/);
});

test("Show scan guidance before the trial, credit and checkout actions only for selected pages", () => {
  for (const [pageCount, balance] of [[3, 0], [7, 20], [7, 0]] as const) {
    const result = { pageCount, pagesWithoutText: [2] } as Props["result"];
    const html = actions(pageCount, balance, { result });
    assert.match(html, /choose a clearer PDF/);
    assert.match(html, /aria-describedby="scan-guidance"/);
    assert.ok(html.indexOf("clearer PDF") < html.indexOf("<button"));
    assert.doesNotMatch(html, /<button[^>]*\sdisabled(?:=|\s|>)/);
  }
  const result = { pageCount: 60, pagesWithoutText: [], suspectTextPages: [54] } as Props["result"];
  const selected = (start: number) => actions(60, 65, { result, choice: {start, end: start+9, ownerAck: false} });
  assert.doesNotMatch(selected(1), /scan-guidance/);
  assert.match(selected(51), /garbled on page 54/);
});

test("The free fix requires an unused trial and a complete PDF of at most five pages", () => {
  const partial = actions(60, 0, { choice: { start: 1, end: 5, ownerAck: false } });
  for (const html of [actions(1, 0, { freeTrial: false }), actions(6, 0), partial]) {
    assert.match(html, /Buy &amp; fix/);
    assert.doesNotMatch(html, /Fix \d+ pages? free/);
  }
  assert.match(actions(1, 0), /Fix 1 page free/);
  assert.match(actions(5, 122), />Fix 5 pages</);
});

test("Incomplete page ranges and uploads cannot trigger another purchase or audit", () => {
  for (const html of [actions(51, 0), actions(7, 0, { stage: { kind: "uploading", pct: 20 } })]) {
    assert.doesNotMatch(html, /Run free audit|Buy &amp; fix/);
  }
});

test("Upload progress describes the handoff to the document without a separate audit", () => {
  const steps = [
    [{ kind: "uploading", pct: 45 }, "Uploading your PDF · 45%"],
    [{ kind: "preparing" }, "Preparing your PDF…"],
    [{ kind: "redirecting" }, "Opening your document…"],
  ] as const;
  for (const [stage, label] of steps) {
    const html = actions(4, 0, { stage });
    assert.ok(html.includes(label));
    assert.doesNotMatch(html, /audit|rebuilding|<button/i);
  }
});
