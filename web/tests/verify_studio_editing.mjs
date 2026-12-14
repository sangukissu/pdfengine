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
      import { DocumentASTSchema, validateSlimAst } from "./src/lib/a11y/ast-schema";
      const runs = [{text:"Find "}, {math_latex:"x^2", math_spoken:"x squared"},
                    {text:" now"}, {text:"3",sup:true}];
      const start = DocumentASTSchema.parse({title:"Unit", blocks:[
        {type:"paragraph",id:"p",runs},
        {type:"list",id:"l",items:[{runs}]},
        {type:"quote",id:"q",runs},
        {type:"table",id:"t",header_rows:2,rows:[
          [{text:"Term",rowspan:2},{text:"Total",colspan:2}],
          [{text:"East"},{text:"West"}],
          [{text:"Value"},{runs},{text:"A\\nB"}]
        ]}
      ]});
      const noop = () => {};
      function Test(){
        const [ast,set] = useState(start);
        window.snapshot = () => {
          const result = validateSlimAst(ast);
          if (!result.ok) throw Error(result.code);
          const saved = DocumentASTSchema.parse(JSON.parse(result.serialized));
          return {saved,preview:buildLiveHtmlPreview(saved)};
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
    await card.getByLabel("Formula 2 (LaTeX)").fill("x^4");
    await card.getByLabel("How a screen reader says formula 2").fill("x to the fourth");
  }
  assert.equal(await page.getByText("Make heading").count(), 0);
  assert.equal(await page.getByLabel("Row 2, column 2").inputValue(), "East");
  assert.equal(await page.getByLabel("Row 3, column 3").inputValue(), "A\nB");
  await page.getByRole("button", {name:"Add row"}).click();
  await page.getByLabel("Row 4, column 3").fill("42");
  const { saved, preview } = await page.evaluate(() => window.snapshot());
  const [p,l,q,t] = saved.blocks;
  for (const runs of [p.runs,l.items[0].runs,q.runs,t.rows[2][1].runs]) {
    assert.equal(runs[0].text,"Calculate ");
    assert.equal(runs[1].math_latex,"x^4");
    assert.equal(runs[1].math_spoken,"x to the fourth");
    assert.equal(runs[2].text," now");
    assert.equal(runs[3].sup,true);
  }
  assert.equal(t.rows[3].length, 3);
  assert.equal(t.rows[3][2].text, "42");
  assert.equal((preview.match(/x to the fourth/g) || []).length,4);
  console.log("Paragraph, list, quote, table notation and merged-heading edits survived save and reload.");
} finally {
  await browser.close();
}
