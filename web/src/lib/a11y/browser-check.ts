/**
 * The free check, run in the visitor's browser with pdf.js. Nothing is uploaded and the server
 * does no work, so it can be unlimited. It reads what a screen reader depends on: tags, language,
 * title, selectable text, headings, image descriptions, table headers, bookmarks and form labels.
 *
 * It is a quick pre-payment check, not veraPDF: the paid job runs full ISO 14289-1 (PDF/UA-1)
 * and PAC/WCAG validation on the server before delivering your files.
 *
 * Browser only: import it with `await import(...)` from a client component.
 */

export type CheckState = "pass" | "fail" | "na";

export interface BrowserCheckItem {
  key: "text" | "tagged" | "language" | "title" | "headings" | "images" | "tables" | "bookmarks" | "forms";
  name: string;
  state: CheckState;
  /** What we found, one plain sentence. */
  found: string;
  /** What the fix does about it. */
  fix: string;
}

/** Why a file can't be fixed at all. */
export type BlockReason = "password" | "damaged" | "too_long" | "xfa" | "portfolio" | "blank";

export interface BrowserCheckResult {
  filename: string;
  sizeBytes: number;
  pageCount: number;
  blocked: BlockReason | null;
  ownerRestricted: boolean;
  tagged: boolean;
  /** Pages with no selectable text (1-based). */
  pagesWithoutText: number[];
  /** Suspicious selectable text on image-bearing PDFs. Advisory only, never a rejection. */
  suspectTextPages?: number[];
  imageCount: number;
  wordCount: number;
  numberCount: number;
  checks: BrowserCheckItem[];
  failing: number;
  /** Upfront pre-payment disclosures (reflowed form layout, statutory court/tax forms, digital signatures). */
  notes?: string[];
}

import { MAX_TOTAL_PAGES } from "./limits";

/** The engine reads up to 150 pages a file; longer files are split first. */
export const MAX_FILE_PAGES = MAX_TOTAL_PAGES;
const MIN_TEXT_CHARS = 20;
const BOOKMARK_PAGES = 10;

type PdfJs = typeof import("pdfjs-dist");
let pdfjsPromise: Promise<PdfJs> | null = null;

export function loadPdfJs(): Promise<PdfJs> {
  pdfjsPromise ??= import("pdfjs-dist").then((pdfjs) => {
    if (!pdfjs.GlobalWorkerOptions.workerPort) {
      pdfjs.GlobalWorkerOptions.workerPort = new Worker(
        new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url),
        { type: "module" }
      );
    }
    return pdfjs;
  });
  return pdfjsPromise;
}

/** Give PDF.js an existing worker so closing one document only releases that
 * document. The checker and the preview canvas share the same browser port. */
export function openBrowserPdf(pdfjs: PdfJs, data: Uint8Array) {
  const worker = pdfjs.PDFWorker.create({ port: pdfjs.GlobalWorkerOptions.workerPort ?? undefined, verbosity: 0 });
  return pdfjs.getDocument({ data, worker, enableXfa: false, stopAtErrors: false, verbosity: 0 });
}

/** Starts loading pdf.js early, e.g. when the drop zone is hovered. */
export function preloadBrowserCheck(): void {
  void loadPdfJs().catch(() => {
    pdfjsPromise = null;
  });
}

const DELIM = new Set([0x20, 0x0a, 0x0d, 0x09, 0x0c, 0x00, 0x2f, 0x3e, 0x3c, 0x5b, 0x5d, 0x28, 0x29]);
const WS = new Set([0x20, 0x0a, 0x0d, 0x09, 0x0c, 0x00]);
const IMAGE = [0x2f, 0x49, 0x6d, 0x61, 0x67, 0x65]; // "/Image"
const SUBTYPE = [0x2f, 0x53, 0x75, 0x62, 0x74, 0x79, 0x70, 0x65]; // "/Subtype"

/**
 * Image XObjects in the file. They are streams, and streams never sit inside compressed object
 * streams, so `/Subtype /Image` is always readable in the raw bytes. Cheaper than decoding pages.
 */
export function countImageObjects(bytes: Uint8Array): number {
  let count = 0;
  const last = bytes.length - IMAGE.length;
  outer: for (let i = SUBTYPE.length; i < last; i++) {
    if (bytes[i] !== 0x2f || bytes[i + 1] !== 0x49) continue;
    for (let k = 2; k < IMAGE.length; k++) if (bytes[i + k] !== IMAGE[k]) continue outer;
    if (!DELIM.has(bytes[i + IMAGE.length]!)) continue; // "/ImageB", "/ImageMask"…
    let j = i - 1;
    while (j >= 0 && WS.has(bytes[j]!)) j--;
    for (let k = SUBTYPE.length - 1; k >= 0; k--, j--) if (bytes[j] !== SUBTYPE[k]) continue outer;
    count++;
  }
  return count;
}

