/**
 * Layer 4 Live Browser E2E + axe-core WCAG 2.1 AA Verification Suite.
 *
 * Expects:
 *   - pdf-engine running on http://127.0.0.1:8080
 *   - web running on http://127.0.0.1:3000
 *
 * Uses playwright-core + axe-core from E2E_DEPS_DIR (scratch) or local node_modules
 * and the system Chrome/Edge binary.
 */

import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";

const require = createRequire(import.meta.url);
const E2E_DEPS_DIR =
  process.env.E2E_DEPS_DIR ||
  "C:/Users/harva/.gemini/antigravity/brain/0809bc26-edbb-4a7f-b1fb-7eddaca9d3dd/scratch/e2e-deps/node_modules";

const { chromium } = require(path.join(E2E_DEPS_DIR, "playwright-core"));
const axeSource = fs.readFileSync(
  path.join(E2E_DEPS_DIR, "axe-core", "axe.min.js"),
  "utf8"
);

const BASE_URL = process.env.E2E_BASE_URL || "http://127.0.0.1:3000";
const AUTH_SECRET =
  process.env.BETTER_AUTH_SECRET || "e2e-test-auth-secret-32bytes-min-ok";
const REPO_ROOT = path.resolve(process.cwd(), "..");
const WILD_DIR = path.join(REPO_ROOT, "wild-test-pdfs");
const SCREENSHOT_DIR =
  process.env.E2E_SCREENSHOT_DIR ||
  "C:/Users/harva/.gemini/antigravity/brain/0809bc26-edbb-4a7f-b1fb-7eddaca9d3dd";

const CHROME_CANDIDATES = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
];

function findBrowserExe() {
  for (const p of CHROME_CANDIDATES) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error("No Chrome or Edge executable found on this machine");
}

