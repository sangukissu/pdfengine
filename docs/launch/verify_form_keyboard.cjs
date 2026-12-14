/** Offline verification of the generated public web forms in headless Chrome.
 * Usage: set NODE_PATH to a playwright-core installation. Pass the candidate directory.
 */
const assert = require("node:assert/strict");
const { resolve } = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright-core");

async function check(browser, base, path, expected) {
  const page = await browser.newPage({ offline: true, javaScriptEnabled: false });
  try {
    await page.goto(pathToFileURL(resolve(base, path, "outputs/v1/web-form.html")).href);
    const all = page.locator("input, textarea, select");
    const controls = await all.evaluateAll(nodes => nodes.map(el => ({
      name: el.name, id: el.id, type: el.type, checked: el.checked,
      label: el.getAttribute("aria-label") || el.labels?.[0]?.textContent.trim(),
      legend: el.closest("fieldset")?.querySelector("legend")?.textContent.trim()
    })));
    const stops = [...new Set(controls.map(c => c.name))];
    assert.equal(stops.length, expected);
    const visited = new Set();
    const picks = new Set();
    for (const name of stops) {
      await page.keyboard.press("Tab");
      const active = () => page.evaluate(() => {
        const { id, name, type, tagName, checked } = document.activeElement;
        return { id, name, type, tagName, checked };
      });
      let focus = await active();
      // Chrome tabs through month, day and year inside a single date control.
      // Skip links and source links can also precede the next answer.
      for (let n = 0; n < 20; n++) {
        if (focus.tagName !== "A" && !(focus.type === "date" && visited.has(focus.name))) break;
        await page.keyboard.press("Tab");
        focus = await active();
      }
      const id = focus.id;
      const control = controls.find(c => c.id === id);
      assert.equal(control?.name, name, path + " focus at " + id);
      assert.ok(control.label && /[\p{L}\p{N}]/u.test(control.label), path + " label at " + id);
      assert.ok(!visited.has(name));
      visited.add(name);
      if (control.type === "radio") {
        assert.ok(control.legend);
        const options = controls.filter(c => c.name === name);
        const initial = options.find(c => c.checked) || options[0];
        assert.equal(id, initial.id);
        await page.keyboard.press("ArrowRight");
        const selected = options[(options.indexOf(initial)+1) % options.length];
        assert.equal((await active()).id, selected.id);
        assert.equal((await active()).checked, true);
        picks.add(selected.id);
      } else if (control.type === "checkbox") {
        await page.keyboard.press("Space");
        assert.equal((await active()).checked, !control.checked);
        if (!control.checked) picks.add(id);
      }
    }
    const checked = await page.locator(":checked").evaluateAll(nodes => nodes.map(n => n.id));
    assert.deepEqual(new Set(checked), picks, path + " changes to earlier selections");
    console.log(path, visited.size, "answers reached,", controls.length, "controls,", picks.size, "selections");
  } finally {
    await page.close();
  }
}

async function main() {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    console.log("Chrome", browser.version());
    const cases = process.argv.includes("--final") ? {
      "offline/A6": 57, "offline/C5": 34, "offline/G5": 14
    } : {
      "replay/A2": 34, "replay/C1": 9, "replay/C2": 97, "replay/G4": 39, "offline/C4": 184
    };
    for (const [path, count] of Object.entries(cases)) await check(browser, process.argv[2], path, count);
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
