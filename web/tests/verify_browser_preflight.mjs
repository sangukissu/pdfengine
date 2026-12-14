/** Run from web with E2E_DEPS_DIR pointing to node_modules containing playwright-core.
 * Uses the real PDF.js worker, generated PDFs and locally fulfilled browser requests. */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";

const require = createRequire(import.meta.url);
const { chromium } = require(path.join(process.env.E2E_DEPS_DIR ?? "", "playwright-core"));
const python = process.env.PYTHON ?? (process.platform === "win32"
  ? "../pdf-engine/.venv/Scripts/python.exe" : "../pdf-engine/.venv/bin/python");
const fixtures = JSON.parse(execFileSync(python, ["-c", String.raw`
import base64, json, pymupdf as fitz
out = {}
for case in ("empty", "short", "form", "math", "vector", "scan", "layer", "photo"):
    with fitz.open() as doc:
        page = doc.new_page()
        if case == "short":
            page.insert_text((60, 150), "ID-004218")
        if case == "form":
            field = fitz.Widget()
            field.field_name = "Name"
            field.field_type = fitz.PDF_WIDGET_TYPE_TEXT
            field.rect = fitz.Rect(60, 150, 200, 180)
            page.add_widget(field)
        if case == "math":
            page.insert_text((60, 150), "Constants a = 0.1, b = 0.01, c = 0.001")
        if case == "vector":
            for x in range(45):
                page.draw_rect(fitz.Rect(60 + x * 9, 100, 65 + x * 9, 140), fill=(0, 0, 0))
        if case in ("scan", "layer", "photo"):
            pix = fitz.Pixmap(fitz.csRGB, fitz.IRect(0, 0, 100, 120))
            pix.clear_with(190)
            page.insert_image(page.rect, pixmap=pix)
        if case == "layer":
            page.insert_text((25, 50), "A sm|ll g(oup trave|ed thr)ugh the vi|lage to re^iew dr;fts", render_mode=3)
        if case == "photo":
            page.insert_text((25, 50), "Annual meeting. Room A2. Dec 14, 2026 at 9:30 a.m.")
        out[case] = base64.b64encode(doc.tobytes()).decode()
print(json.dumps(out))
`], { encoding: "utf8" }));

