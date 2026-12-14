/** Offline publication checks. Pass --final for the eight final cases. */
const { chromium } = require("playwright-core");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const axe = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const stage = process.argv.includes("--final") ? "final" : "development";
const manifest = require("./acceptance.json").filter(c => c.stage === stage && c.id !== "I4");

async function inspect(page, id, type, source) {
  const html = type === "snippet"
    ? '<!doctype html><html lang="en"><head><title>Publisher</title></head><body style="margin:16px"><main>' + source + '</main></body></html>'
    : source;
  await page.setContent(html);
  const layout = await page.evaluate(() => {
    const all = selector => [...document.querySelectorAll(selector)];
    const overflow = document.documentElement.scrollWidth - innerWidth;
    const bad = overflow ? all("main *").filter(el => {
      if (el.closest(".table-wrap,.math-block") && getComputedStyle(el.closest(".table-wrap,.math-block")).overflowX === "auto") return false;
      return el.getBoundingClientRect().right > innerWidth + 1;
    }).slice(0, 3).map(el => el.tagName + ":" + el.innerText?.slice(0, 22)) : [];
    const missing = all('a[href^="#"]').filter(el => el.hash && !document.getElementById(el.hash.slice(1))).length;
    const headers = all("[headers]").filter(el => el.getAttribute("headers").split(/\s+/).some(h =>
      !h || document.getElementById(h)?.closest("table") !== el.closest("table"))).length;
    const ids = all("[id]").map(el => el.id);
    return { overflow, bad, missing, headers, duplicate: ids.length - new Set(ids).size,
      controls: all("input,select,textarea").length, tables: all("table").length,
      links: all("a[href]").length, headings: all("h1,h2,h3,h4,h5,h6").length };
  });
  const session = await page.context().newCDPSession(page);
  const { nodes } = await session.send("Accessibility.getFullAXTree");
  await session.detach();
  const exposed = nodes.filter(n => !n.ignored);
  const role = n => n.role?.value;
  const unnamed = exposed.filter(n => /^(link|textbox|combobox|radio|checkbox|heading|Date|spinbutton)$/.test(role(n)) && !n.name?.value?.trim());
  const roles = {};
  for (const key of ["heading","link","table"]) roles[key] = exposed.filter(n => role(n) === key).length;
  const failures = [];
  const equations = await page.locator('.math-inline[role="img"],.math-block[role="img"]').evaluateAll(
    items => items.map(item => item.getAttribute("aria-label")));
  const graphics = exposed.filter(n => role(n) === "image").map(n => n.name?.value);
  for (const label of equations) {
    const index = graphics.indexOf(label);
    if (!label || index < 0) failures.push("missing spoken equation");
    else graphics.splice(index, 1);
  }
  if (roles.heading !== layout.headings || roles.link !== layout.links || roles.table !== layout.tables) failures.push("roles");
  if (unnamed.length) failures.push("unnamed " + unnamed.map(role).join(","));
  for (const key of ["overflow","duplicate","missing","headers"]) if (layout[key]) failures.push(key + "=" + layout[key]);
  // The separate form test checks Tab through date components and mutually exclusive choices.
  if (type !== "form") {
    for (const stop of await page.locator('a[href],.table-wrap,.math-block[tabindex="0"]').all()) {
      await page.keyboard.press("Tab");
      if (!await stop.evaluate(el => el === document.activeElement && el.matches(":focus-visible"))) {
        failures.push("keyboard order");
        break;
      }
    }
  }
  let scrolling = 0;
  for (const region of await page.locator(".table-wrap").all()) {
    if (!await region.evaluate(el => getComputedStyle(el).overflowWrap === "normal")) failures.push("split table words");
    if (!await region.evaluate(el => el.scrollWidth > el.clientWidth + 1)) continue;
    scrolling++;
    await region.focus();
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(() => document.activeElement.scrollLeft > 0, null, { timeout: 1000 })
      .catch(() => failures.push("unscrollable table"));
    if (await page.evaluate(() => window.scrollX !== 0)) failures.push("page scrolled sideways");
  }
  await page.addScriptTag({ content: axe });
  const issues = await page.evaluate(async () => {
    const result = await axe.run(document, { runOnly: { type:"tag", values:["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"] } });
    return result.violations.map(v => [v.id, v.impact, v.nodes.length, v.nodes[0]?.target?.join(" ")]);
  });
  if (issues.length) failures.push(...issues.map(i => i.join(" ")));
  if (failures.length) console.log(id, type, failures, layout.bad);
  return { id, type, ...layout, scrolling, equations: equations.length, roles, failures };
}

async function main() {
  const browser = await chromium.launch(process.env.CHROME_EXE ? { executablePath: process.env.CHROME_EXE } : { channel: "chrome" });
  const results = [];
  try {
    const context = await browser.newContext({ viewport: { width: 320, height: 700 }, offline: true });
    await context.route("**/*", route => route.abort());
    const publish = process.argv.includes("--editor") ? await require("./editor_roundtrip.cjs")(context) : null;
    for (const { id } of manifest) {
      const mode = fs.existsSync(path.resolve(process.argv[2], "replay", id)) ? "replay" : "offline";
      const dir = path.resolve(process.argv[2], mode, id, "outputs/v1");
      for (const [type, file] of Object.entries({ page:"accessible", snippet:"canvas-snippet", form:"web-form" })) {
        const src = path.join(dir, file + ".html");
        if (type === "form" && !fs.existsSync(src)) continue;
        const page = await context.newPage();
        const source = fs.readFileSync(src, "utf8");
        results.push(await inspect(page, id, type, source));
        await page.close();
        if (type === "snippet" && publish) {
          const { html, lost } = await publish(source);
          const published = await context.newPage();
          const result = await inspect(published, id, type, html);
          if (lost.length) console.log(id, "editor changed", lost);
          results.push({ ...result, type: "editor", failures: [...result.failures, ...lost] });
          await published.close();
        }
      }
    }
    console.log(browser.version(), results.length, "exports,", results.filter(x => x.failures.length).length, "with failures");
    if (process.argv[3] && !process.argv[3].startsWith("--")) fs.writeFileSync(process.argv[3], JSON.stringify(results, null, 2));
    const requiredForms = stage === "final" ? ["A6", "C5"] : ["A2", "G4", "C1", "C2", "C4"];
    for (const id of requiredForms) assert.ok(results.some(r => r.id === id && r.type === "form"), id);
    assert.equal(results.filter(r => r.type !== "form").length, manifest.length * (publish ? 3 : 2));
    if (results.some(x => x.failures.length)) process.exitCode = 1;
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
