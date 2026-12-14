// Edit through the real React cards and reload the serialized review document.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require(path.join(process.env.E2E_DEPS_DIR, "playwright-core"));
const { build } = createRequire(require.resolve("tsx"))("esbuild");
const { outputFiles } = await build({
  stdin: {
    loader: "tsx", resolveDir: process.cwd(),
    contents: `
      import { createRoot } from "react-dom/client";
      import { useState } from "react";
      import { BlockEditorCard } from "./src/components/studio/block-editor-card";
      import { buildLiveHtmlPreview } from "./src/components/studio/studio-helpers";
      import { editorCopy } from "./src/lib/a11y/editor-math";
      import { DocumentASTSchema, buildScreenReaderScript, validateSlimAst } from "./src/lib/a11y/ast-schema";
      const runs = [{text:"Find "}, {text:"x^2", math_latex:"x^2", math_spoken:"x squared"},
                    {text:" now"}, {text:"3",sup:true}];
      const start = DocumentASTSchema.parse({title:"Unit", blocks:[
        {type:"paragraph",id:"p",runs},
        {type:"list",id:"l",items:[{runs}]},
        {type:"quote",id:"q",runs},
        {type:"math",id:"m",latex:"\\\\frac{1}{x}",spoken_alt:"1 over x",display:true},
        {type:"table",id:"t",header_rows:2,rows:[
          [{text:"Term",rowspan:2},{text:"Total",colspan:2}],
          [{text:"East"},{text:"West"}],
          [{text:"Value"},{runs},{text:"A\\nB"}]
        ]}
      ]});
      const noop = () => {};
      function Test(){
        const [ast,set] = useState(start);
        window.editorCopy = editorCopy;
        window.snapshot = () => {
          const result = validateSlimAst(ast);
          if (!result.ok) throw Error(result.code);
          const saved = DocumentASTSchema.parse(JSON.parse(result.serialized));
          return {saved,preview:buildLiveHtmlPreview(saved),script:buildScreenReaderScript(saved)};
        };
        return ast.blocks.map(block => <BlockEditorCard key={block.id} block={block}
          onFocus={noop} onChange={next=>set({...ast,blocks:ast.blocks.map(b=>b.id===next.id?next:b)})} />);
      }
      createRoot(document.getElementById("root")).render(<Test/>);`,
  },
  bundle: true, write: false, format: "iife", jsx: "automatic", define: { "process.env": '{"NODE_ENV":"production"}' },
});