const browser = await chromium.launch({ executablePath: process.env.CHROME_EXE, headless: true });
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.context().route("**/*", async route => {
    const url = new URL(route.request().url());
    const file = url.pathname.slice(1);
    if (file === "") return route.fulfill({ contentType: "text/html", body: "<title>Preflight</title>" });
    if (file === "check" || file === "limits" || file === "pending-file" || file === "editor-math") {
      const src = fs.readFileSync("src/lib/a11y/" + (file === "check" ? "browser-check" : file) + ".ts", "utf8");
      const body = ts.transpileModule(src, { compilerOptions: {
        module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022,
      }}).outputText.replace('import("pdfjs-dist")', 'import("./pdfjs-dist/build/pdf.mjs")');
      return route.fulfill({ contentType: "text/javascript", body });
    }
    if (["pdfjs-dist/build/pdf.mjs", "pdfjs-dist/build/pdf.worker.min.mjs"].includes(file)) {
      return route.fulfill({ contentType: "text/javascript", path: path.resolve("node_modules", file) });
    }
    return route.abort();
  });
  await page.goto("https://preflight.invalid/");
  const mathCopy = await page.evaluate(async () => {
    const { editorCopy } = await import("/editor-math");
    const wrap = inner => '<span role="math" aria-label="x squared over two"><math>' + inner + '</math></span>';
    const fraction = wrap("<mfrac><msup><mi>x</mi><mn>2</mn></msup><mn>2</mn></mfrac>");
    const input = editorCopy(fraction);
    const root = new DOMParser().parseFromString(input.html, "text/html");
    const refused = ["<mtable></mtable>", '<mi mathvariant="bold">A</mi>'].every(expr => {
      try { editorCopy(wrap(expr)); return false; } catch { return true; }
    });
    return [input.math, root.body.textContent, root.querySelector("sup")?.textContent,
      root.querySelector('[role="img"]')?.getAttribute("aria-label"), refused,
      editorCopy("<p>Plain</p>").html, editorCopy(wrap("<mi>&lt;</mi>")).html.includes("&lt;")];
  });
  assert.deepEqual(mathCopy, [true, "((x2)/(2))", "2", "x squared over two", true, "<p>Plain</p>", true]);
  console.log("Equation grouping, powers, speech labels and unsupported notation checks passed.");
  const results = await page.evaluate(async fixtures => {
    const { checkPdfInBrowser, loadPdfJs, openBrowserPdf } = await import("/check");
    const out = {};
    const preview = openBrowserPdf(await loadPdfJs(), Uint8Array.from(atob(fixtures.math), c => c.charCodeAt(0)));
    const doc = await preview.promise;
    for (const [name, data] of Object.entries(fixtures)) {
      const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
      out[name] = await checkPdfInBrowser(new File([bytes], name + ".pdf", { type: "application/pdf" }));
    }
    const page = await doc.getPage(1);
    if (!(await page.getTextContent()).items.length) throw new Error("The open preview lost its PDF worker");
    await preview.destroy();
    return out;
  }, fixtures);
  assert.equal(results.empty.blocked, "blank");
  for (const name of ["short", "form", "math", "vector"]) assert.equal(results[name].blocked, null, name);
  assert.match(results.math.notes.join(" "), /powers/);
  assert.match(results.vector.notes.join(" "), /graphics/);
  assert.match(results.form.notes.join(" "), /fields/i);
  assert.deepEqual(results.scan.pagesWithoutText, [1]);
  assert.deepEqual(results.layer.pagesWithoutText, []);
  assert.deepEqual(results.layer.suspectTextPages, [1]);
  assert.equal(results.photo.suspectTextPages, undefined);
  for (const name of ["scan", "layer", "photo"]) assert.equal(results[name].blocked, null);
  console.log("All 8 local browser preflight cases passed.");
  // Exercise the actual browser storage used across the hosted checkout redirect.
  await page.evaluate(async result => {
    const store = await import("/pending-file");
    const file = new File(["first PDF"], "memo.pdf", { type: "application/pdf" });
    await store.prepareCheckout("owner", file, { start: 5, end: 15, ownerAck: true }, result);
  }, { ...results.layer, pageCount: 60 });
  await page.reload();
  const resume = async () => {
    const store = await import("/pending-file");
    const saved = await store.loadPendingFile("owner");
    return [store.matchesCheckout(saved, saved.checkoutId), await saved.file.text(), saved.choice.start, saved.choice.end,
      saved.choice.ownerAck, saved.result.suspectTextPages, await store.loadPendingFile("other")];
  };
  assert.deepEqual(await page.evaluate(resume), [true, "first PDF", 5, 15, true, [1], null]);
  assert.equal(await page.evaluate(async () => {
    const store = await import("/pending-file");
    const saved = await store.loadPendingFile("owner");
    return store.matchesCheckout(saved, null) || store.matchesCheckout(saved, crypto.randomUUID());
  }), false);
  const tab = await page.context().newPage();
  await tab.goto("https://preflight.invalid/");
  assert.equal((await tab.evaluate(resume))[0], false);
  await tab.evaluate(async result => {
    const store = await import("/pending-file");
    const file = new File(["other PDF"], "memo.pdf", { type: "application/pdf" });
    await store.prepareCheckout("owner", file, { start: 1, end: 2, ownerAck: false }, result);
  }, { ...results.layer, pageCount: 2 });
  assert.equal((await tab.evaluate(resume))[0], true);
  assert.equal((await page.evaluate(resume))[0], false);
  await tab.close();
  console.log("Checkout resume, account isolation and competing tab checks passed.");
  for (const stage of ["development", "final"]) {
    if (!process.argv.includes("--" + stage)) continue;
    const cases = JSON.parse(fs.readFileSync("../docs/launch/acceptance.json", "utf8"));
    for (const item of cases.filter(c => c.stage === stage)) {
      const data = fs.readFileSync(`../launch-inputs/${stage}/${item.id}.pdf`);
      assert.equal(createHash("sha256").update(data).digest("hex"), item.sha256);
      const check = await page.evaluate(async encoded => {
        const { checkPdfInBrowser } = await import("/check");
        const bytes = Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
        return checkPdfInBrowser(new File([bytes], "test.pdf", { type: "application/pdf" }));
      }, data.toString("base64"));
      console.log(item.id, check.pageCount, check.blocked, check.suspectTextPages ?? [], check.pagesWithoutText);
      assert.equal(check.pageCount, item.pages);
      assert.equal(check.blocked, null);
      if (item.id === "I4") {
        for (const n of [14, 16, 17, 20, 26]) assert.ok(check.suspectTextPages?.includes(n));
      }
    }
  }
} finally {
  await browser.close();
}
