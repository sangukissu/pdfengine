import { SEO_LAST_UPDATED, type PdfErrorPageSpec } from "./types";

export const READING_LISTS_ERRORS: Record<string, PdfErrorPageSpec> = {
  "heading-nesting-skipped-level": {
    slug: "heading-nesting-skipped-level",
    path: "/pdf-accessibility-errors/heading-nesting-skipped-level",
    category: "Headings & Reading Order",
    errorLabel: "Appropriate nesting — Failed (Skipped heading level)",
    exactMessages: [
      "Appropriate nesting — Failed",
      "Heading level skipped (H1 to H3)",
      "Numbered heading skips level",
      "Document has skipped heading levels",
      "veraPDF 7.4.2-1: Numbered heading levels skipped",
    ],
    metaTitle: "Fix 'Appropriate Nesting — Failed' & Skipped Heading Levels in PDFs",
    metaDescription:
      "Plain-English guide to fixing skipped heading levels (veraPDF 7.4.2-1, H1 to H3) in Word, Google Docs, Adobe Acrobat Pro, and PAC 2026.",
    keywords: [
      "appropriate nesting failed acrobat",
      "verapdf 7.4.2-1 heading skipped",
      "heading level skipped pdf",
      "fix skipped headings pdf accessibility",
      "h1 to h3 error pac 2026",
    ],
    h1: "Appropriate nesting — Failed (skipped heading).",
    h1Aside: "Keep headings in clean 1 → 2 → 3 outline order.",
    bluf:
      "'Appropriate nesting — Failed' means your document jumps over a heading level—like going straight from Heading 1 to Heading 3 without a Heading 2 in between. Screen-reader users navigate long PDFs by jumping from heading to heading, so skipped levels make the outline feel broken or missing sections.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clause 7.4",
    matterhornCheckpoint: "Checkpoint 14",
    wcagCriterion: "WCAG 2.1 SC 1.3.1 (Info & Relationships) & SC 2.4.6",
    flaggedBy: ["Adobe Acrobat Checker", "PAC 2026", "veraPDF (Rule 7.4.2-1)", "Canvas / Blackboard Ally", "PDFtoUA Audit"],
    screenReaderImpact:
      "When a blind reader opens the Headings List in NVDA, JAWS, or VoiceOver to skim your report, a jump from H1 straight to H4 makes it sound like major chapters were skipped or hidden.",
    screenReaderBefore:
      "'Heading level 1: Annual Report. Heading level 4: Budget Overview. Heading level 2: Appendix.' (confusing, out-of-order outline).",
    screenReaderAfter:
      "'Heading level 1: Annual Report. Heading level 2: Budget Overview. Heading level 3: Revenue Breakdown. Heading level 2: Appendix.'",
    rootCauses: [
      "Picking 'Heading 3' or 'Heading 4' in Microsoft Word purely because the font looked smaller and nicer than Heading 2.",
      "Pressing Enter after a heading and accidentally leaving an empty Heading tag on the blank line below.",
      "Styling the document title with Word's 'Title' style instead of Heading 1, so the first real heading starts at Heading 2.",
    ],
    manualFixSourceSteps: [
      {
        title: "Use Word or Google Docs headings in numerical order",
        detail: "Use Heading 1 for the main document title, Heading 2 for major sections, and Heading 3 for subsections. If Heading 2 looks too large visually, change its font size inside the Heading 2 style instead of picking Heading 4.",
      },
      {
        title: "Verify your outline in Word's Navigation Pane",
        detail: "Open View → check Navigation Pane (or Google Docs' left Document Outline) to see every heading level at a glance before exporting.",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Open the Tags panel in Adobe Acrobat Pro",
        detail: "Expand the tag tree and scan the sequence of `<H1>`, `<H2>`, `<H3>`, `<H4>` items from top to bottom.",
      },
      {
        title: "Re-level skipped headings via Properties",
        detail: "Right-click a skipped `<H3>` (that came straight after `<H1>`), choose Properties → Type dropdown → change it to Heading Level 2 (`<H2>`).",
      },
      {
        title: "Delete any empty heading tags",
        detail: "Remove any `<H1>`–`<H6>` tag that has no text inside it, then save and re-run the check.",
      },
    ],
    automatedRebuildDetail:
      "PDFtoUA automatically sets the opening document heading to a single Heading 1, closes every skipped level (so headings never jump more than one step down), strips empty headings, and builds matching PDF bookmarks.",
    verificationChecklist: [
      "The document starts with Heading 1 (`<H1>`).",
      "Going deeper moves one step at a time (`H1 → H2 → H3`); stepping back up (`H3 → H2`) is always allowed.",
      "Zero empty heading tags exist anywhere in the outline.",
    ],
    conversion: {
      eyebrow: "Tangled headings in a 40-page report?",
      heading: "Normalize headings and bookmarks automatically.",
      headingAside: "1st doc free (≤5p) · packs from $24.",
      body: "Rebuild strict heading hierarchy plus clickable bookmarks and clean HTML headings—and adjust any level visually in Review Studio.",
      primaryLabel: "Get started",
      secondaryHref: "/free-pdf-accessibility-checker",
      secondaryLabel: "Check your PDF's headings",
    },
    faqs: [
      {
        q: "Is going back up from Heading 3 to Heading 2 an accessibility error?",
        a: "No! Finishing a subsection (`H3`) and starting the next major section (`H2`) is completely normal and valid. Only skipping levels on the way down (`H1 → H3` or `H2 → H4`) fails.",
      },
      {
        q: "How do I make Heading 2 smaller in Word without skipping to Heading 3?",
        a: "Right-click 'Heading 2' in Word's Home ribbon → click Modify → pick your preferred font size and color → click OK. That keeps the visual look you want while preserving proper accessible structure.",
      },
      {
        q: "Why did Word's built-in 'Title' style trigger a heading nesting error?",
        a: "Many Word exports turn the 'Title' style into a plain paragraph instead of Heading 1—meaning your very first real heading starts at Heading 2 with no Heading 1 above it.",
      },
      {
        q: "Can I adjust a heading level after PDFtoUA rebuilds my document?",
        a: "Yes. Open the Text tab in Review Studio, switch any block between H1–H6 or paragraph, and click Rebuild for free.",
      },
      {
        q: "Do fixed headings automatically fix missing bookmarks too?",
        a: "In PDFtoUA, yes—every heading automatically becomes a clickable PDF bookmark. In Acrobat Pro, you must run 'New Bookmarks from Structure' as a separate step.",
      },
    ],
    relatedLinks: [
      { href: "/pdf-accessibility-errors/multiple-h1-or-missing-h1-heading", label: "Missing H1 or multiple H1 tags", note: "Fixing the opening page-1 heading" },
      { href: "/pdf-accessibility-errors/bookmarks-missing-long-document", label: "Bookmarks — Failed", note: "Turning clean headings into sidebar bookmarks" },
      { href: "/pdf-accessibility-errors/empty-tags-and-blank-paragraphs", label: "Empty tags & blank paragraphs", note: "Deleting accidental blank headings" },
      { href: "/guides/microsoft-word-to-accessible-pdf", label: "Microsoft Word to accessible PDF", note: "Heading style setup in Word" },
    ],
  },

  "tab-order-not-set-to-structure": {
    slug: "tab-order-not-set-to-structure",
    path: "/pdf-accessibility-errors/tab-order-not-set-to-structure",
    category: "Headings & Reading Order",
    errorLabel: "Tab order — Failed (Keyboard focus jumps out of order)",
    exactMessages: [
      "Tab order — Failed",
      "Page with annotations does not have Tabs entry set to S",
      "Tab order is not consistent with the structure order",
      "veraPDF 7.18.3-1: Page dictionary Tabs entry not set to S",
    ],
    metaTitle: "Fix 'Tab Order — Failed' in Adobe Acrobat, PAC 2026 & veraPDF",
    metaDescription:
      "Plain-English steps to fix 'Tab order — Failed' (veraPDF 7.18.3-1) in Adobe Acrobat Pro and PAC 2026 so keyboard users tab through links and forms in order.",
    keywords: [
      "tab order failed acrobat",
      "verapdf 7.18.3-1 tabs entry",
      "tab order not consistent with structure order",
      "fix pdf tab order use document structure",
      "pac 2026 tabs entry not set to s",
    ],
    h1: "Tab order — Failed.",
    h1Aside: "Make the Tab key follow your reading order.",
    bluf:
      "'Tab order — Failed' means at least one page containing links or form fields isn't set to follow the document's logical reading order when someone presses the Tab key. Fixing it takes 20 seconds in Adobe Acrobat Pro by setting Page Properties → Tab Order → Use Document Structure.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clause 7.18.3",
    matterhornCheckpoint: "Checkpoints 11 & 28",
    wcagCriterion: "WCAG 2.1 SC 2.4.3 (Focus Order)",
    flaggedBy: ["Adobe Acrobat Checker", "PAC 2026", "veraPDF (Rule 7.18.3-1)", "PDFtoUA Audit"],
    screenReaderImpact:
      "People who cannot use a mouse rely on the Tab key to jump from link to link and form box to form box. When tab order is wrong, the cursor bounces wildly from a sidebar link to a footer email and back to page top.",
    screenReaderBefore:
      "Pressing Tab jumps from 'First Name' → 'Signature Date' at the bottom → back up to 'Last Name' → then a footer URL.",
    screenReaderAfter:
      "Pressing Tab moves smoothly in exact order: 'First Name' → 'Last Name' → 'Email' → 'Signature Date' → links in natural reading order.",
    rootCauses: [
      "Default PDF exports from Word, Google Docs, Canva, and Chrome leave page tab order unspecified on pages with clickable links.",
      "Adding form fields in Adobe Acrobat defaults to visual row order instead of following the accessibility tag tree.",
      "Reordering or inserting pages inside an existing PDF resets the tab-order property on the new pages.",
    ],
    manualFixSourceSteps: [
      {
        title: "In Adobe InDesign",
        detail: "Check 'Use Structure for Tab Order' inside File → Export → Adobe PDF (Interactive) before exporting.",
      },
      {
        title: "In Microsoft Word or Google Docs",
        detail: "Word and Google Docs don't offer a page tab-order checkbox—always check Tab Order after export whenever your document has clickable links or form fields.",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Open Page Thumbnails on the left sidebar",
        detail: "Click the stacked-pages icon (Page Thumbnails) in Adobe Acrobat Pro.",
      },
      {
        title: "Select every page at once",
        detail: "Click one thumbnail, press Ctrl+A (Cmd+A on Mac) to select all pages, right-click, and choose Page Properties.",
      },
      {
        title: "Choose 'Use Document Structure'",
        detail: "Click the Tab Order tab, select 'Use Document Structure', click OK, and save your PDF.",
      },
    ],
    automatedRebuildDetail:
      "PDFtoUA automatically sets every page with links, footnotes, or form fields to follow Document Structure tab order and wires every link and input sequentially—verified to zero errors before download.",
    verificationChecklist: [
      "Every page with links or form fields is set to 'Use Document Structure' under Page Properties → Tab Order.",
      "Pressing Tab repeatedly in Adobe Reader or Chrome moves the focus box in exact reading order.",
      "Both Adobe Acrobat and PAC 2026 show green on Tab Order.",
    ],
    conversion: {
      eyebrow: "Fixing forms or link-heavy documents?",
      heading: "Automatic keyboard tab order on every page.",
      headingAside: "1st doc free (≤5p) · packs from $24.",
      body: "Get verified PDF/UA-1 tab order, tagged links, fillable form boxes, and a keyboard-accessible HTML web page together.",
      primaryLabel: "Get started",
      secondaryHref: "/accessible-pdf-forms",
      secondaryLabel: "Explore accessible PDF forms",
    },
    faqs: [
      {
        q: "Why did my PDF fail Tab Order even though it has zero form fields?",
        a: "Clickable web links, email links, and footnote links count as interactive elements too. Any page with even one clickable URL needs its tab order set to Document Structure.",
      },
      {
        q: "Does choosing 'Use Document Structure' fix tab order if my Tags tree is scrambled?",
        a: "No—setting 'Use Document Structure' simply tells the PDF viewer to follow your Tags tree. If links or form fields are sitting out of order inside the Tags panel, you must move them into the right spot too.",
      },
      {
        q: "Can I click right-click → Fix on Tab Order inside Acrobat's Accessibility Checker?",
        a: "Yes! On simple documents, Acrobat's built-in Fix sets all pages to Use Document Structure in one click. Just re-test in PAC 2026 or veraPDF if you have forms or links to confirm every link and widget is properly tagged.",
      },
      {
        q: "How can I test keyboard tab order myself in 15 seconds?",
        a: "Open your PDF in Chrome, Edge, or Adobe Reader, click near the top of page 1, take your hand off the mouse, and press Tab repeatedly. Watch where the blue focus box lands.",
      },
      {
        q: "Does PDFtoUA also guarantee proper keyboard focus order on the exported HTML web page?",
        a: "Yes. Both the standalone HTML web page and web form follow natural top-to-bottom focus order with crisp visible 3px focus rings.",
      },
    ],
    relatedLinks: [
      { href: "/pdf-accessibility-errors/untagged-link-or-form-annotation", label: "Untagged links & form fields", note: "Tagging interactive elements alongside tab order" },
      { href: "/pdf-accessibility-errors/logical-reading-order-needs-manual-check", label: "Logical reading order check", note: "Verifying the underlying sequence" },
      { href: "/accessible-pdf-forms", label: "Accessible PDF & web forms", note: "Keyboard-friendly forms without Acrobat" },
      { href: "/free-pdf-accessibility-checker", label: "ISO 14289-1 PDF Checker", note: "Spot tab-order failures instantly" },
    ],
  },

  "logical-reading-order-needs-manual-check": {
    slug: "logical-reading-order-needs-manual-check",
    path: "/pdf-accessibility-errors/logical-reading-order-needs-manual-check",
    category: "Headings & Reading Order",
    errorLabel: "Logical reading order — Needs manual check",
    exactMessages: [
      "Logical reading order — Needs manual check",
      "Reading order does not match visual layout",
      "Multi-column text reads across columns",
    ],
    metaTitle: "Fix 'Logical Reading Order — Needs Manual Check' in Acrobat & PDFs",
    metaDescription:
      "Why Adobe Acrobat always flags 'Logical reading order — Needs manual check', how to verify reading order in 2 minutes, and how to fix scrambled multi-column PDFs.",
    keywords: [
      "logical reading order needs manual check",
      "fix pdf reading order adobe acrobat",
      "multi column pdf reading order screen reader",
      "tags panel vs reading order panel acrobat",
    ],
    h1: "Logical reading order — Needs manual check.",
    h1Aside: "Why Acrobat always flags it—and how to verify it fast.",
    bluf:
      "Adobe Acrobat ALWAYS marks 'Logical reading order — Needs manual check' with a blue question mark because no automated tool can judge whether a two-column newsletter, sidebar, or callout box makes sense in the order it reads aloud. You have to check the Tags sequence (not just the visual Order panel) and confirm it flows naturally.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clause 7.2",
    matterhornCheckpoint: "Checkpoint 09",
    wcagCriterion: "WCAG 2.1 SC 1.3.2 (Meaningful Sequence)",
    flaggedBy: ["Adobe Acrobat Checker", "PAC 2026 (Screen Reader Preview)", "PDFtoUA Review Studio"],
    screenReaderImpact:
      "When reading order breaks on a two-column brochure or syllabus, a screen reader jumps to a footnote before finishing the sentence, reads a right-hand sidebar before the page title, or alternates left-column and right-column lines.",
    screenReaderBefore:
      "'Page 4. Call 555-0199 today! In 1976, NASA launched… [jumps to sidebar] Hours: Mon–Fri… [back to sentence] …a major structural analysis program.'",
    screenReaderAfter:
      "Main article reads completely down column 1, then column 2, followed cleanly by the Contact & Hours callout box.",
    rootCauses: [
      "Text boxes dragged onto a page in Canva, PowerPoint, or InDesign in random order (exported in creation order rather than top-to-bottom).",
      "Two- or three-column layouts exported without defining column flow.",
      "Confusing Acrobat's visual 'Order' panel with the 'Tags' panel—screen readers actually follow the Tags panel!",
    ],
    manualFixSourceSteps: [
      {
        title: "In Microsoft Word, avoid floating text boxes",
        detail: "Keep text in the main document flow using real columns (Layout → Columns) instead of floating text boxes, which often jump to the bottom of the reading order.",
      },
      {
        title: "In Adobe InDesign, build the Articles panel",
        detail: "Open Window → Articles, drag frames in exact top-to-bottom reading sequence, and check 'Use for Reading Order in Tagged PDF'.",
      },
      {
        title: "In PowerPoint, verify the Reading Order Pane",
        detail: "Open Review → Check Accessibility → Reading Order Pane (Windows) and drag items into exact top-to-bottom order for every slide.",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Always check the Tags panel (not just the visual Order panel)",
        detail: "Open the Tags panel in Acrobat Pro, click the first tag, and tap the Down Arrow key through the tree. Watch the pink highlight box move across your page—that exact path is what screen readers follow.",
      },
      {
        title: "Drag misplaced tags into the right order",
        detail: "If a sidebar or heading highlights out of sequence, drag its tag up or down inside the Tags tree until the Down Arrow path reads logically from start to finish.",
      },
      {
        title: "Mark as Passed once verified",
        detail: "Return to the Accessibility Checker panel, right-click 'Logical Reading Order' → click Pass.",
      },
    ],
    automatedRebuildDetail:
      "PDFtoUA's column-zone detector automatically separates multi-column pages into clean top-to-bottom reading order, strips running headers/footers, and gives you a dedicated Read-aloud tab inside Review Studio where you can read the exact linear screen-reader script and reorder any block with one click.",
    verificationChecklist: [
      "Stepping down the Tags tree highlights every heading, paragraph, column, and table in logical human sequence.",
      "Running page headers, footers, and page numbers never interrupt mid-sentence.",
      "Listening in NVDA, VoiceOver, or Review Studio's Read-aloud tab sounds natural from start to finish.",
    ],
    conversion: {
      eyebrow: "Scrambled multi-column brochures or articles?",
      heading: "Fix reading order and inspect the spoken script side by side.",
      headingAside: "1st doc free (≤5p) · packs from $24.",
      body: "Review Studio shows the exact linear Read-aloud script next to your original page so verifying reading order takes seconds.",
      primaryLabel: "Get started",
      secondaryHref: "/examples",
      secondaryLabel: "See real before & after files",
    },
    faqs: [
      {
        q: "Can I ever make 'Logical reading order — Needs manual check' go away automatically in Acrobat?",
        a: "No—Adobe Acrobat flags Logical Reading Order and Color Contrast as 'Needs manual check' on 100% of PDFs by design. You must visually inspect the sequence and manually mark it Pass.",
      },
      {
        q: "Should I fix reading order in Acrobat's Tags panel or the Order (Z-order) panel?",
        a: "Always fix the Tags panel first! Screen readers like JAWS, NVDA, and VoiceOver read the Tags tree. Dragging items inside Acrobat's visual Order panel can actually scramble visual layers (hiding text behind background boxes).",
      },
      {
        q: "How do I test reading order on a Mac without installing NVDA?",
        a: "Use PAC 2026's Screen Reader Preview (Windows), macOS built-in VoiceOver (`Cmd+F5`), or PDFtoUA's browser-based Read-aloud tab inside Review Studio.",
      },
      {
        q: "Why do two-page scanned book chapters always fail reading order?",
        a: "When two facing book pages are photocopied side-by-side onto one landscape page, basic OCR reads line 1 of page 14 straight into line 1 of page 15. PDFtoUA splits two-page spreads left-to-right automatically before reading.",
      },
      {
        q: "What if a magazine or newsletter has pull-quotes in the middle of a column?",
        a: "Move the pull-quote cleanly after the paragraph it relates to (or mark duplicate decorative pull-quotes as Artifacts if the exact same sentence already appears in the body text).",
      },
    ],
    relatedLinks: [
      { href: "/pdf-accessibility-errors/running-headers-footers-not-artifacted", label: "Running headers read mid-sentence", note: "Stopping page footers from breaking flow" },
      { href: "/pdf-accessibility-errors/tab-order-not-set-to-structure", label: "Tab order — Failed", note: "Matching Tab key order to reading order" },
      { href: "/pdf-accessibility-errors/color-contrast-needs-manual-check", label: "Color contrast — Needs manual check", note: "Acrobat's other permanent manual check" },
      { href: "/guides/indesign-to-accessible-pdf", label: "InDesign Articles reading order", note: "Setting reading order before exporting" },
    ],
  },

  "list-numbering-and-lbl-lbody-failed": {
    slug: "list-numbering-and-lbl-lbody-failed",
    path: "/pdf-accessibility-errors/list-numbering-and-lbl-lbody-failed",
    category: "Headings & Reading Order",
    errorLabel: "List items / Lbl and LBody — Failed (Broken lists)",
    exactMessages: [
      "List items — Failed",
      "Lbl and LBody — Failed",
      "List numbering is not structured properly",
      "LI element must be a child of L",
      "veraPDF 7.2-20 / 7.2-21: Invalid L / LI / Lbl / LBody list hierarchy",
    ],
    metaTitle: "Fix 'List Items — Failed' & 'Lbl and LBody — Failed' in PDFs",
    metaDescription:
      "Plain-English fix for broken bullet lists, numbered legal outlines, and 'Lbl and LBody — Failed' (veraPDF 7.2-20) in Word, Adobe Acrobat Pro, and PAC 2026.",
    keywords: [
      "lbl and lbody failed acrobat",
      "verapdf 7.2-20 list structure",
      "list items failed pdf accessibility",
      "fix broken bullet list pdf/ua",
      "nested list pdf accessibility",
    ],
    h1: "List items or Lbl/LBody — Failed.",
    h1Aside: "Turn typed dashes and broken bullets into real accessible lists.",
    bluf:
      "'List items — Failed' or 'Lbl and LBody — Failed' means your bulleted or numbered list isn't structured properly inside the PDF's accessibility outline—either because bullets were typed manually with dashes/spaces, nested sub-lists broke across pages, or list bullets weren't separated from their text.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clause 7.6",
    matterhornCheckpoint: "Checkpoint 16",
    wcagCriterion: "WCAG 2.1 SC 1.3.1 (Info & Relationships)",
    flaggedBy: ["Adobe Acrobat Checker", "PAC 2026", "veraPDF (Rules 7.2-20 & 7.2-21)", "PDFtoUA Audit"],
    screenReaderImpact:
      "Properly tagged lists tell blind readers 'List of 5 items — item 1 of 5' and let them jump to the end of a long checklist with one key. Broken lists either mash all items into one confusing run-on paragraph or announce 'list of 1 item' five separate times.",
    screenReaderBefore:
      "'List of 1 item: n Apply online. List of 1 item: n Pay fee. List of 1 item: n Upload ID.' (Wingdings bullet read as 'n', list split into fragments).",
    screenReaderAfter:
      "'List with 3 items. 1: Apply online. 2: Pay fee. 3: Upload ID. Out of list.'",
    rootCauses: [
      "Typing manual hyphens (`-`), asterisks (`*`), or `(a) / (b)` with spaces or tabs instead of using Word's real Bullets / Numbering buttons.",
      "Multi-level legal or policy outlines (`(1)(A)(ii)`) breaking across page or column breaks.",
      "Custom Wingdings or Symbol font bullets failing character encoding alongside broken list tags.",
    ],
    manualFixSourceSteps: [
      {
        title: "Always use real Bullets or Multilevel List tools in Word / Google Docs",
        detail: "Highlight your items and apply the built-in Bullets or Numbering toolbar button (never type `- ` or `1.` manually with spaces).",
      },
      {
        title: "Use real nested indents for sub-lists",
        detail: "Press Tab (or Increase Indent) on sub-bullets so Word/Docs nests the child list properly inside its parent list item instead of starting a disconnected list.",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Inspect the list hierarchy in Acrobat's Tags panel",
        detail: "A valid list must follow this exact nesting: `<L>` (the whole list) → `<LI>` (each item) → `<Lbl>` (just the bullet or number, e.g. '1.') and `<LBody>` (the item's text).",
      },
      {
        title: "Nest sub-lists inside the parent `<LI>` (or `<LBody>`)",
        detail: "If a nested sub-list (`<L>`) is sitting directly beside `<LI>` instead of inside its parent `<LI>`, drag the nested `<L>` inside the parent `<LI>` item.",
      },
      {
        title: "Merge lists split across a page break",
        detail: "When a 10-item list breaks onto page 2 as a second `<L>` tag, drag all `<LI>` items from the second `<L>` into the first `<L>` and delete the empty leftover `<L>`.",
      },
    ],
    automatedRebuildDetail:
      "PDFtoUA automatically splits typed inline outlines (including legal `(1)(A)(ii)` hierarchies), converts Wingdings bullets into real lists, stitches lists cleanly across page and column breaks, and compiles true progressive hanging indents with valid `<L>/<LI>/<Lbl>/<LBody>` structure.",
    verificationChecklist: [
      "Every bulleted or numbered list sits inside `<L>` with `<LI>`, `<Lbl>`, and `<LBody>` children.",
      "A single continuous list spanning a page break stays inside one unified `<L>` container.",
      "Adobe Acrobat shows green on Lists → List Items and Lbl and LBody.",
    ],
    conversion: {
      eyebrow: "Long legal outlines or policy checklists?",
      heading: "Rebuild nested lists and legal outlines automatically.",
      headingAside: "1st doc free (≤5p) · packs from $24.",
      body: "Proper nested lists with real hanging indents—even across page breaks—verified to zero PDF/UA-1 errors.",
      primaryLabel: "Get started",
      secondaryHref: "/guides/municipal-board-agendas",
      secondaryLabel: "Ordinances & board packet workflow",
    },
    faqs: [
      {
        q: "What do L, LI, Lbl, and LBody stand for in Adobe Acrobat?",
        a: "`<L>` is the entire List, `<LI>` is a single List Item, `<Lbl>` is the Label (the bullet dot or '1.' number), and `<LBody>` is the List Body (the actual text of that item).",
      },
      {
        q: "Why did my numbered list break into two separate lists at the bottom of page 1?",
        a: "Many PDF exporters start a brand-new `<L>` list tag on every new page, making screen readers announce 'End of list' at the bottom of page 1 and 'List of 4 items' at the top of page 2. Stitching the `<LI>` tags together fixes it.",
      },
      {
        q: "Why do legal outlines like (a)(1)(ii) fail list accessibility so often?",
        a: "Word documents and court templates frequently type `(a)` and `(1)` as plain indented paragraphs with tabs rather than semantic nested lists. PDFtoUA detects and reconstructs nested legal outlines automatically.",
      },
      {
        q: "Is it okay to leave `<Lbl>` out if my list uses plain bullets?",
        a: "Strict PAC 2026, veraPDF, and Acrobat checks expect bullets/numbers separated in `<Lbl>` and text inside `<LBody>`—mixing them inconsistently triggers 'Lbl and LBody — Failed'.",
      },
      {
        q: "Why did my custom checkmark bullets read aloud as random letters?",
        a: "Custom Wingdings/Symbol bullets use outdated non-Unicode fonts. Switching to standard Unicode bullets (or rebuilding with PDFtoUA) fixes both the list structure and the font encoding.",
      },
    ],
    relatedLinks: [
      { href: "/pdf-accessibility-errors/character-encoding-tounicode-failed", label: "Character encoding / Wingdings bullets", note: "Fixing gibberish bullet icons" },
      { href: "/guides/municipal-board-agendas", label: "Municipal ordinances & nested outlines", note: "Handling (1)(A)(ii) council packets cleanly" },
      { href: "/pdf-accessibility-errors/empty-tags-and-blank-paragraphs", label: "Empty tags & blank paragraphs", note: "Cleaning stray blank list items" },
      { href: "/guides/microsoft-word-to-accessible-pdf", label: "Word to accessible PDF guide", note: "Using native Word list styles" },
    ],
  },

  "scanned-image-only-pdf-failed": {
    slug: "scanned-image-only-pdf-failed",
    path: "/pdf-accessibility-errors/scanned-image-only-pdf-failed",
    category: "Headings & Reading Order",
    errorLabel: "Image-only PDF — Failed (0% Scanned PDF)",
    exactMessages: [
      "Image-only PDF — Failed",
      "This PDF is scanned",
      "No selectable text on page",
      "Canvas Ally score 0%: Scanned PDF",
      "veraPDF 7.1-3: Scanned page image object not tagged",
    ],
    metaTitle: "Fix 'Image-Only PDF — Failed' & 0% Scanned PDF Scores (OCR + Tags)",
    metaDescription:
      "Why scanned PDFs score 0% in Canvas Ally and fail Adobe Acrobat ('Image-only PDF — Failed'), why basic OCR isn't enough, and how to turn scans into real accessible text.",
    keywords: [
      "image only pdf failed",
      "fix scanned pdf 0 percent canvas ally",
      "scanned pdf accessibility ocr not enough",
      "make scanned pdf screen reader accessible",
    ],
    h1: "Image-only PDF — Failed (scanned pages).",
    h1Aside: "Turn pictures of text into real accessible documents.",
    bluf:
      "'Image-only PDF — Failed' (and Canvas Ally's dreaded 0% red dial) means your PDF is just photographs of paper pages—there are zero real characters inside the file. Screen readers announce 'blank page', students cannot highlight or search text, and basic OCR alone still fails tagging, tables, and contrast.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clause 7.1 & WCAG 1.4.5",
    matterhornCheckpoint: "Checkpoint 01 & WCAG PDF7",
    wcagCriterion: "WCAG 2.1 SC 1.4.5 (Images of Text)",
    flaggedBy: ["Adobe Acrobat Checker", "Canvas / Blackboard Ally (0%)", "PAC 2026", "veraPDF (Rule 7.1-3)", "PDFtoUA Audit"],
    screenReaderImpact:
      "To a blind student or resident, an image-only scanned PDF is identical to handing them a blank white sheet of paper—neither screen readers nor browser Ctrl+F search can read a single word.",
    screenReaderBefore:
      "'Page 1. Graphic. Empty page.' (zero selectable words; Canvas Ally gauge sits at 0% red).",
    screenReaderAfter:
      "Every heading, paragraph, footnote, and table reads clearly as crisp, searchable Unicode text—with diagrams cropped cleanly and high contrast restored.",
    rootCauses: [
      "Scanning paper handouts, book chapters, or signed forms directly from an office copier to PDF without OCR.",
      "Exporting a flyer from Canva using 'Flatten PDF' or saving screenshots as a PDF.",
      "Older archive scans that have 'dirty OCR' (garbled hidden text behind blurry photocopies).",
    ],
    manualFixSourceSteps: [
      {
        title: "Always check for a born-digital original first",
        detail: "Before fixing a photocopy of an article or form, check whether your university library or department still has the original Word file or a publisher digital copy.",
      },
      {
        title: "Scan cleanly if scanning is unavoidable",
        detail: "Scan single pages upright at 300 DPI (avoid crooked two-page textbook spreads photographed side by side).",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Run Recognize Text (OCR) in Adobe Acrobat Pro",
        detail: "Open All Tools → Scan & OCR → Recognize Text → In This File → click Recognize Text. Choose 'Editable Text and Images' or 'Searchable Image'.",
      },
      {
        title: "Proofread OCR mistakes carefully",
        detail: "Click 'Correct Recognized Text' to fix misread dates, numbers, and names—especially on faded photocopies.",
      },
      {
        title: "Tag the entire document afterward (OCR alone is NOT accessible!)",
        detail: "After OCR, you must still run Automatically Tag PDF, set Title and Language, add Heading tags, fix Table headers, and write alt text for figures.",
      },
    ],
    automatedRebuildDetail:
      "PDFtoUA detects image-only and dirty-OCR pages upfront, automatically rotates sideways scans, splits two-page textbook spreads left-to-right, strips repeated JSTOR/ERIC library stamps, extracts full headings, tables, math, and cropped figures, and flags scanned pages for fast side-by-side verification in Review Studio — at the exact same 1 credit = 1 page rate (1st doc ≤5p free).",
    verificationChecklist: [
      "You can click and drag your mouse to highlight individual words on every page.",
      "Headings, lists, and data tables are properly tagged (not just flat invisible OCR behind an image).",
      "Critical names, dates, and numbers have been spot-checked side by side against the original scan.",
    ],
    conversion: {
      eyebrow: "Zero OCR surcharge · 1st doc (≤5p) free",
      heading: "Turn 0% scans into crisp accessible PDFs & web pages.",
      headingAside: "Side-by-side Studio review included.",
      body: "See our real 1976 NASA scanned report taken from 346 failed ISO 14289-1 checks down to 0 failed checks.",
      primaryLabel: "Get started",
      secondaryHref: "/examples",
      secondaryLabel: "Inspect the real NASA scan output",
    },
    faqs: [
      {
        q: "How can I tell in 3 seconds if a PDF is an image-only scan?",
        a: "Open the PDF and try to highlight one single word with your mouse. If the whole page turns blue like a photograph—or nothing highlights at all—it is an image-only scan.",
      },
      {
        q: "Why did my scanned PDF stay orange in Canvas Ally even after I ran OCR?",
        a: "OCR only adds hidden text behind the photo. It does not create headings, tag tables with headers, fix faded grey contrast, set language/title, or write alt text for figures.",
      },
      {
        q: "Does PDFtoUA charge extra for scanned PDFs compared to regular digital PDFs?",
        a: "No. Every page is strictly 1 credit = 1 page (your first complete document up to 5 pages is free, and non-expiring packs run $0.18–$0.40/page), scanned or digital.",
      },
      {
        q: "What happens if my scan has two book pages side by side on every sheet?",
        a: "PDFtoUA detects two-page spreads automatically and splits each sheet left-to-right before reading, so paragraphs never merge across the center crease.",
      },
      {
        q: "Do I still need to proofread a remediated scan before publishing?",
        a: "Yes! Because a scan has no original digital text to compare against, always take 1–2 minutes in Review Studio's side-by-side view to verify author names, numbers, and faded passages.",
      },
    ],
    relatedLinks: [
      { href: "/guides/scanned-course-syllabi", label: "Scanned syllabi & chapters guide", note: "Full higher-ed workflow for course reserves" },
      { href: "/canvas-ally-pdf-fixer", label: "Fix red Canvas Ally scores", note: "Clearing 0% scanned file gauges" },
      { href: "/examples", label: "Real 1976 NASA scan before/after", note: "346 failed checks → 0 failed checks" },
      { href: "/pdf-accessibility-errors/tagged-pdf-failed", label: "Tagged PDF — Failed", note: "Why tags matter after OCR" },
    ],
  },

  "multiple-h1-or-missing-h1-heading": {
    slug: "multiple-h1-or-missing-h1-heading",
    path: "/pdf-accessibility-errors/multiple-h1-or-missing-h1-heading",
    category: "Headings & Reading Order",
    errorLabel: "Missing H1 heading or multiple H1 tags",
    exactMessages: [
      "First heading is not H1",
      "Document has no H1 heading",
      "More than one H1 heading in document",
      "Heading hierarchy does not start at level 1",
      "veraPDF 7.4.2-2: First numbered heading is not H1",
    ],
    metaTitle: "Fix Missing H1 or Multiple H1 Heading Errors in PDFs (PAC & Word)",
    metaDescription:
      "Learn why PDFs fail when the first heading is H2 instead of H1 (veraPDF 7.4.2-2) and how to fix your opening heading cleanly in Word, PAC 2026, and Acrobat.",
    keywords: [
      "first heading not h1 pdf",
      "verapdf 7.4.2-2 first heading h1",
      "multiple h1 pdf accessibility",
      "document missing h1 pac 2026",
      "word title style vs heading 1 pdf",
    ],
    h1: "Missing H1 or multiple H1 headings.",
    h1Aside: "Give every document one clear top-level headline.",
    bluf:
      "Every accessible PDF and web page should open with a clear Heading 1 (`<H1>`) naming the document—and step down cleanly to Heading 2 (`<H2>`) for major sections. Using Word's 'Title' style instead of Heading 1 leaves the document starting at H2, while marking every section title as Heading 1 flattens the whole outline.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clause 7.4",
    matterhornCheckpoint: "Checkpoint 14",
    wcagCriterion: "WCAG 2.1 SC 1.3.1 & SC 2.4.6 (Headings and Labels)",
    flaggedBy: ["PAC 2026", "veraPDF (Rule 7.4.2-2)", "Canvas / Blackboard Ally", "PDFtoUA Audit"],
    screenReaderImpact:
      "Blind users press the `1` key to hear the main topic of a document. If there is no H1, nothing answers; if there are 18 H1 tags on a 10-page policy, the reader cannot tell the main title apart from minor subtopics.",
    screenReaderBefore:
      "First heading announced is 'Heading level 2: Introduction' (no H1 anywhere), or every single slide/section screams 'Heading level 1'.",
    screenReaderAfter:
      "One clear 'Heading level 1: 2026 Employee Benefits Guide' at the top, followed by 'Heading level 2' for each major chapter.",
    rootCauses: [
      "Using Microsoft Word's built-in 'Title' style for the cover headline (which exports as a plain paragraph in many Word versions) and starting section 1 at 'Heading 2'.",
      "Marking every major section in Word as 'Heading 1' because Word's Heading 1 style looks bold and blue.",
      "Placing a 'Table of Contents' (`<H2>`) above the main document `<H1>`.",
    ],
    manualFixSourceSteps: [
      {
        title: "Use Heading 1 once for the main title in Word or Google Docs",
        detail: "Apply Heading 1 to the main title on page 1, Heading 2 to major sections, and Heading 3 to subsections. Customize each style's appearance rather than reusing Heading 1 everywhere.",
      },
      {
        title: "Keep the main title above any Table of Contents",
        detail: "Place your Heading 1 document title before your Table of Contents heading (`Heading 2`).",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Locate the main document headline in Acrobat's Tags panel",
        detail: "Find the document's main title on page 1. If it is tagged `<P>` or `<Title>`, right-click → Properties → change Type to Heading Level 1 (`<H1>`).",
      },
      {
        title: "Demote duplicate `<H1>` section headers to `<H2>`",
        detail: "Change major section headings beneath the title from `<H1>` to `<H2>` (and shift child `<H2>`s down to `<H3>` so nesting stays intact).",
      },
    ],
    automatedRebuildDetail:
      "PDFtoUA automatically promotes the opening page-1 title to the sole `<H1>` (eliminating duplicate cover title banners), demotes section headings cleanly to `<H2>`–`<H6>`, and positions any Table of Contents `<H2>` strictly after `<H1>`.",
    verificationChecklist: [
      "The very first heading in the tag tree is `<H1>`.",
      "Major sections sit cleanly under `<H2>`, and subsections under `<H3>`.",
      "No Table of Contents `<H2>` sits ahead of `<H1>`.",
    ],
    conversion: {
      eyebrow: "Fix document structure in one pass",
      heading: "One clean H1, strict H2–H6 nesting, and bookmarks.",
      headingAside: "1st doc free (≤5p) · packs from $24.",
      body: "Automatically normalize your heading tree for both PDF/UA-1 and responsive WCAG 2.1 AA HTML.",
      primaryLabel: "Get started",
      secondaryHref: "/pdf-accessibility-errors/heading-nesting-skipped-level",
      secondaryLabel: "Fix skipped heading levels too",
    },
    faqs: [
      {
        q: "Should I use Word's 'Title' style or 'Heading 1' for my document's main title?",
        a: "Use Heading 1 for the main document title on page 1 whenever exporting to accessible PDF—that guarantees the first heading is H1 across every version of Word, PAC 2026, veraPDF, and Canvas Ally.",
      },
      {
        q: "Is having multiple H1 tags strictly illegal in PDF/UA-1?",
        a: "PDF/UA-1 permits multiple H1s in multi-article compilations (like a journal issue with 5 separate papers), but single documents—syllabi, handbooks, budgets, policies—pass every validator and HTML best practice cleanest with one single H1.",
      },
      {
        q: "What if a 1-page flyer only has two short sentences and no sections?",
        a: "Make the main event headline Heading 1 so screen-reader users immediately hear what the flyer is about.",
      },
      {
        q: "Why did putting a Table of Contents first cause a 'First heading not H1' failure?",
        a: "Because the 'Table of Contents' label was tagged `<H2>` before the document's main `<H1>` title appeared on page 2. Putting `<H1>` first solves it.",
      },
      {
        q: "Does PDFtoUA duplicate the document title on page 1 if it already has an H1?",
        a: "No—PDFtoUA deduplicates cover titles cleanly so sighted and blind readers hear the title once as the opening H1.",
      },
    ],
    relatedLinks: [
      { href: "/pdf-accessibility-errors/heading-nesting-skipped-level", label: "Skipped heading levels", note: "Keeping H1 → H2 → H3 sequential" },
      { href: "/pdf-accessibility-errors/display-doc-title-and-language-missing", label: "Document Title missing", note: "Matching metadata Title to your H1" },
      { href: "/guides/microsoft-word-to-accessible-pdf", label: "Microsoft Word to accessible PDF", note: "Best Heading setup in Word" },
      { href: "/guides/google-docs-to-accessible-pdf", label: "Google Docs to accessible PDF", note: "Why Docs Title vs. Heading 1 matters" },
    ],
  },

  "running-headers-footers-not-artifacted": {
    slug: "running-headers-footers-not-artifacted",
    path: "/pdf-accessibility-errors/running-headers-footers-not-artifacted",
    category: "Headings & Reading Order",
    errorLabel: "Running headers, footers & page numbers read aloud mid-sentence",
    exactMessages: [
      "Running header or footer interrupts reading flow",
      "Pagination artifact tagged as real content",
      "Repeated page stamp / Bates number read aloud",
      "veraPDF 7.8-1: Page header or footer not marked as Pagination Artifact",
    ],
    metaTitle: "Stop PDF Running Headers, Footers & Page Numbers From Reading Aloud",
    metaDescription:
      "How to hide repeated page headers, footers, page numbers, watermarks, and Bates stamps from screen readers by marking them as Artifacts in Word, InDesign, and Acrobat.",
    keywords: [
      "running headers footers pdf accessibility",
      "mark page numbers as artifact pdf",
      "screen reader reads header mid sentence",
      "bates stamp watermark pdf accessibility",
    ],
    h1: "Headers, footers & page numbers read mid-sentence.",
    h1Aside: "Hide repeated page clutter from screen readers.",
    bluf:
      "When a sentence wraps from the bottom of page 3 to the top of page 4, untagged or improperly tagged running headers, footers, page numbers, watermarks ('DRAFT'), and JSTOR/Bates stamps interrupt the sentence out loud on every single page. Marking repeated page furniture as background Artifacts keeps reading smooth.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clause 7.1 (Pagination Artifacts)",
    matterhornCheckpoint: "Checkpoint 02",
    wcagCriterion: "WCAG 2.1 SC 1.3.2 (Meaningful Sequence) & PDF14",
    flaggedBy: ["PAC 2026 (Screen Reader Preview)", "veraPDF (Rule 7.8-1)", "PDFtoUA Audit", "NVDA / JAWS / VoiceOver"],
    screenReaderImpact:
      "Listening to a 30-page council packet or journal article where every page interrupts mid-sentence with 'City of Oakridge Council Packet Page 14 of 30 — Downloaded from JSTOR' is exhausting and destroys comprehension.",
    screenReaderBefore:
      "'The committee voted unanimously to approve the… Page 7 of 20. City of Oakridge Draft Confidential. …revised zoning ordinance.'",
    screenReaderAfter:
      "'The committee voted unanimously to approve the revised zoning ordinance.' (sentence joins smoothly across the page break).",
    rootCauses: [
      "Scanned PDFs or Print-to-PDF files where Acrobat's auto-tagger treats every running header and page number as a real body paragraph.",
      "Typing page headers manually inside the main text area instead of Word's real Header/Footer zone.",
      "Bates stamps, court filing stamps, library cover stamps (JSTOR / ERIC), or 'CONFIDENTIAL' watermarks stamped onto an existing PDF.",
    ],
    manualFixSourceSteps: [
      {
        title: "Always use real Header & Footer zones in Word",
        detail: "Double-click the top or bottom margin to place running titles and page numbers inside Word's true Header/Footer area—Word automatically exports those as background Artifacts.",
      },
      {
        title: "Place running headers on Parent Pages in Adobe InDesign",
        detail: "Items placed on InDesign Parent (Master) Pages automatically export as background Artifacts rather than interrupting body text.",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Find the repeated header/footer in Acrobat's Tags panel",
        detail: "Locate the `<P>` tag wrapping each running header, footer, watermark, or page number.",
      },
      {
        title: "Change it to a Background/Artifact",
        detail: "Expand the `<P>` tag, right-click the inner content container → choose 'Change Tag to Artifact…' → select Pagination (Top or Bottom) → click OK, then delete the now-empty `<P>` tag.",
      },
      {
        title: "Join the split paragraph across the page break",
        detail: "Drag the second half of a sentence from page 2 up into the end of page 1's `<P>` tag so screen readers don't pause unnaturally mid-sentence.",
      },
    ],
    automatedRebuildDetail:
      "PDFtoUA automatically detects and strips repeated running headers, footers, page numbers, watermarks ('DRAFT', 'CONFIDENTIAL'), Bates stamps, and JSTOR/ERIC library stamps—and stitches split paragraphs cleanly across page breaks.",
    verificationChecklist: [
      "Sentences wrapping across pages read continuously without header/footer interruptions.",
      "Page numbers, watermarks, and library stamps are marked as background Artifacts.",
      "Review Studio's Read-aloud script flows cleanly across page boundaries.",
    ],
    conversion: {
      eyebrow: "Scanned articles, council packets, or Bates-stamped briefs?",
      heading: "Strip page clutter and stitch split sentences automatically.",
      headingAside: "1st doc free (≤5p) · packs from $24.",
      body: "No hand-artifacting 80 separate page footers in Acrobat. Get clean continuous reading flow in both PDF/UA-1 and HTML.",
      primaryLabel: "Get started",
      secondaryHref: "/guides/municipal-board-agendas",
      secondaryLabel: "Municipal packet workflow",
    },
    faqs: [
      {
        q: "Should page numbers ever be read aloud by screen readers?",
        a: "No! Screen readers already announce which page a reader is on using the PDF viewer's built-in page navigation. Reading printed page numbers aloud interrupts sentences mid-flow.",
      },
      {
        q: "What if important information (like a phone number or disclaimer) ONLY appears in the footer?",
        a: "Never hide unique, essential information exclusively inside a running footer—place it once in the main body (such as on page 1 or the closing Contact section) and artifact the repeated copies on every other page.",
      },
      {
        q: "Why did my Microsoft Word header still read aloud after saving as PDF?",
        a: "Usually because the PDF was created via Print to PDF (which flattens headers into regular page text) or because the text was typed inside the top of the main page instead of Word's actual Header zone.",
      },
      {
        q: "Does PDFtoUA strip JSTOR and ERIC stamps from scanned university readings?",
        a: "Yes. Repeated JSTOR, ERIC, ProQuest, and Bates/pagination stamps are detected and stripped cleanly so blind students hear only the actual reading.",
      },
      {
        q: "Does stripping running headers affect my printed page references?",
        a: "PDFtoUA reflows documents into clean, high-contrast accessible layout and matching HTML—always check our real before/after examples if exact original pagination is legally mandated.",
      },
    ],
    relatedLinks: [
      { href: "/pdf-accessibility-errors/logical-reading-order-needs-manual-check", label: "Logical reading order check", note: "Fixing column & flow jumps" },
      { href: "/pdf-accessibility-errors/path-or-text-object-not-tagged", label: "Path or text object not tagged", note: "Artifacting rules cleanly" },
      { href: "/guides/scanned-course-syllabi", label: "Scanned course syllabi guide", note: "Cleaning JSTOR & photocopy stamps" },
      { href: "/guides/special-district-ada-title-ii-pdf-compliance", label: "Small towns & special districts", note: "Cleaning agenda headers & packet stamps" },
    ],
  },
};
