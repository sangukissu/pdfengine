/** Exercise the editor's HTML import and serialization locally. No tenant or credentials. */
const path = require("node:path");
const fs = require("node:fs");
const ts = require("../../web/node_modules/typescript");

module.exports = async function openEditor(context) {
  const page = await context.newPage();
  const root = path.dirname(require.resolve("tinymce/tinymce.min.js"));
  await page.route("https://publisher.invalid/**", route => {
    const file = new URL(route.request().url()).pathname.slice(1);
    if (!file) return route.fulfill({ contentType: "text/html", body: '<!doctype html><html><body><textarea></textarea></body></html>' });
    if (!/^[a-zA-Z0-9_/-]+(\.min)?\.js$/.test(file)) return route.abort();
    return route.fulfill({ path: path.join(root, file), contentType: "text/javascript" });
  });
  await page.goto("https://publisher.invalid/");
  const sourceFile = path.resolve(__dirname, "../../web/src/lib/a11y/editor-math.ts");
  const js = ts.transpileModule(fs.readFileSync(sourceFile, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  await page.evaluate(async code => {
    const url = URL.createObjectURL(new Blob([code], { type: "text/javascript" }));
    window.editorCopy = (await import(url)).editorCopy;
    URL.revokeObjectURL(url);
  }, js);
  await page.addScriptTag({ url: "https://publisher.invalid/tinymce.min.js" });
  await page.evaluate(async () => {
    const [editor] = await tinymce.init({
      selector: "textarea", license_key: "gpl", skin: false, content_css: false,
      menubar: false, toolbar: false, promotion: false,
    });
    if (!editor) throw Error("Editor did not load");
  });
  return source => page.evaluate(input => {
    const editor = tinymce.activeEditor;
    const inventory = html => {
      const doc = new DOMParser().parseFromString(html, "text/html");
      const values = selector => [...doc.querySelectorAll(selector)];
      const normalize = text => text.replace(/\s+/g, "");
      return {
        text: normalize(doc.body.textContent),
        outline: values("h1,h2,h3,h4,h5,h6,table,th,td").map(el => el.tagName),
        cells: values("th,td").map(el => [el.id, el.scope, el.headers, el.colSpan, el.rowSpan, normalize(el.textContent)]),
        languages: values("[lang]").map(el => el.lang),
        links: values("a[href]").map(el => el.getAttribute("href")),
        math: values(".math-inline,.math-block").map(el => [el.getAttribute("aria-label"), normalize(el.textContent),
          [...el.querySelectorAll("sup,sub")].map(script => [script.localName, script.textContent])]),
        regions: values('.table-wrap[role="region"][tabindex="0"]').length,
      };
    };
    const copy = window.editorCopy(input).html;
    editor.setContent(copy);
    const html = editor.getContent();
    const before = inventory(copy), after = inventory(html);
    const lost = Object.keys(before).filter(k => JSON.stringify(before[k]) !== JSON.stringify(after[k]));
    const names = data => data.math.map(([label]) => label);
    if (JSON.stringify(names(inventory(input))) !== JSON.stringify(names(before))) lost.push("equation labels");
    return { html, lost };
  }, source);
};
