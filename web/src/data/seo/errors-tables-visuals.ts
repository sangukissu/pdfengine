import { SEO_LAST_UPDATED, type PdfErrorPageSpec } from "./types";

export const TABLES_VISUALS_ERRORS: Record<string, PdfErrorPageSpec> = {
  "table-headers-missing-scope": {
    slug: "table-headers-missing-scope",
    path: "/pdf-accessibility-errors/table-headers-missing-scope",
    category: "Tables & Figures",
    errorLabel: "Table headers missing Scope or broken grid",
    exactMessages: [
      "Headers — Failed",
      "Regularity — Failed",
      "TH structure element has no Scope attribute",
      "Table header cell has no assigned subcells",
      "veraPDF 7.5-1 / 7.5-2: Table headers or regularity invalid",
    ],
    metaTitle: "Fix 'Table Header Cell Has No Assigned Subcells' & veraPDF 7.5-1",
    metaDescription:
      "Plain-English guide to fixing PDF table header, Scope, and Regularity failures (veraPDF 7.5-1) in Word, Adobe Acrobat Pro, PAC 2026, and Canvas Ally.",
    keywords: [
      "table header cell has no assigned subcells",
      "verapdf 7.5-1 table headers",
      "table regularity failed acrobat",
      "headers failed adobe acrobat",
      "th missing scope pac 2026",
      "fix accessible pdf table",
    ],
    h1: "Table headers missing Scope or uneven grid.",
    h1Aside: "Why blind readers hear '$14,250' with no label.",
    bluf:
      "This error means your table either has no marked column and row headers, doesn't tell screen readers whether each header controls a column or a row, or has merged cells that leave rows with uneven column counts. Fix header rows directly in Word or Excel before exporting whenever possible.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clause 7.5",
    matterhornCheckpoint: "Checkpoint 15",
    wcagCriterion: "WCAG 2.1 SC 1.3.1 (Info & Relationships)",
    flaggedBy: ["PAC 2026", "veraPDF (Rules 7.5-1 & 7.5-2)", "Adobe Acrobat Checker", "Canvas / Blackboard Ally", "PDFtoUA Audit"],
    screenReaderImpact:
      "Sight lets you glance straight up a column to see what a dollar figure or grade means. Without proper table headers and column or row scope, a blind reader hears raw numbers in isolation and has to count cells from the left margin on every single row.",
    screenReaderBefore:
      "Screen reader announces: 'Row 4, column 3: $14,250. Column 4: 18%. Column 5: $16,815.' — with zero mention of which department or fiscal year the numbers belong to.",
    screenReaderAfter:
      "Screen reader announces: 'Parks Department, FY 2026 Budget: $14,250. Change from last year: 18%. Proposed FY 2027: $16,815.'",
    rootCauses: [
      "The table in Microsoft Word or Excel did not have 'Header Row' and 'Repeat Header Row' turned on, so every cell exported as ordinary data.",
      "Merged banner rows or uneven split cells left one row with 3 cells and the next row with 5 cells without matching span counts.",
      "Someone built a visual two-column form or schedule inside an invisible borderless table that has no true headers.",
      "A single table ran across multiple pages and split into disconnected grids whose second page lost its column headers.",
    ],
    manualFixSourceSteps: [
      {
        title: "Turn on Repeat Header Row in Microsoft Word",
        detail: "Click inside the top row of your table, open Table Design and check Header Row. Then right-click the top row → Table Properties → Row tab → check 'Repeat as header row at the top of each page' and uncheck 'Allow row to break across pages'.",
      },
      {
        title: "Unmerge confusing title banners",
        detail: "Move big merged title rows out of the table and turn them into a real Heading 2 or Heading 3 right above the table. Keep every remaining row to a clean, predictable grid.",
      },
      {
        title: "Remove invisible tables used purely for page layout",
        detail: "If you used a borderless table just to put a logo next to an address or line up two columns of text, switch to Word columns or tab stops instead.",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Open the Table Editor in Adobe Acrobat Pro",
        detail: "Go to All Tools → Prepare for Accessibility → Reading Order, click the table box on the page, and press the Table Editor button. Header cells turn red and data cells turn gray.",
      },
      {
        title: "Set Header Cell and Scope for every column and row header",
        detail: "Right-click each top header cell → Table Cell Properties → select Header Cell and set Scope to Column. For left-hand row labels, set Header Cell and Scope to Row.",
      },
      {
        title: "Correct column and row spans on merged cells",
        detail: "For any merged cell, open Table Cell Properties and enter the exact Row Span and Column Span numbers so every row adds up to the same column total.",
      },
    ],
    automatedRebuildDetail:
      "PDFtoUA automatically converts fake layout grids out of table tags, stitches multi-page tables back together across page breaks, balances uneven merged spans, sets Column and Row scope on every header cell, and exports a matching responsive HTML table alongside the PDF.",
    verificationChecklist: [
      "Every real data table has clear column headers (and row headers where appropriate).",
      "Every header cell declares whether it applies to its Column or its Row.",
      "Every row adds up to the exact same column width after accounting for merged cells.",
    ],
    conversion: {
      eyebrow: "Multi-page budgets or course grading tables?",
      heading: "Fix table headers and uneven grids automatically.",
      headingAside: "1st doc free (≤5p) · packs from $24.",
      body: "Stop clicking through dozens of individual cells in Acrobat's Table Editor. Rebuild clean PDF/UA-1 tables and WCAG 2.1 AA web tables in one run.",
      primaryLabel: "Get started",
      secondaryHref: "/pdf-to-accessible-html",
      secondaryLabel: "See accessible HTML tables",
    },
    faqs: [
      {
        q: "What does 'Table header cell has no assigned subcells' mean in PAC 2026?",
        a: "It means a cell is marked as a table header, but PAC 2026 cannot tell which data cells it labels—either because its Column or Row scope is blank, or because an entire table was accidentally marked as headers with no data cells underneath.",
      },
      {
        q: "Why did Adobe Acrobat say 'Regularity — Failed' on my simple table?",
        a: "At least one row in your table has a different number of cells than the other rows without a matching Column Span or Row Span value. Look closely for a merged title bar across the top, a blank stray cell, or a split total row at the bottom.",
      },
      {
        q: "Can a single table have both column headers along the top and row headers down the left side?",
        a: "Yes. Set the top row headers to Column scope and the left-column category labels to Row scope so screen readers announce both coordinates when a reader moves across the grid.",
      },
      {
        q: "Does Microsoft Word automatically set Column and Row scope when I save as PDF?",
        a: "Word usually creates column headers when Repeat Header Row is checked, though older versions and complex tables often still drop the Scope attribute—requiring a quick pass in Acrobat Pro or an automated PDF/UA rebuild.",
      },
      {
        q: "Why did my fillable form trigger a table header error?",
        a: "Many Word forms arrange Name, Date, and Phone blanks inside an invisible table grid. Because there are no true data columns, accessibility checkers flag it as a broken table. PDFtoUA detects form grids automatically and rebuilds them as properly labeled form fields instead.",
      },
    ],
    relatedLinks: [
      { href: "/pdf-accessibility-errors/table-summary-and-layout-tables", label: "Table summary & layout tables", note: "When invisible layout grids fail checkers" },
      { href: "/pdf-accessibility-errors/table-split-across-pages-broken", label: "Tables split across pages", note: "Fixing multi-page schedules & budgets" },
      { href: "/guides/excel-to-accessible-pdf", label: "Excel to accessible PDF guide", note: "Exporting clean financial tables" },
      { href: "/research/2026-public-pdf-accessibility-study", label: "2026 Public PDF Study", note: "How often public tables fail headers" },
    ],
  },

  "figure-missing-alt-text-or-bbox": {
    slug: "figure-missing-alt-text-or-bbox",
    path: "/pdf-accessibility-errors/figure-missing-alt-text-or-bbox",
    category: "Tables & Figures",
    errorLabel: "Figure missing alt text or bounding box",
    exactMessages: [
      "Figures alternate text — Failed",
      "Alternative description missing for an annotation or Figure",
      "Figure element on a single page with no bounding box",
      "The PDF contains images without descriptions",
      "veraPDF 7.3-1: Figure structure element missing alternative text",
      "veraPDF 7.3-2: Figure element on a single page missing BBox",
    ],
    metaTitle: "Fix 'Figure Missing Alt Text', No Bounding Box & veraPDF 7.3-1",
    metaDescription:
      "Plain-English guide to fixing missing image alt text (veraPDF 7.3-1) and PAC 2026's 'Figure element on a single page with no bounding box' in Word and Acrobat.",
    keywords: [
      "figures alternate text failed acrobat",
      "verapdf 7.3-1 figure alt text",
      "figure element on a single page with no bounding box",
      "pdf contains images without descriptions canvas ally",
      "add alt text to pdf",
      "pac 2026 figure bbox error",
    ],
    h1: "Figure missing alt text or bounding box.",
    h1Aside: "Why screen readers skip charts—and magnifiers lose their place.",
    bluf:
      "Every meaningful photo, chart, or diagram in an accessible PDF needs a short plain-English description (alt text) AND an invisible boundary box showing where the picture sits on the page. Purely decorative shapes, dividers, and repeated logos should be marked decorative instead of given alt text.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clause 7.3",
    matterhornCheckpoint: "Checkpoint 13",
    wcagCriterion: "WCAG 2.1 SC 1.1.1 (Non-text Content)",
    flaggedBy: ["PAC 2026", "veraPDF (Rules 7.3-1 & 7.3-2)", "Adobe Acrobat Checker", "Canvas / Blackboard Ally", "PDFtoUA Audit"],
    screenReaderImpact:
      "Without alt text, a blind student or resident hears 'Graphic'—or complete silence—right where a crucial chart, diagram, or map appears. Without a bounding box, low-vision screen magnifiers cannot automatically pan to the picture while reading its description.",
    screenReaderBefore:
      "Screen reader announces: 'Graphic.' — skipping the entire bar chart showing next year's water rate changes.",
    screenReaderAfter:
      "Screen reader announces: 'Bar chart: Residential water rates rise 6 percent in 2027 from $42 to $44.50 per month, graphic.'",
    rootCauses: [
      "Photos, screenshots, logos, or charts were pasted into Word, PowerPoint, Google Docs, or Canva without adding alt text.",
      "Decorative divider lines, icons, and colored corner bars were exported as Figures instead of marked decorative.",
      "Someone manually created a Figure tag in Adobe Acrobat's Tags panel, which leaves out the hidden bounding-box coordinates PAC 2026 and veraPDF 7.3-2 demand.",
    ],
    manualFixSourceSteps: [
      {
        title: "Write concise alt text in Word, PowerPoint, or Google Docs",
        detail: "Right-click every informative image → View Alt Text (Word/PowerPoint) or Alt text (Google Docs). Write 1–2 direct sentences stating the takeaway—skip filler openings like 'Image of' or 'Picture showing'.",
      },
      {
        title: "Mark visual decorations as decorative",
        detail: "Check 'Mark as decorative' on horizontal rules, icons next to text labels, background shapes, and repeated header logos so checkers don't demand descriptions for visual styling.",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Step through every figure with Set Alternate Text",
        detail: "Open All Tools → Prepare for Accessibility → Add Alternate Text. Acrobat highlights each image one by one so you can type a description or check 'Decorative figure'.",
      },
      {
        title: "Fix missing bounding boxes in Acrobat Preflight",
        detail: "If PAC 2026 or veraPDF still reports 'Figure element on a single page with no bounding box', open Print Production → Preflight → Single Fixups, search for 'BBox' or 'Figure', and run the bounding-box fixup—then save and re-test.",
      },
    ],
    automatedRebuildDetail:
      "PDFtoUA crops every meaningful graphic with exact bounding-box coordinates, drafts concise context-aware alt text automatically, marks repeated decorations cleanly, and opens every image side by side in Review Studio so you can edit descriptions or toggle images decorative in seconds with free rebuilds.",
    verificationChecklist: [
      "Every informative photo, chart, and diagram carries concise, meaningful alt text.",
      "Decorative icons, borders, and repeated headers are marked decorative instead of given noisy alt text.",
      "Zero 'no bounding box' warnings remain when checked in PAC 2026 or veraPDF.",
    ],
    conversion: {
      eyebrow: "Dozens of charts or missing descriptions?",
      heading: "Draft alt text, fix bounding boxes, and review in bulk.",
      headingAside: "1st doc free (≤5p) · packs from $24.",
      body: "Review Studio displays every image side by side with editable descriptions and a one-click Decorative switch—rebuilds are free.",
      primaryLabel: "Get started",
      secondaryHref: "/canvas-ally-pdf-fixer",
      secondaryLabel: "Fix Canvas Ally image warnings",
    },
    faqs: [
      {
        q: "What causes PAC 2026's 'Figure element on a single page with no bounding box' error?",
        a: "Whenever a Figure tag doesn't carry page coordinates telling assistive tools where the graphic lives—most often after manual tag edits in Acrobat or exports from older office and design tools—PAC 2026 and veraPDF 7.3-2 flag it as a bounding-box failure.",
      },
      {
        q: "Should alt text begin with 'Image of...' or 'Photo of...'?",
        a: "No. Screen readers already announce 'Graphic' automatically. Start directly with the substance—for example, 'Line graph showing county unemployment dropping from 5.1% in 2023 to 3.8% in 2026.'",
      },
      {
        q: "How should I handle an organization logo that appears on every page?",
        a: "Give the logo short alt text (such as 'City of Austin seal') on page 1 if it identifies the publisher, and mark every repeated copy in the headers or footers of pages 2+ as decorative so blind readers don't hear it announced on every page turn.",
      },
      {
        q: "Should I rely on AI-written alt text without looking at it?",
        a: "Use AI drafts to save 80% of the typing, then have a human glance over critical charts, medical diagrams, or instructional figures in Review Studio to make sure technical labels and takeaways are spot-on.",
      },
      {
        q: "What if a complex chart contains 40 data points that won't fit in two sentences?",
        a: "Put the chart type and main finding in the alt text (1–2 sentences) and provide the full data values in surrounding prose or an accessible table right underneath.",
      },
    ],
    relatedLinks: [
      { href: "/pdf-accessibility-errors/figure-alt-text-is-filename", label: "Alt text is a filename", note: "When IMG_4821.jpg sneaks past basic checkers" },
      { href: "/pdf-accessibility-errors/nested-alternate-text-failed", label: "Nested alternate text — Failed", note: "Duplicate alt text trapped inside groups" },
      { href: "/pdf-accessibility-errors/path-or-text-object-not-tagged", label: "Untagged shapes & borders", note: "Separating real figures from decorations" },
      { href: "/guides/canva-pdf-accessibility", label: "Canva PDF accessibility guide", note: "Fixing image-heavy Canva exports" },
    ],
  },

  "color-contrast-needs-manual-check": {
    slug: "color-contrast-needs-manual-check",
    path: "/pdf-accessibility-errors/color-contrast-needs-manual-check",
    category: "Tables & Figures",
    errorLabel: "Color contrast — Needs manual check",
    exactMessages: [
      "Color contrast — Needs manual check",
      "Insufficient color contrast between text and background",
      "The PDF contains text with insufficient contrast",
    ],
    metaTitle: "Fix 'Color Contrast — Needs Manual Check' in Acrobat & Ally",
    metaDescription:
      "Understand why Adobe Acrobat always flags 'Color contrast — Needs manual check', exact WCAG 4.5:1 ratios, and how to fix low-contrast PDF text cleanly.",
    keywords: [
      "color contrast needs manual check acrobat",
      "pdf color contrast accessibility",
      "canvas ally pdf text insufficient contrast",
      "wcag 4.5 1 pdf contrast check",
      "fix low contrast pdf",
    ],
    h1: "Color contrast — Needs manual check.",
    h1Aside: "Why Acrobat can't auto-pass contrast—and what ratio you actually need.",
    bluf:
      "Adobe Acrobat Pro always marks 'Color contrast' with a blue question mark ('Needs manual check') because its built-in checker does not measure text colors against background photos, gradients, or shaded boxes. Normal body text must hit at least a 4.5:1 contrast ratio, and large headings (18pt regular or 14pt bold) must hit 3:1.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "WCAG 2.1 AA (Required alongside ISO 14289-1)",
    matterhornCheckpoint: "WCAG 2.1 AA Visual Check (PAC 2026 WCAG Tab)",
    wcagCriterion: "WCAG 2.1 SC 1.4.3 (Contrast Minimum — Level AA)",
    flaggedBy: ["Adobe Acrobat Checker", "PAC 2026 (WCAG Tab)", "Canvas / Blackboard Ally"],
    screenReaderImpact:
      "Color contrast doesn't stop screen readers, but it shuts out millions of low-vision readers, older adults, people with color-vision deficiency, and anyone reading on a sunlit phone or dim projector. Light gray body text or white text over a pale teal banner quickly becomes unreadable.",
    screenReaderBefore:
      "Low-vision reader opens a city newsletter with light cyan (#52C4D3) text on white paper (2.1:1 ratio) and pale yellow highlights over white text—forcing them to abandon the PDF.",
    screenReaderAfter:
      "Body text uses dark charcoal (#1F2933 on white, 14.5:1) and accent headings use deep teal (#0B6374 on white, 6.7:1), passing WCAG 2.1 AA comfortably.",
    rootCauses: [
      "Brand palettes designed for logos (like bright orange, light teal, pastel green, or light gray) were reused for small body text or table headers.",
      "White text was placed directly on top of a photo or gradient banner without a dark translucent overlay behind the letters.",
      "PowerPoint templates, Canva flyers, or Word 'Subtle' table styles use muted gray captions that drop below 4.5:1.",
    ],
    manualFixSourceSteps: [
      {
        title: "Test every brand color before exporting",
        detail: "Use a free contrast checker (such as WebAIM Contrast Checker or Colour Contrast Analyser) on every text-and-background pair. Aim for at least 4.5:1 on body text and 3:1 on large headings (18pt+ or 14pt+ bold).",
      },
      {
        title: "Darken table headers, links, and captions in Word or InDesign",
        detail: "Swap light gray footnotes (#888888) for dark slate (#4B5563 or darker). Add a dark semi-opaque scrim behind any white text that sits over photography.",
      },
      {
        title: "Never use color alone to convey meaning",
        detail: "If a calendar or chart uses red for 'Closed' and green for 'Open', add text labels, icons, or patterns too so colorblind readers get the exact same information.",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Inspect suspicious areas with a desktop eyedropper",
        detail: "Open Colour Contrast Analyser alongside Acrobat Pro and sample the foreground text pixels and exact background pixels on banners, shaded callouts, table headers, and links.",
      },
      {
        title: "Edit text color directly if you don't have the source file",
        detail: "In Adobe Acrobat Pro, choose Edit a PDF, select low-contrast text, and darken the font color in the Format panel. (If the text sits over a flattened graphic, fixing the source file or publishing an accessible HTML version is much cleaner.)",
      },
      {
        title: "Mark the manual check Passed only after verifying every page",
        detail: "In Acrobat's Accessibility Checker panel, right-click 'Color contrast — Needs manual check' and choose Pass only after inspecting every colored box, link, and heading.",
      },
    ],
    automatedRebuildDetail:
      "When PDFtoUA rebuilds your document, both the accessible PDF/UA-1 output and the accompanying WCAG 2.1 AA web page use high-contrast, legible typography (with built-in light and high-contrast themes on the web page) so readers with low vision never struggle with washed-out brand colors or pale scans.",
    verificationChecklist: [
      "All body text, captions, footnotes, and link text reach at least 4.5:1 contrast against their background.",
      "Large headings (18pt regular or 14pt bold and above) reach at least 3:1 contrast.",
      "Text placed over photos or tinted banners passes contrast against the lightest pixel behind the letters.",
    ],
    conversion: {
      eyebrow: "Faded scans or low-contrast Canva flyers?",
      heading: "Rebuild into crisp, high-contrast PDF and HTML.",
      headingAside: "1st doc free (≤5p) · packs from $24.",
      body: "Deliver a clean, high-contrast PDF/UA-1 document alongside a mobile-friendly WCAG 2.1 AA web page that lets low-vision users zoom cleanly.",
      primaryLabel: "Get started",
      secondaryHref: "/pdf-to-accessible-html",
      secondaryLabel: "See high-contrast HTML output",
    },
    faqs: [
      {
        q: "Does 'Color contrast — Needs manual check' mean my PDF automatically failed?",
        a: "No—it means Adobe Acrobat didn't test contrast at all. Acrobat shows that blue question mark on literally every PDF, even a black-and-white novel. You have to inspect colored areas yourself (or test in PAC 2026's WCAG tab) before marking it passed.",
      },
      {
        q: "Does PAC 2026 test color contrast automatically?",
        a: "PAC 2026's WCAG tab automatically flags solid vector text over solid vector fills that fall below WCAG contrast ratios, though it still cannot fully verify text layered over complex photos or raster scans.",
      },
      {
        q: "What contrast ratio does ADA Title II require for PDFs?",
        a: "ADA Title II adopts WCAG 2.1 Level AA, which requires at least 4.5:1 contrast for normal text and 3:1 for large text (18pt regular or 14pt bold) and meaningful chart graphics.",
      },
      {
        q: "Do logos and purely decorative graphics need 4.5:1 contrast?",
        a: "No. Brand logos, logotypes, and purely decorative artwork are exempt from WCAG 1.4.3 contrast minimums—but any real text, form labels, or chart numbers next to them must still pass.",
      },
      {
        q: "How can I fix contrast in a faded scanned PDF from a 1990s binder?",
        a: "Running OCR and rebuilding the scan into fresh digital text (with clean dark ink on white background) solves both the unreadable scan and the washed-out contrast in a single step.",
      },
    ],
    relatedLinks: [
      { href: "/pdf-accessibility-errors/scanned-image-only-pdf-failed", label: "Scanned image-only PDF", note: "Turning faded scans into crisp readable text" },
      { href: "/guides/canva-pdf-accessibility", label: "Canva PDF accessibility guide", note: "Fixing pastel flyers & text over photos" },
      { href: "/guides/ada-title-ii-april-2027-checklist", label: "ADA Title II 2027 checklist", note: "WCAG 2.1 AA visual & structural rules" },
      { href: "/canvas-ally-pdf-fixer", label: "Canvas Ally PDF fixer", note: "Clearing Ally contrast warnings" },
    ],
  },

  "nested-alternate-text-failed": {
    slug: "nested-alternate-text-failed",
    path: "/pdf-accessibility-errors/nested-alternate-text-failed",
    category: "Tables & Figures",
    errorLabel: "Nested alternate text — Failed",
    exactMessages: [
      "Nested alternate text — Failed",
      "Nested alternate text will not be read by screen readers",
      "Element contains alternate text inside another element with alternate text",
      "veraPDF 7.3-1: Nested alternate text hides descendant content",
    ],
    metaTitle: "Fix 'Nested Alternate Text — Failed' Error in Adobe Acrobat",
    metaDescription:
      "Plain-English guide to fixing Adobe Acrobat's 'Nested alternate text — Failed' error caused by grouped shapes, SmartArt, and duplicate alt text on parent tags.",
    keywords: [
      "nested alternate text failed acrobat",
      "how to fix nested alternate text pdf",
      "adobe acrobat nested alt text error",
      "powerpoint smartart nested alternate text",
    ],
    h1: "Nested alternate text — Failed.",
    h1Aside: "When one image description hides another inside a grouped tag.",
    bluf:
      "'Nested alternate text — Failed' happens when an image or container tag with alt text sits inside another parent tag that ALSO has alt text. Screen readers stop at the outer description and silently skip everything nested underneath—meaning captions, labels, or inner diagrams disappear completely.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clause 7.3 & 7.1",
    matterhornCheckpoint: "Checkpoint 13",
    wcagCriterion: "WCAG 2.1 SC 1.1.1 (Non-text Content)",
    flaggedBy: ["Adobe Acrobat Checker", "PAC 2026", "veraPDF (Rule 7.3-1)", "PDFtoUA Audit"],
    screenReaderImpact:
      "When a parent container has alt text, NVDA, JAWS, and VoiceOver treat the entire subtree as one sealed picture. Any real text, links, or child figure descriptions nested inside that parent are skipped completely.",
    screenReaderBefore:
      "Screen reader reads only the outer SmartArt wrapper ('Diagram') and skips all five labeled process boxes nested inside.",
    screenReaderAfter:
      "Only the single unified graphic carries one clear description—or the outer container has its alt text cleared so every inner heading, bullet, and icon reads cleanly.",
    rootCauses: [
      "Grouped graphics or SmartArt diagrams in PowerPoint or Word exported both an outer group description and inner shape descriptions.",
      "Someone accidentally typed alt text onto a Section, Part, Paragraph, or Table tag in Adobe Acrobat instead of only on a Figure tag.",
      "An Adobe InDesign anchored image frame inherited alt text on both the parent text frame and the placed image inside it.",
    ],
    manualFixSourceSteps: [
      {
        title: "Flatten complex grouped illustrations before exporting",
        detail: "In PowerPoint or Word, if a multi-shape callout diagram is meant to be perceived as one picture, group the shapes cleanly (or save as a crisp SVG/PNG), place it as a single image, and put one clear alt-text summary on that single image.",
      },
      {
        title: "Convert SmartArt into plain headings and bullet lists when possible",
        detail: "If a SmartArt graphic is mostly text boxes connected by arrows, replacing it with real headings and an ordered list is far cleaner for both mobile and screen-reader users.",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Locate the exact failing element in Accessibility Checker",
        detail: "Expand 'Nested alternate text — Failed' in Adobe Acrobat's Accessibility Checker results and right-click the flagged element → Show in Tags Panel.",
      },
      {
        title: "Remove alt text from the outer container (or the inner child)",
        detail: "Look at both the highlighted tag and its parent tag. Right-click whichever tag should NOT hold alt text → Properties → Tag tab → delete everything in the Alternate Text box.",
      },
      {
        title: "Keep alt text only on the single Figure that represents the visual",
        detail: "Never leave alt text on a Document, Section, Paragraph, or List container—reserve Alternate Text strictly for the leaf Figure (or form/link) that needs it.",
      },
    ],
    automatedRebuildDetail:
      "PDFtoUA flattens nested graphic groups during extraction and keeps each extracted figure as a clean single-level graphic with one non-nested description—without wrapping text paragraphs or child images inside a parent carrying alt text.",
    verificationChecklist: [
      "No container tag (Document, Section, Paragraph, Table, or List) carries an Alternate Text entry.",
      "No Figure tag sits nested inside another Figure tag that also has alt text.",
      "Re-running Acrobat Accessibility Checker clears 'Nested alternate text' to Passed.",
    ],
    conversion: {
      eyebrow: "Slide decks packed with grouped graphics?",
      heading: "Clean up nested figures and SmartArt automatically.",
      headingAside: "1st doc free (≤5p) · packs from $24.",
      body: "Rebuild tangled PowerPoint and InDesign exports into clean, zero-error PDF/UA-1 and WCAG 2.1 AA HTML without hunting through nested tag trees.",
      primaryLabel: "Get started",
      secondaryHref: "/guides/powerpoint-to-pdf",
      secondaryLabel: "Read our PowerPoint PDF guide",
    },
    faqs: [
      {
        q: "Can I put alt text on a Paragraph or Section tag in Adobe Acrobat?",
        a: "Avoid it unless you are intentionally overriding a short visual symbol. Putting alt text on a Paragraph or Section tag causes screen readers to stop reading all words, links, and child elements nested inside that tag.",
      },
      {
        q: "Why does PowerPoint SmartArt trigger 'Nested alternate text' so often?",
        a: "PowerPoint exports SmartArt as an outer group container plus dozens of individual rectangle, arrow, and text-box shapes underneath—and Microsoft's auto-alt-text generator sometimes stamps descriptions on both the outer group and inner pieces.",
      },
      {
        q: "If I delete the alt text on the outer tag, will I lose the image description?",
        a: "Not if you first copy the good description onto the single inner Figure tag (or keep the good summary on one flattened Figure and clear the redundant child descriptions).",
      },
      {
        q: "Does Canvas Ally catch nested alternate text?",
        a: "Ally mainly flags completely missing alt text, whereas Adobe Acrobat Pro, PAC 2026, and veraPDF catch nested alternate text that silently hides content from screen readers.",
      },
      {
        q: "Why did an anchored photo in Adobe InDesign cause this error?",
        a: "When you anchor a graphic frame inside a text paragraph in InDesign and accidentally apply custom alt text to both the graphic frame and the placed image inside it, Acrobat flags the overlap as nested alternate text.",
      },
    ],
    relatedLinks: [
      { href: "/pdf-accessibility-errors/figure-missing-alt-text-or-bbox", label: "Figure missing alt text / BBox", note: "Core rules for accessible images" },
      { href: "/pdf-accessibility-errors/figure-alt-text-is-filename", label: "Alt text is a filename", note: "Cleaning up unhelpful auto-generated alt text" },
      { href: "/guides/powerpoint-to-pdf", label: "PowerPoint to accessible PDF", note: "Fixing SmartArt & grouped slide objects" },
      { href: "/guides/indesign-to-accessible-pdf", label: "InDesign to accessible PDF", note: "Anchored frames and Object Export Options" },
    ],
  },

  "table-summary-and-layout-tables": {
    slug: "table-summary-and-layout-tables",
    path: "/pdf-accessibility-errors/table-summary-and-layout-tables",
    category: "Tables & Figures",
    errorLabel: "Table summary failed & layout tables misused",
    exactMessages: [
      "Summary — Failed (Tables)",
      "Table has no header cells",
      "Layout table tagged as data table",
      "veraPDF 7.5-1: Table element used without semantic header structure",
    ],
    metaTitle: "Fix 'Table Summary — Failed' & Layout Table Errors in Acrobat",
    metaDescription:
      "Plain-English guide to Adobe Acrobat's 'Summary — Failed' table warning and how to fix invisible layout tables used for page columns, headers, or forms.",
    keywords: [
      "summary failed adobe acrobat tables",
      "table summary skipped acrobat accessibility",
      "layout table pdf accessibility",
      "pdf table has no header cells",
    ],
    h1: "Table summary failed & fake layout tables.",
    h1Aside: "When an invisible Word grid fools checkers into seeing a broken table.",
    bluf:
      "Adobe Acrobat's 'Summary — Failed' warning pops up on tables that don't have a summary attribute—and it's often a red flag that your 'table' isn't a real data table at all, just an invisible grid used to line up columns, letterhead, or form blanks. Real data tables need clear headers (not forced boilerplate summaries), while visual layout grids shouldn't be tagged as tables at all.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clause 7.5",
    matterhornCheckpoint: "Checkpoint 15",
    wcagCriterion: "WCAG 2.1 SC 1.3.1 (Info & Relationships)",
    flaggedBy: ["Adobe Acrobat Checker", "PAC 2026", "veraPDF (Rule 7.5-1)", "PDFtoUA Audit"],
    screenReaderImpact:
      "When a letterhead, bio card, or signature block is built inside an invisible table, screen readers announce 'Table with 2 rows and 3 columns, row 1 column 1...' around ordinary paragraphs—turning simple text into a confusing maze.",
    screenReaderBefore:
      "Screen reader announces: 'Table with 3 columns and 4 rows. Row 1, column 1: Office of the Mayor. Column 2: blank. Column 3: Phone 555-0192. Row 2, column 1: blank.'",
    screenReaderAfter:
      "The fake layout grid is dissolved into clean paragraphs and headings—so the reader hears 'Office of the Mayor. Phone 555-0192' naturally without bogus table coordinates.",
    rootCauses: [
      "Authors inserted a borderless Word table to place a logo next to a title, put two columns of text side by side, or create signature and date blanks.",
      "Adobe Acrobat Pro's Accessibility Checker flags every table missing an optional Summary text field—even simple 2-column tables where WCAG and PDF/UA don't actually require a summary.",
      "Resume templates, syllabi headers, and municipal meeting headers almost always rely on hidden layout tables.",
    ],
    manualFixSourceSteps: [
      {
        title: "Replace borderless layout tables with real Word formatting",
        detail: "Use Word's Layout → Columns tool for multi-column text, tab stops for signature lines, and header/footer layouts instead of invisible tables.",
      },
      {
        title: "Give real data tables a clear heading or caption right above them",
        detail: "Instead of hiding explanations in an invisible summary attribute, add a visible Heading 2 or Heading 3 above the table (like '2026 Tuition Rates by Program') so sighted and blind readers both benefit.",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Dissolve fake layout tables in the Tags panel",
        detail: "If the flagged table is purely visual positioning (like a syllabus instructor block), open the Tags panel, drag the paragraph tags out from inside the Table/TR/TD tags into normal document order, and delete the empty Table wrapper.",
      },
      {
        title: "Add a concise Summary only if your organization requires Acrobat's Summary check to pass",
        detail: "For a real complex data table, open Reading Order → click the table → Table Editor → right-click inside the table → Table Properties → type a brief 1-sentence description in the Summary box (e.g., 'Quarterly revenue by region, with totals in the bottom row').",
      },
    ],
    automatedRebuildDetail:
      "PDFtoUA automatically distinguishes real data tables from visual prompt grids, letterhead blocks, and signature layouts—dissolving fake layout tables into clean paragraphs or labeled form fields while keeping real data tables properly scoped and structured.",
    verificationChecklist: [
      "Invisible grids used for letterheads, resumes, or two-column layouts are converted to plain headings and paragraphs.",
      "Every remaining Table tag holds true tabular data with column or row headers.",
      "Complex tables carry a clear visible caption above the table (and a brief Table Summary if required by an internal Acrobat checklist).",
    ],
    conversion: {
      eyebrow: "Syllabi or agendas built with Word layout tables?",
      heading: "Separate real tables from layout grids automatically.",
      headingAside: "1st doc free (≤5p) · packs from $24.",
      body: "Stop manually unpacking nested TD tags in Acrobat. Rebuild clean paragraphs, properly scoped data tables, and responsive HTML in one step.",
      primaryLabel: "Get started",
      secondaryHref: "/pdf-accessibility-errors/table-headers-missing-scope",
      secondaryLabel: "Fix real table header errors",
    },
    faqs: [
      {
        q: "Do WCAG 2.1 AA or PDF/UA-1 actually require a Table Summary attribute?",
        a: "No! Neither PDF/UA-1 nor WCAG 2.1 AA requires a Table Summary attribute on simple tables—in fact, HTML5 deprecated the summary attribute in favor of visible headings or captions. Adobe Acrobat's checker still flags missing summaries because of legacy PDF rules.",
      },
      {
        q: "How can I tell if something should be a real Table or plain paragraphs?",
        a: "Ask yourself: 'Does every cell depend on looking up both a column heading and a row label to make sense?' If yes (like a budget, grading scale, or bus schedule), keep it a real Table. If no (like a letterhead or two-column bio), dissolve it into plain text.",
      },
      {
        q: "Will dissolving a layout table in Acrobat's Tags panel change how the PDF looks on screen?",
        a: "No. Changing tags inside the Tags panel only changes how screen readers and assistive technology read the content—the visual positioning on the page stays completely untouched.",
      },
      {
        q: "Why do university syllabus templates fail table checks so frequently?",
        a: "Most Word syllabus templates put the professor's name, email, office hours, and room number inside a borderless 2×4 table at the top of page 1 without real headers, immediately tripping Acrobat and PAC 2026.",
      },
      {
        q: "What if a form uses a grid of boxes for Name, Address, and Signature?",
        a: "Those aren't data tables—they are form prompts. PDFtoUA recognizes fillable prompt grids and converts them into proper labeled form fields instead of broken tables.",
      },
    ],
    relatedLinks: [
      { href: "/pdf-accessibility-errors/table-headers-missing-scope", label: "Table headers missing Scope", note: "Fixing real data tables cleanly" },
      { href: "/pdf-accessibility-errors/table-split-across-pages-broken", label: "Tables split across pages", note: "Multi-page budgets and schedules" },
      { href: "/guides/microsoft-word-to-accessible-pdf", label: "Microsoft Word to accessible PDF", note: "Avoiding layout tables in Word" },
      { href: "/accessible-pdf-forms", label: "Accessible PDF Forms", note: "Converting grid forms to real fields" },
    ],
  },

  "table-split-across-pages-broken": {
    slug: "table-split-across-pages-broken",
    path: "/pdf-accessibility-errors/table-split-across-pages-broken",
    category: "Tables & Figures",
    errorLabel: "Multi-page table split into broken grids",
    exactMessages: [
      "Table continuation has no header cells",
      "Multiple disconnected tables across page breaks",
      "Row split across pages breaks table regularity",
      "veraPDF 7.5-2: Split table fails row/column regularity",
    ],
    metaTitle: "Fix Multi-Page PDF Tables Split Across Pages (PDF/UA & Word)",
    metaDescription:
      "Plain-English guide to fixing long PDF tables that break across page boundaries — losing headers, splitting rows in half, and failing PAC 2026, veraPDF, and Acrobat.",
    keywords: [
      "pdf table split across pages accessibility",
      "multi page table pdf/ua",
      "combine split tables adobe acrobat tags",
      "repeat header row word pdf accessibility",
    ],
    h1: "Multi-page table split across pages.",
    h1Aside: "Why page 2 of a long budget loses its column headers.",
    bluf:
      "When a budget, course schedule, or directory table runs longer than one page, Word, Excel, and InDesign often cut it into separate tables at every page break—leaving pages 2 and 3 without column headers or splitting a single row's text across two pages. Merge the fragments into one continuous tagged table and mark repeated visual headers cleanly.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clause 7.5",
    matterhornCheckpoint: "Checkpoint 15",
    wcagCriterion: "WCAG 2.1 SC 1.3.1 (Info & Relationships)",
    flaggedBy: ["PAC 2026", "veraPDF (Rules 7.5-1 & 7.5-2)", "Adobe Acrobat Checker", "PDFtoUA Audit"],
    screenReaderImpact:
      "When a 4-page budget splits into four separate tables, screen readers announce 'Out of table... Table with 5 columns' at every page break, forget the column headers on page 2, or cut a single line item's description and dollar amount across two unrelated rows.",
    screenReaderBefore:
      "At the bottom of page 1, the reader hears 'Out of table... Page 2... Table with 4 columns: $84,500'—with no idea which column or program the number belongs to.",
    screenReaderAfter:
      "One unbroken logical table spans all four pages seamlessly, announcing exact column headers on row 42 just as clearly as on row 1.",
    rootCauses: [
      "Word's 'Allow row to break across pages' option was left checked, slicing one row's text across page 1 and page 2.",
      "Excel's Print Titles repeated the visual header row on every printed page, creating duplicate header rows in the middle of the table or splitting each page into a separate table.",
      "Adobe Acrobat's Autotag treats every page independently, so it almost always cuts multi-page tables into disconnected one-page grids.",
    ],
    manualFixSourceSteps: [
      {
        title: "Prevent rows from splitting in Microsoft Word",
        detail: "Select the entire table → right-click → Table Properties → Row tab → UNCHECK 'Allow row to break across pages'. Select only the top header row and CHECK 'Repeat as header row at the top of each page'.",
      },
      {
        title: "Keep wide financial sheets on clean grids in Excel",
        detail: "In Excel Page Setup, set Fit All Columns on One Page so a wide table doesn't slice its right-hand columns onto separate overflow pages (which makes screen-reader navigation impossible).",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Move continuation rows into the first Table tag",
        detail: "Open Adobe Acrobat's Tags panel. Expand the Table tag on page 2, select all its Row (<TR>) tags, and drag them to the bottom of the first Table tag on page 1.",
      },
      {
        title: "Mark repeated visual header rows on pages 2+ as Artifacts",
        detail: "If the visual header row repeats at the top of page 2 for sighted readers, change that duplicate row on page 2 to an Artifact (or put it cleanly inside a table body structure only once) so screen readers don't re-announce the same header block mid-table.",
      },
      {
        title: "Delete the now-empty Table shell on page 2",
        detail: "Once all rows have moved into the single continuous Table tag, delete the empty leftover Table container from page 2 and save.",
      },
    ],
    automatedRebuildDetail:
      "PDFtoUA detects multi-page tables automatically, stitches split continuation grids back into one continuous logical table across page breaks, deduplicates repeated header banners, and generates an unbroken, keyboard-scrollable HTML table alongside the PDF.",
    verificationChecklist: [
      "The entire multi-page data set lives inside one continuous logical Table tag (not separate tables per page).",
      "No single data row has half its text trapped on one page and half on the next.",
      "Wide spreadsheets do not slice extra columns onto trailing overflow pages.",
    ],
    conversion: {
      eyebrow: "20-page municipal budget or class schedule?",
      heading: "Stitch multi-page tables automatically.",
      headingAside: "1st doc free (≤5p) · packs from $24.",
      body: "Skip dragging hundreds of table rows across pages in Acrobat's Tags panel. Rebuild continuous PDF/UA-1 and WCAG 2.1 AA web tables in minutes.",
      primaryLabel: "Get started",
      secondaryHref: "/guides/municipal-board-agendas",
      secondaryLabel: "Municipal budget PDF guide",
    },
    faqs: [
      {
        q: "Should a multi-page table repeat its visual header row at the top of page 2?",
        a: "Yes for sighted readers! Just make sure that in the underlying tag tree, the continuation stays part of the same logical table and doesn't break into a separate headerless table on page 2.",
      },
      {
        q: "Why does Excel slice wide tables horizontally onto extra pages when I save as PDF?",
        a: "By default, Excel prints columns A–F on page 1 and columns G–J on page 2—completely severing each row's numbers from its row labels. Always switch to Landscape and choose 'Fit All Columns on One Page' (or publish a scrollable HTML table instead).",
      },
      {
        q: "Why did Adobe Acrobat Autotag break my 3-page table into three separate tables?",
        a: "Acrobat's Autotag engine analyzes each page largely in isolation, so it rarely stitches continuation tables together without manual dragging in the Tags panel.",
      },
      {
        q: "Is a very wide 15-column budget better as a PDF or a web page?",
        a: "A responsive WCAG 2.1 AA web page is dramatically easier to read on laptops and phones because columns scroll cleanly without microscopic 5-point print. PDFtoUA gives you both the stitched PDF/UA-1 file and the accessible web page together.",
      },
      {
        q: "What if a single table cell contains a huge multi-paragraph explanation that spans two pages?",
        a: "Huge multi-paragraph cells don't belong in a table at all—break them into Headings and normal paragraphs with short summary bullets so assistive tech users can jump cleanly between sections.",
      },
    ],
    relatedLinks: [
      { href: "/pdf-accessibility-errors/table-headers-missing-scope", label: "Table headers missing Scope", note: "Setting Column & Row scope properly" },
      { href: "/guides/excel-to-accessible-pdf", label: "Excel to accessible PDF guide", note: "Preventing split columns and sheets" },
      { href: "/guides/municipal-board-agendas", label: "Municipal budgets & agendas", note: "Handling long financial PDFs" },
      { href: "/pdf-to-accessible-html", label: "PDF to Accessible HTML", note: "Scrollable web tables for wide data" },
    ],
  },

  "figure-alt-text-is-filename": {
    slug: "figure-alt-text-is-filename",
    path: "/pdf-accessibility-errors/figure-alt-text-is-filename",
    category: "Tables & Figures",
    errorLabel: "Image alt text is a raw filename or placeholder",
    exactMessages: [
      "Suspicious alt text: image filename detected",
      "Alt text contains file path or placeholder (IMG_, image1.png, Picture 1)",
      "Auto-generated alt text needs human review",
    ],
    metaTitle: "Fix Placeholder & Filename Alt Text ('IMG_4821.jpg') in PDFs",
    metaDescription:
      "Why raw filenames like IMG_4821.jpg or 'Picture 1' pass basic checkers while failing real WCAG 2.1 AA audits—and how to spot and rewrite every image description fast.",
    keywords: [
      "pdf alt text filename img jpg",
      "picture 1 alt text word pdf",
      "suspicious alt text accessibility",
      "how to write good alt text for pdf",
    ],
    h1: "Image alt text is a raw filename or placeholder.",
    h1Aside: "The 'green checkmark' error that still fails ADA & WCAG audits.",
    bluf:
      "Automated PDF checkers only check whether an image's alt-text box is non-empty—so a PDF full of 'IMG_4821.jpg', 'C:\\Users\\docs\\chart_final_v2.png', or 'A close-up of a logo' gets a false green checkmark while completely failing WCAG 2.1 AA and real human readers. Always review every figure's actual text before publishing.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clause 7.3",
    matterhornCheckpoint: "Checkpoint 13 (Human Verification)",
    wcagCriterion: "WCAG 2.1 SC 1.1.1 (Non-text Content — Meaningful Equivalent)",
    flaggedBy: ["PDFtoUA Review Studio", "Manual ADA / WCAG Audits", "Screen Reader QA"],
    screenReaderImpact:
      "Hearing a screen reader spell out 'C colon backslash Users backslash Sarah backslash Desktop backslash IMG underscore 4821 dot J P G, graphic' wastes time, leaks internal staff folder names, and gives the blind reader zero information about the picture.",
    screenReaderBefore:
      "Screen reader announces: 'C backslash Users backslash jsmith backslash Downloads backslash budget_chart_FINAL2.png, graphic.'",
    screenReaderAfter:
      "Screen reader announces: 'Pie chart: 62 percent of district funding goes to classroom instruction, 24 percent to facilities, and 14 percent to administration, graphic.'",
    rootCauses: [
      "Older versions of Microsoft Word, PowerPoint, and Google Slides automatically filled the Alt Text box with the imported image's filename or local file path.",
      "Microsoft Office's 'Automatically generate alt text' feature produced generic, unhelpful guesses like 'A screenshot of a computer' or 'Diagram, timeline' on complex charts.",
      "Staff pasted a placeholder like 'image', 'photo', or 'logo' just to silence Acrobat's red X without describing what the picture actually shows.",
    ],
    manualFixSourceSteps: [
      {
        title: "Turn off unhelpful auto-descriptions and audit every image in Word",
        detail: "Open Review → Check Accessibility in Word, then inspect every image's Alt Text pane (not just the ones flagged as missing!). Replace any filename, file path, or vague auto-caption with a concise description of the actual meaning.",
      },
      {
        title: "Use a simple 3-part formula for charts and photos",
        detail: "State (1) the visual type ('Bar chart', 'Campus map'), (2) what is being shown ('2026 enrollment by grade'), and (3) the core takeaway ('Enrollment grew 11% in grades K–5').",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Open Add Alternate Text in Adobe Acrobat Pro",
        detail: "Go to All Tools → Prepare for Accessibility → Add Alternate Text. Even if Acrobat's checker didn't flag any missing alt text, step through every single image from 1 to N to read what is currently stored in the box.",
      },
      {
        title: "Overwrite filenames and mark pure decorations",
        detail: "Replace any '.png', '.jpg', 'Picture 1', or 'Graphic' placeholder with real descriptive text—or check 'Decorative figure' if the picture adds no information.",
      },
    ],
    automatedRebuildDetail:
      "PDFtoUA automatically detects placeholder filenames and raw file paths, replaces them with context-aware vision drafts, flags ambiguous figures for human review, and displays every cropped image in Review Studio's Images tab so you can scan and approve all descriptions in under two minutes.",
    verificationChecklist: [
      "Zero images carry a filename ('.png', '.jpg', 'IMG_'), local disk path, or filler word ('image', 'graphic', 'chart').",
      "Every chart or instructional diagram explains its actual takeaway—not just 'A bar chart'.",
      "Decorative photos or borders are marked decorative rather than given redundant filler descriptions.",
    ],
    conversion: {
      eyebrow: "Auditing a 40-image annual report?",
      heading: "Review every cropped image and alt text side by side.",
      headingAside: "1st doc free (≤5p) · packs from $24.",
      body: "No clicking blindly through Acrobat dialogs one by one. See every figure and its description on one screen in Review Studio—with free unlimited rebuilds.",
      primaryLabel: "Get started",
      secondaryHref: "/free-pdf-accessibility-checker",
      secondaryLabel: "Audit your PDF first",
    },
    faqs: [
      {
        q: "Why did Adobe Acrobat and PAC 2026 pass my PDF even though the alt text said 'IMG_0421.jpg'?",
        a: "Automated validators can only verify that an alt-text string exists—they cannot judge whether the words make sense to a human. That is why DOJ ADA Title II and WCAG 2.1 AA audits require a human glance over image descriptions.",
      },
      {
        q: "Is 'C:\\Users\\name\\Desktop\\photo.jpg' in PDF alt text a privacy risk too?",
        a: "Yes! Local filenames frequently expose employee usernames, internal project codes, draft version names, or confidential folder paths to anyone running a screen reader or inspecting the PDF.",
      },
      {
        q: "How long should good PDF alt text be?",
        a: "Aim for 1 to 2 concise sentences (roughly 10–35 words) for normal photos and simple charts. If a dense scientific plot requires a full paragraph of data, put a short takeaway in the alt text and put the detailed breakdown in the surrounding text or an accessible table.",
      },
      {
        q: "What if a photo already has a full caption printed right underneath it?",
        a: "Keep the alt text short and complementary instead of repeating the caption word for word—otherwise screen-reader users hear the exact same sentence read aloud twice in a row.",
      },
      {
        q: "Can I mark a photo decorative if it is only there for visual atmosphere?",
        a: "Yes. Stock hero banners, generic smiling-crowd dividers, and decorative flourishes that carry no information should be marked decorative so screen-reader users stay focused on real content.",
      },
    ],
    relatedLinks: [
      { href: "/pdf-accessibility-errors/figure-missing-alt-text-or-bbox", label: "Figure missing alt text / BBox", note: "When alt text is completely blank" },
      { href: "/pdf-accessibility-errors/math-formula-missing-spoken-alt", label: "Math formula missing spoken alt", note: "Describing equations & STEM visuals" },
      { href: "/guides/stem-math-pdfs", label: "STEM & scientific PDF guide", note: "Charts, plots, and equations" },
      { href: "/guides/nonprofit-grant-pdf-accessibility", label: "Annual report PDF accessibility", note: "Photo-heavy impact reports" },
    ],
  },

  "math-formula-missing-spoken-alt": {
    slug: "math-formula-missing-spoken-alt",
    path: "/pdf-accessibility-errors/math-formula-missing-spoken-alt",
    category: "Tables & Figures",
    errorLabel: "Math formula unreadable or missing spoken alt text",
    exactMessages: [
      "Formula structure element missing Alt text",
      "Equation exported as untagged graphic or garbled symbols",
      "Mathematical notation unreadable by screen readers",
      "veraPDF 7.7-1: Formula structure element missing alternative text",
    ],
    metaTitle: "Fix Unreadable Math Formulas & Equations in PDFs (PDF/UA & MathML)",
    metaDescription:
      "Plain-English guide to making LaTeX, Word Equation Editor, and STEM PDF formulas accessible to screen readers with spoken Formula alt text and real MathML.",
    keywords: [
      "math formula accessibility pdf",
      "latex pdf screen reader accessible",
      "formula tag alt text pdf/ua",
      "word equation editor pdf accessibility",
      "accessible math pdf mathml",
    ],
    h1: "Math formula missing spoken alt text.",
    h1Aside: "Why LaTeX and Word equations turn into gibberish for blind students.",
    bluf:
      "Equations exported from LaTeX, Microsoft Word's Equation Editor, or textbook scans almost always break in standard PDFs—dropping fractions, square roots, superscripts, and Greek letters so a screen reader reads 'x 2 b x c 0' instead of the quadratic equation. Accessible STEM materials need clean spoken Formula alt text in the PDF plus real MathML in an accessible web version.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clause 7.7",
    matterhornCheckpoint: "Checkpoint 19",
    wcagCriterion: "WCAG 2.1 SC 1.1.1 (Non-text Content) & SC 1.3.1",
    flaggedBy: ["PAC 2026", "veraPDF (Rule 7.7-1)", "Canvas / Blackboard Ally", "PDFtoUA Audit", "Screen Reader QA"],
    screenReaderImpact:
      "In a calculus, chemistry, or statistics course, garbled math makes an entire homework set or exam unusable. Blind STEM students cannot tell whether `x^2` is x squared or x times 2, or where a fraction numerator ends and the denominator begins.",
    screenReaderBefore:
      "Screen reader announces: 'x equals minus b plus minus b 2 minus 4 a c 2 a'—completely erasing the square root and fraction bar.",
    screenReaderAfter:
      "Screen reader announces: 'x equals the fraction with numerator negative b plus or minus the square root of b squared minus 4 a c, and denominator 2 a' (and lets the student step inside each sub-expression interactively in MathML).",
    rootCauses: [
      "Standard LaTeX (pdflatex) outputs completely untagged math glyphs positioned by raw X/Y coordinates with zero spoken descriptions.",
      "Microsoft Word's built-in Equation Editor exports visual drawings or stripped symbols without reliable spoken Formula alt text in many PDF workflows.",
      "Scanned problem sets or screenshots of formulas freeze math inside flat pictures with no text layer at all.",
    ],
    manualFixSourceSteps: [
      {
        title: "Publish course notes as HTML + MathML whenever possible",
        detail: "For Canvas, Blackboard, or university websites, native MathML (generated from LaTeX or MathType) gives blind students interactive term-by-term navigation and braille math output—far better than any static PDF alone.",
      },
      {
        title: "Keep equations in real Word Equation or MathType format—never pasted screenshots",
        detail: "Screenshots of equations trap math permanently inside blurry images and break when low-vision students zoom in 200%.",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Wrap the equation in a Formula tag in Adobe Acrobat Pro",
        detail: "In Adobe Acrobat's Tags panel, locate the math expression's content, change its tag type to Formula (via Tag Properties → Type: Formula), or group its glyphs into a single Formula tag.",
      },
      {
        title: "Type unambiguous spoken math into Alternate Text",
        detail: "Right-click the Formula tag → Properties → Tag tab → Alternate Text, and enter clear spoken English (e.g., 'The integral from 0 to infinity of e to the negative x dx equals 1').",
      },
    ],
    automatedRebuildDetail:
      "PDFtoUA recognizes printed and readable scanned mathematical notation, preserves structured equations with clear spoken descriptions inside the PDF/UA-1 file, and simultaneously outputs native WCAG 2.1 AA HTML with real W3C MathML and spoken aria-label text—ready to spot-check in Review Studio and test in students' screen readers.",
    verificationChecklist: [
      "Every standalone and inline equation carries unambiguous spoken alt text inside a Formula tag (never dropped superscripts or missing fraction boundaries).",
      "Complex STEM handouts also provide a real HTML + MathML version for interactive keyboard and braille navigation.",
      "Greek symbols, minus signs, and exponents do not read as 'question mark' or missing characters.",
    ],
    conversion: {
      eyebrow: "LaTeX papers, calculus exams, or STEM syllabi?",
      heading: "Turn STEM PDFs into PDF/UA-1 plus real MathML web pages.",
      headingAside: "1st doc free (≤5p) · packs from $24.",
      body: "Stop hand-typing spoken descriptions for 80 equations in Acrobat. Get a verified accessible PDF and a native MathML HTML page from one upload.",
      primaryLabel: "Get started",
      secondaryHref: "/guides/stem-math-pdfs",
      secondaryLabel: "Read the STEM & Math PDF guide",
    },
    faqs: [
      {
        q: "Can a standard PDF/UA-1 file support interactive MathML navigation?",
        a: "PDF/UA-1 relies on spoken Alternate Text on Formula tags (true embedded MathML was introduced only in newer PDF 2.0 / PDF/UA-2 specs with limited viewer support). Providing both a PDF/UA-1 file with spoken Formula alt text AND an HTML + MathML version gives students the best accessible experience today.",
      },
      {
        q: "Why does LaTeX fail PDF accessibility checkers out of the box?",
        a: "Traditional LaTeX compilers (pdflatex, xelatex) were built for print typesetting and emit untagged page streams with custom math font encodings that fail almost every accessibility rule unless rebuilt or compiled with specialized accessible pipelines.",
      },
      {
        q: "How should I write spoken alt text for a fraction or exponent?",
        a: "Make grouping crystal clear: say 'open quantity a plus b, close quantity, over c' rather than 'a plus b over c' so a blind listener can tell whether the entire sum or only b is divided by c.",
      },
      {
        q: "Does PDFtoUA work on scanned textbook pages with equations?",
        a: "Yes, when the scanned notation is clear enough to read at high zoom. PDFtoUA extracts both prose and mathematical expressions into a tagged PDF/UA-1 file plus native MathML in the standalone HTML page and Canvas snippet file (Copy for Canvas converts equations into paste-friendly linear notation with spoken aria-label text because Canvas's editor strips MathML on paste). Always spot-check scanned equations in Review Studio.",
      },
      {
        q: "Why do minus signs sometimes disappear when a screen reader reads a math PDF?",
        a: "Many math fonts map the typographic minus symbol to a custom slot with no standard text character behind it, so screen readers silently skip it—turning '-5' into '5'! Embedding proper Unicode text and Formula alt text prevents sign-flip errors.",
      },
    ],
    relatedLinks: [
      { href: "/guides/stem-math-pdfs", label: "STEM & math PDF accessibility guide", note: "Complete workflow for LaTeX, physics & calculus" },
      { href: "/pdf-accessibility-errors/character-encoding-tounicode-failed", label: "Garbled text & symbols", note: "When Greek letters & minus signs break" },
      { href: "/pdf-to-accessible-html", label: "PDF to Accessible HTML", note: "Native MathML output for STEM courses" },
      { href: "/canvas-ally-pdf-fixer", label: "Canvas Ally PDF fixer", note: "Accessible STEM files inside Canvas" },
    ],
  },
};
