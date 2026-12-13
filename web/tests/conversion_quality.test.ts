import assert from "node:assert/strict";
import test from "node:test";
import { DocumentASTSchema } from "../src/lib/a11y/ast-schema.ts";
import { fidelitySkipped, fidelitySummary, pageReviewNotes } from "../src/lib/a11y/fidelity.ts";

test("Review Studio keeps engine notes and counts sparse pages without guessing why others were skipped", () => {
  const ast = DocumentASTSchema.parse({
    title: "Report",
    pages_meta: [
      { page: 1, native_word_count: 3, word_recall: 2 / 3, numeric_recall: 0, native_number_count: 1,
        review_warnings: ["Check the input fields."] },
      { page: 2, text_layer_trust: "untrusted_mojibake" },
      { page: 3, is_blank: true },
    ],
  });
  assert.deepEqual(ast.pages_meta[0]?.review_warnings, ["Check the input fields."]);
  const summary = fidelitySummary(ast.pages_meta);
  assert.ok(summary);
  assert.equal(summary.wordsMatched, 2);
  assert.equal(summary.numbersMatched, 0);
  assert.equal(summary.numbersTotal, 1);
  assert.equal(fidelitySkipped(summary), "1 of 2 pages compared; 1 page has no reliable text to compare");
});

test("the review prompt distinguishes missing numbers from an uncertain reading", () => {
  const { pages_meta: pages } = DocumentASTSchema.parse({
    title: "Report",
    pages_meta: [
      { page: 1, low_recall_warning: true, numeric_recall: 0, review_warnings: ["Check labels."] },
      { page: 2, low_recall_warning: true },
      { page: 3, is_blank: true, low_recall_warning: true },
      { page: 4, numeric_recall: 1 },
    ],
  });
  assert.equal(pageReviewNotes(pages[0]!)[0], "Check labels.");
  assert.match(pageReviewNotes(pages[0]!)[1]!, /numbers did not match/);
  assert.match(pageReviewNotes(pages[1]!)[0]!, /reading order/);
  assert.deepEqual(pageReviewNotes(pages[2]!), []);
  assert.deepEqual(pageReviewNotes(pages[3]!), []);
});
