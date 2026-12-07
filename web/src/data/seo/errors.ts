import { SEO_LAST_UPDATED, type PdfErrorPageSpec } from "./types";

export const PDF_ERROR_PAGES: Record<string, PdfErrorPageSpec> = {
  "pdf-ua-identifier-missing": {
    slug: "pdf-ua-identifier-missing",
    path: "/errors/pdf-ua-identifier-missing",
    category: "Structure & Metadata",
    errorLabel: "PDF/UA identifier missing",
    metaTitle: "Fix 'PDF/UA Identifier Missing' Error in PAC 2024 & Acrobat",
    metaDescription:
      "How to fix the 'PDF/UA identifier missing' (ISO 14289-1 Clause 5 / Matterhorn CP 06) error in Adobe Acrobat Pro Preflight, Word, InDesign, or automatically with A11yPDF.",
    keywords: [
      "pdf/ua identifier missing",
      "fix pdf/ua identifier missing pac 2024",
      "pdfuaid part 1 xmp metadata",
      "matterhorn checkpoint 06",
      "acrobat preflight set pdf/ua-1",
    ],
    h1: "PDF/UA identifier missing.",
    h1Aside: "ISO 14289-1 Clause 5 · Matterhorn CP 06.",
    bluf:
      "The 'PDF/UA identifier missing' error means your PDF lacks the machine-readable XMP metadata declaration (`pdfuaid:part=1`) stating that the file conforms to ISO 14289-1. Adding the flag alone only takes 30 seconds in Adobe Acrobat Pro Preflight—but only set it after every real structural rule passes, or you will falsely claim compliance.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clause 5 & 7.1",
    matterhornCheckpoint: "Checkpoint 06 (06-002 / 06-003)",
    wcagCriterion: "Supports WCAG 2.1 Conformance Metadata",
    flaggedBy: ["PAC 2024", "A11yPDF Audit", "CommonLook Validator"],
    screenReaderImpact:
      "Assistive technologies and institutional validators check the XMP `pdfuaid:part` identifier to know whether a PDF declares conformance to PDF/UA-1. Missing it immediately fails PAC 2024 even if your headings and tags look clean in Adobe Acrobat.",
    rootCauses: [
      "Microsoft Word, Google Docs, Canva, and older versions of Adobe InDesign export standard tagged PDFs without injecting the XMP `pdfuaid:part=1` metadata schema.",
      "Adobe Acrobat Pro's built-in Accessibility Full Check does not test for or add the PDF/UA identifier automatically.",
      "Re-saving or merging PDFs in generic PDF editors strips custom XMP metadata packets.",
    ],
    manualFixSourceSteps: [
      {
        title: "In Adobe InDesign (2024+)",
        detail: "Use File → Export → Adobe PDF (Interactive) or modern PDF/UA export profiles after completing document title, language, Articles reading order, and export tags.",
      },
      {
        title: "In Microsoft Word (Windows/macOS)",
        detail: "Microsoft Word's native Save As PDF does not write the XMP `pdfuaid:part=1` identifier. Export a cleanly tagged PDF from Word, verify all structural rules first, then stamp the identifier in Acrobat Preflight or an automated PDF/UA compiler.",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Fix every real structural error first",
        detail: "Never stamp the PDF/UA flag onto a broken PDF—fix missing tags, headings, table headers, alt text, tab order, and font issues first.",
      },
      {
        title: "Open Print Production → Preflight in Acrobat Pro",
        detail: "Go to All Tools → Use Print Production → Preflight (or press Shift+Ctrl+X / Shift+Cmd+X).",
      },
      {
        title: "Run the 'Set PDF/UA-1 entry' single fixup",
        detail: "Click the blue wrench icon (Single Fixups), filter by 'PDF/UA', select 'Set PDF/UA-1 entry', click Fix, and save the PDF.",
      },
      {
        title: "Re-test in PAC 2024",
        detail: "Open the saved file in PAC 2024 and verify that Metadata → PDF/UA Identifier turns green alongside every structural check.",
      },
    ],
    automatedRebuildDetail:
      "A11yPDF automatically injects valid XMP `pdfuaid:part=1` metadata, `dc:title`, `/ViewerPreferences << /DisplayDocTitle true >>`, and `/MarkInfo << /Marked true >>` only after compiling a clean ISO 14289-1 structure tree and confirming zero failed validation checks across the entire file.",
    verificationChecklist: [
      "XMP metadata packet contains `pdfuaid:part=1`.",
      "Document catalog declares `/MarkInfo << /Marked true >>`.",
      "Zero remaining structural, heading, table, font, or annotation errors in ISO 14289-1 validation.",
    ],
    conversion: {
      eyebrow: "No Acrobat Pro Preflight?",
      heading: "Rebuild and pass every ISO 14289-1 rule automatically.",
      headingAside: "$0.50 a page.",
      body: "Instead of hunting Preflight fixups on Windows, let A11yPDF rebuild your PDF to zero failed checks and export a matching WCAG 2.1 AA web page.",
      primaryLabel: "Get started",
      secondaryHref: "/free-pdf-accessibility-checker",
      secondaryLabel: "Audit your PDF first",
    },
    faqs: [
      {
        q: "Does adding the PDF/UA-1 identifier in Acrobat Preflight actually fix accessibility problems?",
        a: "No. Setting `pdfuaid:part=1` only stamps a metadata declaration into the file header. If your document still has untagged text, skipped headings, missing alt text, or broken tables, stamping the flag makes the file fail even more rules in strict validators.",
      },
      {
        q: "Why didn't Adobe Acrobat's Accessibility Checker warn me that the PDF/UA identifier was missing?",
        a: "Adobe Acrobat Pro's Accessibility Full Check evaluates WCAG heuristics rather than strict ISO 14289-1 metadata requirements, so it never flags a missing `pdfuaid:part` entry.",
      },
      {
        q: "Can I add the PDF/UA identifier without owning Adobe Acrobat Pro?",
        a: "Not easily inside free PDF readers like Preview or Adobe Reader. Rebuilding the document through A11yPDF fixes all structural issues and writes compliant ISO 14289-1 metadata automatically in your browser.",
      },
      {
        q: "Why did my PDF/UA identifier disappear after I combined two PDFs?",
        a: "Merging PDFs in Acrobat, macOS Preview, or browser tools frequently creates a brand-new container document whose XMP metadata lacks `pdfuaid:part=1` (and often breaks tag tree root structure too).",
      },
      {
        q: "Should I set `pdfuaid:part=1` or `pdfuaid:part=2`?",
        a: "Use `pdfuaid:part=1` (ISO 14289-1) unless your entire document was compiled explicitly as PDF 2.0 (ISO 32000-2) following ISO 14289-2 rules. Virtually all current LMS and government checkers validate PDF/UA-1.",
      },
    ],
    relatedLinks: [
      { href: "/errors/display-doc-title-and-language-missing", label: "DisplayDocTitle & Language missing", note: "Metadata errors often paired with CP 06" },
      { href: "/errors/tagged-pdf-failed", label: "Tagged PDF — Failed", note: "ISO 14289-1 Clause 7.1 structure tree" },
      { href: "/guides/pdf-ua-vs-wcag", label: "PDF/UA-1 vs. WCAG 2.1 AA", note: "Why Acrobat passes files PAC rejects" },
      { href: "/free-pdf-accessibility-checker", label: "ISO 14289-1 PDF Checker", note: "Run a complete plain-English audit" },
    ],
  },

  "tagged-pdf-failed": {
    slug: "tagged-pdf-failed",
    path: "/errors/tagged-pdf-failed",
    category: "Structure & Metadata",
    errorLabel: "Tagged PDF — Failed",
    metaTitle: "Fix 'Tagged PDF — Failed' Error in Acrobat, PAC 2024 & Canvas Ally",
    metaDescription:
      "Learn why 'Tagged PDF — Failed' (ISO 14289-1 Clause 7.1 / Matterhorn CP 01) happens, why Print-to-PDF causes it, and how to fix untagged or scanned PDFs cleanly.",
    keywords: [
      "tagged pdf failed",
      "document is not tagged pdf",
      "how to fix untagged pdf",
      "canvas ally pdf is untagged",
      "iso 14289-1 clause 7.1",
    ],
    h1: "Tagged PDF — Failed (untagged document).",
    h1Aside: "ISO 14289-1 Clause 7.1 · Matterhorn CP 01.",
    bluf:
      "'Tagged PDF — Failed' means the file has no semantic structure tree (`/StructTreeRoot` and `/MarkInfo << /Marked true >>`). Without tags, screen readers cannot distinguish headings, lists, paragraphs, tables, or reading columns—they either read raw visual stream order or nothing at all.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clause 7.1",
    matterhornCheckpoint: "Checkpoint 01 (01-001 to 01-006)",
    wcagCriterion: "WCAG 2.1 SC 1.3.1 (Info & Relationships) & 1.3.2",
    flaggedBy: ["Adobe Acrobat Checker", "PAC 2024", "Canvas / Blackboard Ally", "A11yPDF Audit"],
    screenReaderImpact:
      "Blind and low-vision readers cannot jump by heading (`H`), navigate tables cell by cell (`Ctrl+Alt+Arrows`), recognize nested bullet lists, or skip repeated page headers. On multi-column PDFs, an untagged file frequently reads line 1 across both columns simultaneously.",
    rootCauses: [
      "The file was created using 'Print → Save as PDF' or 'Microsoft Print to PDF' instead of native Export / Save As PDF.",
      "The document is an image-only scanner output (even after running basic OCR without tagging).",
      "The PDF was exported from LaTeX, Canva, Figma, Chrome headless printing, or legacy reporting software without tag generation.",
    ],
    manualFixSourceSteps: [
      {
        title: "Re-export from Microsoft Word (Windows)",
        detail: "Apply true Heading 1–3 styles, then choose File → Save As → PDF → Options and ensure 'Document structure tags for accessibility' is checked.",
      },
      {
        title: "Re-export from Microsoft Word / PowerPoint (macOS)",
        detail: "Choose File → Save As → PDF and select 'Best for electronic distribution and accessibility' (never File → Print → Save as PDF).",
      },
      {
        title: "Re-export from Adobe InDesign",
        detail: "Map Paragraph Styles to PDF Export Tags (H1, H2, P), organize Articles, and export with 'Create Tagged PDF' enabled.",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Run OCR first if the PDF is scanned",
        detail: "Go to Scan & OCR → Recognize Text → In This File so characters exist before tagging.",
      },
      {
        title: "Run Autotag Document",
        detail: "Open Prepare for Accessibility → Automatically Tag PDF. Acrobat generates a best-guess tag tree.",
      },
      {
        title: "Inspect and repair every node in the Tags panel",
        detail: "Walk through every tag in the Tags tree to fix broken heading levels, split paragraphs, missing table <TH> headers, untagged borders, and wrong multi-column reading order.",
      },
    ],
    automatedRebuildDetail:
      "When you don't have the original Word or InDesign file—or when Acrobat's Autotag leaves dozens of broken table, scan, and heading errors—A11yPDF extracts every visual block and text span, reconstructs a clean ISO 14289-1 structure tree (`<Document>`, `<H1>`–`<H6>`, `<P>`, `<L>`, `<Table>`, `<Figure>`, `<Form>`), and validates to 0 failed checks before download.",
    verificationChecklist: [
      "File declares `/MarkInfo << /Marked true >>` and a valid `/StructTreeRoot`.",
      "Headings, lists, and tables appear with proper semantic tags in logical reading order.",
      "Repeated page headers, footers, and decorative rules are marked `/Artifact`.",
    ],
    conversion: {
      eyebrow: "No source file to re-export?",
      heading: "Rebuild untagged PDFs into zero-error PDF/UA-1.",
      headingAside: "$0.50 a page.",
      body: "Works on Print-to-PDF exports, scanned chapters, LaTeX papers, and Canva handouts—complete with WCAG 2.1 AA HTML and Canvas copy.",
      primaryLabel: "Get started",
      secondaryHref: "/alternatives/adobe-acrobat-accessibility",
      secondaryLabel: "Why rebuilding beats Acrobat Autotag",
    },
    faqs: [
      {
        q: "Does running Adobe Acrobat's 'Autotag Document' fix 'Tagged PDF — Failed' completely?",
        a: "It clears the single 'Tagged PDF' checkbox in Acrobat, but Autotag routinely introduces secondary failures—misread multi-column flow, tables without <TH> headers, skipped heading levels, and untagged vector paths—that still fail PAC 2024 and Canvas Ally.",
      },
      {
        q: "Why did my Word document turn into an untagged PDF?",
        a: "Almost always because someone chose File → Print → Save as PDF (or Microsoft Print to PDF) instead of File → Save As → PDF with accessibility tags enabled.",
      },
      {
        q: "Can you tag a scanned PDF without running OCR first?",
        a: "No. Tagging an image-only scan just wraps the entire page picture inside one giant <Figure> tag, which still fails WCAG 1.4.5 (Images of Text) and leaves screen readers unable to read the words.",
      },
      {
        q: "How quickly can I check if a PDF is tagged without Adobe Acrobat Pro?",
        a: "Sign in to A11yPDF and drop the PDF into /fix—our instant on-device pre-check immediately tells you whether structure tags, headings, tables, and selectable text are present before uploading anything.",
      },
      {
        q: "Does tagging a PDF make it mobile-friendly too?",
        a: "Not automatically—tagged PDFs still keep fixed paper margins on small phone screens. A11yPDF solves this by delivering both a tagged PDF/UA-1 and a responsive WCAG 2.1 AA HTML5 web page from the same run.",
      },
    ],
    relatedLinks: [
      { href: "/errors/path-or-text-object-not-tagged", label: "Path / Text object not tagged", note: "What fails right after you turn on tags" },
      { href: "/guides/powerpoint-to-pdf", label: "Fix Print-to-PDF PowerPoint decks", note: "Export properly from Windows & Mac" },
      { href: "/guides/scanned-course-syllabi", label: "Fix scanned untagged PDFs", note: "OCR + tagging in one pass" },
      { href: "/canvas-ally-pdf-fixer", label: "Canvas Ally untagged PDF fixer", note: "Turn red course gauges green" },
    ],
  },

  "path-or-text-object-not-tagged": {
    slug: "path-or-text-object-not-tagged",
    path: "/errors/path-or-text-object-not-tagged",
    category: "Structure & Metadata",
    errorLabel: "Path object not tagged / Text object not tagged",
    metaTitle: "Fix 'Path Object Not Tagged' & 'Text Object Not Tagged' in PAC 2024",
    metaDescription:
      "Resolve PAC 2024's 'Path object not tagged' and 'Text object not tagged' errors (ISO 14289-1 Clause 7.1 / Matterhorn CP 01). Learn how to artifact decorative vector lines cleanly.",
    keywords: [
      "path object not tagged",
      "text object not tagged",
      "pac 2024 path object not tagged",
      "mark untagged paths as artifact acrobat",
      "matterhorn cp 01 untagged content",
    ],
    h1: "Path or text object not tagged.",
    h1Aside: "ISO 14289-1 Clause 7.1 · Matterhorn CP 01 & 02.",
    bluf:
      "'Path object not tagged' means a vector line, table grid border, background box, or decorative swoosh sits in the PDF page stream without being either inside a semantic tag or marked as an `/Artifact`. Under ISO 14289-1, literally every visible object on a page must be tagged real content OR explicitly marked as a decorative artifact.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clause 7.1",
    matterhornCheckpoint: "Checkpoint 01 (01-001, 01-002) & Checkpoint 02",
    wcagCriterion: "WCAG 2.1 SC 1.3.1 (Info & Relationships)",
    flaggedBy: ["PAC 2024", "A11yPDF Audit", "CommonLook Validator"],
    screenReaderImpact:
      "Untagged text objects are completely invisible to screen readers—meaning blind users silently miss entire footnotes, callouts, or dates. Untagged path objects violate PDF/UA-1 structural integrity and can confuse assistive technology about whether a graphic is meaningful or decorative.",
    rootCauses: [
      "Table cell borders, header horizontal rules, shaded callout rectangles, and decorative corner shapes exported from Word, PowerPoint, Canva, or Excel without `/Artifact` wrappers.",
      "Watermark stamps ('DRAFT'), Bates numbers, or page-number text boxes added after initial PDF export.",
      "Manual edits in Adobe Acrobat Pro that deleted a tag without marking its underlying page content as an Artifact.",
    ],
    manualFixSourceSteps: [
      {
        title: "Mark decorative shapes in Word/PowerPoint/InDesign",
        detail: "In Word and PowerPoint, open Edit Alt Text on decorative lines/borders and check 'Mark as decorative'. In InDesign, set Object Export Options → Tagged PDF → Apply Tag: Artifact.",
      },
      {
        title: "Avoid drawing fake tables with raw line shapes",
        detail: "Use real native tables rather than manually drawn horizontal/vertical lines, which scatter dozens of untagged path objects across the page.",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Open the Content panel or Preflight in Acrobat Pro",
        detail: "For a handful of untagged paths, open Tags Panel options → Find → Unmarked Content, select each decorative border, and click Tag as Artifact.",
      },
      {
        title: "Batch-artifact leftover decorative paths via Preflight",
        detail: "Open Print Production → Preflight → Single Fixups → search 'Artifact' and run 'Mark all non-structure elements as artifact'—ONLY after confirming no real readable text is untagged!",
      },
      {
        title: "Tag any real unmarked text",
        detail: "Never batch-artifact untagged text that users need to read—use the Reading Order tool to assign unmarked real text to `<P>`, `<H2>`, or `<Span>` inside the Tags tree first.",
      },
    ],
    automatedRebuildDetail:
      "A11yPDF strips decorative ASCII borders, running headers/footers, pagination, Bates stamps, and watermarks cleanly and compiles every remaining layout rule or box border inside a proper `/Artifact` container—so zero untagged path or text objects ever reach your final PDF.",
    verificationChecklist: [
      "Every readable word on the page belongs to a real semantic tag in logical order.",
      "Every table border, divider line, header/footer, and decorative background sits inside `/Artifact`.",
      "Zero 'Path object not tagged' or 'Text object not tagged' warnings remain in PAC 2024.",
    ],
    conversion: {
      eyebrow: "Hundreds of untagged paths in PAC 2024?",
      heading: "Eliminate every untagged path and text error in one pass.",
      headingAside: "$0.50 a page.",
      body: "Stop clicking through 400 decorative border lines in Acrobat's Content panel. Rebuild to zero ISO 14289-1 errors in about a minute.",
      primaryLabel: "Get started",
      secondaryHref: "/free-pdf-accessibility-checker",
      secondaryLabel: "Check your PDF against ISO 14289-1",
    },
    faqs: [
      {
        q: "Is it safe to run Acrobat Preflight's 'Mark all non-structure elements as artifact' fixup?",
        a: "Only if every single untagged item is a decorative path (like a table border or shaded box). If real text—such as a footnote, sidebar, or chart label—is also untagged, that fixup will hide real words permanently from screen readers.",
      },
      {
        q: "Why did my Word table trigger 200 'Path object not tagged' errors in PAC 2024?",
        a: "Older Word exporters and third-party PDF printers frequently emit every individual cell border segment as an untagged vector path instead of wrapping borders in `/Artifact` tags.",
      },
      {
        q: "Why does Adobe Acrobat's Accessibility Checker pass my PDF even when PAC 2024 reports 300 untagged paths?",
        a: "Acrobat's built-in checker ignores many decorative vector path violations unless they block text extraction, whereas PAC 2024 strictly enforces ISO 14289-1 Clause 7.1 on every path object.",
      },
      {
        q: "What is the difference between deleting a tag and marking content as an Artifact?",
        a: "Deleting a tag in Acrobat's Tags panel leaves the underlying visual text or graphic orphaned on the page—creating a brand-new 'Object not tagged' error! You must explicitly change decorative elements to Background/Artifact instead of simply deleting the tag.",
      },
      {
        q: "How does A11yPDF decide whether a graphic is a meaningful Figure or a decorative Artifact?",
        a: "Decorative borders, page rules, repeated headers/footers, and watermarks are automatically artifacted; informative charts, photos, and diagrams are tagged as `<Figure>` with alt text—and you can toggle any figure to decorative in Review Studio with one click.",
      },
    ],
    relatedLinks: [
      { href: "/errors/tagged-pdf-failed", label: "Tagged PDF — Failed", note: "Core ISO 14289-1 tagging requirement" },
      { href: "/errors/figure-missing-alt-text-or-bbox", label: "Figure missing alt text / BBox", note: "Fixing real images vs. decorative artifacts" },
      { href: "/guides/canva-pdf-accessibility", label: "Canva PDF accessibility guide", note: "Why Canva shapes trigger hundreds of path errors" },
      { href: "/guides/powerpoint-to-pdf", label: "PowerPoint PDF guide", note: "Fixing untagged slide borders & SmartArt" },
    ],
  },

  "table-headers-missing-scope": {
    slug: "table-headers-missing-scope",
    path: "/errors/table-headers-missing-scope",
    category: "Tables & Figures",
    errorLabel: "Table header cell missing Scope / Regularity failed",
    metaTitle: "Fix 'Table Header Cell Has No Assigned Subcells' & TH Scope Errors",
    metaDescription:
      "How to fix PDF/UA table errors: TH missing Scope attribute, table regularity failed, and header cell has no assigned subcells in Acrobat Pro, Word, or A11yPDF.",
    keywords: [
      "table header cell has no assigned subcells",
      "th missing scope pdf",
      "table regularity failed acrobat",
      "pdf/ua table headers scope",
      "fix accessible pdf table pac 2024",
    ],
    h1: "Table headers missing Scope or irregular grid.",
    h1Aside: "ISO 14289-1 Clause 7.5 · Matterhorn CP 15.",
    bluf:
      "PDF/UA table errors ('TH has no Scope attribute', 'Table header cell has no assigned subcells', or 'Table regularity — Failed') mean screen readers cannot map data cells to their row or column headings. Every `<TH>` cell must declare `/Scope /Column` or `/Scope /Row` (or explicit `Headers` IDs on complex spans), and every row must sum to the exact same column count.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clause 7.5",
    matterhornCheckpoint: "Checkpoint 15 (15-001 to 15-005)",
    wcagCriterion: "WCAG 2.1 SC 1.3.1 (Info & Relationships — Technique PDF6 / H43)",
    flaggedBy: ["PAC 2024", "Adobe Acrobat Checker", "Canvas / Blackboard Ally", "A11yPDF Audit"],
    screenReaderImpact:
      "When a blind reader arrows into a municipal budget or syllabus grading table missing `<TH>` headers and `/Scope`, NVDA or JAWS simply reads '$14,250' or '25%' with zero context—forcing the reader to memorize column positions across dozens of rows.",
    rootCauses: [
      "Source tables in Word or Excel did not have 'Repeat Header Row' / 'Header Row' enabled, causing every cell to export as a plain `<TD>`.",
      "Merged title rows or uneven split cells left Row 1 with 3 columns while Row 2 has 5 columns without matching `ColSpan`/`RowSpan` attributes (breaking table regularity).",
      "Visual layout grids (like two-column name/date form prompts) were built inside invisible tables instead of paragraphs, creating fake tables with zero real headers.",
      "Tables spanning multiple pages split into disconnected table fragments whose continuation pages lack repeated headers.",
    ],
    manualFixSourceSteps: [
      {
        title: "Mark true header rows in Microsoft Word",
        detail: "Select the top header row → Table Design → check 'Header Row', then right-click → Table Properties → Row → check 'Repeat as header row at the top of each page' and uncheck 'Allow row to break across pages'.",
      },
      {
        title: "Avoid merged cells and layout tables",
        detail: "Flatten complex nested headers into simpler two-dimensional tables wherever possible, and never use invisible tables purely to arrange visual page columns.",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Open the Table Editor inside Reading Order",
        detail: "Open Prepare for Accessibility → Reading Order → click the table → click Table Editor to highlight `<TH>` (red) and `<TD>` (grey) cells.",
      },
      {
        title: "Set Type = Header Cell and Scope = Column or Row",
        detail: "Right-click each header cell → Table Cell Properties → select Header Cell and set Scope to Column (top headers) or Row (left-side headers).",
      },
      {
        title: "Fix irregular ColSpan / RowSpan counts",
        detail: "For merged cells, set exact Column Span and Row Span integers in Table Cell Properties so every `<TR>` equals the total column width—or wire explicit Header Cell IDs for multi-tier headers.",
      },
    ],
    automatedRebuildDetail:
      "A11yPDF automatically detects and converts fake layout-only prompt grids out of `<Table>`, stitches multi-page tables cleanly across page breaks, regularizes uneven row/column spans, injects `/Scope /Col` and `/Scope /Row` (plus W3C H43 `id`/`headers` in HTML), and guarantees every data table has both `<TH>` headers and `<TD>` data cells.",
    verificationChecklist: [
      "Every data table uses `<Table>` → `<TR>` → `<TH>` + `<TD>` (never layout tables for visual positioning).",
      "Every `<TH>` carries `/Scope /Column` or `/Scope /Row` (or explicit `Headers` arrays for multi-level headers).",
      "Every `<TR>` sums to the exact same column count accounting for `ColSpan` and `RowSpan`.",
    ],
    conversion: {
      eyebrow: "Complex budgets, syllabi, or multi-page tables?",
      heading: "Fix table headers and regularity automatically.",
      headingAside: "$0.50 a page.",
      body: "No wrestling with Acrobat's Table Editor cell by cell. Get scoped PDF/UA-1 tables and keyboard-scrollable W3C H43 HTML tables together.",
      primaryLabel: "Get started",
      secondaryHref: "/pdf-to-accessible-html",
      secondaryLabel: "See accessible HTML tables",
    },
    faqs: [
      {
        q: "What does 'Table header cell has no assigned subcells' mean in PAC 2024?",
        a: "It means a `<TH>` tag exists in your table, but either its `/Scope` attribute is unset (so the validator doesn't know which `<TD>` cells it governs) or the entire table only contains `<TH>` cells with zero `<TD>` data cells underneath.",
      },
      {
        q: "How do I fix 'Regularity — Failed' in Adobe Acrobat?",
        a: "Regularity fails when at least one `<TR>` row contains a different number of cells than the rest of the table without matching `ColSpan` or `RowSpan` values. Check for hidden empty rows, stray merged cells, or a header banner placed inside the table grid.",
      },
      {
        q: "Can a table have both column headers and row headers?",
        a: "Yes. Top row cells receive `/Scope /Column`, and left-hand category labels receive `/Scope /Row`. When both intersect at a top-left corner cell, ensure its scope matches cleanly or use explicit cell IDs.",
      },
      {
        q: "What should I do with tables that span 3 or 4 pages in a budget or syllabus?",
        a: "In PDF/UA-1, a continuous multi-page table should stay logically unified with repeated headers rather than broken into disconnected untagged grids. A11yPDF automatically stitches multi-page tables across page breaks.",
      },
      {
        q: "Why did my form trigger a table accessibility error?",
        a: "Many Word and PDF forms arrange 'Name / Address / Phone' prompts inside a grid table without real data columns. A11yPDF detects prompt grids automatically and converts them into proper labeled `<Form>` fields instead of broken tables.",
      },
    ],
    relatedLinks: [
      { href: "/errors/tagged-pdf-failed", label: "Tagged PDF — Failed", note: "Core PDF/UA tagging rules" },
      { href: "/guides/municipal-board-agendas", label: "Municipal budgets & agendas", note: "Handling wide multi-page financial tables" },
      { href: "/canvas-ally-pdf-fixer", label: "Canvas Ally table header fixes", note: "Why Ally Quick Fix can't fix missing TH cells" },
      { href: "/guides/pdf-ua-vs-wcag", label: "PDF/UA-1 vs. WCAG 2.1 AA", note: "PDF6 & W3C H43 table mapping" },
    ],
  },

  "heading-nesting-skipped-level": {
    slug: "heading-nesting-skipped-level",
    path: "/errors/heading-nesting-skipped-level",
    category: "Headings & Reading Order",
    errorLabel: "Appropriate nesting — Failed (Skipped heading level)",
    metaTitle: "Fix 'Appropriate Nesting — Failed' & Skipped Heading Levels (PDF/UA)",
    metaDescription:
      "How to fix skipped heading levels (H1 to H3, first heading not H1, or empty headings) in PDF/UA-1 (ISO 14289-1 Clause 7.4 / Matterhorn CP 14), Acrobat, and Word.",
    keywords: [
      "appropriate nesting failed acrobat",
      "heading level skipped pdf/ua",
      "h1 to h3 error pac 2024",
      "first heading not h1 pdf",
      "matterhorn checkpoint 14 headings",
    ],
    h1: "Appropriate nesting — Failed (skipped heading).",
    h1Aside: "ISO 14289-1 Clause 7.4 · Matterhorn CP 14.",
    bluf:
      "'Appropriate nesting — Failed' means your PDF skips a heading rank (such as jumping from `<H1>` directly to `<H3>`), opens with `<H2>` before any `<H1>`, or uses generic `<H>` tags inconsistently. ISO 14289-1 Clause 7.4 requires strictly sequential headings starting at `<H1>` with zero skipped levels.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clause 7.4",
    matterhornCheckpoint: "Checkpoint 14 (14-001 to 14-007)",
    wcagCriterion: "WCAG 2.1 SC 1.3.1 (Info & Relationships) & SC 2.4.6 (Headings and Labels)",
    flaggedBy: ["Adobe Acrobat Checker", "PAC 2024", "Canvas / Blackboard Ally", "A11yPDF Audit"],
    screenReaderImpact:
      "Blind users press `H` or `1`–`6` to skim a document's outline like a table of contents. Skipping from H1 to H4—or leaving empty `<H2>` tags created by pressing Enter with a heading style active—makes users wonder whether entire sections are missing.",
    rootCauses: [
      "Authors picked 'Heading 3' in Microsoft Word purely because they liked its smaller font size instead of styling Heading 2.",
      "Pressing Enter twice after a heading left an empty `<H2>` tag wrapping a blank line.",
      "Document title was styled with Word's 'Title' style (which exports as `<P>` or `<Title>`) so the first real heading on page 1 exported as `<H2>`.",
      "A Table of Contents heading (`<H2>`) appeared before the document's opening `<H1>`.",
    ],
    manualFixSourceSteps: [
      {
        title: "Use Word Heading styles in strict numerical order",
        detail: "Start with one Heading 1 for the main document title, use Heading 2 for major sections, and Heading 3 for subsections. Modify font size/color on the style itself rather than skipping a level for visual size.",
      },
      {
        title: "Remove empty heading paragraphs",
        detail: "Turn on Show Formatting Marks (¶) in Word and delete any blank lines carrying a Heading style (use paragraph Space After instead of blank Enters).",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Open the Tags panel in Acrobat Pro",
        detail: "Expand the Tags tree and scan the sequence of `<H1>`, `<H2>`, `<H3>`, `<H4>` nodes from top to bottom.",
      },
      {
        title: "Re-rank skipped headings via Tag Properties",
        detail: "Right-click a skipped `<H3>` (preceded directly by `<H1>`), choose Properties → Type dropdown, and change it to Heading Level 2 (`<H2>`).",
      },
      {
        title: "Delete empty heading tags",
        detail: "Delete any `<H1>`–`<H6>` tag that has no expandable child text box underneath it.",
      },
    ],
    automatedRebuildDetail:
      "A11yPDF's normalizer automatically promotes the opening document heading to the sole `<H1>` (with zero duplicate title banners), clamps every subsequent heading to `level <= previous + 1`, strips empty headings, places Table of Contents `<H2>` strictly after `<H1>`, and generates matching PDF navigation bookmarks.",
    verificationChecklist: [
      "First heading in the tag tree is `<H1>`.",
      "Every subsequent heading moves down by at most one level (`H1 → H2 → H3`; moving back up e.g. `H3 → H2` is always valid).",
      "Zero empty `<H1>`–`<H6>` tags exist anywhere in the structure tree.",
    ],
    conversion: {
      eyebrow: "Long reports with tangled heading hierarchies?",
      heading: "Normalize headings and bookmarks automatically.",
      headingAside: "$0.50 a page.",
      body: "Rebuild strict H1–H6 structure plus clickable PDF bookmarks and semantic HTML headings—and tweak any level visually in Review Studio.",
      primaryLabel: "Get started",
      secondaryHref: "/free-pdf-accessibility-checker",
      secondaryLabel: "Check your PDF's heading tree",
    },
    faqs: [
      {
        q: "Is jumping backward from H3 back to H2 an error?",
        a: "No! Closing a subsection and starting a new major section (`H3 → H2`, or `H4 → H2`) is completely valid and expected. Only skipping levels on the way *down* (`H1 → H3` or `H2 → H4`) violates ISO 14289-1 Clause 7.4.",
      },
      {
        q: "Can a PDF have more than one H1 tag?",
        a: "In PDF/UA-1 (Matterhorn CP 14), multiple H1s are technically permitted only in certain multi-article compilations, though strict accessibility profiles and WCAG/HTML best practice strongly prefer a single `<H1>` at the top of the document with major sections as `<H2>`.",
      },
      {
        q: "Why did Microsoft Word's 'Title' style cause a 'First heading not H1' error?",
        a: "Older Word exports map the built-in 'Title' style to `<P>` rather than `<H1>`, leaving the first section heading as `<H2>` with no preceding `<H1>`.",
      },
      {
        q: "How do I change a heading level inside A11yPDF if the AI picked H3 instead of H2?",
        a: "Open your remediated document in Review Studio's Text tab, switch the block's heading level dropdown visually, and click Rebuild—A11yPDF automatically enforces valid nesting and rebuilds both the PDF and HTML for free.",
      },
      {
        q: "Do PDF headings automatically become bookmarks?",
        a: "Not automatically inside Adobe Acrobat unless you generate bookmarks from structure. A11yPDF generates matching PDF outline bookmarks from every heading automatically.",
      },
    ],
    relatedLinks: [
      { href: "/errors/display-doc-title-and-language-missing", label: "DisplayDocTitle & Language missing", note: "Fixing document title alongside H1" },
      { href: "/errors/tagged-pdf-failed", label: "Tagged PDF — Failed", note: "When a document has zero headings at all" },
      { href: "/guides/ada-title-ii-april-2027-checklist", label: "ADA Title II 2027 checklist", note: "Heading & bookmark checkpoints" },
      { href: "/guides/canvas-lms", label: "Canvas LMS PDF guide", note: "Heading hierarchy in course syllabi" },
    ],
  },

  "figure-missing-alt-text-or-bbox": {
    slug: "figure-missing-alt-text-or-bbox",
    path: "/errors/figure-missing-alt-text-or-bbox",
    category: "Tables & Figures",
    errorLabel: "Figure missing alternative text or bounding box (BBox)",
    metaTitle: "Fix 'Figure Missing Alt Text' & 'Figure Element With No BBox' (PDF/UA)",
    metaDescription:
      "How to fix PDF/UA Figure errors: missing /Alt text and 'Figure element on a single page with no bounding box' (ISO 14289-1 Clause 7.3 / Matterhorn CP 13).",
    keywords: [
      "figure element on a single page with no bounding box",
      "figure missing alternative text pdf",
      "pdf/ua figure bbox error pac 2024",
      "add alt text pdf acrobat",
      "matterhorn checkpoint 13 figure",
    ],
    h1: "Figure missing alt text or bounding box.",
    h1Aside: "ISO 14289-1 Clause 7.3 · Matterhorn CP 13.",
    bluf:
      "Under ISO 14289-1 Clause 7.3, every `<Figure>` tag in a PDF must carry BOTH a non-empty `/Alt` text description (unless it is purely decorative and marked `/Artifact`) AND a valid `/BBox` coordinate rectangle on single-page figures so screen magnifiers know where the image sits on screen.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clause 7.3",
    matterhornCheckpoint: "Checkpoint 13 (13-004 & 13-008)",
    wcagCriterion: "WCAG 2.1 SC 1.1.1 (Non-text Content — Technique PDF1 / PDF4)",
    flaggedBy: ["PAC 2024", "Adobe Acrobat Checker", "Canvas / Blackboard Ally", "A11yPDF Audit"],
    screenReaderImpact:
      "Without `/Alt` text, screen readers either skip a chart completely or announce 'Graphic' with zero information—or worse, read the raw image file path like `IMG_4821_final.png`. Without `/BBox`, low-vision magnification tools cannot focus on the figure.",
    rootCauses: [
      "Images pasted into Word, PowerPoint, Google Docs, or Canva without adding alternative text.",
      "Decorative divider lines, icons, and logos tagged as `<Figure>` instead of marked `/Artifact`.",
      "Manual `<Figure>` tags created in Acrobat's Tags panel without assigning a Layout `/BBox` attribute dictionary (triggering PAC 2024's infamous 'Figure element on a single page with no bounding box').",
    ],
    manualFixSourceSteps: [
      {
        title: "Add meaningful Alt Text in Word or PowerPoint",
        detail: "Right-click every informative photo, chart, or diagram → View Alt Text. Write 1–2 concise sentences conveying the image's meaning in context (skip 'Image of...' prefixes).",
      },
      {
        title: "Mark purely decorative graphics as Decorative",
        detail: "Check 'Mark as decorative' on visual borders, background accents, and repeated logos so they export as `/Artifact` rather than empty `<Figure>` tags.",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Fix missing alt text via Set Alternate Text",
        detail: "Open Prepare for Accessibility → Add Alternate Text to step through every `<Figure>`, type a concise description, or check 'Decorative figure'.",
      },
      {
        title: "Fix missing BBox on single-page figures",
        detail: "In Acrobat's Tags panel, right-click the offending `<Figure>` → Properties → Edit Attribute Objects → create a Layout attribute (`O: /Layout`) and enter exact `[left, bottom, right, top]` `/BBox` coordinates—or run Preflight's 'Create BBox for Figure tags' fixup.",
      },
    ],
    automatedRebuildDetail:
      "A11yPDF crops every informative graphic sharply, computes exact `/BBox` coordinates automatically during compilation, drafts alt text using vision analysis, flags uncertain figures (`Needs a description`), and puts every figure into Review Studio's bulk Images tab so authors approve descriptions or mark decorations in seconds.",
    verificationChecklist: [
      "Every informative `<Figure>` carries concise, context-accurate `/Alt` text.",
      "Every single-page `<Figure>` contains a valid `/BBox` layout attribute.",
      "Purely decorative graphics and repeated headers/logos are marked `/Artifact`.",
    ],
    conversion: {
      eyebrow: "Dozens of charts or BBox failures?",
      heading: "Draft alt text, auto-heal BBox, and review in bulk.",
      headingAside: "$0.50 a page.",
      body: "Review Studio displays every cropped figure side by side with editable descriptions and a one-click Decorative toggle—rebuilds are free.",
      primaryLabel: "Get started",
      secondaryHref: "/guides/stem-math-pdfs",
      secondaryLabel: "Writing alt text for STEM diagrams",
    },
    faqs: [
      {
        q: "What causes 'Figure element on a single page with no bounding box' in PAC 2024?",
        a: "Whenever a `<Figure>` structure element sits on one page without an explicit `/BBox` attribute dictionary in its Layout attributes—commonly produced when someone manually changes a tag type to `<Figure>` in Acrobat or exports from older LaTeX/Word engines—PAC 2024 fails Matterhorn Checkpoint 13.",
      },
      {
        q: "Should I write 'Image of' or 'Picture of' at the start of PDF alt text?",
        a: "No. Screen readers already announce 'Graphic' or 'Figure' automatically before reading your alt text. Start directly with the substance (e.g., 'Bar chart comparing 2025 and 2026 municipal revenue by department').",
      },
      {
        q: "How should I handle an organization logo that repeats on every page?",
        a: "Keep the logo tagged with concise alt text (e.g., 'City of Springfield seal') on page 1 if meaningful, and mark every repeated header/footer copy on pages 2+ as `/Artifact` so screen-reader users don't hear it announced on every single page.",
      },
      {
        q: "Is AI-generated alt text legally safe to publish without human review?",
        a: "No. Vision AI creates an excellent fast first draft—cutting writing time by 80%—but subject-matter owners must still spot-check critical charts, diagrams, and photos in Review Studio to confirm technical accuracy before publishing.",
      },
      {
        q: "What if an image contains a long complex data chart that doesn't fit in 1–2 sentences?",
        a: "Write a concise high-level summary in `/Alt` stating the chart type and core takeaway, and include the full data values in surrounding prose or an accessible data table.",
      },
    ],
    relatedLinks: [
      { href: "/errors/path-or-text-object-not-tagged", label: "Path object not tagged", note: "Decorative shapes vs. real figures" },
      { href: "/guides/stem-math-pdfs", label: "STEM & scientific diagram alt text", note: "Guidelines for charts, plots & circuits" },
      { href: "/canvas-ally-pdf-fixer", label: "Canvas Ally missing alt text", note: "Clear image errors across course PDFs" },
      { href: "/free-pdf-accessibility-checker", label: "ISO 14289-1 PDF Checker", note: "Detect unlabelled figures instantly" },
    ],
  },

  "tab-order-not-set-to-structure": {
    slug: "tab-order-not-set-to-structure",
    path: "/errors/tab-order-not-set-to-structure",
    category: "Headings & Reading Order",
    errorLabel: "Tab order — Failed (/Tabs not set to /S)",
    metaTitle: "Fix 'Tab Order — Failed' (/Tabs Entry Not Set to S) in PDF/UA & PAC",
    metaDescription:
      "How to fix 'Tab order — Failed' and 'Tabs entry on page with annotations not set to S' (ISO 14289-1 Clause 7.18.3 / Matterhorn CP 11 & 28) in Acrobat Pro or A11yPDF.",
    keywords: [
      "tab order failed acrobat",
      "tabs entry not set to s pac 2024",
      "pdf/ua tab order use document structure",
      "iso 14289-1 clause 7.18.3",
      "pdf keyboard focus order",
    ],
    h1: "Tab order — Failed (/Tabs not set to /S).",
    h1Aside: "ISO 14289-1 Clause 7.18.3 · Matterhorn CP 11 & 28.",
    bluf:
      "'Tab order — Failed' (or PAC 2024's 'Page with annotations does not have Tabs entry set to S') means one or more pages containing hyperlinks or form fields lack the `/Tabs /S` page dictionary entry telling PDF viewers to move keyboard Tab focus in logical document-structure order instead of raw visual row/column order.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clause 7.18.3",
    matterhornCheckpoint: "Checkpoint 11 & Checkpoint 28 (28-009)",
    wcagCriterion: "WCAG 2.1 SC 2.4.3 (Focus Order — Technique PDF3)",
    flaggedBy: ["Adobe Acrobat Checker", "PAC 2024", "A11yPDF Audit"],
    screenReaderImpact:
      "Keyboard-only users and screen-reader users pressing Tab jump unpredictably across columns, footers, or unrelated checkboxes instead of following the logical sequence of links and form fields.",
    rootCauses: [
      "Default exports from Word, Canva, Google Docs, or Chrome omit `/Tabs /S` on pages containing hyperlinks or form annotations.",
      "Form fields added manually in Adobe Acrobat Pro default to Row Order (`/R`) or Unspecified instead of Document Structure (`/S`).",
      "Inserting or reordering pages inside a PDF resets page-level `/Tabs` properties.",
    ],
    manualFixSourceSteps: [
      {
        title: "In Adobe InDesign",
        detail: "Check 'Use Structure for Tab Order' inside the Export to Interactive PDF dialog before generating the file.",
      },
      {
        title: "In Microsoft Word / Google Docs",
        detail: "Word and Google Docs do not expose a page-level `/Tabs /S` toggle directly; verify or set it post-export whenever pages contain clickable URLs or form fields.",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Open the Page Thumbnails panel",
        detail: "Click Page Thumbnails in the left navigation rail of Adobe Acrobat Pro.",
      },
      {
        title: "Select all pages (Ctrl+A / Cmd+A)",
        detail: "Select every page thumbnail, right-click, and choose Page Properties.",
      },
      {
        title: "Select 'Use Document Structure' under Tab Order",
        detail: "In the Tab Order tab, select Use Document Structure, click OK, and save the document.",
      },
    ],
    automatedRebuildDetail:
      "A11yPDF automatically enforces `/Tabs /S` on every annotated page, places every `<Link>` and `<Form>` widget sequentially inside the structure tree, and validates Clause 7.18.3 to zero failures before download.",
    verificationChecklist: [
      "Every page containing links, footnotes, or form widgets declares `/Tabs /S`.",
      "Pressing Tab through the saved PDF moves focus in logical top-to-bottom, column-by-column reading order.",
      "Both Adobe Acrobat Accessibility Check and PAC 2024 show green on Tab Order.",
    ],
    conversion: {
      eyebrow: "Fixing forms or link-heavy PDFs?",
      heading: "Automatic /Tabs /S structure order on every page.",
      headingAside: "$0.50 a page.",
      body: "Get zero-error PDF/UA-1 tab order, tagged links, fillable form widgets, and a keyboard-accessible HTML web page in one pass.",
      primaryLabel: "Get started",
      secondaryHref: "/accessible-pdf-forms",
      secondaryLabel: "Explore accessible PDF & web forms",
    },
    faqs: [
      {
        q: "Why did a PDF with no form fields still fail the Tab Order check?",
        a: "Hyperlinks, email links, and internal footnote/TOC jump links are also PDF annotations (`/Subtype /Link`). Any page containing even one clickable link requires `/Tabs /S` under ISO 14289-1 Clause 7.18.3.",
      },
      {
        q: "Does setting 'Use Document Structure' guarantee logical tab order if my Tags tree is out of order?",
        a: "No! `/Tabs /S` tells the viewer to follow your Tags tree—so if your Tags tree itself has form fields or links out of sequence at the bottom of the page, focus will still jump wildly until the Tags tree order is fixed.",
      },
      {
        q: "Does Acrobat's 'Fix' button in the Accessibility Checker fix Tab Order automatically?",
        a: "On simple files, right-clicking Tab Order → Fix in Acrobat sets `/Tabs /S` across pages. However, if annotations are untagged or missing `/StructParent`, PAC 2024 will still fail until those annotations are wired into the structure tree.",
      },
      {
        q: "How can I quickly test keyboard tab order without specialized tools?",
        a: "Open the PDF in Adobe Reader, Chrome, or Edge, click the top of page 1, and press the Tab key repeatedly. Watch the focus ring move through every link and input field to confirm it matches visual reading order.",
      },
      {
        q: "Does A11yPDF fix focus order in exported HTML web pages and web forms too?",
        a: "Yes. Standalone `page.html` and `web-form.html` follow natural DOM order with visible 3px high-contrast focus outlines (`WCAG 2.4.7`) and a Skip-to-Main-Content link (`WCAG 2.4.1`).",
      },
    ],
    relatedLinks: [
      { href: "/errors/untagged-link-or-form-annotation", label: "Untagged link or form annotation", note: "Wiring /StructParent alongside /Tabs /S" },
      { href: "/accessible-pdf-forms", label: "Accessible PDF & HTML web forms", note: "Complete Clause 7.18 form compliance" },
      { href: "/errors/tagged-pdf-failed", label: "Tagged PDF — Failed", note: "Building the underlying structure tree" },
      { href: "/free-pdf-accessibility-checker", label: "ISO 14289-1 PDF Checker", note: "Audit links, forms & tab order upfront" },
    ],
  },

  "character-encoding-tounicode-failed": {
    slug: "character-encoding-tounicode-failed",
    path: "/errors/character-encoding-tounicode-failed",
    category: "Fonts, Links & Forms",
    errorLabel: "Character encoding — Failed (Missing ToUnicode CMap / PUA)",
    metaTitle: "Fix 'Character Encoding — Failed' & Missing ToUnicode CMap (PDF/UA)",
    metaDescription:
      "Understand and fix 'Character encoding — Failed', missing /ToUnicode CMap, Wingdings bullets, and Private Use Area glyph errors (ISO 14289-1 Clause 7.21).",
    keywords: [
      "character encoding failed acrobat",
      "missing tounicode cmap pdf/ua",
      "private use area glyph pac 2024",
      "wingdings bullets pdf accessibility",
      "iso 14289-1 clause 7.21 font",
    ],
    h1: "Character encoding — Failed (ToUnicode / PUA).",
    h1Aside: "ISO 14289-1 Clause 7.21 · Matterhorn CP 31.",
    bluf:
      "'Character encoding — Failed' means one or more fonts inside the PDF lack a valid `/ToUnicode` character map, reference `.notdef` glyphs, or encode characters in the Unicode Private Use Area (`U+E000–U+F8FF`)—causing copy-paste and screen readers to emit garbled symbols ('mojibake') or silence.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clause 7.21",
    matterhornCheckpoint: "Checkpoint 31 (31-001 to 31-029)",
    wcagCriterion: "WCAG 2.1 SC 1.3.1 & SC 4.1.2 (Programmatically Determinable Text)",
    flaggedBy: ["Adobe Acrobat Checker", "PAC 2024", "A11yPDF Audit"],
    screenReaderImpact:
      "When you copy-paste text from a broken-CMap PDF into Notepad and see squares (`□□□`) or gibberish (`%&$!`), a blind user's screen reader hears that exact gibberish. Wingdings/Symbol bullet characters often read aloud as random letters like 'n' or 'l' before every list item.",
    rootCauses: [
      "Wingdings, Webdings, Zapf Dingbats, or icon fonts used for bullet points, checkboxes, or arrows instead of real Unicode glyphs.",
      "Legacy LaTeX Computer Modern / Type 3 math fonts or subsetted custom brand fonts exported without complete `/ToUnicode` tables.",
      "PDFs generated by older ERP, banking, or government database reporting systems with broken custom font encodings.",
    ],
    manualFixSourceSteps: [
      {
        title: "Replace Wingdings/Symbol fonts in the source file",
        detail: "In Word or InDesign, swap custom Wingdings bullets and checkboxes for standard Unicode list formatting (`•`, `☐`) using a modern OpenType/TrueType Unicode font (such as Inter, Arial, Calibri, or Liberation Serif).",
      },
      {
        title: "Re-export with full font embedding enabled",
        detail: "Avoid legacy PostScript Type 1 / Type 3 fonts and verify that copy-pasting from the exported PDF into plain text produces clean readable Unicode.",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Test whether Acrobat Preflight can embed missing fonts",
        detail: "Open Print Production → Preflight → Single Fixups → run 'Embed missing fonts'. Note: this fails if the font isn't installed on your computer or if its `/ToUnicode` table itself is corrupt.",
      },
      {
        title: "Add /ActualText overrides for isolated broken glyphs",
        detail: "For one or two broken symbol glyphs, locate the `<Span>` in the Tags panel → Properties → enter the true character in Actual Text. For document-wide broken CMaps, you must re-export or rebuild the PDF.",
      },
    ],
    automatedRebuildDetail:
      "Because A11yPDF reads every page both visually and textually, it detects broken-CMap mojibake automatically, sanitizes Private Use Area (`U+E000–U+F8FF`) and `.notdef` characters, converts Wingdings bullets into real `<L>/<LI>` lists, and compiles brand-new embedded Unicode fonts with complete `/ToUnicode` CMaps across Latin, Arabic, Hebrew, CJK, Cyrillic, Greek, Devanagari, and Thai.",
    verificationChecklist: [
      "Copy-pasting any paragraph from the PDF into plain text produces clean, accurate Unicode.",
      "Every font is embedded with valid `/ToUnicode` and `/CIDToGIDMap` tables.",
      "Zero Private Use Area (`U+E000–U+F8FF`) or `.notdef` glyph errors remain in ISO 14289-1 validation.",
    ],
    conversion: {
      eyebrow: "Broken fonts you can't fix in Acrobat?",
      heading: "Rebuild broken CMaps into clean embedded Unicode.",
      headingAside: "$0.50 a page.",
      body: "When Acrobat Preflight can't repair a corrupt font table, A11yPDF reads the page visually and compiles a fresh, zero-error PDF/UA-1.",
      primaryLabel: "Get started",
      secondaryHref: "/guides/stem-math-pdfs",
      secondaryLabel: "Fixing LaTeX & math font encodings",
    },
    faqs: [
      {
        q: "Why can't Adobe Acrobat Pro easily fix 'Character encoding — Failed'?",
        a: "Character encoding lives deep inside binary font stream dictionaries (`/ToUnicode`, `/CIDToGIDMap`). Once a legacy exporter strips or scrambles those glyph tables, Acrobat cannot reliably guess which letter glyph #47 represents without visual OCR or rebuilding from clean Unicode text.",
      },
      {
        q: "Why do my bullet points read aloud as 'private use character' or random letters?",
        a: "Older Word templates and PDF generators use Symbol or Wingdings fonts that map round bullets and square checkboxes to Private Use Area code points (`U+F0B7`, `U+F0A7`). Converting them to semantic `<L>`/`<LI>` lists with standard Unicode bullets fixes the issue completely.",
      },
      {
        q: "How can I tell in 5 seconds if a PDF has a broken character encoding?",
        a: "Highlight two lines of text in your PDF viewer, press Copy (`Ctrl+C`), and paste into Notepad or a browser address bar. If spaces vanish, ligatures (`fi`, `fl`) disappear, or boxes/gibberish appear, the font CMap is broken.",
      },
      {
        q: "Does A11yPDF fix broken-CMap PDFs in non-English scripts like Arabic, Chinese, or Greek?",
        a: "Yes. A11yPDF bundles multi-script Unicode fonts across Latin, Arabic, Hebrew (RTL), CJK, Cyrillic, Greek, Devanagari, and Thai with complete `/ToUnicode` CMaps.",
      },
      {
        q: "Do Type 3 fonts fail ISO 14289-1 validation?",
        a: "Type 3 fonts frequently fail PDF/UA-1 when they lack complete `/ToUnicode` mappings or proper glyph widths—commonly seen in older LaTeX math exports and scanned OCR overlays. Rebuilding into clean embedded OpenType/TrueType Unicode fonts eliminates the error.",
      },
    ],
    relatedLinks: [
      { href: "/guides/stem-math-pdfs", label: "STEM & LaTeX PDF accessibility", note: "Solving Computer Modern & math font errors" },
      { href: "/guides/scanned-course-syllabi", label: "Broken invisible OCR scans", note: "Replacing untrusted text layers cleanly" },
      { href: "/errors/pdf-ua-identifier-missing", label: "PDF/UA identifier missing", note: "Clause 5 & 7.1 metadata requirements" },
      { href: "/free-pdf-accessibility-checker", label: "ISO 14289-1 PDF Checker", note: "Test font CMaps across every page" },
    ],
  },

  "display-doc-title-and-language-missing": {
    slug: "display-doc-title-and-language-missing",
    path: "/errors/display-doc-title-and-language-missing",
    category: "Structure & Metadata",
    errorLabel: "Title — Failed (DisplayDocTitle) & Primary Language Missing",
    metaTitle: "Fix 'Title — Failed' (DisplayDocTitle) & 'Primary Language — Failed'",
    metaDescription:
      "How to fix PDF 'Title — Failed', DisplayDocTitle not set to true, and 'Primary language — Failed' errors (ISO 14289-1 Clauses 7.1 & 7.2 / WCAG 2.4.2 & 3.1.1).",
    keywords: [
      "title failed adobe acrobat",
      "displaydoctitle not set pdf/ua",
      "primary language failed pdf accessibility",
      "dc title missing pac 2024",
      "wcag 2.4.2 pdf title",
    ],
    h1: "Title (DisplayDocTitle) or primary language missing.",
    h1Aside: "ISO 14289-1 Clauses 7.1 & 7.2 · Matterhorn CP 07 & 11.",
    bluf:
      "'Title — Failed' occurs either when the PDF's `dc:title` metadata is blank OR when `/ViewerPreferences << /DisplayDocTitle true >>` is off (so viewers show the ugly filename instead of the title). 'Primary language — Failed' means the catalog lacks a valid BCP-47 `/Lang` tag (like `en-US`), causing screen readers to mispronounce words.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clauses 7.1 & 7.2",
    matterhornCheckpoint: "Checkpoint 07 (07-001, 07-002) & Checkpoint 11 (11-001)",
    wcagCriterion: "WCAG 2.1 SC 2.4.2 (Page Titled) & SC 3.1.1 / 3.1.2 (Language)",
    flaggedBy: ["Adobe Acrobat Checker", "PAC 2024", "Canvas / Blackboard Ally", "A11yPDF Audit"],
    screenReaderImpact:
      "Without a display title, screen readers announce cryptic filenames like `BIO201_FALL26_FINAL_REV2.pdf` in browser tabs and window switchers. Without a language tag, a French or Spanish screen-reader user's voice engine tries to read English words with French phonetics (or vice versa).",
    rootCauses: [
      "Word, PowerPoint, Google Docs, and Canva leave Document Properties → Title blank by default—or populate it with an internal template name like 'Microsoft Word - Syllabus_Draft'.",
      "Even when a Title is filled in, most exporters leave Initial View → Show set to 'File Name' instead of 'Document Title' (`DisplayDocTitle=true`).",
      "Scanners, Canva, and generic PDF printers omit the document catalog `/Lang` entry entirely.",
    ],
    manualFixSourceSteps: [
      {
        title: "Set Title in Microsoft Word File Info before exporting",
        detail: "Go to File → Info → Properties → Title and type a concise human-readable document title (e.g., 'Biology 101 Fall Syllabus'). Verify your document proofing language is set properly under Review → Language.",
      },
      {
        title: "Set Title in Adobe InDesign",
        detail: "Go to File → File Info → Basic → Document Title, and check 'Display Document Title' under Export PDF Advanced options.",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Set the human-readable Title",
        detail: "Press Ctrl+D (Cmd+D on Mac) to open Document Properties → Description tab → type a clear Title.",
      },
      {
        title: "Enable DisplayDocTitle",
        detail: "Switch to the Initial View tab → under Window Options → change Show from 'File Name' to 'Document Title'.",
      },
      {
        title: "Set the Primary Language",
        detail: "Switch to the Advanced tab → under Reading Options → select the document's Language (e.g., English) and click OK, then save.",
      },
    ],
    automatedRebuildDetail:
      "A11yPDF automatically derives a clean human title (replacing weak placeholders or raw filenames), sets `dc:title` and `/DisplayDocTitle true`, applies valid BCP-47 catalog `/Lang` plus inline foreign-script language tags (`WCAG 3.1.2`), and lets you customize both title and language anytime inside Review Studio's Details tab.",
    verificationChecklist: [
      "Metadata `dc:title` contains a clear human title—not a template name or `.pdf` filename.",
      "`/ViewerPreferences << /DisplayDocTitle true >>` is set so browser tabs and screen readers announce the title.",
      "Catalog `/Lang` uses a valid BCP-47 tag (e.g. `en`, `en-US`, `fr-CA`, `es`), and inline foreign passages carry span-level language tags.",
    ],
    conversion: {
      eyebrow: "Fixing more than just title and language?",
      heading: "Fix metadata plus every tag, table, and image in one pass.",
      headingAside: "$0.50 a page.",
      body: "If your PDF only needs a Title and Language in Acrobat, fix it there in 30 seconds. If it also fails tags, headings, tables, or scans, rebuild it cleanly in A11yPDF.",
      primaryLabel: "Get started",
      secondaryHref: "/free-pdf-accessibility-checker",
      secondaryLabel: "Run the instant pre-check first",
    },
    faqs: [
      {
        q: "Why did 'Title — Failed' still appear in Acrobat even though I typed a Title in Document Properties?",
        a: "Because `DisplayDocTitle` was still set to File Name! Under Document Properties → Initial View → Window Options, you must change 'Show' from File Name to Document Title (or right-click Title → Fix in Acrobat's Accessibility Checker).",
      },
      {
        q: "What should I write in the Document Title field?",
        a: "Write a clear, concise description of the document's topic—such as 'City of Oakridge FY2027 Annual Budget' or 'HIST 210 Course Syllabus'—never 'Untitled', 'Document1', or a filename with underscores.",
      },
      {
        q: "How do I tag a foreign-language quote inside an English PDF (WCAG 3.1.2)?",
        a: "In Adobe Acrobat Pro, highlight the foreign phrase's `<Span>` or `<P>` tag in the Tags panel → Properties → Tag tab → set Language (e.g., `es` or `fr`). A11yPDF automatically detects and tags inline non-Latin scripts (Arabic, Hebrew, CJK, Cyrillic, Greek, Devanagari, Thai).",
      },
      {
        q: "Can Canvas Ally's Quick Fix resolve missing Title and Language?",
        a: "Yes—missing Title and Language are two of the simplest checks Ally's Quick Fix can patch inline. However, if the PDF is also untagged, scanned, or missing table headers, you will still need to rebuild the underlying file.",
      },
      {
        q: "Does A11yPDF let me edit the announced document title before downloading?",
        a: "Yes. Open the Details tab inside Review Studio to change the exact title screen readers announce and the primary language, then rebuild for free.",
      },
    ],
    relatedLinks: [
      { href: "/errors/pdf-ua-identifier-missing", label: "PDF/UA identifier missing", note: "XMP pdfuaid:part=1 metadata rule" },
      { href: "/errors/heading-nesting-skipped-level", label: "Heading nesting failed", note: "Aligning Document Title with opening H1" },
      { href: "/guides/aoda-pdf-compliance", label: "AODA bilingual PDF guide", note: "Handling English & French Ontario PDFs" },
      { href: "/guides/eu-eaa-pdf-compliance", label: "EU EAA multilingual PDF guide", note: "EN 301 549 language requirements" },
    ],
  },

  "untagged-link-or-form-annotation": {
    slug: "untagged-link-or-form-annotation",
    path: "/errors/untagged-link-or-form-annotation",
    category: "Fonts, Links & Forms",
    errorLabel: "Untagged Link or Form Widget Annotation (Missing OBJR / TU)",
    metaTitle: "Fix Untagged Link & Form Widget Annotation Errors in PAC 2024",
    metaDescription:
      "How to fix 'Link annotation is not nested inside a Link structure element', missing /Contents, untagged Widget annotations, and missing /TU tooltips (ISO 14289-1 Clause 7.18).",
    keywords: [
      "link annotation is not nested inside a link structure element",
      "widget annotation not nested inside form structure element",
      "alternative description missing for annotation pac 2024",
      "missing tu tooltip pdf form",
      "iso 14289-1 clause 7.18",
    ],
    h1: "Untagged link or form widget annotation.",
    h1Aside: "ISO 14289-1 Clauses 7.18.1, 7.18.4 & 7.18.5 · Matterhorn CP 28.",
    bluf:
      "Interactive PDF annotations—clickable hyperlinks (`/Link`) and fillable form boxes (`/Widget`)—must each be nested inside a matching `<Link>` or `<Form>` tag via an Object Reference (`OBJR`) and `/StructParent` entry, AND carry a descriptive accessible label (`/Contents` on links, `/TU` tooltip on form fields).",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clauses 7.18.1, 7.18.4 & 7.18.5",
    matterhornCheckpoint: "Checkpoint 28 (28-002 to 28-010)",
    wcagCriterion: "WCAG 2.1 SC 2.4.4 (Link Purpose), SC 3.3.2 & SC 4.1.2 (Name, Role, Value)",
    flaggedBy: ["PAC 2024", "Adobe Acrobat Checker", "A11yPDF Audit"],
    screenReaderImpact:
      "An untagged link or form widget is either skipped completely when a screen reader navigates by tags or announced as a meaningless internal variable name like 'Check Box 19' or 'TextField_3', making online forms impossible to complete independently.",
    rootCauses: [
      "URLs pasted into a PDF or auto-detected by Acrobat without creating `<Link>` + `Link-OBJR` structure references.",
      "Interactive form fields generated by Acrobat's 'Prepare Form' tool, which adds visual widgets without nesting them into `<Form>` tags or populating clean `/TU` tooltips.",
      "Link annotations missing `/Contents` accessible descriptions (flagged specifically by PAC 2024 under Matterhorn CP 28).",
      "Form fields missing appearance streams (`/AP`) or the Print flag (bit 3), failing strict Clause 7.18.1 verification.",
    ],
    manualFixSourceSteps: [
      {
        title: "Use descriptive hyperlink text in Word/InDesign",
        detail: "Write meaningful link text ('Download 2027 Fee Schedule') instead of raw URLs or 'click here', and add ScreenTips when helpful before exporting with tags enabled.",
      },
      {
        title: "Add explicit field tooltips before exporting InDesign forms",
        detail: "In InDesign's Buttons and Forms panel, fill out the Description field on every input control (which maps to the PDF `/TU` tooltip).",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Find and tag Unmarked Annotations",
        detail: "In Acrobat's Tags panel menu → Find → select 'Unmarked Annotations' → Search Document. Click Tag Element to wrap links in `<Link>` and form controls in `<Form>`.",
      },
      {
        title: "Add /TU tooltips to every form field",
        detail: "Open Prepare a Form → double-click every input field → General tab → fill out the Tooltip box with a clear human label including format hints or '(required)'.",
      },
      {
        title: "Add /Contents to Link annotations & verify /Tabs /S",
        detail: "Use Preflight or Link Properties to populate `/Contents` on links lacking descriptions, then set Page Properties → Tab Order → Use Document Structure.",
      },
    ],
    automatedRebuildDetail:
      "A11yPDF automatically heals `/Contents` on every `<Link>` annotation, injects Clause 7.18 compliant `/Widget` annotations inside `<Form>` tags wired into `/StructParent` and `/ParentTree` with descriptive `/TU` tooltips, `/AP` appearance streams, Print flags, and `/Tabs /S`—and delivers a synchronized WCAG 2.1 AA HTML5 web form (`web-form.html`).",
    verificationChecklist: [
      "Every `/Link` annotation sits inside a `<Link>` structure tag with valid `OBJR` and `/Contents`.",
      "Every interactive form `/Widget` sits inside `<Form>` with a meaningful `/TU` tooltip, `/AP` stream, and `>= 3:1` visual border contrast.",
      "Every page with annotations declares `/Tabs /S` and passes Clause 7.18 with zero errors.",
    ],
    conversion: {
      eyebrow: "Tired of hand-tagging 40 form widgets?",
      heading: "Rebuild tagged PDF/UA-1 forms and HTML web forms together.",
      headingAside: "$0.50 a page—no form surcharge.",
      body: "Get Clause 7.18 verified fillable PDF fields plus a standalone script-free WCAG 2.1 AA HTML5 web form in one upload.",
      primaryLabel: "Get started",
      secondaryHref: "/accessible-pdf-forms",
      secondaryLabel: "See how accessible forms work",
    },
    faqs: [
      {
        q: "What does 'Alternative description missing for an annotation' mean in PAC 2024?",
        a: "PAC 2024 flags this whenever a `/Link` annotation lacks a `/Contents` entry or a form `/Widget` lacks a `/TU` tooltip. Even if the visible blue link text is clear on the page, ISO 14289-1 requires the annotation dictionary itself to carry a description.",
      },
      {
        q: "Why did running 'Prepare a Form' in Acrobat Pro break my PDF/UA-1 compliance?",
        a: "Acrobat's Prepare a Form auto-detects boxes visually and places raw `/Widget` annotations onto the page without wiring them into `<Form>` tags in the structure tree, leaving every single form field untagged.",
      },
      {
        q: "Should a form's `/TU` tooltip repeat visible instructions like 'mm/dd/yyyy' or '(required)'?",
        a: "Yes! Screen readers in Forms Mode read the `/TU` tooltip directly when a user tabs into the input, often skipping adjacent static helper text—so putting format hints and required status inside `/TU` is essential for WCAG 3.3.2.",
      },
      {
        q: "What if my PDF has 100 clickable URLs in a bibliography or syllabus?",
        a: "Tagging 100 individual `Link-OBJR` annotations manually in Acrobat takes an hour. A11yPDF tags every link, grounds its destination, adds `/Contents`, and sets `/Tabs /S` automatically—verified on real 122-link university syllabi.",
      },
      {
        q: "Can A11yPDF fix untagged widgets on official IRS or federal court filing forms?",
        a: "A11yPDF flags statutory locked-geometry court/tax forms upfront before payment: use our accessible `web-form.html` alongside the agency's official PDF rather than submitting a reflowed PDF when filing rules mandate fixed original box coordinates.",
      },
    ],
    relatedLinks: [
      { href: "/accessible-pdf-forms", label: "Accessible PDF & HTML web forms", note: "Complete guide to Clause 7.18 forms" },
      { href: "/errors/tab-order-not-set-to-structure", label: "Tab order — Failed (/Tabs /S)", note: "Aligning keyboard focus with annotations" },
      { href: "/examples", label: "Real U.S. Courts Form AO 88 output", note: "859 → 0 failed checks + live web form" },
      { href: "/free-pdf-accessibility-checker", label: "ISO 14289-1 PDF Checker", note: "Spot unlabeled form fields before fixing" },
    ],
  },
};

export const PDF_ERROR_LIST: readonly PdfErrorPageSpec[] = Object.values(PDF_ERROR_PAGES);