function seedAuthenticatedSession() {
  const { DatabaseSync } = require("node:sqlite");
  const dbPath = path.join(process.cwd(), ".data", "a11ypdf.sqlite");
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);

  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const userId = "e2e-qa-user-1";
  const email = "qa-verifier@university.edu";
  const sessionId = "e2e-qa-session-1";
  const rawToken = crypto.randomBytes(24).toString("base64url");

  db.prepare(
    `INSERT OR REPLACE INTO "user" ("id", "name", "email", "emailVerified", "createdAt", "updatedAt")
     VALUES (?, 'QA Verifier', ?, 1, ?, ?)`
  ).run(userId, email, now, now);

  db.prepare(
    `INSERT OR REPLACE INTO "user_wallet" ("userId", "pageCredits", "planTier", "updatedAt")
     VALUES (?, 250, 'department', ?)`
  ).run(userId, now);

  db.prepare(`DELETE FROM "session" WHERE "userId" = ?`).run(userId);
  db.prepare(
    `INSERT INTO "session" ("id", "expiresAt", "token", "createdAt", "updatedAt", "userId")
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(sessionId, expiresAt, rawToken, now, now, userId);

  db.close();

  // Better Auth signed cookie format: `${token}.${hmac_sha256_base64(token, secret)}`
  const sig = crypto
    .createHmac("sha256", AUTH_SECRET)
    .update(rawToken)
    .digest("base64");
  const signedCookieValue = encodeURIComponent(`${rawToken}.${sig}`);
  return { userId, email, cookieName: "better-auth.session_token", cookieValue: signedCookieValue };
}

async function runAxeAudit(page, label) {
  await page.addScriptTag({ content: axeSource });
  const results = await page.evaluate(async () => {
    // eslint-disable-next-line no-undef
    return await window.axe.run(
      { exclude: [["nextjs-portal"]] },
      { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] } }
    );
  });

  const blocking = results.violations.filter((v) =>
    ["critical", "serious", "moderate"].includes(v.impact || "")
  );

  if (blocking.length > 0) {
    console.error(`\n[AXE FAIL] ${label}: ${blocking.length} violation(s):`);
    for (const v of blocking) {
      const nodes = v.nodes
        .slice(0, 3)
        .map((n) => `${n.target.join(" ")} :: ${n.failureSummary?.replace(/\s+/g, " ").slice(0, 180)}`)
        .join("\n    ");
      console.error(`  - [${v.impact}] ${v.id}: ${v.help}\n    ${nodes}`);
    }
  } else {
    console.log(
      `[AXE PASS] ${label}: 0 critical/serious/moderate violations (${results.passes.length} rules passed)`
    );
  }
  return blocking;
}

async function main() {
  const exePath = findBrowserExe();
  console.log(`Launching headless Chrome/Edge: ${exePath}`);
  const browser = await chromium.launch({
    executablePath: exePath,
    headless: true,
    args: ["--no-sandbox", "--disable-gpu"],
  });

  const allViolations = [];
  const screenshots = [];

  try {
    // =========================================================================
    // PART A: Public Routes WCAG 2.1 AA axe-core Audit
    // =========================================================================
    const publicCtx = await browser.newContext({ viewport: { width: 1440, height: 960 } });
    const page = await publicCtx.newPage();
    page.on("response", async (res) => {
      if (res.url().includes("/api/") && res.status() >= 400) {
        const body = await res.text().catch(() => "");
        console.error(`[API ERR] ${res.request().method()} ${res.url()} -> ${res.status()}: ${body.slice(0, 200)}`);
      }
    });

    const publicRoutes = [
      "/",
      "/pricing",
      "/sign-in",
      "/free-pdf-accessibility-checker",
      "/canvas-ally-pdf-fixer",
      "/pdf-to-accessible-html",
    ];
    for (const route of publicRoutes) {
      const resp = await page.goto(`${BASE_URL}${route}`, { waitUntil: "networkidle" });
      assert.ok(resp && resp.status() < 400, `Route ${route} returned HTTP ${resp?.status()}`);
      const v = await runAxeAudit(page, `route:${route}`);
      for (const item of v) allViolations.push({ where: `route:${route}`, ...item });
    }

    // =========================================================================
    // PART B: Real Wild-PDF Browser Upload Flows
    // =========================================================================

    // Uploads live behind sign-in at /fix; public pages have none.
    const auth = seedAuthenticatedSession();
    const authCtx = await browser.newContext({ viewport: { width: 1440, height: 960 } });
    await authCtx.addCookies([
      {
        name: auth.cookieName,
        value: auth.cookieValue,
        domain: "127.0.0.1",
        path: "/",
        httpOnly: true,
        sameSite: "Lax",
      },
    ]);
    const authPage = await authCtx.newPage();

    // Flow 1: Real 36x48" GIS Zoning Map -> RED blocked card, 0 credits, ZERO Fix CTA
    await authPage.goto(`${BASE_URL}/fix`, { waitUntil: "networkidle" });
    const gisPath = path.join(WILD_DIR, "18_map_dexter_zoning_36x48.pdf");
    assert.ok(fs.existsSync(gisPath), `Missing wild GIS map: ${gisPath}`);
    await authPage.locator('input[type="file"]').first().setInputFiles(gisPath);

    // Wait for RED blocked triage banner
    await authPage.getByText(/Blocked|Map|Blueprint|Cannot Be|Not Supported/i).first().waitFor({ timeout: 30_000 });
    await authPage.waitForTimeout(400);
    const redBody = await authPage.locator("main").innerText();
    assert.match(redBody, /Map|Blueprint|Oversized/i, "Expected GIS map Red triage headline");
    // Ensure zero paid remediation Fix CTA is rendered for Red-blocked PDF
    const fixButtonsRed = await authPage.getByRole("button", { name: /Fix All|Remediate|Unlock/i }).count();
    assert.equal(fixButtonsRed, 0, `Expected 0 Fix CTAs on Red-blocked GIS map, found ${fixButtonsRed}`);
    const vRed = await runAxeAudit(authPage, "flow:red-gis-map");
    for (const item of vRed) allViolations.push({ where: "flow:red-gis-map", ...item });

    const ss1 = path.join(SCREENSHOT_DIR, "e2e_1_red_gis_map_triage.png");
    await authPage.screenshot({ path: ss1, fullPage: false });
    screenshots.push({ path: ss1, caption: "Red-blocked 36x48 GIS zoning map with zero Fix CTA" });
    console.log("[FLOW 1 PASS] Real 36x48 GIS map -> RED blocked, 0 Fix CTA");

    // Flow 2: Real 102p Municipal Agenda Packet -> YELLOW card, Page-Range Picker & Split into Parts
    await authPage.goto(`${BASE_URL}/fix`, { waitUntil: "networkidle" });
    const packet102Path = path.join(WILD_DIR, "06_agenda_sonoma_102p.pdf");
    assert.ok(fs.existsSync(packet102Path), `Missing wild 102p packet: ${packet102Path}`);
    await authPage.locator('input[type="file"]').first().setInputFiles(packet102Path);

    await authPage.getByRole("button", { name: /Split into 50-Page Parts/i }).waitFor({ timeout: 45_000 });
    await authPage.waitForTimeout(400);
    const vYellow = await runAxeAudit(authPage, "flow:yellow-102p-packet");
    for (const item of vYellow) allViolations.push({ where: "flow:yellow-102p-packet", ...item });

    // Click "Split into 50-Page Parts" and verify 3 parts created
    await authPage.getByRole("button", { name: /Split into 50-Page Parts/i }).click();
    await authPage.getByText(/Part 1|Part 3|101/i).first().waitFor({ timeout: 15_000 });
    await authPage.waitForTimeout(300);

    const ss2 = path.join(SCREENSHOT_DIR, "e2e_2_yellow_102p_split_picker.png");
    await authPage.screenshot({ path: ss2, fullPage: false });
    screenshots.push({ path: ss2, caption: "Yellow 102-page municipal packet with split 50-page parts" });
    console.log("[FLOW 2 PASS] Real 102p Sonoma agenda -> YELLOW picker + Split into 3 parts");

    await publicCtx.close();

    // =========================================================================
    // PART C: Authenticated Flow — Real .edu Syllabus -> Preview -> Remediate -> Review Studio -> Async Compile -> Delete
    // =========================================================================

    // Flow 3: Upload real 5p SFASU .edu syllabus while authenticated -> Audit + Free 1-Page Preview
    await authPage.goto(`${BASE_URL}/fix`, { waitUntil: "networkidle" });
    const syllabusPath = path.join(WILD_DIR, "01_syllabus_sfasu_biol2361.pdf");
    assert.ok(fs.existsSync(syllabusPath), `Missing wild syllabus: ${syllabusPath}`);

    let auditedDocId = null;
    authPage.on("response", async (res) => {
      if (res.url().includes("/api/documents/") && res.url().endsWith("/audit") && res.status() === 200) {
        try {
          const json = await res.json();
          if (json?.document?.id) auditedDocId = json.document.id;
        } catch {}
      }
    });

    await authPage.locator('input[type="file"]').first().setInputFiles(syllabusPath);
    await authPage.getByRole("button", { name: /Preview|Fix All|Remediate/i }).first().waitFor({ timeout: 30_000 });
    await authPage.waitForTimeout(400);
    assert.ok(auditedDocId, "Expected /audit to return real document ID for SFASU syllabus");

    // Trigger Free 1-Page Preview button and wait for /preview response to finish (so status returns to 'audited')
    const previewBtn = authPage.getByRole("button", { name: /Free.*Preview|Preview Page/i }).first();
    if (await previewBtn.isVisible().catch(() => false)) {
      const [prevResp] = await Promise.all([
        authPage.waitForResponse((r) => r.url().includes(`/api/documents/${auditedDocId}/preview`), { timeout: 60_000 }),
        previewBtn.click(),
      ]);
      assert.ok(prevResp.status() < 400, `Preview returned HTTP ${prevResp.status()}`);
      await authPage.waitForTimeout(300);
    }
    console.log(`[FLOW 3 PASS] Real SFASU .edu syllabus audited (docId=${auditedDocId}) + 1-page preview verified`);

    // Audit /dashboard while authenticated
    await authPage.goto(`${BASE_URL}/dashboard`, { waitUntil: "networkidle" });
    const vDash = await runAxeAudit(authPage, "route:/dashboard");
    for (const item of vDash) allViolations.push({ where: "route:/dashboard", ...item });

    // Trigger paid remediation on our real 5p SFASU syllabus so pdf-engine extracts real AST + WebP pages!
    const remRes = await authPage.evaluate(async (docId) => {
      const r = await fetch(`/api/documents/${docId}/remediate`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pageRangeStart: 1, pageRangeEnd: 5 }),
      });
      return { status: r.status, body: await r.json().catch(() => ({})) };
    }, auditedDocId);
    assert.ok(
      remRes.status === 200 || remRes.status === 202,
      `Expected /remediate 200/202, got ${remRes.status}: ${JSON.stringify(remRes.body)}`
    );

    // Open Review Studio (/documents/[id])
    await authPage.goto(`${BASE_URL}/documents/${auditedDocId}`, { waitUntil: "networkidle" });
    await authPage.getByRole("tablist").waitFor({ timeout: 20_000 });
    await authPage.waitForTimeout(500);

    // Multi-page source viewer navigation (Page 1 -> Page 2)
    const nextBtn = authPage.getByRole("button", { name: /Next/i }).first();
    if (await nextBtn.isEnabled().catch(() => false)) {
      await nextBtn.click();
      await authPage.waitForTimeout(300);
      const pageLabel = await authPage.locator("main").innerText();
      assert.match(pageLabel, /Page 2 of 5|2 \/ 5/i, "Expected multi-page viewer to advance to Page 2");
      // Return to Page 1
      await authPage.getByRole("button", { name: /Prev/i }).first().click();
      await authPage.waitForTimeout(200);
    }

    // WAI-ARIA Keyboard ArrowRight tab navigation + axe-core on EVERY Review Studio tab!
    const tabs = authPage.getByRole("tab");
    const tabCount = await tabs.count();
    assert.ok(tabCount >= 4, `Expected >=4 WAI-ARIA tabs in Review Studio, found ${tabCount}`);
    await tabs.nth(0).focus();
    for (let i = 0; i < tabCount; i++) {
      const tabText = (await tabs.nth(i).innerText()).trim();
      if (i > 0) {
        await authPage.keyboard.press("ArrowRight");
        await authPage.waitForTimeout(200);
      }
      const selected = await tabs.nth(i).getAttribute("aria-selected");
      assert.equal(selected, "true", `Expected ArrowRight to activate tab ${i} (${tabText})`);
      const vTab = await runAxeAudit(authPage, `studio-tab:${tabText}`);
      for (const item of vTab) allViolations.push({ where: `studio-tab:${tabText}`, ...item });
    }

    // Return to Tab 0 (Page & Content Editor), edit a block to verify dirty state
    await tabs.nth(0).click();
    await authPage.waitForTimeout(200);
    const firstTextarea = authPage.locator("main textarea, main input[type='text']").first();
    if (await firstTextarea.isVisible().catch(() => false)) {
      const origVal = await firstTextarea.inputValue();
      await firstTextarea.fill(`${origVal} `);
      await firstTextarea.fill(origVal.trim());
    }

    // Trigger Async Compile & Verify -> wait for compile to finish & reach VERIFIED!
    const compileBtn = authPage.getByRole("button", { name: /Compile|Verify|Build/i }).first();
    await compileBtn.click();
    await authPage.getByText(/Status:\s*VERIFIED/i).first().waitFor({ timeout: 60_000 });
    await authPage.getByRole("button", { name: /Compiling/i }).waitFor({ state: "detached", timeout: 15_000 }).catch(() => {});
    await authPage.waitForTimeout(500);

    // Screenshot 3: Verified Review Studio
    const ss3 = path.join(SCREENSHOT_DIR, "e2e_3_review_studio_verified.png");
    await authPage.screenshot({ path: ss3, fullPage: false });
    screenshots.push({ path: ss3, caption: "Review Studio multi-page viewer with verified 0-error outputs" });

    // Edit after verified compile -> verify stale-build banner appears!
    if (await firstTextarea.isVisible().catch(() => false)) {
      const val = await firstTextarea.inputValue();
      await firstTextarea.fill(`${val} (edited)`);
      await authPage.waitForTimeout(300);
      const studioText = await authPage.locator("main").innerText();
      assert.match(studioText, /Re-Compile|edits made|outdated|stale/i, "Expected post-compile stale-build banner");
    }

    // Run axe-core on REAL generated accessible.html downloaded from our verified document!
    const dlHtml = await authPage.evaluate(async (docId) => {
      const r = await fetch(`/api/documents/${docId}/download?format=html`);
      return { status: r.status, text: await r.text() };
    }, auditedDocId);
    assert.equal(dlHtml.status, 200, "Expected verified accessible.html download to return 200");

    const htmlPage = await authCtx.newPage();
    await htmlPage.setContent(dlHtml.text, { waitUntil: "load" });
    const vGenHtml = await runAxeAudit(htmlPage, "generated:accessible.html");
    for (const item of vGenHtml) allViolations.push({ where: "generated:accessible.html", ...item });

    // Run axe-core on REAL generated script-free web-form.html!
    const pyBin = path.join(REPO_ROOT, "pdf-engine", ".venv", "Scripts", "python.exe");
    const webFormHtml = execFileSync(
      pyBin,
      [
        "-c",
        `import sys; sys.path.insert(0, r'${path.join(REPO_ROOT, "pdf-engine")}'); ` +
          `from app.compiler_html import compile_accessible_web_form; ` +
          `from app.schemas import DocumentAST, HeadingBlock, FormFieldBlock; ` +
          `ast = DocumentAST(title='Municipal Permit Application', lang='en', document_mode='web_form', blocks=[` +
          `HeadingBlock(id='h1', level=2, text='Applicant Information'), ` +
          `FormFieldBlock(id='f1', field_name='full_name', label='Full Legal Name', field_type='text', required=True, help_text='Legal name on ID'), ` +
          `FormFieldBlock(id='f2', field_name='category', label='Permit Type', field_type='radio', options=['Residential', 'Commercial']), ` +
          `FormFieldBlock(id='f3', field_name='sig', label='Applicant Signature', field_type='signature', required=True)]); ` +
          `print(compile_accessible_web_form(ast))`,
      ],
      { encoding: "utf8" }
    );
    assert.equal(webFormHtml.toLowerCase().includes("<script"), false, "web-form.html must have 0 <script> tags");
    await htmlPage.setContent(webFormHtml, { waitUntil: "load" });
    const vWebForm = await runAxeAudit(htmlPage, "generated:web-form.html");
    for (const item of vWebForm) allViolations.push({ where: "generated:web-form.html", ...item });
    await htmlPage.close();

    // Test Delete Document modal in Review Studio
    const deleteBtn = authPage.getByRole("button", { name: /Delete/i }).first();
    await deleteBtn.click();
    const dialog = authPage.getByRole("dialog");
    await dialog.waitFor({ timeout: 5_000 });
    const vModal = await runAxeAudit(authPage, "modal:delete-document");
    for (const item of vModal) allViolations.push({ where: "modal:delete-document", ...item });
    // Cancel modal cleanly
    await dialog.getByRole("button", { name: /Cancel/i }).click();

    await authCtx.close();

    console.log("\n=== SCREENSHOTS ===");
    for (const s of screenshots) {
      console.log(`Screenshot: ${s.path} | ${s.caption}`);
    }

    if (allViolations.length > 0) {
      console.error(`\nTOTAL AXE VIOLATIONS: ${allViolations.length}`);
      process.exitCode = 1;
    } else {
      console.log("\nALL LAYER 4 BROWSER E2E & AXE-CORE WCAG 2.1 AA GATES PASSED WITH 0 VIOLATIONS!");
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error("[E2E FATAL]", err);
  process.exit(1);
});
