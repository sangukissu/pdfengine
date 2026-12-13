/* What we tell people about their document, in plain words. The engine's own labels cite clauses of the
 * standard; customers need to know what's wrong and what happens next, not which clause it breaks. */

/** One line per failing check from the initial audit. */
export const PROBLEM: Record<string, string> = {
  not_scanned: "Some pages are pictures of text, so screen readers can't read them.",
  tagged: "It has no structure, so screen readers can't tell headings, lists and tables apart.",
  language: "It doesn't say which language it's written in.",
  title: "It has no title.",
  headings: "Its headings are missing or out of order.",
  alt_text: "Its images have no descriptions.",
  tables: "Its tables don't mark which cells are headings.",
  fonts_links: "Some letters or links can't be read correctly.",
};

/** Why a file can't be fixed, and what to do instead. */
export function blockedReason(mode: string | null | undefined): string {
  switch (mode) {
    case "user_encrypted_unsupported":
      return "This PDF needs a password to open. Remove the password, then upload it again.";
    case "empty_pdf":
    case "all_blank_pdf":
      return "This PDF has no content to fix.";
    case "page_limit_exceeded":
      return "This PDF is longer than 150 pages. Split it into smaller files and upload each one.";
    case "portfolio_unsupported":
      return "This is a PDF portfolio, several files packed into one. Upload each file on its own.";
    case "xfa_unsupported":
      return "This is a dynamic form (made in Adobe LiveCycle), which can't be fixed. Print it to a regular PDF and upload that.";
    case "map_blueprint_unsupported":
      return "Large maps and drawings like this can't be made accessible automatically.";
    case "corrupt_pdf":
      return "This file is damaged. Open it, save or export it again, then upload the new copy.";
    default:
      return "This PDF can't be fixed automatically.";
  }
}

/** The one thing worth knowing before fixing, when there is one. */
export function goodToKnow(mode: string | null | undefined): string | null {
  switch (mode) {
    case "web_form_hybrid":
      return "This is a form. You'll get both a keyboard-fillable PDF/UA-1 document and a standalone accessible HTML web form.";
    case "reflow_layout_notice":
      return "The design won't be kept. You'll get the same content in a clean, simple layout.";
    case "wide_table_landscape":
      return "Its wide tables will go on landscape pages.";
    case "two_up_split_reflow":
      return "Scans with two pages side by side will be split into single pages.";
    case "slide_deck_rebuild":
      return "Slides come out as landscape pages, one slide per page.";
    case "ocr_vision_reflow":
      return "Scanned pages are rebuilt into a clean, high-contrast PDF/UA-1 and WCAG 2.1 AA web page (excluding decorative letterheads, stamps, and wet signatures). Keep your original scan archived if wet signatures or visual stamps are required for official or legal filing.";
    case "guided_review":
      return "This one has unusual parts. Check the result closely before you download it.";
    default:
      return null;
  }
}

/** A failure, said plainly. Engine messages are for us, not for the customer. */
export function failureMessage(code: string | null | undefined): string {
  switch (code) {
    case "EXPORT_INTEGRITY":
      return "We couldn’t verify the saved files against the original. This build was stopped before delivery.";
    case "COMPILE_FAILED":
    case "RECOMPILE_FAILED":
      return "We couldn't make the files from this document.";
    case "AST_TOO_LARGE":
      return "This document is too big to save in one go. Try fixing fewer pages at a time.";
    default:
      return "We couldn't fix this document.";
  }
}
