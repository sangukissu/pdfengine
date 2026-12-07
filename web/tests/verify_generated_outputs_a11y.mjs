/**
 * Live Chromium axe-core (WCAG 2.0 / 2.1 / 2.2 AA) + CDP Accessibility Tree
 * verification suite for engine-generated accessible HTML and Web Forms.
 *
 * Audits:
 *   1. Public showcase files under web/public/examples/ (archives-memo, subpoena-form)
 *   2. Freshly compiled engine stress fixtures (complex H43 merged table, math, footnotes,
 *      fill-in blanks, language-of-parts, internal #page-N links, and full interactive web form)
 *
 * Usage (from web/):
 *   node tests/verify_generated_outputs_a11y.mjs
 */

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const E2E_DEPS_DIR =
  process.env.E2E_DEPS_DIR ||
  "C:/Users/harva/.gemini/antigravity/brain/0809bc26-edbb-4a7f-b1fb-7eddaca9d3dd/scratch/e2e-deps/node_modules";

const { chromium } = require(path.join(E2E_DEPS_DIR, "playwright-core"));
const axeSource = fs.readFileSync(path.join(E2E_DEPS_DIR, "axe-core", "axe.min.js"), "utf8");

const WEB_DIR = process.cwd();
const REPO_ROOT = path.resolve(WEB_DIR, "..");
const EXAMPLES_DIR = path.join(WEB_DIR, "public", "examples");
const PYTHON_EXE = path.join(REPO_ROOT, "pdf-engine", ".venv", "Scripts", "python.exe");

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

function generateEngineFixtures(tmpDir) {
  const pyCode = `
import json, sys
from pathlib import Path
sys.path.insert(0, str(Path(${JSON.stringify(path.join(REPO_ROOT, "pdf-engine"))})))
from app.compiler_html import compile_wcag_html, compile_accessible_web_form
from app.schemas import (
    DocumentAST, HeadingBlock, ParagraphBlock, QuoteBlock, MathBlock,
    TableBlock, TableCell, FormFieldBlock, TextRun, ListBlock, ListItem,
)

ast = DocumentAST(
    title="Complex WCAG 2.2 AA & Screen-Reader Stress Fixture",
    lang="en",
    document_mode="web_form",
    blocks=[
        HeadingBlock(id="h1", level=2, text="Summary and Links", page=1),
        ParagraphBlock(
            id="p1",
            page=1,
            runs=[
                TextRun(text="Jump to "),
                TextRun(text="Appendix on page 2", href="#page-2"),
                TextRun(text=". Fill in the __________ District of __________. French: "),
                TextRun(text="liberté, égalité, fraternité", lang="fr"),
                TextRun(text=". See note", footnote_text="Verified against ISO 14289-1 and WCAG 2.2 AA."),
            ],
        ),
        QuoteBlock(id="q1", page=1, runs=[TextRun(text="Accessibility is essential for some and useful for all.")], attribution="W3C WAI"),
        MathBlock(id="m1", page=1, latex="E = mc^2", spoken_alt="E equals m times c squared"),
        HeadingBlock(id="h2", level=2, text="Quarterly Revenue Table", page=1),
        TableBlock(
            id="t1",
            page=1,
            caption="FY2025-2026 Revenue by Region ($M)",
            header_rows=2,
            rows=[
                [
                    TableCell(text="Region", is_header=True, rowspan=2),
                    TableCell(text="FY2025", is_header=True, colspan=2),
                    TableCell(text="FY2026", is_header=True, colspan=2),
                ],
                [
                    TableCell(text="Q1", is_header=True),
                    TableCell(text="Q2", is_header=True),
                    TableCell(text="Q1", is_header=True),
                    TableCell(text="Q2", is_header=True),
                ],
                [
                    TableCell(text="North", is_header=True),
                    TableCell(text="12.4"),
                    TableCell(text="13.1"),
                    TableCell(text="14.2"),
                    TableCell(text="15.0"),
                ],
            ],
        ),
        HeadingBlock(id="h3", level=2, text="Application Form", page=2),
        FormFieldBlock(id="f1", page=2, field_name="full_name", label="Full Legal Name", field_type="text", required=True, section="Applicant"),
        FormFieldBlock(id="f2", page=2, field_name="agree", label="I certify this statement is accurate", field_type="checkbox", required=True, section="Applicant"),
        FormFieldBlock(id="f3", page=2, field_name="format", label="Hearing Format", field_type="radio", options=["In Person", "Video"], section="Hearing"),
        FormFieldBlock(id="f4", page=2, field_name="county", label="County", field_type="select", options=["Alameda", "Marin"], section="Hearing"),
        FormFieldBlock(id="f5", page=2, field_name="notes", label="Additional Notes", field_type="textarea", section="Hearing"),
    ],
)

out_dir = Path(${JSON.stringify(tmpDir)})
html_doc, _ = compile_wcag_html(ast)
wf_doc = compile_accessible_web_form(ast)
(out_dir / "stress-page.html").write_text(html_doc, encoding="utf-8")
(out_dir / "stress-form.html").write_text(wf_doc, encoding="utf-8")
`;
  execFileSync(PYTHON_EXE, ["-c", pyCode], { stdio: "inherit" });
  return [
    {
      label: "stress-page.html (H43 table, math, blanks, footnotes, lang)",
      file: path.join(tmpDir, "stress-page.html"),
      expectBlankImg: true,
      expectTable: true,
      expectFormControls: false,
      expectMathLabel: "E equals m times c squared",
    },
    {
      label: "stress-form.html (script-free accessible web form)",
      file: path.join(tmpDir, "stress-form.html"),
      expectBlankImg: false,
      expectTable: false,
      expectFormControls: true,
      expectMathLabel: null,
    },
  ];
}

