import { PDFDocument, PDFName } from "pdf-lib";

export type TabReport = {
  pages: number;
  annotated: number;
  missing: number[];
  different: number[];
  structure: number[];
};

export async function inspectTabOrder(data: ArrayBuffer): Promise<TabReport> {
  const doc = await PDFDocument.load(data, { updateMetadata: false, throwOnInvalidObject: true });
  const pages = doc.getPages();
  if (!pages.length || pages.length > 150) throw new Error("Unsupported page count");
  const report: TabReport = { pages: pages.length, annotated: 0, missing: [], different: [], structure: [] };
  pages.forEach(({ node }, i) => {
    if (!node.Annots()?.size()) return;
    report.annotated++;
    const tabs = node.lookup(PDFName.of("Tabs"));
    if (!tabs) report.missing.push(i + 1);
    else if (tabs === PDFName.of("S")) report.structure.push(i + 1);
    else report.different.push(i + 1);
  });
  return report;
}
