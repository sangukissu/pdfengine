import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PDFDocument, PDFName } from "pdf-lib";
import { inspectTabOrder } from "../src/lib/a11y/tab-order.ts";
import { guides, inventoryCsv, CHECKER_PATH } from "../src/lib/a11y/inventory.ts";
import { matchesMessage } from "../src/lib/seo/error-search.ts";
import { PDF_ERROR_PAGES, CORE_TOOL_PAGES } from "../src/data/seo-pages.ts";
import { buildSoftwareApplicationSchema } from "../src/lib/seo/schema.ts";

test("tab checker reads compressed annotated pages and skips empty annotation arrays", async () => {
  const doc = await PDFDocument.create();
  for (const order of ["S", "R", null, "empty", "C"]) {
    const page = doc.addPage();
    if (order === "empty") {
      page.node.set(PDFName.of("Annots"), doc.context.obj([]));
      continue;
    }
    const link = doc.context.obj({ Type: "Annot", Subtype: "Link", Rect: [0, 0, 20, 30] });
    page.node.addAnnot(doc.context.register(link));
    if (order) page.node.set(PDFName.of("Tabs"), PDFName.of(order));
  }
  const bytes = await doc.save();
  assert.deepEqual(await inspectTabOrder(bytes.buffer as ArrayBuffer), {
    pages: 5, annotated: 4, structure: [1], missing: [3], different: [2, 5],
  });
  await assert.rejects(inspectTabOrder(new ArrayBuffer(0)));
});

test("inventory neutralizes formula filenames and separates unreadable files from clean results", () => {
  const csv = inventoryCsv([
    { name: ' =SUM(1,2)"\n.pdf', error: "Cannot open" },
    { name: "agenda.pdf", result: {
      filename: "agenda.pdf", sizeBytes: 2, pageCount: 3, blocked: null, ownerRestricted: false,
      tagged: false, pagesWithoutText: [1, 3], imageCount: 2, wordCount: 1, numberCount: 0, failing: 1,
      checks: [{ key: "text", name: "Text", state: "fail", found: "Private title", fix: "" }],
    } },
  ]);
  assert.equal(csv.split("\r\n").length, 3);
  assert.ok(csv.includes('"\' =SUM(1,2)"" .pdf","Cannot open",""'));
  assert.ok(csv.includes('"agenda.pdf","Screened","3","1","1, 3","Review"'));
  assert.ok(!csv.includes("Private title"));
});

test("all report links are published, CSV templates have consistent columns and screening is free", () => {
  for (const slug of Object.values(guides)) assert.ok(PDF_ERROR_PAGES[slug]);
  assert.equal(CORE_TOOL_PAGES["free-pdf-accessibility-checker"]!.path, CHECKER_PATH);
  for (const type of ["school", "title-ii"]) {
    const rows = readFileSync(`public/resources/${type}-pdf-inventory.csv`, "utf8").trim().split(/\r?\n/);
    const width = rows[0]!.split(",").length;
    assert.ok(rows.length >= 5 && rows.every(row => row.split(",").length === width));
  }
  const tool = buildSoftwareApplicationSchema({ freeChecker: true, path: CHECKER_PATH });
  assert.equal(tool.offers.price, "0");
});

test("checker directory matches punctuation variants and rule numbers", () => {
  const messages = PDF_ERROR_PAGES["tab-order-not-set-to-structure"]!.exactMessages!;
  for (const q of ["Tab Order - Failed", "tab order failed", "7.18.3-1", "Annots tab order S"])
    assert.ok(matchesMessage(q, messages), q);
  assert.ok(!matchesMessage("nested alternate text", messages));
});