function getProp(node, propName) {
  return (node.properties || []).find((p) => p.name === propName)?.value?.value;
}

async function auditHtmlFile(context, spec) {
  assert.ok(fs.existsSync(spec.file), `Missing HTML file: ${spec.file}`);
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Accessibility.enable");

  try {
    const fileUrl = pathToFileURL(spec.file).href;
    await page.goto(fileUrl, { waitUntil: "load" });

    // 1. Run axe-core WCAG 2.0/2.1/2.2 A + AA audit
    await page.addScriptTag({ content: axeSource });
    const axe = await page.evaluate(async () => {
      // eslint-disable-next-line no-undef
      return await window.axe.run(document, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] },
      });
    });

    if (axe.violations.length > 0) {
      const summary = axe.violations
        .map(
          (v) =>
            `[${v.impact}] ${v.id}: ${v.help} -> ${v.nodes
              .slice(0, 2)
              .map((n) => n.target.join(" "))
              .join(", ")}`
        )
        .join("\n  ");
      throw new Error(`axe-core violations in ${spec.label}:\n  ${summary}`);
    }

    // 2. Inspect Chromium's live Accessibility Tree (screen-reader semantics)
    const { nodes } = await cdp.send("Accessibility.getFullAXTree");
    const activeNodes = nodes.filter((n) => !n.ignored);
    const byRole = (role) => activeNodes.filter((n) => n.role?.value === role);

    // Exactly 1 H1 and zero skipped heading levels
    const headings = byRole("heading").map((n) => ({
      level: Number(getProp(n, "level") || 0),
      name: String(n.name?.value || "").trim(),
    }));
    const h1s = headings.filter((h) => h.level === 1);
    assert.equal(h1s.length, 1, `${spec.label}: expected exactly 1 H1, got ${h1s.length}`);
    for (let i = 1; i < headings.length; i++) {
      assert.ok(
        headings[i].level <= headings[i - 1].level + 1,
        `${spec.label}: skipped heading level H${headings[i - 1].level} -> H${headings[i].level}`
      );
    }

    // Main landmark present
    assert.ok(byRole("main").length >= 1, `${spec.label}: missing <main> landmark`);

    // Zero raw underscore runs ("____") in spoken text
    const badUnderscores = activeNodes.filter((n) => {
      const role = n.role?.value;
      if (role !== "StaticText" && role !== "InlineTextBox") return false;
      return /_{4,}/.test(String(n.name?.value || ""));
    });
    assert.equal(
      badUnderscores.length,
      0,
      `${spec.label}: raw underscore runs exposed to screen readers: ${badUnderscores
        .slice(0, 3)
        .map((n) => n.name?.value)
        .join(" | ")}`
    );

    if (spec.expectBlankImg) {
      const blankImgs = byRole("image").filter((n) => String(n.name?.value || "").toLowerCase() === "blank");
      assert.ok(blankImgs.length >= 1, `${spec.label}: expected role="img" accessible name "blank" for fill-in blanks`);
    }

    if (spec.expectTable) {
      const tables = byRole("table");
      assert.ok(tables.length >= 1, `${spec.label}: expected >= 1 semantic table in AXTree`);
      const headers = [...byRole("columnheader"), ...byRole("rowheader")];
      const cells = byRole("cell");
      assert.ok(headers.length >= 1, `${spec.label}: expected table headers in AXTree`);
      assert.ok(cells.length >= 1, `${spec.label}: expected >= 1 data cell in AXTree (no header-only tables)`);
    }

    if (spec.expectMathLabel) {
      const foundMath = activeNodes.some((n) =>
        String(n.name?.value || "")
          .toLowerCase()
          .includes(spec.expectMathLabel.toLowerCase())
      );
      assert.ok(foundMath, `${spec.label}: expected math spoken label "${spec.expectMathLabel}" in AXTree`);
    }

    let controlCount = 0;
    if (spec.expectFormControls) {
      const controlRoles = new Set(["textbox", "checkbox", "radio", "combobox", "spinbutton"]);
      const controls = activeNodes.filter((n) => controlRoles.has(n.role?.value));
      controlCount = controls.length;
      assert.ok(controls.length >= 3, `${spec.label}: expected >= 3 interactive form controls, got ${controls.length}`);
      for (const ctrl of controls) {
        const name = String(ctrl.name?.value || "").trim();
        assert.ok(name.length > 0, `${spec.label}: unlabeled ${ctrl.role?.value} control in AXTree`);
      }

      // Verify keyboard Tab reaches form controls
      let focusedControl = false;
      for (let step = 0; step < 15; step++) {
        await page.keyboard.press("Tab");
        const tag = await page.evaluate(() => document.activeElement?.tagName?.toLowerCase() || "");
        if (["input", "select", "textarea"].includes(tag)) {
          focusedControl = true;
          break;
        }
      }
      assert.ok(focusedControl, `${spec.label}: keyboard Tab did not reach any form control`);
    }

    console.log(
      `[PASS] ${spec.label} | axe: 0 violations (${axe.passes.length} rules passed) | ` +
        `AXTree: ${headings.length} headings, ${byRole("table").length} tables, ${controlCount} controls`
    );
  } finally {
    await cdp.detach().catch(() => {});
    await page.close();
  }
}

