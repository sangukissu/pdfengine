// Chrome component journey with real PDF.js, IndexedDB, redirects and XHR. No requests leave the browser.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require(path.join(process.env.E2E_DEPS_DIR, "playwright-core"));
const { build } = createRequire(require.resolve("tsx"))("esbuild");
const source = execFileSync(process.env.PYTHON ?? (process.platform === "win32"
  ? "../pdf-engine/.venv/Scripts/python.exe" : "../pdf-engine/.venv/bin/python"), ["-c", `
import pymupdf, sys
with pymupdf.open() as doc:
    doc.new_page().insert_text((50, 80), "Application deadline December 19 at noon.")
    sys.stdout.buffer.write(doc.tobytes())
`]);

const { outputFiles } = await build({
  stdin: {
    loader: "tsx", resolveDir: process.cwd(),
    contents: `
      import { createRoot } from "react-dom/client";
      import { FixFlow } from "./src/components/check/fix-flow";
      createRoot(document.getElementById("root")).render(
        <FixFlow accountId="owner" initialBalance={0} freeTrial={location.search.includes("trial")} />
      );`,
  },
  bundle: true, write: false, format: "esm", jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' },
  plugins: [{
    name: "navigation",
    setup(builder) {
      builder.onResolve({ filter: /^next\/(link|navigation)$/ }, args => ({ path: args.path, namespace: "router" }));
      builder.onLoad({ filter: /.*/, namespace: "router" }, () => ({
        contents: 'export default "a"; export const useRouter = () => ({ push: path => location.assign(path) });',
      }));
    },
  }],
});

const browser = await chromium.launch({ executablePath: process.env.CHROME_EXE });
try {
  for (const trial of [true, false]) {
    const page = await browser.newPage();
    page.setDefaultTimeout(15000);
    const start = "https://qa.invalid/fix";
    let resume, polls = 0, uploads = 0, starts = 0, checkoutCount = 0;
    const initRequests = [], errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/*", async route => {
      const request = route.request();
      const { pathname } = new URL(request.url());
      if (pathname === "/fix") return route.fulfill({
        contentType: "text/html", body: '<main id="root"></main><script type="module" src="/app.js"></script>',
      });
      if (pathname === "/app.js") return route.fulfill({ contentType: "text/javascript", body: outputFiles[0].text });
      if (pathname.endsWith("/pdf.worker.min.mjs")) return route.fulfill({
        contentType: "text/javascript", path: path.resolve("node_modules/pdfjs-dist/build/pdf.worker.min.mjs"),
      });
      if (pathname === "/api/checkout") {
        checkoutCount++;
        resume = request.postDataJSON().checkoutId;
        return route.fulfill({ json: { checkoutUrl: "https://provider.invalid/checkout" } });
      }
      if (pathname === "/checkout" || pathname === "/documents/test") return route.fulfill({ body: "OK" });
      if (pathname === "/api/documents") return route.fulfill({ json: { wallet: { pageCredits: ++polls === 1 ? 0 : 60 } } });
      if (pathname === "/api/documents/init") {
        initRequests.push(request.postDataJSON());
        return route.fulfill({ status: 201, json: { id: "test", uploadUrl: "/upload" } });
      }
      if (pathname === "/upload") {
        uploads++;
        if (uploads === 1) return route.abort("connectionreset");
        if (!source.equals(request.postDataBuffer())) errors.push("Wrong PDF");
        return route.fulfill({ json: { ok: true } });
      }
      if (pathname === "/api/documents/test/remediate") {
        starts++;
        if (Boolean(request.postDataJSON().useFreeTrial) !== trial) errors.push("Wrong payment method");
        return route.fulfill({ status: 202, json: { documentId: "test" } });
      }
      return route.abort();
    });
    await page.goto(start + (trial ? "?trial" : ""));
    await page.getByRole("button", { name: "Upload guidelines" }).waitFor();
    await page.locator('input[type="file"]').setInputFiles({ name: "notice.pdf", mimeType: "application/pdf", buffer: source });
    const fix = page.getByRole("button", { name: /^Fix 1 page/ });
    if (trial) await fix.click();
    else {
      const buy = page.getByRole("button", { name: /Buy & fix/ });
      await buy.click();
      await page.waitForURL("https://provider.invalid/checkout");
      await page.goto(start);
      await buy.waitFor();
      assert.equal(uploads, 0);
      const cancelled = resume;
      await buy.click();
      await page.waitForURL("https://provider.invalid/checkout");
      assert.ok(resume && resume !== cancelled);
      await page.goto(start + "?paid=1&resume=" + resume);
      await page.getByText("Confirming payment…").waitFor();
      assert.equal(uploads, 0);
    }
    await page.getByRole("alert").getByText(/connection dropped/i).waitFor();
    assert.equal(starts, 0);
    await fix.click();
    await page.waitForURL("https://qa.invalid/documents/test");
    assert.deepEqual(errors, []);
    assert.equal(uploads, 2);
    assert.equal(starts, 1);
    assert.equal(checkoutCount, trial ? 0 : 2);
    assert.equal(polls, trial ? 0 : 2);
    assert.equal(initRequests.length, 2);
    assert.deepEqual(initRequests[0], initRequests[1]);
    assert.equal(initRequests[0].filename, "notice.pdf");
    await page.close();
    console.log(trial ? "Trial upload recovery passed" : "Cancel, delayed payment and paid upload recovery passed");
  }
} finally {
  await browser.close();
}