const STATUTORY_FORM_RE =
  /\b(?:AO\s+\d{2,4}[A-Z]?|Form\s+(?:W-\d+[A-Z]?|1040[A-Z-]*|1099[A-Z-]*|I-\d+[A-Z]?|941|SS-\d+|N-\d+)|OMB\s+No\.\s*\d{4}-\d{4})\b/;
const FLAT_FORM_PROMPT_RE =
  /\b(?:name|date|signature|address|phone|telephone|e-?mail|title|city|state|zip|ssn|dob|employer|applicant|student|patient|witness|server|plaintiff|defendant|courtroom|place|case\s*no\.?|civil\s+action)\s*:?\s*_{4,}|[☐☑☒❏❐❑❒]\s+[A-Za-z]/gi;
const MATH_SYMBOL_RE = /[∑∫√∂∇⊙⊗∞≈≠≤≥±×÷∀∃∈∉⊂⊃∪∩λμσθπΔΩαβγ]|\\(?:frac|sqrt|sum|int|begin\{equation\})/;
const WORD_RE = /[\p{L}\p{N}][\p{L}\p{N}'’.,\-]*/gu;
const NUMBER_RE = /\d/;

// Selectable OCR can be garbled. Require several distinct broken words before suggesting
// a visual check. Keep file content on the device and retain only the page numbers.
function hasBrokenWords(text: string): boolean {
  const broken = new Set<string>();
  let total = 0;
  for (const [token] of text.matchAll(/\S+/g)) {
    total++;
    if (/[a-zA-Z][\\|;^~()�][a-zA-Z]|[a-zA-Z][\\|�]|[\\|�][a-zA-Z]|[a-z]{2}\d[a-z]{2}/.test(token)) {
      broken.add(token.toLowerCase());
    }
  }
  return broken.size >= 6 && broken.size >= total * 0.015;
}

export function countWords(text: string): { words: number; numbers: number } {
  let words = 0;
  let numbers = 0;
  for (const m of text.matchAll(WORD_RE)) {
    words++;
    if (NUMBER_RE.test(m[0])) numbers++;
  }
  return { words, numbers };
}

interface StructNode {
  role?: string;
  alt?: string;
  children?: Array<StructNode | { type: string; id: string }>;
}

interface StructCounts {
  nodes: number;
  headings: number;
  figures: number;
  figuresWithoutAlt: number;
  tables: number;
  tablesWithoutHeaders: number;
}

const HEADING_ROLE = /^H[1-6]?$/;

function walkStruct(node: StructNode | null, counts: StructCounts): void {
  if (!node) return;
  const role = node.role ?? "";
  if (role && role !== "Root") counts.nodes++;
  if (HEADING_ROLE.test(role)) counts.headings++;
  if (role === "Figure") {
    counts.figures++;
    if (!node.alt?.trim()) counts.figuresWithoutAlt++;
  }
  if (role === "Table") {
    counts.tables++;
    if (!hasRole(node, "TH")) counts.tablesWithoutHeaders++;
  }
  for (const child of node.children ?? []) {
    if ("role" in child || "children" in child) walkStruct(child as StructNode, counts);
  }
}

function hasRole(node: StructNode, role: string): boolean {
  for (const child of node.children ?? []) {
    const c = child as StructNode;
    if (c.role === role || hasRole(c, role)) return true;
  }
  return false;
}

function readPref(prefs: unknown, key: string): unknown {
  if (!prefs) return undefined;
  if (prefs instanceof Map) return prefs.get(key);
  return (prefs as Record<string, unknown>)[key];
}

function plural(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
}

function blockedResult(file: File, reason: BlockReason, pageCount = 0): BrowserCheckResult {
  return {
    filename: file.name,
    sizeBytes: file.size,
    pageCount,
    blocked: reason,
    ownerRestricted: false,
    tagged: false,
    pagesWithoutText: [],
    imageCount: 0,
    wordCount: 0,
    numberCount: 0,
    checks: [],
    failing: 0,
  };
}

export async function checkPdfInBrowser(
  file: File,
  onProgress?: (pagesRead: number, pageCount: number) => void
): Promise<BrowserCheckResult> {
  const pdfjs = await loadPdfJs();
  const bytes = new Uint8Array(await file.arrayBuffer());
  const imageCount = countImageObjects(bytes);

  // pdf.js may move the buffer to its worker, so the bytes are read above first.
  const task = openBrowserPdf(pdfjs, bytes);
  let pdf: Awaited<typeof task.promise>;
  try {
    pdf = await task.promise;
  } catch (err) {
    await task.destroy();
    const name = (err as { name?: string })?.name;
    return blockedResult(file, name === "PasswordException" ? "password" : "damaged");
  }

  try {
    const pageCount = pdf.numPages;
    if (pageCount < 1) return blockedResult(file, "blank");

    const [{ info }, markInfo, prefs, permissions, outline] = await Promise.all([
      pdf.getMetadata().catch(() => ({ info: {} as object, metadata: null })),
      pdf.getMarkInfo().catch(() => null),
      pdf.getViewerPreferences().catch(() => null),
      pdf.getPermissions().catch(() => null),
      pdf.getOutline().catch(() => null),
    ]);
    const docInfo = info as Record<string, unknown>;

    if (docInfo.IsCollectionPresent === true) return blockedResult(file, "portfolio", pageCount);
    if (pageCount > MAX_FILE_PAGES) return blockedResult(file, "too_long", pageCount);

    const ownerRestricted = Boolean(
      permissions &&
        (!permissions.has(pdfjs.PermissionFlag.COPY) ||
          !permissions.has(pdfjs.PermissionFlag.COPY_FOR_ACCESSIBILITY))
    );
    const hasForm = docInfo.IsAcroFormPresent === true;
    const lang = typeof docInfo.Language === "string" ? docInfo.Language.trim() : "";
    const title = typeof docInfo.Title === "string" ? docInfo.Title.trim() : "";
    const showsTitle = readPref(prefs, "DisplayDocTitle") === true;
    // pdf.js 6 hands MarkInfo and ViewerPreferences over as Maps, whatever its types say.
    const marked = readPref(markInfo, "Marked") === true;

    const struct: StructCounts = {
      nodes: 0,
      headings: 0,
      figures: 0,
      figuresWithoutAlt: 0,
      tables: 0,
      tablesWithoutHeaders: 0,
    };
    const pagesWithoutText: number[] = [];
    const suspectTextPages: number[] = [];
    let hasVisibleText = false;
    let hasDrawings = false;
    let sparseCaptionPages = 0;
    let wordCount = 0;
    let numberCount = 0;
    let flatBlankCount = 0;
    let mathPages = 0;
    let statutoryForm = false;
    let hasSignature = false;
    const fieldLabelled = new Map<string, boolean>();

    for (let n = 1; n <= pageCount; n++) {
      const page = await pdf.getPage(n);
      try {
        const content = await page.getTextContent();
        let text = "";
        for (const item of content.items) if ("str" in item) text += `${item.str} `;
        const nonWsLen = text.replace(/\s+/g, "").length;
        if (nonWsLen > 0) hasVisibleText = true;
        // The sparse-text threshold is an OCR hint. Short IDs and widget-only
        // forms are real content. Inspect paths only for otherwise empty files.
        if (!hasVisibleText && !hasDrawings && !hasForm && !imageCount) {
          const ops = await page.getOperatorList();
          hasDrawings = ops.fnArray.some((op) =>
            op === pdfjs.OPS.constructPath || op === pdfjs.OPS.paintInlineImageXObject ||
            op === pdfjs.OPS.paintImageXObject || op === pdfjs.OPS.shadingFill
          );
        }
        if (nonWsLen < MIN_TEXT_CHARS) pagesWithoutText.push(n);
        else if (imageCount > 0 && hasBrokenWords(text)) suspectTextPages.push(n);
        const counted = countWords(text);
        if (nonWsLen < 120 && counted.words < 25) sparseCaptionPages++;
        wordCount += counted.words;
        numberCount += counted.numbers;
        if (MATH_SYMBOL_RE.test(text) || (text.match(/[=≈≤≥]\s*[+\-−]?(?:\d|[α-ω])/gu)?.length ?? 0) >= 3) mathPages++;
        for (const _ of text.matchAll(FLAT_FORM_PROMPT_RE)) flatBlankCount++;
        if (
          n <= 2 &&
          !statutoryForm &&
          (STATUTORY_FORM_RE.test(text) ||
            (text.toUpperCase().includes("UNITED STATES DISTRICT COURT") &&
              /\b(?:SUBPOENA|SUMMONS|WARRANT|JUDGMENT)\b/i.test(text)))
        ) {
          statutoryForm = true;
        }

        const tree = (await page.getStructTree().catch(() => null)) as StructNode | null;
        walkStruct(tree, struct);

        if (hasForm) {
          const annots = (await page.getAnnotations().catch(() => [])) as Array<Record<string, unknown>>;
          for (const a of annots) {
            if (a.annotationType !== pdfjs.AnnotationType.WIDGET || a.hidden === true) continue;
            if (a.fieldType === "Sig") {
              hasSignature = true;
              continue;
            }
            if (a.pushButton === true) continue;
            const name = typeof a.fieldName === "string" ? a.fieldName : `#${String(a.id)}`;
            const labelled = typeof a.alternativeText === "string" && a.alternativeText.trim().length > 0;
            fieldLabelled.set(name, (fieldLabelled.get(name) ?? false) || labelled);
          }
        }
      } finally {
        page.cleanup();
      }
      onProgress?.(n, pageCount);
    }

    // A dynamic XFA form has no real fields or text of its own: it can't be rebuilt.
    if (docInfo.IsXFAPresent === true && fieldLabelled.size === 0 && wordCount < 30) {
      return blockedResult(file, "xfa", pageCount);
    }
    if (!hasVisibleText && !hasDrawings && imageCount === 0 && !fieldLabelled.size && !hasSignature) {
      return blockedResult(file, "blank", pageCount);
    }

    const tagged = marked && struct.nodes > 0;
    const scanned = imageCount > 0 ? pagesWithoutText : [];
    const unlabelledFields = Array.from(fieldLabelled.values()).filter((v) => !v).length;
    const isFlatForm = fieldLabelled.size === 0 && flatBlankCount >= 3;
    const isAnyForm = fieldLabelled.size > 0 || isFlatForm;

    const textHeavy = pageCount > 1 || wordCount > 150;
    const checks: BrowserCheckItem[] = [
      {
        key: "text",
        name: "Selectable text",
        state: !hasVisibleText && !imageCount && !hasDrawings ? "na" : scanned.length || !hasVisibleText ? "fail" : "pass",
        found:
          !hasVisibleText
            ? "No selectable page text detected."
            : scanned.length
              ? `${plural(scanned.length, "page")} of ${pageCount} may need text recognition.`
              : "Selectable text detected.",
        fix: "We read the text on those pages, and you check it before downloading.",
      },
      {
        key: "tagged",
        name: "Structure tags",
        state: tagged ? "pass" : "fail",
        found: tagged
          ? "Tags detected. The full audit checks their structure."
          : "Missing tags make headings, lists and tables hard to navigate.",
        fix: "We tag every heading, paragraph, list and table in reading order.",
      },
      {
        key: "language",
        name: "Language",
        state: lang ? "pass" : "fail",
        found: lang ? `Its language is set (${lang}).` : "It doesn't say which language it's in, so words may be mispronounced.",
        fix: "We set the language.",
      },
      {
        key: "title",
        name: "Title",
        state: title && showsTitle ? "pass" : "fail",
        found: !title
          ? "It has no title, so the screen reader announces the file name."
          : showsTitle
            ? `Its title is "${title.length > 60 ? `${title.slice(0, 57)}…` : title}".`
            : "It has a title, but it isn't set to show instead of the file name.",
        fix: "We give it a title from its content and set it to show.",
      },
      {
        key: "headings",
        name: "Headings",
        state: tagged && struct.headings > 0 ? "pass" : textHeavy ? "fail" : "na",
        found:
          tagged && struct.headings > 0
            ? `${plural(struct.headings, "heading")} marked.`
            : textHeavy
              ? "Screen reader users can’t jump between headings."
              : "Too short to need headings.",
        fix: "We mark its headings in order, so people can jump between sections.",
      },
      {
        key: "images",
        name: "Image descriptions",
        state:
          imageCount === 0 ? "na" : tagged && struct.figures > 0 && struct.figuresWithoutAlt === 0 ? "pass" : "fail",
        found:
          imageCount === 0
            ? "No images."
            : tagged && struct.figures > 0
              ? struct.figuresWithoutAlt === 0
                ? struct.figures === 1 ? "The image has a description." : `All ${plural(struct.figures, "image")} have descriptions.`
                : `${plural(struct.figuresWithoutAlt, "image")} of ${struct.figures} ${struct.figuresWithoutAlt === 1 ? "has" : "have"} no description.`
              : `${plural(imageCount, "image")} with no descriptions.`,
        fix: "We describe each image or mark it as decoration. You can edit every description.",
      },
      {
        key: "tables",
        name: "Table headers",
        state: !tagged || struct.tables === 0 ? "na" : struct.tablesWithoutHeaders === 0 ? "pass" : "fail",
        found: !tagged
          ? "Without tags, its tables are just lines of text."
          : struct.tables === 0
            ? "No tables."
            : struct.tablesWithoutHeaders === 0
              ? `${plural(struct.tables, "table")}, with header cells.`
              : `${plural(struct.tablesWithoutHeaders, "table")} of ${struct.tables} ${struct.tablesWithoutHeaders === 1 ? "has" : "have"} no header cells.`,
        fix: "We rebuild every table with header cells, so each value is read with its heading.",
      },
      {
        key: "bookmarks",
        name: "Bookmarks",
        state: pageCount < BOOKMARK_PAGES ? "na" : outline && outline.length > 0 ? "pass" : "fail",
        found:
          pageCount < BOOKMARK_PAGES
            ? "Short enough not to need bookmarks."
            : outline && outline.length > 0
              ? "It has bookmarks."
              : `${pageCount} pages and no bookmarks to find your way.`,
        fix: "We add bookmarks from its headings.",
      },
      {
        key: "forms",
        name: "Form field labels",
        state:
          fieldLabelled.size > 0
            ? unlabelledFields === 0
              ? "pass"
              : "fail"
            : isFlatForm
              ? "fail"
              : "na",
        found:
          fieldLabelled.size > 0
            ? unlabelledFields === 0
              ? fieldLabelled.size === 1 ? "The field has a label." : `All ${plural(fieldLabelled.size, "field")} have labels.`
              : `${plural(unlabelledFields, "field")} of ${fieldLabelled.size} ${unlabelledFields === 1 ? "has" : "have"} no label.`
            : isFlatForm
              ? "Printed fill-in blanks detected, but no interactive PDF form fields."
              : "No form fields.",
        fix: "We label the fields in the fillable PDF and web form.",
      },
    ];

    const notes: string[] = [];
    if (hasDrawings && !hasVisibleText) {
      notes.push("This PDF has graphics but no selectable text. The server will check whether it can be rebuilt. Review the result against the original.");
    }
    const isHybridScanPacket =
      imageCount >= Math.max(1, Math.ceil(pageCount * 0.5)) &&
      sparseCaptionPages >= Math.max(1, Math.ceil(pageCount * 0.5));
    if (scanned.length > 0 || isHybridScanPacket) {
      notes.push(
        "Keep the original scan. Stamps, letterheads and handwritten signatures may be left out."
      );
    }
    if (statutoryForm && isAnyForm) {
      notes.push(
        "This form will change layout. Keep the original if an agency requires the exact format."
      );
    } else if (isAnyForm) {
      notes.push(
        "Form fields may move. Compare the inputs and drop-down choices with the original before publishing."
      );
    }
    if (hasSignature) {
      notes.push(
        "Digital signatures won’t transfer. Sign the rebuilt PDF again if needed."
      );
    }
    if (mathPages > 0) {
      notes.push(
        "Equations can change during conversion. Check powers, subscripts and spoken descriptions in Review Studio."
      );
    }
    const avgWordsPerPage = pageCount > 0 ? wordCount / pageCount : 0;
    if (scanned.length === 0 && !isHybridScanPacket && imageCount >= Math.max(4, pageCount * 2) && avgWordsPerPage < 180) {
      notes.push(
        "This graphic-heavy PDF will be reformatted for reading. The layout will change."
      );
    }

    return {
      filename: file.name,
      sizeBytes: file.size,
      pageCount,
      blocked: null,
      ownerRestricted,
      tagged,
      pagesWithoutText: scanned,
      ...(suspectTextPages.length ? { suspectTextPages } : {}),
      imageCount,
      wordCount,
      numberCount,
      checks,
      failing: checks.filter((c) => c.state === "fail").length,
      ...(notes.length > 0 ? { notes } : {}),
    };
  } finally {
    await task.destroy();
  }
}

/** Why a blocked file can't be fixed, and what to do instead. */
export function blockedMessage(reason: BlockReason, pageCount: number): string {
  switch (reason) {
    case "password":
      return "This PDF needs a password to open. Remove the password, then check it again.";
    case "damaged":
      return "This file can't be opened as a PDF. Open it, save or export it again, then check the new copy.";
    case "too_long":
      return `This PDF has ${pageCount} pages. We fix files of up to ${MAX_FILE_PAGES} pages: split it into smaller files and check each one.`;
    case "xfa":
      return "This is a dynamic form (made in Adobe LiveCycle), which can't be fixed. Print it to a regular PDF and check that.";
    case "portfolio":
      return "This is a PDF portfolio, several files packed into one. Check each file on its own.";
    case "blank":
      return "This PDF has no content to fix.";
  }
}