async function main() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "a11ypdf-axe-"));
  const browser = await chromium.launch({
    executablePath: findBrowserExe(),
    headless: true,
    args: ["--disable-gpu", "--no-sandbox"],
  });

  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const specs = [
      {
        label: "examples/nasa-scan/page.html",
        file: path.join(EXAMPLES_DIR, "nasa-scan", "page.html"),
        expectBlankImg: false,
        expectTable: false,
        expectFormControls: false,
        expectMathLabel: null,
      },
      {
        label: "examples/archives-memo/page.html",
        file: path.join(EXAMPLES_DIR, "archives-memo", "page.html"),
        expectBlankImg: false,
        expectTable: false,
        expectFormControls: false,
        expectMathLabel: null,
      },
      {
        label: "examples/subpoena-form/page.html",
        file: path.join(EXAMPLES_DIR, "subpoena-form", "page.html"),
        expectBlankImg: true,
        expectTable: false,
        expectFormControls: false,
        expectMathLabel: null,
      },
      {
        label: "examples/subpoena-form/web-form.html",
        file: path.join(EXAMPLES_DIR, "subpoena-form", "web-form.html"),
        expectBlankImg: false,
        expectTable: false,
        expectFormControls: true,
        expectMathLabel: null,
      },
      ...generateEngineFixtures(tmpDir),
    ];

    for (const spec of specs) {
      await auditHtmlFile(context, spec);
    }

    console.log(`\nALL ${specs.length} GENERATED HTML/FORM OUTPUTS PASSED axe-core WCAG 2.2 AA + AXTree CHECKS.`);
  } finally {
    await browser.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error("\n[A11Y AUDIT FAILED]", err.message || err);
  process.exit(1);
});