const browser = await chromium.launch({ executablePath: process.env.CHROME_EXE });
try {
  const page = await browser.newPage({ offline: true });
  page.setDefaultTimeout(10000);
  page.on("pageerror", e => console.error(e.message));
  await page.setContent('<main id="root"></main>');
  await page.addScriptTag({ content: outputFiles[0].text });
  await page.locator("#studio-block-p").waitFor();
  for (const id of ["p", "l", "q", "t"]) {
    const card = page.locator("#studio-block-" + id);
    await card.getByRole("textbox", {name:/^Text 1/}).fill("Calculate ");
    assert.equal(await card.getByLabel("How a screen reader says formula 2").inputValue(), "x squared");
    await card.getByLabel("Formula 2 (LaTeX)").fill("x^4");
    assert.equal(await card.getByLabel("How a screen reader says formula 2").inputValue(), "");
    await card.getByLabel("How a screen reader says formula 2").fill("x to the fourth");
  }
  const mathCard = page.locator("#studio-block-m");
  await mathCard.getByLabel("Formula (LaTeX)").fill("x^3");
  const changed = await page.evaluate(() => window.snapshot());
  assert.equal(changed.saved.blocks[3].spoken_alt, "");
  assert.doesNotMatch(JSON.stringify(changed), /1 over x/);
  await mathCard.getByLabel("Formula (LaTeX)").fill("\\sqrt{x}");
  await mathCard.getByLabel("How a screen reader says it").fill("square root of x");
  assert.equal(await page.getByText("Make heading").count(), 0);
  assert.equal(await page.getByLabel("Row 2, column 2").inputValue(), "East");
  assert.equal(await page.getByLabel("Row 3, column 3").inputValue(), "A\nB");
  await page.getByRole("button", {name:"Add row"}).click();
  await page.getByLabel("Row 4, column 3").fill("42");
  const { saved, preview, script } = await page.evaluate(() => window.snapshot());
  const [p,l,q,m,t] = saved.blocks;
  for (const runs of [p.runs,l.items[0].runs,q.runs,t.rows[2][1].runs]) {
    assert.equal(runs[0].text,"Calculate ");
    assert.equal(runs[1].math_latex,"x^4");
    assert.equal(runs[1].text,"x^4");
    assert.equal(runs[1].math_spoken,"x to the fourth");
    assert.equal(runs[2].text," now");
    assert.equal(runs[3].sup,true);
  }
  assert.equal(m.latex, "\\sqrt{x}");
  assert.equal(m.spoken_alt, "square root of x");
  assert.equal(t.rows[3].length, 3);
  assert.equal(t.rows[3][2].text, "42");
  assert.equal((preview.match(/x to the fourth/g) || []).length,4);
  assert.match(preview, /square root of x/);
  for (const id of ["p", "l", "q"]) {
    assert.match(script.find(line => line.id === id).spoken, /x to the fourth/);
  }
  assert.equal(script.find(line => line.id === "m").spoken, "square root of x");
  // Clearing an inline formula clears its fallback text too (never resurrects stale x^2).
  await page.locator("#studio-block-p").getByLabel("Formula 2 (LaTeX)").fill("");
  await mathCard.getByLabel("Formula (LaTeX)").fill("");
  const cleared = await page.evaluate(() => window.snapshot());
  assert.equal(cleared.saved.blocks[0].runs[1].text, "");
  assert.equal(cleared.saved.blocks[0].runs[1].math_latex, "");
  assert.ok(!cleared.saved.blocks[0].runs[1].math_spoken);
  assert.equal(cleared.saved.blocks[3].spoken_alt, "");
  assert.doesNotMatch(cleared.preview, /square root of x/);
  assert.doesNotMatch(cleared.preview, /x\^2/);
  // Keep fenced grids readable and reject anonymous layout tables.
  const mathCopy = await page.evaluate(() => {
    const sample = [
      '<div role="math" aria-label="integral from a to b of f of x d x"><math display="block"><mrow><msubsup><mo>&#x222B;</mo><mrow><mi>a</mi></mrow><mrow><mi>b</mi></mrow></msubsup><mi>f</mi><mo>(</mo><mi>x</mi><mo>)</mo><mi>d</mi><mi>x</mi></mrow></math></div>',
      '<div role="math" aria-label="union from i equals 1 to n of A sub i"><math display="block"><mrow><munderover><mo>&#x22C3;</mo><mrow><mi>i</mi><mo>=</mo><mn>1</mn></mrow><mi>n</mi></munderover><msub><mi>A</mi><mi>i</mi></msub></mrow></math></div>',
      '<span role="math" aria-label="A bar"><math display="inline"><mover><mi>A</mi><mo>&#x00AF;</mo></mover></math></span>',
    ].join("");
    const ok = window.editorCopy(sample);
    let matrixThrew = false;
    try {
      window.editorCopy('<div role="math" aria-label="m"><math><mtable><mtr><mtd><mn>1</mn></mtd></mtr></mtable></math></div>');
    } catch (err) {
      matrixThrew = /Unsupported formula structure/.test(String(err));
    }
    const grid = '<mtable><mtr><mtd><mn>1</mn></mtd><mtd><mn>2</mn></mtd></mtr><mtr><mtd><mn>3</mn></mtd><mtd><mn>4</mn></mtd></mtr></mtable>';
    const matrix = window.editorCopy('<div role="math" aria-label="matrix"><math><mrow><mo>(</mo>' + grid + '<mo>)</mo></mrow></math></div>');
    const cases = window.editorCopy('<div role="math" aria-label="cases"><math><mrow><mo>{</mo>' + grid + '</mrow></math></div>');
    return { ok, matrixThrew, matrix, cases };
  });
  assert.equal(mathCopy.ok.math, true);
  assert.doesNotMatch(mathCopy.ok.html, /<math\b/i);
  assert.match(mathCopy.ok.html, /<sub>a<\/sub><sup>b<\/sup>/);
  assert.match(mathCopy.ok.html, /<sub>i=1<\/sub><sup>n<\/sup>/);
  assert.match(mathCopy.ok.html, /A\u0304/);
  assert.equal(mathCopy.matrixThrew, true);
  assert.ok(mathCopy.matrix.html.includes("([1, 2]; [3, 4])"));
  assert.ok(mathCopy.cases.html.includes("{1, 2; 3, 4"));
  console.log("Paragraph, list, quote, table, formula edits, clearing, and editorCopy survived verification.");
} finally {
  await browser.close();
}
