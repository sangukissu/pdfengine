import type { BrowserCheckItem, BrowserCheckResult } from "./browser-check";

export const BATCH_LIMIT = 20;
export const CHECKER_PATH = "/free-pdf-accessibility-checker";

export const guides: Record<BrowserCheckItem["key"], string> = {
  text: "scanned-image-only-pdf-failed",
  tagged: "tagged-pdf-failed",
  title: "display-doc-title-and-language-missing",
  language: "display-doc-title-and-language-missing",
  headings: "multiple-h1-or-missing-h1-heading",
  images: "figure-missing-alt-text-or-bbox",
  tables: "table-headers-missing-scope",
  bookmarks: "bookmarks-missing-long-document",
  forms: "form-field-missing-required-or-instructions",
};

export type InventoryRow =
  | { name: string; result: BrowserCheckResult; error?: never }
  | { name: string; result?: never; error: string };

const columns = {
  text: "Selectable text",
  tagged: "Structure tags",
  language: "Language",
  title: "Title",
  headings: "Headings",
  images: "Image descriptions",
  tables: "Table headers",
  bookmarks: "Bookmarks",
  forms: "Form field labels",
} satisfies Record<BrowserCheckItem["key"], string>;

export const checkLabels = { pass: "Detected", fail: "Review", na: "Not tested" };

function cell(value: string | number) {
  // Filenames can contain delimiters, newlines or spreadsheet formulas.
  const clean = String(value).replace(/[\r\n\t]/g, " ");
  const prefix = /^[\s\u200b]*[=+@\-＝＋＠－]/u.test(clean) ? "'" : "";
  return '"' + prefix + clean.replaceAll('"', '""') + '"';
}

export function inventoryCsv(rows: InventoryRow[]) {
  const headers = ["Filename", "Screening status", "Pages", "Checks to review", "Possible scan pages",
    ...Object.values(columns), "Owner", "Next action"];
  const data = rows.map(({ name, result, error }) => [
    name, error ?? "Screened", result?.pageCount ?? "", result?.failing ?? "",
    result?.pagesWithoutText.join(", ") ?? "",
    ...Object.keys(columns).map(key => {
      const check = result?.checks.find(c => c.key === key);
      return check ? checkLabels[check.state] : "";
    }),
    "", "",
  ]);
  return "\ufeff" + [headers, ...data].map(row => row.map(cell).join(",")).join("\r\n");
}
