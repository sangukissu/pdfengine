// One entry per marked-content ID. The structure tree, not paint order, orders them.
import { readFile } from "node:fs/promises";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

const task = getDocument({
  data: new Uint8Array(await readFile(process.argv[2])),
  verbosity: 0,
});
try {
  const doc = await task.promise;
  const pages = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const tree = await page.getStructTree();
    if (!tree) {
      pages.push(null);
      continue;
    }
    const { items } = await page.getTextContent({ includeMarkedContent: true });
    const byId = new Map();
    const stack = [];
    for (const item of items) {
      if (item.type === "beginMarkedContentProps" || item.type === "beginMarkedContent") {
        stack.push(item.tag === "Artifact" ? null : (item.id ?? stack.at(-1)));
      } else if (item.type === "endMarkedContent") {
        stack.pop();
      } else if (item.str && stack.at(-1)) {
        const id = stack.at(-1);
        byId.set(id, (byId.get(id) ?? "") + item.str);
      }
    }
    function textOf(node) {
      if (node.type === "content") return byId.get(node.id) ?? "";
      return (node.children ?? []).map(textOf).join("");
    }
    if (process.argv.includes("--cells")) {
      const cells = [];
      function visit(node) {
        if (node.role === "TH" || node.role === "TD") {
          cells.push([node.role, textOf(node)]);
        } else {
          for (const child of node.children ?? []) visit(child);
        }
      }
      visit(tree);
      pages.push(cells);
    } else {
      pages.push(textOf(tree));
    }
    page.cleanup();
  }
  process.stdout.write(JSON.stringify(pages));
} finally {
  await task.destroy();
}
