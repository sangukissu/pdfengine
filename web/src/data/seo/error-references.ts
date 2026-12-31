export const ERROR_REVIEW_DATE = "2026-12-31";
export const PROFILE_URL = "https://github.com/veraPDF/veraPDF-validation-profiles/blob/v1.30.4/PDF_UA/PDFUA-1.xml";
export const MATTERHORN_URL = "https://pdfa.org/resource/the-matterhorn-protocol/";

// Only route rules for which the linked guide can help. Numbers are scoped
// to the PDF/UA-1 profile. Matterhorn uses a separate numbering scheme.
export interface ErrorReference {
  rules: string[];
  review: string;
  labels: string[];
}

function reference(ids: string, review: string, ...labels: string[]): ErrorReference {
  return { rules: ids ? ids.split(" ") : [], review, labels };
}

export const errorReferences: Record<string, ErrorReference> = {
  "tagged-pdf-failed": reference("6.2-1 7.1-11",
    "Expand the first few tags and highlight their content. A document can have a tagging flag but an empty tree. Re-export with document structure enabled if the tree is missing.",
    "Marked is true", "Structure tree root missing"),
  "pdf-ua-identifier-missing": reference("5-1 5-2 5-3",
    "Inspect the XMP identification entry and its part number. A part number of 1 declares a PDF/UA-1 target. It says nothing about whether a screen reader can follow the page."),
  "path-or-text-object-not-tagged": reference("7.1-3",
    "Highlight one reported object. Mark a border as decorative, but tag a deadline or a chart label as real content. Hundreds of paths can come from one table.",
    "Content is tagged or artifacted", "Tagged content failed"),
  "display-doc-title-and-language-missing": reference("7.1-8 7.1-9 7.1-10 7.2-29 7.2-33 7.2-34",
    "Treat the metadata stream, title text and window title setting as three separate checks. For language failures check both the document default and any local override on the failing tag.",
    "Display doc title is true", "Document language metadata contains a syntax error"),
  "empty-tags-and-blank-paragraphs": reference("",
    "Before deleting a blank tag, check for a child, link, anchor or replacement text. An empty paragraph and untagged page content need different repairs."),
  "role-map-invalid-or-unmapped-tag": reference("7.1-5 7.1-6 7.1-7",
    "Trace the reported tag through each mapping. If a whole document fails after merging two files, compare what each source meant by the same custom tag name.",
    "Non standard structure type is remapped", "Standard structure type is not remapped"),
  "bookmarks-missing-long-document": reference("",
    "Open the bookmarks panel and follow one entry from each level. Check destinations after adding a cover sheet. Heading tags and bookmarks can drift apart."),
  "security-settings-block-screen-readers": reference("7.16-1",
    "Ask the document owner to check the accessibility permissions on the distributed copy. Recheck the final file after applying the publication settings."),
  "heading-nesting-skipped-level": reference("7.4.2-1",
    "Check the heading immediately above the flagged one. H2 to H4 skips a level. H4 back to H2 can be correct when a subsection ends.",
    "No headings skipped"),
  "multiple-h1-or-missing-h1-heading": reference("",
    "Start with the first numbered heading in the tag tree. A document title in File Properties cannot serve as that heading. Then compare the H1s with the top-level sections.",
    "First heading is H1"),
  "tab-order-not-set-to-structure": reference("7.18.3-1",
    "Check every page with annotations, including the last page. Then tab through the saved copy. The setting can be correct while the tag sequence still takes focus to the wrong field.",
    "Pages with annots have tab order S", "Tab order entry in page with annotations not set to S"),
  "logical-reading-order-needs-manual-check": reference("",
    "Read across a column break, a sidebar and a page break using assistive technology. Compare the sentence before and after each transition with the intended text."),
  "list-numbering-and-lbl-lbody-failed": reference("7.2-17 7.2-18 7.2-19 7.2-20 7.2-40",
    "Inspect a complete item. The list contains an LI, with its marker in Lbl and content in LBody. Look for an orphaned LBody when an item continues onto a second page."),
  "scanned-image-only-pdf-failed": reference("",
    "Search the scan for an uncommon word and copy a sentence into plain text. If it works, check recognition accuracy and tag order before running OCR again."),
  "running-headers-footers-not-artifacted": reference("",
    "Read straight through two pages. Repeating page furniture should stay out of the sentence. Preserve information that appears only once, such as an effective date."),
  "table-headers-missing-scope": reference("7.5-1 7.5-2",
    "Choose a data cell. Identify its row and column labels. For 7.5-1 check how the association is defined. For 7.5-2 trace each referenced ID to an existing header cell."),
  "table-split-across-pages-broken": reference("7.2-41 7.2-42 7.2-43",
    "Count grid positions on the last row of page one and the first row of page two, allowing for spans. Then check that navigation still announces the original headers."),
  "table-summary-and-layout-tables": reference("",
    "If moving down one column would mix unrelated pieces of text, check whether the grid is only for page layout. A summary cannot repair that reading order."),
  "figure-missing-alt-text-or-bbox": reference("7.3-1",
    "Rule 7.3-1 concerns a missing text alternative. For a bounding box warning, highlight the graphic and check its position instead. A chart can have a correct description and still have the wrong bounds.",
    "Figure has BBox", "Figure has alt text", "Alternative text missing for figure structure element", "Possibly inappropriate use of a figure structure element"),
  "figure-alt-text-is-filename": reference("",
    "Hide the image and read the description with the caption. If it only gives a filename, replace it with the fact or action the image contributes."),
  "nested-alternate-text-failed": reference("",
    "Check the parent tag first. A description on a container can hide a child link or caption. Keep the description on the graphic and verify the link is still reachable.",
    "Hides annotation failed", "This text has an annotation associated with it"),
  "color-contrast-needs-manual-check": reference("",
    "Sample text and its immediate background on the final PDF. For a gradient, test the weakest point behind the letters. Check chart labels separately from surrounding prose."),
  "math-formula-missing-spoken-alt": reference("7.7-1",
    "Compare the spoken expression with a fully parenthesized version. Check whether the listener can tell which terms belong in the numerator and denominator."),
  "character-encoding-tounicode-failed": reference("7.21.7-1 7.21.7-2 7.21.8-1",
    "Copy the flagged word into plain text. If it changes, identify the affected font and re-export from the source. Drawing correctly on screen does not guarantee correct text extraction."),
  "font-not-embedded-or-cidset-missing": reference("7.21.4.1-1 7.21.4.1-2 7.21.4.2-1 7.21.4.2-2",
    "Match the font name in the report to the Fonts panel. A missing font program and an inconsistent glyph subset are different export problems. Inspect the exact weight and style."),
  "content-stream-syntax-operator-error": reference("7.1-1 7.1-2",
    "For 7.1-1 look for an artifact inside tagged content. For 7.1-2 look for tagged content inside an artifact. A PDF that cannot be parsed may need a clean export first.",
    "Tagged content present inside an artifact", "Marked content is in legal position"),
  "untagged-link-or-form-annotation": reference("7.18.4-1 7.18.5-1",
    "For 7.18.4-1 follow the widget to its Form tag. For 7.18.5-1 follow the clickable region to its Link tag. Tagging the visible text alone leaves the interactive object disconnected.",
    "Link annotations in Link tag", "Widget annotations in Form tag", "Widget annotation not nested inside a Form structure element", "Link annotation is not nested inside a Link structure element"),
  "non-descriptive-link-text-bare-urls": reference("7.18.5-2",
    "Inspect the annotation description, then listen to the link in context. A description can be present while the visible text still leaves a reader guessing about the destination."),
  "dynamic-xfa-form-not-accessible": reference("7.15-1",
    "Confirm the issuer’s submission requirements before rebuilding. A static printout can lose calculations, additional rows and the electronic submission workflow.",
    "This form cannot be edited in Adobe Acrobat DC please use LiveCycle", "This form cannot be edited in Adobe Acrobat please use Adobe LiveCycle Designer to edit this form"),
  "form-field-missing-required-or-instructions": reference("7.18.1-3",
    "Focus the field without reading nearby text. Check whether its name identifies the question and distinguishes it from similarly named fields. Verify required status separately."),
};
