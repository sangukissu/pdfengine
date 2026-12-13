/** Run from web with E2E_DEPS_DIR pointing to node_modules containing playwright-core.
 * Uses the real PDF.js worker, generated PDFs and locally fulfilled browser requests. */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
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
for case in ("empty", "short", "form", "math", "vector"):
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
        out[case] = base64.b64encode(doc.tobytes()).decode()
print(json.dumps(out))
`], { encoding: "utf8" }));

const browser = await chromium.launch({ executablePath: process.env.CHROME_EXE, headless: true });
try {
  const page = await browser.newPage();
  await page.route("**/*", async route => {
    const url = new URL(route.request().url());
    const file = url.pathname.slice(1);
    if (file === "") return route.fulfill({ contentType: "text/html", body: "<title>Preflight</title>" });
    if (file === "check" || file === "limits") {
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
  console.log("All 5 local browser preflight cases passed.");
} finally {
  await browser.close();
}
