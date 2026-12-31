import test from "node:test";
import assert from "node:assert/strict";
import { PDFDocument, PDFName } from "pdf-lib";
import { inspectFormKind } from "../src/lib/a11y/form-kind.ts";
import { PDF_ERROR_LIST } from "../src/data/seo-pages.ts";
import { errorReferences } from "../src/data/seo/error-references.ts";
import { matchesCheckerLabel, reportCodes } from "../src/lib/seo/error-search.ts";

test("published rule codes match the lookup for the same guide", () => {
  assert.deepEqual(Object.keys(errorReferences).sort(), PDF_ERROR_LIST.map(page => page.slug).sort());
  const seen = new Set<string>();
  for (const page of PDF_ERROR_LIST) {
    const reference = errorReferences[page.slug]!;
    assert.ok(reference.review.length > 65);
    for (const id of reference.rules) {
      assert.ok(!seen.has(id), id);
      seen.add(id);
      assert.deepEqual(reportCodes(id), [id]);
    }
    for (const code of reportCodes(JSON.stringify(page))) {
      assert.ok(reference.rules.includes(code), page.slug + " " + code);
    }
  }
  assert.equal(seen.size, 44);
});

test("rule lookup keeps precise IDs and understands both text and XML report lines", () => {
  assert.deepEqual(reportCodes([
    "Specification: ISO 14289-1:2014, Clause: 7.1, Test number: 10",
    '<rule specification="ISO_14289_1" clause="7.18.3" testNumber="1">',
    "7.1-1, 7.1-10 and 7.3-1", "PDF/A-1 7.15-1", "PDF/UA-2 7.16-1",
  ].join("\n")), ["7.1-10", "7.18.3-1", "7.1-1", "7.3-1"]);
  assert.equal(matchesCheckerLabel("7.1-1", ["7.1-10"]), false);
  assert.deepEqual(reportCodes("Matterhorn 14-002"), []);
});

test("PAC group captions and variant checker labels lead to the expected repair", () => {
  for (const [q, slug] of [
    ["figure has bbox pdf/ua figure", "figure-missing-alt-text-or-bbox"],
    ["first heading is h1 pdf/ua heading", "multiple-h1-or-missing-h1-heading"],
    ["display doc title is true pdf/ua document settings", "display-doc-title-and-language-missing"],
    ["widget annotations in form tag pdf/ua annotations", "untagged-link-or-form-annotation"],
    ["tagged annotations failed", "untagged-link-or-form-annotation"],
    ["pages with annots have tab order s pdf/ua document settings", "tab-order-not-set-to-structure"],
  ] as const) {
    const page = PDF_ERROR_LIST.find(p => p.slug === slug)!;
    assert.ok(matchesCheckerLabel(q, [...page.exactMessages ?? [], ...errorReferences[slug]!.labels]), q);
  }
});

test("form inspector distinguishes flat, AcroForm, XFA and hybrid files", async () => {
  for (const [xfa, hasFields] of [[false, false], [false, true], [true, false], [true, true]] as const) {
    const doc = await PDFDocument.create();
    const page = doc.addPage();
    if (hasFields) doc.getForm().createTextField("test").addToPage(page);
    if (xfa) {
      const form = doc.catalog.getOrCreateAcroForm().dict;
      const packet = doc.context.register(doc.context.stream("<template/>"));
      form.set(PDFName.of("XFA"), hasFields ? doc.context.obj([PDFName.of("template"), packet]) : packet);
    }
    const bytes = await doc.save({ updateFieldAppearances: false });
    assert.deepEqual(await inspectFormKind(bytes.buffer as ArrayBuffer), { xfa, hasFields });
  }
  await assert.rejects(inspectFormKind(new ArrayBuffer(0)));
});
