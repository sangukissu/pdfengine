// Local, signed-out smoke test. E2E_DEPS_DIR points to node_modules with playwright or playwright-core.
import assert from "node:assert/strict";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const deps = process.env.E2E_DEPS_DIR || "node_modules";
const { chromium } = require(path.resolve(deps, process.env.E2E_DRIVER || "playwright-core"));
const baseURL = process.env.E2E_BASE_URL || "http://localhost:3000";
assert.ok(["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname));
const out = process.env.E2E_SCREENSHOT_DIR;
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ baseURL, reducedMotion: "reduce" });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.addInitScript(() => localStorage.setItem("pdftoua-theme", "dark"));
  const errors = [];
  const uploads = [];
  page.on("console", msg => {
    if (msg.type() === "error" && /hydrat/i.test(msg.text())) errors.push(msg.text());
  });
  page.on("pageerror", error => { errors.push(error.message); console.log(error.message); });
  page.on("request", req => { if (req.url().includes("/api/documents") || req.method() === "PUT") uploads.push(req.url()); });
  const capture = async (name) => {
    if (out) await page.screenshot({ path: path.join(out, name + ".png"), animations: "disabled", caret: "initial" });
  };
  for (const route of ["/", "/sign-in", "/fix"]) {
    const response = await page.goto(route, {waitUntil: "networkidle", timeout: 90000});
    assert.ok(response.ok(), route);
    assert.equal(await page.locator('html.dark, [role=radiogroup][aria-label=Theme]').count(), 0, route);
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), "light");
    assert.equal(await page.evaluate(() => localStorage.getItem("pdftoua-theme")), "dark");
    await page.evaluate(() => document.fonts.ready);
    for (const [width,height] of [[1440,900],[1920,940],[1024,720],[870,740],[851,800],[768,1000],[430,850],[390,844],[375,812],[360,800],[320,640]]) {
      await page.setViewportSize({width,height});
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
      const overflow = await page.evaluate(() => {
        const bad = [...document.querySelectorAll("h1,h2,main button,.cta a,.pri-plan a,.entry a")].filter(el => {
          const rect = el.getBoundingClientRect();
          return rect.width && (rect.left < -1 || rect.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 2 && el.clientWidth);
        });
        return {extra: document.documentElement.scrollWidth - innerWidth, bad: bad.map(el => el.textContent.slice(0,40))};
      });
      if (overflow.extra > 0 || overflow.bad.length) errors.push({route,width,overflow});
      if (route === "/") {
        const fits = await page.evaluate(() => {
          const bounds = selector => document.querySelector(selector).getBoundingClientRect();
          const art = bounds(".hero-pattern");
          const elements = [".hero h1", ".hero-copy > p", ".hero .cta-go", ".hero .cta-more", ".hero .cta-note"];
          const copy = elements.map(selector => {
            const range = document.createRange();
            range.selectNodeContents(document.querySelector(selector));
            return range.getBoundingClientRect();
          });
          // Check the highest input and output curves where they pass the copy.
          for (const selector of [".reading-source path", ".reading-branches path"]) {
            const curve = document.querySelector(selector);
            const length = curve.getTotalLength();
            const matrix = curve.getScreenCTM();
            for (let i = 0; i <= 80; i++) {
              const p = curve.getPointAtLength(length * i / 80).matrixTransform(matrix);
              if (copy.some(box => p.x >= box.left && p.x <= box.right && p.y < box.bottom + 8)) return false;
            }
          }
          if (bounds(".reading-mark").top < copy.at(-1).bottom + 8) return false;
          return bounds(".isl").bottom < bounds(".hero-checks").top &&
            art.bottom <= bounds(".hero-proof").top + 1 &&
            bounds(".hero-proof").bottom <= bounds(".hero").bottom + 1;
        });
        assert.ok(fits, "Hero elements must stay separate at " + width);
      }
      if ([1440,390,360,320,1920].includes(width)) await capture((route.slice(1) || "home") + width);
      if (route === "/" && width === 360) {
        await page.locator(".hero-proof").evaluate(el => el.scrollIntoView({block:"center",behavior:"instant"}));
        await capture("audience");
        await page.evaluate(() => window.scrollTo({top:0,behavior:"instant"}));
      }
    }
    if (route === "/") {
      await page.locator(".isl-nav.compact .isl-open").click();
      await page.locator(".isl-g .isl-h").first().click();
      await page.locator(".isl-list a").first().waitFor({state:"visible"});
      await capture("mobile-menu");
      await page.keyboard.press("Escape");
      await page.locator(".isl[data-state=nav]").waitFor();
      await page.setViewportSize({width:1440,height:900});
      await page.locator(".isl-trig").first().click();
      await page.locator(".isl-mm:not([inert])").waitFor();
      await capture("desktop-menu");
      await page.keyboard.press("Escape");
      await page.locator(".isl[data-state=nav]").waitFor();
      const tour = page.locator("#product");
      const stories = tour.locator(".hw-story");
      const previews = tour.locator(".hw-preview");
      assert.equal(await tour.getByRole("tab").count(), 0);
      assert.equal(await stories.count(), 4);
      for (const [width, height] of [[1440,900],[1024,768],[1280,640],[390,844],[320,740]]) {
        await page.setViewportSize({width,height});
        const pinned = width >= 960 && height >= 690;
        await page.waitForFunction(expected => document.querySelector(".hw-grid").hasAttribute("data-pinned") === expected, pinned);
        const scrollToStep = async index => {
          if (index === 0) await tour.evaluate(el => el.scrollIntoView({behavior:"instant"}));
          else await stories.nth(index).evaluate((el, wide) => {
            const target = wide ? innerHeight * .4 : 84;
            window.scrollBy({top:el.getBoundingClientRect().top - target,behavior:"instant"});
          }, pinned);
          if (pinned) {
            await page.waitForFunction(i => document.querySelectorAll(".hw-step")[i].hasAttribute("data-current"),index);
          }
          const sample = previews.nth(index);
          await sample.waitFor({state:"visible"});
          assert.ok(await sample.evaluate(el => el.scrollWidth <= el.clientWidth + 1), "Tour overflow " + width + "/" + index);
          assert.equal(await tour.locator(".hw-story p:visible").count(), 4);
          assert.equal(await tour.locator(".hw-preview:visible").count(), pinned ? 1 : 4);
          if (pinned) {
            const rect = await sample.boundingBox();
            assert.ok(rect.y >= 68 && rect.y + rect.height <= height, "Sticky preview outside viewport at " + width);
          }
          if (width === 1440 || width === 390) await capture("scroll-tour" + width + "-" + index);
        };
        await scrollToStep(0);
        await scrollToStep(1);
        const alt = tour.getByLabel("Alternative text");
        const initial = await alt.inputValue();
        await alt.fill("An edited chart description.");
        await scrollToStep(2);
        assert.equal(await tour.locator(".sw-meter i").count(), 87);
        await scrollToStep(3);
        assert.equal(await tour.getByRole("link").getAttribute("href"), "/examples");
        await scrollToStep(2);
        await scrollToStep(1);
        assert.equal(await alt.inputValue(), "An edited chart description.");
        await tour.getByRole("button",{name:"Reset sample"}).click();
        assert.equal(await alt.inputValue(), initial);
        await scrollToStep(0);
      }
      await page.setViewportSize({width:1440,height:900});
      for (const id of ["compare", "pricing", "start"]) {
        await page.locator("#"+id).evaluate(el=>el.scrollIntoView({behavior:"instant"}));
        await page.waitForFunction(id => Math.abs(document.getElementById(id).getBoundingClientRect().top) < 2, id, { timeout: 1500 }).catch(()=>{});
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
        await capture(id);
      }
      assert.equal(await page.getByText(/Hear the original|Hear it/).count(),0);
    }
    console.log("Rendered", route);
  }
  await page.setViewportSize({width:390,height:844});
  const input = page.locator('input[type=file]').first();
  await input.setInputFiles({name:"empty.pdf", mimeType:"application/pdf", buffer:Buffer.alloc(0)});
  await page.getByRole("alert").filter({hasText:"empty"}).waitFor();
  await input.setInputFiles("public/examples/university-syllabus/original.pdf");
  await page.getByText(/exceeds the 5-page trial/).waitFor();
  await page.getByText("Choose another PDF").click();
  await input.setInputFiles("public/examples/municipal-board-agenda/original.pdf");
  await page.getByText(/View all checks for 3 pages/).waitFor();
  await capture("guest-result");
  await page.locator("summary").click();
  await page.getByText(/Quick check ·/).waitFor();
  await page.locator("summary").click();
  await page.getByRole("button", {name:"Sign in to continue"}).click();
  await page.waitForURL(/sign-in.*trial=1/);
  await page.getByRole("heading", {name:"Fix your first PDF for free."}).waitFor();
  await page.waitForLoadState("networkidle");
  await capture("trial");
  assert.equal(new URL(page.url()).searchParams.get("next"),"/fix");
  // Exercise both OTP states without sending mail or creating an account.
  await page.route("**/api/auth/**", route => route.fulfill({json: {success: true}}));
  await page.locator('input[type=email]').fill("visitor@example.invalid");
  await page.getByRole("button", { name:"Email me a code" }).click();
  await page.locator('[autocomplete="one-time-code"]').waitFor();
  await page.getByRole("heading", {name:"Check your email."}).waitFor();
  await capture("otp");
  await page.getByRole("button", { name:"Use a different email" }).click();
  await page.locator('input[type=email]').waitFor();
  assert.deepEqual(uploads, []);
  assert.deepEqual(errors, []);
  console.log("PASS: guest checks, pricing, sign-in handoff, responsive layouts and no uploads");
} finally {
  await browser.close();
}
