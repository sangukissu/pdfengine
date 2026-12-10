import { SEO_LAST_UPDATED, type PdfErrorPageSpec } from "./types";

export const STRUCTURE_METADATA_ERRORS: Record<string, PdfErrorPageSpec> = {
  "pdf-ua-identifier-missing": {
    slug: "pdf-ua-identifier-missing",
    path: "/pdf-accessibility-errors/pdf-ua-identifier-missing",
    category: "Structure & Metadata",
    errorLabel: "PDF/UA identifier missing",
    exactMessages: [
      "PDF/UA identifier missing",
      "PDF/UA-1 identifier missing in XMP metadata",
      "Document does not claim conformance to PDF/UA",
      "veraPDF 5-1: PDF/UA identification schema missing",
    ],
    metaTitle: "Fix 'PDF/UA Identifier Missing' Error in PAC 2026 & veraPDF",
    metaDescription:
      "Plain-English guide to fixing 'PDF/UA identifier missing' (veraPDF 5-1) in PAC 2026 and Adobe Acrobat Pro — plus why Word and Google Docs leave this label out.",
    keywords: [
      "pdf/ua identifier missing",
      "fix pdf/ua identifier missing pac 2026",
      "verapdf 5-1 pdf/ua identifier",
      "pdf/ua flag adobe acrobat preflight",
      "word export missing pdf/ua identifier",
    ],
    h1: "PDF/UA identifier missing.",
    h1Aside: "Why PAC 2026 and veraPDF flag Word and Google Docs exports.",
    bluf:
      "This error means your PDF is missing the hidden accessibility compliance label that tells strict validators like PAC 2026 and veraPDF the file was built for screen readers. Adding the label takes 30 seconds in Adobe Acrobat Pro—but only turn it on after you fix all real accessibility problems in the document.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clause 5 & 7.1",
    matterhornCheckpoint: "Checkpoint 06",
    wcagCriterion: "Supports WCAG 2.1 Conformance Metadata",
    flaggedBy: ["PAC 2026", "veraPDF (Rule 5-1)", "PDFtoUA Audit", "CommonLook Validator"],
    screenReaderImpact:
      "Most screen readers still try to read the document, but university accessibility portals, government intake checkers, and PAC 2026 reject the file immediately because it does not declare itself an accessible PDF/UA document.",
    screenReaderBefore:
      "PAC 2026 shows a red X under Metadata → PDF/UA Identifier (veraPDF 5-1) even if Adobe Acrobat's built-in checker showed all green checkmarks.",
    screenReaderAfter:
      "PAC 2026 and veraPDF confirm the compliance label is present alongside valid headings, tables, alt text, and reading order.",
    rootCauses: [
      "Microsoft Word, Google Docs, Canva, and older versions of Adobe InDesign do not add the PDF/UA compliance label when you save as PDF.",
      "Adobe Acrobat Pro's standard Accessibility Checker never warns you that this label is missing.",
      "Combining two PDFs or re-saving a file in Mac Preview wipes out accessibility metadata.",
    ],
    manualFixSourceSteps: [
      {
        title: "In Adobe InDesign (recent versions)",
        detail: "Finish adding document title, language, paragraph export tags, and reading order in the Articles panel, then export via File → Export → Adobe PDF (Interactive) with Create Tagged PDF checked.",
      },
      {
        title: "In Microsoft Word or Google Docs",
        detail: "Word and Google Docs cannot add the PDF/UA label natively. Export the cleanest tagged PDF you can first, check every real error, and then add the PDF/UA label in Acrobat Pro or rebuild with PDFtoUA.",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Fix every real accessibility error first",
        detail: "Never add the PDF/UA label to a broken file—fix untagged text, skipped headings, table headers, and missing image descriptions first.",
      },
      {
        title: "Open Preflight inside Adobe Acrobat Pro",
        detail: "Open All Tools → Use Print Production → Preflight (or press Shift+Ctrl+X on Windows / Shift+Cmd+X on Mac).",
      },
      {
        title: "Run 'Set PDF/UA-1 entry'",
        detail: "Click the blue wrench icon (Single Fixups), type 'PDF/UA' into the search box, select 'Set PDF/UA-1 entry', click Fix, and save the file.",
      },
      {
        title: "Re-check in PAC 2026",
        detail: "Open the saved PDF in PAC 2026 (or veraPDF) to confirm Metadata turns green with zero remaining structural failures.",
      },
    ],
    automatedRebuildDetail:
      "PDFtoUA rebuilds every heading, table, list, link, and image first, verifies all 87 automated ISO 14289-1 checks across every page, and writes the required PDF/UA-1 compliance metadata automatically before download.",
    verificationChecklist: [
      "All real structural issues (tags, headings, tables, images, links) are resolved first.",
      "The file carries a valid PDF/UA-1 compliance declaration in its metadata.",
      "Re-running PAC 2026 or veraPDF shows green on Metadata with zero leftover errors.",
    ],
    conversion: {
      eyebrow: "No Acrobat Pro Preflight?",
      heading: "Rebuild and pass every automated PDF/UA rule in one pass.",
      headingAside: "1st doc free (≤5p) · packs from $24.",
      body: "Skip hunting through Acrobat Print Production menus. Get a verified zero-error PDF/UA-1 file and a WCAG 2.1 AA web page together.",
      primaryLabel: "Get started",
      secondaryHref: "/free-pdf-accessibility-checker",
      secondaryLabel: "Check your PDF first",
    },
    faqs: [
      {
        q: "Does running 'Set PDF/UA-1 entry' in Acrobat Preflight actually make my PDF accessible?",
        a: "No. That fixup only stamps a compliance label onto the file. If headings, tables, or alt text are still broken, stamping the label makes validators report even more failures.",
      },
      {
        q: "Why didn't Adobe Acrobat's Accessibility Checker catch this?",
        a: "Adobe Acrobat's built-in Accessibility Full Check only runs a basic WCAG checklist and does not check for strict ISO 14289-1 metadata declarations.",
      },
      {
        q: "Can I add the PDF/UA label using Mac Preview or free Adobe Reader?",
        a: "No. Free readers cannot edit PDF/UA metadata packets. You need either Adobe Acrobat Pro Preflight or an automated PDF/UA tool like PDFtoUA.",
      },
      {
        q: "Why did my PDF/UA label disappear after I merged two files?",
        a: "Combining PDFs creates a brand-new wrapper file that drops specialized accessibility metadata from the original documents unless re-applied afterward.",
      },
      {
        q: "Should I target PDF/UA-1 or PDF/UA-2 today?",
        a: "Stick with PDF/UA-1 (ISO 14289-1). Practically every university LMS, government procurement review, and screen reader validates against PDF/UA-1 today.",
      },
    ],
    relatedLinks: [
      { href: "/pdf-accessibility-errors/display-doc-title-and-language-missing", label: "Title & Language missing", note: "Metadata fixes that pair with PDF/UA" },
      { href: "/pdf-accessibility-errors/tagged-pdf-failed", label: "Tagged PDF — Failed", note: "When the document has no tags at all" },
      { href: "/guides/microsoft-word-to-accessible-pdf", label: "Microsoft Word to accessible PDF", note: "What Word exports vs. leaves out" },
      { href: "/research/2026-public-pdf-accessibility-study", label: "2026 Public PDF Study", note: "How often this error appears in 100 real PDFs" },
    ],
  },

  "tagged-pdf-failed": {
    slug: "tagged-pdf-failed",
    path: "/pdf-accessibility-errors/tagged-pdf-failed",
    category: "Structure & Metadata",
    errorLabel: "Tagged PDF — Failed (Untagged Document)",
    exactMessages: [
      "Tagged PDF — Failed",
      "Document is not tagged",
      "This PDF is untagged",
      "No tags available",
      "veraPDF 7.1-8: Document MarkInfo Marked entry not true",
    ],
    metaTitle: "Fix 'Tagged PDF — Failed' (Untagged PDF) in Acrobat, Word & Canvas",
    metaDescription:
      "Plain-English guide to fixing 'Tagged PDF — Failed' and untagged PDF warnings (veraPDF 7.1-8) in Adobe Acrobat, Canvas Ally, and PAC 2026 — without retyping your file.",
    keywords: [
      "tagged pdf failed",
      "document is not tagged pdf",
      "verapdf 7.1-8 marked entry",
      "how to fix untagged pdf",
      "canvas ally this pdf is untagged",
    ],
    h1: "Tagged PDF — Failed (untagged document).",
    h1Aside: "What tags do and how to add them cleanly.",
    bluf:
      "'Tagged PDF — Failed' means your file has no invisible outline telling screen readers what is a heading, paragraph, bullet list, or data table. Without tags, a blind reader cannot jump between sections or read multi-column pages in the right order.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clause 7.1",
    matterhornCheckpoint: "Checkpoint 01",
    wcagCriterion: "WCAG 2.1 SC 1.3.1 (Info & Relationships) & 1.3.2",
    flaggedBy: ["Adobe Acrobat Checker", "PAC 2026", "veraPDF (Rule 7.1-8)", "Canvas / Blackboard Ally", "PDFtoUA Audit"],
    screenReaderImpact:
      "Without structure tags, screen-reader shortcuts stop working: readers cannot press H to skim headings, cannot navigate table columns, and on two-column newsletters often hear line 1 of the left column mashed directly into line 1 of the right column.",
    screenReaderBefore:
      "'Fall 2026 Syllabus Grading Policy Week 1 September 2 Exams count for 40% Read Chapter 1...' (two columns read straight across, zero headings announced).",
    screenReaderAfter:
      "'Heading level 1: Fall 2026 Syllabus. Heading level 2: Grading Policy. Exams count for 40%... Heading level 2: Weekly Schedule. Table with 3 columns...'",
    rootCauses: [
      "Someone saved the PDF using 'Print → Save as PDF' or 'Microsoft Print to PDF' instead of using Save As or Export.",
      "The file came directly from an office scanner or photocopier (image-only PDF).",
      "The PDF was exported from Canva, older LaTeX setups, Figma, or legacy billing/database software that skips accessibility tags.",
    ],
    manualFixSourceSteps: [
      {
        title: "Re-export properly from Microsoft Word (Windows)",
        detail: "Use File → Save As → PDF → click Options → make sure 'Document structure tags for accessibility' is checked before clicking Save.",
      },
      {
        title: "Re-export properly from Word or PowerPoint (Mac)",
        detail: "Use File → Save As → PDF and pick 'Best for electronic distribution and accessibility'. Never use File → Print → Save as PDF on a Mac.",
      },
      {
        title: "Re-export from Adobe InDesign",
        detail: "In File → Export → Adobe PDF (Interactive or Print), check 'Create Tagged PDF' after organizing your Articles reading order.",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Run OCR first if you cannot highlight text",
        detail: "Open All Tools → Scan & OCR → Recognize Text → In This File so real words exist before tagging.",
      },
      {
        title: "Run Automatically Tag PDF",
        detail: "Open All Tools → Prepare for Accessibility → Automatically Tag PDF. Acrobat will guess tags across the file.",
      },
      {
        title: "Check and fix every wrong guess in the Tags panel",
        detail: "Open the Tags sidebar and verify headings, paragraphs, bullet lists, tables, and multi-column reading order—Acrobat's auto-tagger frequently splits tables and mislabels visual headers.",
      },
    ],
    automatedRebuildDetail:
      "When you don't have the original Word or InDesign file—or Acrobat's auto-tagger turns tables and columns into a mess—PDFtoUA reads every page cleanly, builds a complete ISO 14289-1 tag tree from scratch, verifies zero failed checks, and lets you inspect the exact Read-aloud order side by side.",
    verificationChecklist: [
      "Opening the Tags sidebar in Acrobat shows real tags (<H1>, <P>, <L>, <Table>) instead of 'No Tags Available'.",
      "Pressing H in a screen reader jumps cleanly between section headings.",
      "Multi-column text reads down column 1 first, then column 2.",
    ],
    conversion: {
      eyebrow: "No Word source file left?",
      heading: "Turn untagged PDFs into clean PDF/UA-1 and web pages.",
      headingAside: "1st doc free (≤5p) · packs from $24.",
      body: "Works on Print-to-PDF files, scanned chapters, Canva flyers, and legacy handouts—verified to zero PDF/UA-1 errors before download.",
      primaryLabel: "Get started",
      secondaryHref: "/alternatives/adobe-acrobat-accessibility",
      secondaryLabel: "Why rebuilding beats Acrobat Auto-Tag",
    },
    faqs: [
      {
        q: "Does clicking 'Automatically Tag PDF' in Acrobat completely fix an untagged file?",
        a: "It clears the basic 'Tagged PDF' checkbox, but auto-tagging rarely fixes missing table headers, skipped heading levels, decorative borders, or multi-column reading order. You still have to inspect and repair the tag tree by hand.",
      },
      {
        q: "Why did my Microsoft Word file turn into an untagged PDF?",
        a: "Almost always because someone clicked File → Print → Microsoft Print to PDF (or Mac Print → Save as PDF), which strips out every heading, link, and alt text.",
      },
      {
        q: "How can I tell if a PDF is tagged without buying Adobe Acrobat Pro?",
        a: "Sign into PDFtoUA and drop your PDF into /fix—our instant on-device pre-check immediately tells you whether structure tags, headings, tables, and selectable text exist before uploading anything.",
      },
      {
        q: "If a PDF is tagged, does that guarantee it passes ADA Title II or PAC 2026?",
        a: "No! In our real 100-PDF public study, the overwhelming majority of 'tagged' public PDFs still failed strict ISO 14289-1 validation because of broken tables, untagged lines, missing alt text, or missing metadata.",
      },
      {
        q: "Can you tag a scanned PDF without running OCR first?",
        a: "No—tagging an image-only scan wraps the whole page picture in a single empty image tag, so screen readers still hear nothing.",
      },
    ],
    relatedLinks: [
      { href: "/pdf-accessibility-errors/path-or-text-object-not-tagged", label: "Path or text object not tagged", note: "What fails right after you turn on tags" },
      { href: "/pdf-accessibility-errors/scanned-image-only-pdf-failed", label: "Scanned image-only PDF", note: "Fixing 0% picture-only scans" },
      { href: "/guides/microsoft-word-to-accessible-pdf", label: "Save Word as accessible PDF", note: "Stop creating untagged files upstream" },
      { href: "/guides/powerpoint-to-pdf", label: "PowerPoint Print-to-PDF guide", note: "Recover slide tags and order" },
    ],
  },

  "path-or-text-object-not-tagged": {
    slug: "path-or-text-object-not-tagged",
    path: "/pdf-accessibility-errors/path-or-text-object-not-tagged",
    category: "Structure & Metadata",
    errorLabel: "Path object not tagged / Text object not tagged",
    exactMessages: [
      "Path object not tagged",
      "Text object not tagged",
      "Image object not tagged",
      "Tagged content — Failed",
      "veraPDF 7.1-3: Content shall be marked as Artifact or tagged as real content",
    ],
    metaTitle: "Fix 'Path Object Not Tagged' & veraPDF 7.1-3 Errors (PAC 2026)",
    metaDescription:
      "Plain-English guide to fixing PAC 2026 and veraPDF 7.1-3 'Path object not tagged' and 'Text object not tagged' errors — separating decorative lines from missed words.",
    keywords: [
      "path object not tagged",
      "text object not tagged",
      "verapdf 7.1-3",
      "pac 2026 path object not tagged",
      "mark decorative lines as artifact acrobat",
    ],
    h1: "Path or text object not tagged.",
    h1Aside: "Why table lines and borders trigger hundreds of errors.",
    bluf:
      "This error means visual pieces of your page—like table grid lines, colored divider bars, shaded boxes, or even real text footnotes—were left floating outside the document's accessibility outline. Real words must be tagged so screen readers read them; decorative lines must be marked as background artifacts so screen readers skip them.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clause 7.1",
    matterhornCheckpoint: "Checkpoints 01 & 02",
    wcagCriterion: "WCAG 2.1 SC 1.3.1 (Info & Relationships)",
    flaggedBy: ["PAC 2026", "veraPDF (Rule 7.1-3)", "PDFtoUA Audit", "CommonLook Validator"],
    screenReaderImpact:
      "Untagged text means blind readers silently miss real information—like a deadline footnote, sidebar callout, or table note. Untagged decorative lines break strict PDF/UA compliance and can cause assistive tools to pause on invisible shapes.",
    screenReaderBefore:
      "A sidebar deadline ('Applications close Friday at 5 PM') is completely skipped by NVDA because its text box was never tagged, while PAC 2026 / veraPDF 7.1-3 lists 240 'Path object not tagged' errors from table borders.",
    screenReaderAfter:
      "The sidebar text reads cleanly in logical order, and every decorative table border and divider bar is silently ignored as background decoration.",
    rootCauses: [
      "Table cell borders, header horizontal lines, callout shading, and Canva decorative shapes exported without being marked decorative.",
      "Text boxes, page numbers, or 'DRAFT' watermarks pasted on top of a PDF after it was exported.",
      "Deleting a tag in Adobe Acrobat's Tags panel without marking the visual item behind it as a decorative artifact.",
    ],
    manualFixSourceSteps: [
      {
        title: "Mark decorative shapes in Word, PowerPoint, or InDesign",
        detail: "In Word/PowerPoint, right-click decorative lines and shapes → View Alt Text → check 'Mark as decorative'. In InDesign, set Object Export Options → Tagged PDF → Apply Tag: Artifact.",
      },
      {
        title: "Use real tables instead of drawn lines",
        detail: "Avoid drawing grids with manual straight-line shapes—real tables export cleaner borders and far fewer untagged paths.",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Check for missed real words FIRST",
        detail: "In Acrobat Pro, open the Tags panel menu → Find → select 'Unmarked Content' → Find. If a highlighted item is real text people must read, tag it as a Paragraph or Heading—do not hide it!",
      },
      {
        title: "Mark decorative lines and borders as Artifacts",
        detail: "For each decorative rule, border, or shaded background box found under Unmarked Content, click 'Tag Element' → choose Background/Artifact.",
      },
      {
        title: "Batch-clean leftover borders via Preflight (carefully)",
        detail: "Only AFTER you are 100% certain zero real words are unmarked, run Print Production → Preflight → Single Fixups → 'Mark all non-structure elements as artifact'.",
      },
    ],
    automatedRebuildDetail:
      "PDFtoUA strips decorative borders, watermarks, and repeated headers/footers cleanly and automatically wraps every visual divider and table grid border as a background artifact—while ensuring every readable word sits inside a verified tag.",
    verificationChecklist: [
      "Zero real words (footnotes, sidebars, callouts, captions) are missing from the reading order.",
      "Every table border, divider line, and decorative shape is marked as an artifact.",
      "PAC 2026 and veraPDF 7.1-3 show zero 'Path object not tagged' or 'Text object not tagged' failures.",
    ],
    conversion: {
      eyebrow: "200+ untagged path errors in PAC 2026 or veraPDF?",
      heading: "Clear every untagged border and text box automatically.",
      headingAside: "1st doc free (≤5p) · packs from $24.",
      body: "Stop clicking through hundreds of tiny table borders one by one in Acrobat. Rebuild to zero failed checks in about a minute.",
      primaryLabel: "Get started",
      secondaryHref: "/free-pdf-accessibility-checker",
      secondaryLabel: "Check your PDF first",
    },
    faqs: [
      {
        q: "Is it safe to run Acrobat's 'Mark all non-structure elements as artifact' fixup?",
        a: "Only if every unmarked object is truly decorative (like table borders or background shading). If a real paragraph, footnote, or sidebar is also unmarked, running that batch fixup will hide real words from blind readers.",
      },
      {
        q: "Why did one simple Word table trigger 150 'Path object not tagged' errors?",
        a: "Each individual line segment of a table's cell borders gets exported as its own vector drawing path—if your exporter forgets to mark those lines decorative, every single cell border counts as a separate PAC 2026 / veraPDF 7.1-3 failure.",
      },
      {
        q: "Why did Adobe Acrobat say my file passed even though PAC 2026 showed 300 untagged paths?",
        a: "Adobe Acrobat's built-in checker ignores many decorative vector border violations, whereas PAC 2026 and veraPDF strictly check every single drawn line and shape on every page.",
      },
      {
        q: "What happens if I just delete an unwanted tag in Acrobat's Tags tree?",
        a: "Deleting a tag does NOT delete the text or graphic on the page—it leaves it untagged, creating a brand-new 'Object not tagged' error. Always change decorative items to Background/Artifact instead of deleting the tag.",
      },
      {
        q: "How does PDFtoUA know which graphics are meaningful charts vs. decorative lines?",
        a: "Borders, rules, repeated headers, and watermarks are artifacted automatically; charts, photos, and diagrams are cropped into Review Studio's Images tab where you can approve descriptions or toggle any image to decorative in one click.",
      },
    ],
    relatedLinks: [
      { href: "/pdf-accessibility-errors/tagged-pdf-failed", label: "Tagged PDF — Failed", note: "When the entire file lacks tags" },
      { href: "/pdf-accessibility-errors/empty-tags-and-blank-paragraphs", label: "Empty tags & blank paragraphs", note: "Cleaning leftover empty containers" },
      { href: "/guides/canva-pdf-accessibility", label: "Canva PDF accessibility guide", note: "Why Canva designs create hundreds of untagged paths" },
      { href: "/guides/indesign-to-accessible-pdf", label: "InDesign to accessible PDF", note: "Marking decorative frames as Artifacts upstream" },
    ],
  },

  "display-doc-title-and-language-missing": {
    slug: "display-doc-title-and-language-missing",
    path: "/pdf-accessibility-errors/display-doc-title-and-language-missing",
    category: "Structure & Metadata",
    errorLabel: "Title — Failed (Display Title) & Primary Language Missing",
    exactMessages: [
      "Title — Failed",
      "Primary language — Failed",
      "DisplayDocTitle entry is not set to true",
      "Document title is not showing in window title bar",
      "Missing PDF language",
      "veraPDF 7.1-10: ViewerPreferences DisplayDocTitle entry missing or false",
      "veraPDF 7.2-34: Natural language for document not specified",
    ],
    metaTitle: "Fix 'Title — Failed', DisplayDocTitle (veraPDF 7.1-10) & Language",
    metaDescription:
      "Fix PDF 'Title — Failed' (veraPDF 7.1-10 DisplayDocTitle) and 'Primary language — Failed' in Word, InDesign, Adobe Acrobat Pro, PAC 2026, and Canvas Ally.",
    keywords: [
      "title failed adobe acrobat",
      "verapdf 7.1-10 displaydoctitle",
      "primary language failed pdf accessibility",
      "display document title pdf",
      "fix missing pdf title and language",
    ],
    h1: "Title or primary language missing.",
    h1Aside: "Stop screen readers from reading raw filenames in the wrong accent.",
    bluf:
      "'Title — Failed' happens when your PDF has no readable title—or is set to show the messy filename (like `FINAL_v3_scan.pdf`) in browser tabs instead of the real title. 'Primary language — Failed' means the file never tells screen readers what language it is written in, causing words to be mispronounced.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clauses 7.1 & 7.2",
    matterhornCheckpoint: "Checkpoints 07 & 11",
    wcagCriterion: "WCAG 2.1 SC 2.4.2 (Page Titled) & SC 3.1.1 / 3.1.2 (Language)",
    flaggedBy: ["Adobe Acrobat Checker", "PAC 2026", "veraPDF (Rules 7.1-10 & 7.2-34)", "Canvas / Blackboard Ally", "PDFtoUA Audit"],
    screenReaderImpact:
      "When a blind user switches browser tabs, they hear 'agenda_03_20_25_FINAL.pdf' instead of 'March 20 City Council Agenda'. And if the language is unset on a bilingual or international user's computer, a Spanish or French voice engine may try to read English paragraphs phonetically.",
    screenReaderBefore:
      "'Tab 3: BIO201_FALL26_REV2.pdf' — followed by a French screen-reader voice mispronouncing English syllabus policies.",
    screenReaderAfter:
      "'Tab 3: Biology 201 Fall 2026 Course Syllabus' — spoken clearly in English, switching automatically for Spanish or Arabic phrases.",
    rootCauses: [
      "Microsoft Word, Google Docs, PowerPoint, and Canva leave the Document Title property blank unless you manually type one.",
      "Even when a title is entered, most PDF exporters default the window tab setting to 'Show File Name' instead of 'Show Document Title'.",
      "Scanners, Canva, and Print-to-PDF tools omit the primary document language setting altogether.",
    ],
    manualFixSourceSteps: [
      {
        title: "Add the Title in Microsoft Word before saving",
        detail: "Go to File → Info → Properties → Title and type a clear, plain title (e.g., 'FY2027 Proposed City Budget'). Confirm your document language under Review → Language.",
      },
      {
        title: "Add Title and Display setting in Adobe InDesign",
        detail: "Go to File → File Info → Basic → Document Title, and check 'Display Document Title' under the Advanced tab when exporting to PDF.",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Enter a clear human Title",
        detail: "Press Ctrl+D (Cmd+D on Mac) to open Document Properties → Description tab → fill in the Title field.",
      },
      {
        title: "Switch window display from File Name to Document Title",
        detail: "Click the Initial View tab → under Window Options → change Show from 'File Name' to 'Document Title'.",
      },
      {
        title: "Set the Primary Language",
        detail: "Click the Advanced tab → under Reading Options → select the document's language (for example, English) → click OK and save.",
      },
    ],
    automatedRebuildDetail:
      "PDFtoUA automatically writes a clean human title (replacing ugly filenames or template names), turns on Document Title display, sets the primary language plus inline foreign-script languages, and lets you customize both anytime in Review Studio's Details tab.",
    verificationChecklist: [
      "Browser tab displays a clean human title instead of a `.pdf` filename.",
      "Document Properties → Advanced → Language matches the primary language of the text.",
      "Both Title and Primary Language turn green in Acrobat, PAC 2026, veraPDF, and Canvas Ally.",
    ],
    conversion: {
      eyebrow: "More than just Title & Language failing?",
      heading: "Fix metadata plus every tag, table, and image together.",
      headingAside: "1st doc free (≤5p) · packs from $24.",
      body: "If your PDF only needs a Title and Language in Acrobat, fix it there in 30 seconds. If it also fails tags, tables, scans, or headings, rebuild the whole file in PDFtoUA.",
      primaryLabel: "Get started",
      secondaryHref: "/free-pdf-accessibility-checker",
      secondaryLabel: "Check what else is failing",
    },
    faqs: [
      {
        q: "Why did 'Title — Failed' stay red in Acrobat even after I typed a Title?",
        a: "Because the 'Initial View → Show' dropdown was still set to File Name! Change Show to 'Document Title' (or right-click Title → Fix inside Acrobat's Accessibility Checker) and save.",
      },
      {
        q: "What makes a good accessible PDF Document Title?",
        a: "A short, clear phrase naming the organization and topic—like 'Austin ISD 2026–2027 Academic Calendar'—never 'Untitled', 'Microsoft Word - Doc1', or a filename full of underscores.",
      },
      {
        q: "How do I mark a Spanish or French quote inside an English PDF?",
        a: "In Adobe Acrobat Pro, right-click that paragraph or phrase in the Tags panel → Properties → Tag tab → pick the phrase's Language. PDFtoUA automatically detects and tags non-Latin foreign passages (Arabic, Hebrew, Chinese, Cyrillic, Greek, Devanagari, Thai).",
      },
      {
        q: "Can Canvas Ally's Quick Fix repair missing Title and Language?",
        a: "Yes—Title and Language are two of the simplest fixes Ally handles inline. Just check whether untagged structure, table headers, or contrast are still pulling the score down.",
      },
      {
        q: "Can I edit the screen-reader title PDFtoUA chooses before downloading?",
        a: "Yes. Open the Details tab in Review Studio, type any title or change the language, and click Rebuild for free.",
      },
    ],
    relatedLinks: [
      { href: "/pdf-accessibility-errors/pdf-ua-identifier-missing", label: "PDF/UA identifier missing", note: "The compliance label check in PAC 2026" },
      { href: "/pdf-accessibility-errors/multiple-h1-or-missing-h1-heading", label: "Missing H1 heading", note: "Aligning page-1 heading with your Title" },
      { href: "/guides/microsoft-word-to-accessible-pdf", label: "Word to accessible PDF guide", note: "Setting Title & Language before export" },
      { href: "/guides/ada-title-ii-april-2027-checklist", label: "ADA Title II 2027/2028 checklist", note: "Document metadata & language rules" },
    ],
  },

  "empty-tags-and-blank-paragraphs": {
    slug: "empty-tags-and-blank-paragraphs",
    path: "/pdf-accessibility-errors/empty-tags-and-blank-paragraphs",
    category: "Structure & Metadata",
    errorLabel: "Empty tags / Blank paragraphs (Empty <P> or <Span>)",
    exactMessages: [
      "Empty tag",
      "Possibly inappropriate use of a P structure element",
      "Blank paragraph tag in structure tree",
      "Empty heading tag",
      "veraPDF 7.1-3: Empty structure element or untagged whitespace",
    ],
    metaTitle: "Fix Empty Tags & Blank Paragraph Errors in PDFs (PAC 2026 & Word)",
    metaDescription:
      "Stop pressing Enter twice to add spacing! Learn why empty <P>, <Span>, and <H2> tags cause screen-reader speed bumps and how to clean them in Word and Acrobat.",
    keywords: [
      "empty tags pdf accessibility",
      "empty p tag pac 2026",
      "blank paragraph pdf screen reader",
      "delete empty tags adobe acrobat",
    ],
    h1: "Empty tags and blank paragraphs.",
    h1Aside: "Why pressing Enter for spacing creates screen-reader speed bumps.",
    bluf:
      "Empty tags happen when authors press Enter repeatedly in Word or InDesign to push text down a page, leaving invisible blank paragraphs or empty headings inside the accessibility tree. Screen readers pause and announce 'blank' over and over—and empty headings trigger immediate PDF/UA failures.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clauses 7.1 & 7.4",
    matterhornCheckpoint: "Checkpoints 01 & 14",
    wcagCriterion: "WCAG 2.1 SC 1.3.1 (Info & Relationships)",
    flaggedBy: ["PAC 2026", "veraPDF (Rule 7.1-3)", "PDFtoUA Audit", "Screen Readers (NVDA / JAWS)"],
    screenReaderImpact:
      "Instead of flowing smoothly from one paragraph to the next, a blind listener hears 'blank… blank… blank… Heading level 2: blank…' every time an author used empty carriage returns for layout spacing.",
    screenReaderBefore:
      "'Section 2: Eligibility. Blank. Blank. Blank. Heading level 2: [silence]. Applicants must reside within district boundaries.'",
    screenReaderAfter:
      "'Section 2: Eligibility. Applicants must reside within district boundaries.' (clean visual spacing preserved without any empty tags).",
    rootCauses: [
      "Pressing Enter two or three times in Microsoft Word or Google Docs to create visual white space instead of using Paragraph Spacing.",
      "Pressing Enter after a Heading style and leaving the empty blank line formatted as Heading 2.",
      "Stray empty text frames left on a page in Adobe InDesign or PowerPoint.",
    ],
    manualFixSourceSteps: [
      {
        title: "Turn on Show/Hide Formatting Marks (¶) in Word",
        detail: "Click the ¶ button on the Home tab to reveal every empty Enter mark. Delete extra blank lines and instead use Layout → Spacing After (e.g., 10–12 pt) or Insert → Page Break to push content to the next page.",
      },
      {
        title: "Delete empty text boxes in InDesign & PowerPoint",
        detail: "Remove unused empty text frames before exporting so they never generate empty container tags.",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Open the Tags sidebar in Acrobat Pro",
        detail: "Expand the tag tree and look for `<P>`, `<Span>`, or `<H1>`–`<H6>` tags that have no little expand arrow beside them (meaning nothing sits inside).",
      },
      {
        title: "Delete truly empty tags—or artifact visible whitespace",
        detail: "Right-click a tag with no expand arrow and select Delete Tag. If it contains a stray space character inside a content box, mark that stray space as an Artifact first before deleting the empty tag.",
      },
    ],
    automatedRebuildDetail:
      "PDFtoUA automatically strips empty headings, blank spacer paragraphs, and stray whitespace containers during document normalization—using clean typographic margins for spacing so zero empty tags ever appear.",
    verificationChecklist: [
      "Zero empty `<H1>`–`<H6>` heading tags exist in the Tags panel.",
      "Page transitions use real page breaks and paragraph spacing instead of stacked blank lines.",
      "Reading through the document in NVDA or Review Studio's Read-aloud tab produces zero 'blank' interruptions.",
    ],
    conversion: {
      eyebrow: "Dozens of blank tags in a long Word export?",
      heading: "Strip every empty tag and rebuild clean typography.",
      headingAside: "1st doc free (≤5p) · packs from $24.",
      body: "Clean visual spacing with zero blank screen-reader speed bumps—plus a responsive WCAG 2.1 AA web page.",
      primaryLabel: "Get started",
      secondaryHref: "/guides/microsoft-word-to-accessible-pdf",
      secondaryLabel: "Word accessibility checklist",
    },
    faqs: [
      {
        q: "How should I move a heading to the top of the next page in Word without creating empty tags?",
        a: "Press Ctrl+Enter (Cmd+Return on Mac) to insert a real Page Break—or turn on 'Page break before' in Paragraph → Line and Page Breaks—instead of pressing Enter ten times.",
      },
      {
        q: "Are empty headings worse than empty paragraphs?",
        a: "Yes. An empty heading (like an empty `<H2>`) directly fails strict PDF/UA rules in PAC 2026 and creates a broken entry in screen-reader heading navigation lists.",
      },
      {
        q: "Why does deleting an empty tag in Acrobat sometimes fail or create another error?",
        a: "If the tag actually wraps an invisible space character or blank line box, deleting the tag leaves that space untagged on the page. Always check whether there is a child container inside and mark stray spaces as Background/Artifact first.",
      },
      {
        q: "Does Google Docs create empty paragraph tags when I press Enter twice?",
        a: "Yes—pressing Enter multiple times in Google Docs exports empty paragraphs just like Word. Use Format → Line & paragraph spacing → Add space after paragraph instead.",
      },
      {
        q: "Does PDFtoUA preserve clean visual spacing after removing empty spacer lines?",
        a: "Yes. PDFtoUA rebuilds clean visual margins and section spacing automatically without inserting empty tags into the accessibility tree.",
      },
    ],
    relatedLinks: [
      { href: "/pdf-accessibility-errors/heading-nesting-skipped-level", label: "Skipped heading levels", note: "Other common Word heading errors" },
      { href: "/pdf-accessibility-errors/path-or-text-object-not-tagged", label: "Path or text object not tagged", note: "Avoiding untagged spaces when deleting tags" },
      { href: "/guides/microsoft-word-to-accessible-pdf", label: "Microsoft Word to accessible PDF", note: "Proper spacing & styles in Word" },
      { href: "/guides/google-docs-to-accessible-pdf", label: "Google Docs to accessible PDF", note: "Clean exports from Google Docs" },
    ],
  },

  "role-map-invalid-or-unmapped-tag": {
    slug: "role-map-invalid-or-unmapped-tag",
    path: "/pdf-accessibility-errors/role-map-invalid-or-unmapped-tag",
    category: "Structure & Metadata",
    errorLabel: "Custom tag not mapped in Role Map (Invalid structure type)",
    exactMessages: [
      "Non-standard structure type not mapped to a standard type",
      "Circular mapping exists in RoleMap",
      "RoleMap maps a standard structure type to another",
      "Unknown structure element",
      "veraPDF 7.1-4 / 7.1-5: Non-standard structure type or circular RoleMap",
    ],
    metaTitle: "Fix Role Map & Non-Standard Structure Tag Errors in PAC 2026",
    metaDescription:
      "How to fix PAC 2026 and veraPDF 7.1-4 Role Map errors caused by custom Adobe InDesign or Word style names (like <Body_Text> or <Subhead>) screen readers ignore.",
    keywords: [
      "role map error pac 2026",
      "verapdf 7.1-4 rolemap",
      "non standard structure type pdf/ua",
      "circular mapping rolemap pdf",
      "fix custom tags indesign acrobat",
    ],
    h1: "Custom tag not mapped in Role Map.",
    h1Aside: "Why InDesign and Word style names confuse screen readers.",
    bluf:
      "Screen readers only understand standard PDF building blocks (Heading 1–6, Paragraph, List, Table, Figure). When InDesign or Word exports custom style names—like `<Callout_Box>` or `<My_Header>`—without translating them to standard tags in the file's Role Map dictionary, PAC 2026 and veraPDF fail the file.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clause 7.1 (Structure Types)",
    matterhornCheckpoint: "Checkpoint 01 (01-005 & 01-006)",
    wcagCriterion: "WCAG 2.1 SC 1.3.1 (Info & Relationships)",
    flaggedBy: ["PAC 2026", "veraPDF (Rules 7.1-4 & 7.1-5)", "PDFtoUA Audit", "CommonLook Validator"],
    screenReaderImpact:
      "If a custom tag like `<Newsletter_Title>` is not mapped to `<H1>`, screen readers fall back to treating it as plain body text—or skip its semantic role altogether—breaking heading and section navigation.",
    screenReaderBefore:
      "InDesign exports custom style `<Sidebar_Head>` unmapped: NVDA reads it as plain text instead of announcing a heading, and PAC 2026 flags an invalid structure type.",
    screenReaderAfter:
      "Every style maps cleanly to standard `<H1>`–`<H6>`, `<P>`, `<L>`, `<Table>`, or `<Figure>` tags that every screen reader understands immediately.",
    rootCauses: [
      "Adobe InDesign Paragraph Styles left set to 'Automatic' export tagging with custom style names instead of mapped H1, H2, or P tags.",
      "Older Microsoft Word templates containing custom XML styles or circular mappings (e.g., mapping `Heading1` to `H1` and `H1` to `P`).",
      "Third-party report generators inventing custom tag labels like `<RowHeader>` or `<Subtitle>` without a valid Role Map entry.",
    ],
    manualFixSourceSteps: [
      {
        title: "Map every Paragraph Style explicitly in Adobe InDesign",
        detail: "Open Paragraph Styles → double-click each style → Export Tagging → under PDF Tag, explicitly pick H1, H2, H3, or P instead of leaving it on Automatic.",
      },
      {
        title: "Use Word's built-in Heading 1–6 and Normal styles",
        detail: "Avoid building fake headings out of custom named styles—modify the font/color of Word's built-in Heading 1, Heading 2, and Normal styles so they always export to standard tags.",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Open Edit Role Map in Acrobat Pro",
        detail: "Open the Tags panel → click the Options menu (three dots) → choose Edit Role Map.",
      },
      {
        title: "Map custom names to standard PDF tags",
        detail: "Expand Document Roles. Find any custom tag (like `Subhead_Blue`) and make sure its value is a valid standard tag (`H2`, `P`, `Span`, `Caption`). Delete any rule that remaps a standard tag like `H1` onto something else.",
      },
      {
        title: "Or rename the tag directly in the Tags tree",
        detail: "For isolated custom tags, right-click the tag → Properties → change Type to a standard tag (Paragraph, Heading Level 2, etc.) and save.",
      },
    ],
    automatedRebuildDetail:
      "PDFtoUA never carries over messy custom InDesign or Word style names—it compiles every document exclusively from pure, standard ISO 14289-1 structure tags so Role Map errors are impossible.",
    verificationChecklist: [
      "Every custom style in InDesign exports directly as H1–H6, P, or Artifact.",
      "Acrobat's Role Map contains zero circular mappings and zero remapped standard tags.",
      "PAC 2026 Logical Structure → Role Mapping turns green.",
    ],
    conversion: {
      eyebrow: "Tangled InDesign Role Map errors?",
      heading: "Rebuild with 100% standard ISO 14289-1 tags.",
      headingAside: "1st doc free (≤5p) · packs from $24.",
      body: "Eliminate unmapped style names, broken Role Maps, and untagged frames in one automated pass.",
      primaryLabel: "Get started",
      secondaryHref: "/guides/indesign-to-accessible-pdf",
      secondaryLabel: "InDesign accessibility guide",
    },
    faqs: [
      {
        q: "What is a 'circular mapping' Role Map error in PAC 2026?",
        a: "It happens when a custom tag maps to itself (for example, `Body → Body`) or creates a loop (`A → B → A`). Screen readers get stuck trying to figure out what standard element the tag represents.",
      },
      {
        q: "Why does PAC 2026 fail when a Role Map remaps `<H1>` to `<P>`?",
        a: "ISO 14289-1 forbids remapping standard PDF tags (`H1`, `P`, `Table`, `Figure`) to different roles—standard tags must always keep their official meaning.",
      },
      {
        q: "Why does Adobe InDesign cause so many Role Map warnings?",
        a: "By default, InDesign names exported PDF tags after your Paragraph Style names (like `Chapter_Intro`). If two styles share tricky names or aren't cleanly mapped to `H1`/`H2`/`P`, PAC 2026 flags them.",
      },
      {
        q: "Can I fix Role Map errors without Adobe InDesign?",
        a: "Yes—either edit the Role Map inside Adobe Acrobat Pro's Tags options menu, or run the PDF through PDFtoUA to rebuild cleanly using pure standard tags.",
      },
      {
        q: "Do custom Role Map errors break screen readers on phones and browsers too?",
        a: "Yes. Browser PDF viewers and mobile assistive tools rely heavily on standard tag names—non-standard unmapped names frequently collapse into flat unstyled text.",
      },
    ],
    relatedLinks: [
      { href: "/guides/indesign-to-accessible-pdf", label: "InDesign to accessible PDF guide", note: "Setting Export Tagging cleanly" },
      { href: "/pdf-accessibility-errors/tagged-pdf-failed", label: "Tagged PDF — Failed", note: "Core structure tree requirements" },
      { href: "/pdf-accessibility-errors/heading-nesting-skipped-level", label: "Heading nesting failed", note: "Mapping headings cleanly in order" },
      { href: "/free-pdf-accessibility-checker", label: "ISO 14289-1 PDF Checker", note: "Catch Role Map bugs upfront" },
    ],
  },

  "bookmarks-missing-long-document": {
    slug: "bookmarks-missing-long-document",
    path: "/pdf-accessibility-errors/bookmarks-missing-long-document",
    category: "Structure & Metadata",
    errorLabel: "Bookmarks — Failed (Missing navigation outline)",
    exactMessages: [
      "Bookmarks — Failed",
      "Document has more than 20 pages and no bookmarks",
      "Long PDF missing bookmarks",
      "No bookmarks to find your way",
    ],
    metaTitle: "Fix 'Bookmarks — Failed' Error on Long PDFs (Acrobat & Word)",
    metaDescription:
      "How to add accessible PDF bookmarks from headings in Microsoft Word, Google Docs, and Adobe Acrobat Pro to fix 'Bookmarks — Failed' on long reports and agendas.",
    keywords: [
      "bookmarks failed adobe acrobat",
      "add bookmarks to pdf for accessibility",
      "wcag pdf bookmarks 21 pages",
      "create bookmarks from structure acrobat",
    ],
    h1: "Bookmarks — Failed (missing document outline).",
    h1Aside: "Give readers a clickable table of contents on long PDFs.",
    bluf:
      "'Bookmarks — Failed' triggers on long PDFs (Adobe Acrobat flags files over 20 pages; PDFtoUA flags 10+ pages) that lack a clickable Bookmarks sidebar. Without bookmarks, keyboard and screen-reader users have to scroll page by page through an 80-page council packet or handbook to find one section.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "W3C PDF Technique PDF2 (Navigation Outlines)",
    matterhornCheckpoint: "Supports WCAG 2.4.1 & 2.4.5",
    wcagCriterion: "WCAG 2.1 SC 2.4.1 (Bypass Blocks) & SC 2.4.5 (Multiple Ways)",
    flaggedBy: ["Adobe Acrobat Checker", "PDFtoUA Audit", "Section 508 Checklists"],
    screenReaderImpact:
      "Opening a 60-page annual budget or student handbook without bookmarks forces screen-reader and keyboard-only users to tab or read linearly from page 1 instead of jumping directly to 'Attendance Policy' or 'Public Works Budget'.",
    screenReaderBefore:
      "Bookmarks panel is completely blank on a 77-page K-12 Student Handbook; a parent looking for Bus Rules has to scroll through dozens of pages.",
    screenReaderAfter:
      "Expandable clickable Bookmarks sidebar lists every major section and subsection matching the document's headings (H1 → H2 → H3).",
    rootCauses: [
      "Exporting from Microsoft Word without checking 'Create bookmarks using: Headings' in Save As Options.",
      "Merging multiple individual PDFs (like a municipal board packet) without building a unified bookmark tree.",
      "Untagged or scanned PDFs that have no headings for Word or Acrobat to turn into bookmarks.",
    ],
    manualFixSourceSteps: [
      {
        title: "Enable automatic bookmarks in Microsoft Word (Windows)",
        detail: "Style every section title with Heading 1, 2, and 3, then go to File → Save As → PDF → Options → check 'Create bookmarks using: Headings'.",
      },
      {
        title: "Enable bookmarks in Adobe InDesign",
        detail: "Create a Table of Contents (Layout → Table of Contents) with 'Create PDF Bookmarks' checked, and ensure 'Bookmarks' is enabled in the Export PDF dialog.",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Open the Bookmarks panel in Acrobat Pro",
        detail: "Click the ribbon-shaped Bookmarks icon in the left navigation bar.",
      },
      {
        title: "Generate Bookmarks from Structure",
        detail: "Click the Options menu (three dots) in the Bookmarks panel → choose 'New Bookmarks from Structure…'.",
      },
      {
        title: "Select your heading levels (H1, H2, H3)",
        detail: "Hold Ctrl (Cmd on Mac) to select H1, H2, and H3 in the popup list, click OK, confirm the hierarchy nests cleanly, and save.",
      },
    ],
    automatedRebuildDetail:
      "PDFtoUA automatically generates clickable nested PDF bookmarks from every heading—and includes a Skip-to-Main-Content link and clean section hierarchy in the companion WCAG 2.1 AA HTML page.",
    verificationChecklist: [
      "Opening the PDF's Bookmarks sidebar shows every major section in logical order.",
      "Clicking each bookmark jumps cleanly to the exact matching heading.",
      "Adobe Acrobat Accessibility Check shows green on Document → Bookmarks.",
    ],
    conversion: {
      eyebrow: "Long handbooks, budgets, or board packets?",
      heading: "Automatic headings, bookmarks, and web navigation.",
      headingAside: "1st doc free (≤5p) · packs from $24.",
      body: "Turn 20- to 150-page reports and council packets into fully bookmarked PDF/UA-1 files and mobile-friendly HTML web pages.",
      primaryLabel: "Get started",
      secondaryHref: "/guides/municipal-board-agendas",
      secondaryLabel: "Board packet workflow guide",
    },
    faqs: [
      {
        q: "At what page count do PDFs need bookmarks for accessibility?",
        a: "Adobe Acrobat's Accessibility Checker automatically fails documents with 21 or more pages that lack bookmarks, while Section 508 guidance and PDFtoUA recommend bookmarks starting at 10+ pages (or any multi-section document).",
      },
      {
        q: "Why was 'New Bookmarks from Structure' grayed out in Adobe Acrobat?",
        a: "Because the PDF has no structure tags or no tagged headings (`<H1>`–`<H3>`) yet! You must tag headings first before Acrobat can build bookmarks from structure.",
      },
      {
        q: "Does Google Docs automatically export PDF bookmarks?",
        a: "Yes, when you use Google Docs' built-in Heading 1–3 styles and choose File → Download → PDF Document (not Print → Save as PDF), Google Docs includes an outline—though you should still verify heading nesting and table tags.",
      },
      {
        q: "Are bookmarks the same thing as a printed Table of Contents page?",
        a: "No. A printed Table of Contents sits on page 2 inside the document, whereas PDF Bookmarks stay pinned in the viewer's left sidebar so readers can jump to any chapter from anywhere in the PDF.",
      },
      {
        q: "Do bookmarks also help sighted readers on phones and laptops?",
        a: "Yes—bookmarks let anyone jump straight to a specific budget department, syllabus week, or handbook rule without scrolling through 80 pages.",
      },
    ],
    relatedLinks: [
      { href: "/pdf-accessibility-errors/heading-nesting-skipped-level", label: "Skipped heading levels", note: "Clean headings make clean bookmarks" },
      { href: "/guides/municipal-board-agendas", label: "City council & school board agendas", note: "Navigating 20–100+ page packets" },
      { href: "/guides/k12-school-district-pdfs", label: "K-12 school district handbooks", note: "Making 70-page parent handbooks navigable" },
      { href: "/guides/microsoft-word-to-accessible-pdf", label: "Word to accessible PDF guide", note: "Exporting Word headings as bookmarks" },
    ],
  },

  "security-settings-block-screen-readers": {
    slug: "security-settings-block-screen-readers",
    path: "/pdf-accessibility-errors/security-settings-block-screen-readers",
    category: "Structure & Metadata",
    errorLabel: "Accessibility permission flag — Failed (Security blocks screen readers)",
    exactMessages: [
      "Accessibility permission flag — Failed",
      "Content copying for accessibility: Not Allowed",
      "PDF is password protected or encrypted against assistive technology",
      "Permissions prevent screen reader access",
      "veraPDF 7.16-1: Encrypted document P entry bit 10 must be set",
    ],
    metaTitle: "Fix 'Accessibility Permission Flag — Failed' & PDF Security Blocks",
    metaDescription:
      "How to fix PDF security settings that block screen readers ('Accessibility permission flag — Failed') without losing editing restrictions—plus password-locked PDF rules.",
    keywords: [
      "accessibility permission flag failed",
      "content copying for accessibility not allowed",
      "pdf security settings screen reader",
      "unlock pdf for accessibility acrobat",
    ],
    h1: "Security settings block screen readers.",
    h1Aside: "Unlocking assistive-tech access cleanly.",
    bluf:
      "'Accessibility permission flag — Failed' means the PDF's security settings forbid assistive technology from reading the text out loud—usually because someone turned on 'Prevent copying' without keeping 'Enable text access for screen reader devices' checked.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clause 7.16 (Security)",
    matterhornCheckpoint: "Checkpoint 26",
    wcagCriterion: "WCAG 2.1 Conformance Requirement (Accessibility Supported)",
    flaggedBy: ["Adobe Acrobat Checker", "PAC 2026", "veraPDF (Rule 7.16-1)", "Canvas / Blackboard Ally", "PDFtoUA Audit"],
    screenReaderImpact:
      "Even if a locked PDF has perfect headings and alt text, turning off the accessibility permission flag tells compliant screen readers (like JAWS and NVDA) they are legally prohibited from reading the text—leaving blind users completely locked out.",
    screenReaderBefore:
      "A student opens a professor's locked exam study guide and NVDA announces nothing—or refuses to copy text into Braille display software.",
    screenReaderAfter:
      "Assistive technologies read every word, heading, and table aloud cleanly while standard document integrity stays intact.",
    rootCauses: [
      "Someone applied 'Restrict Editing / Copying' password security in Acrobat or Word without enabling the 'Enable text access for screen reader devices for the visually impaired' checkbox.",
      "Older PDF encryption standards (40-bit RC4) that did not support separate accessibility permissions.",
      "A PDF locked with an Open Password (which blocks automated checks and screen readers until unlocked).",
    ],
    manualFixSourceSteps: [
      {
        title: "Avoid applying copy-lock restrictions to public documents",
        detail: "For public-facing government, school, and library PDFs, remove copy/security restrictions completely before publishing—public records do not need DRM locks.",
      },
      {
        title: "Keep accessibility enabled if using Acrobat password permissions",
        detail: "In Adobe Acrobat Pro → Protect a PDF → Protect with Password → More Options → Security Properties, ALWAYS leave 'Enable text access for screen reader devices for the visually impaired' checked.",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Open Document Properties → Security tab",
        detail: "Press Ctrl+D (Cmd+D on Mac), click the Security tab, and look at 'Content Copying for Accessibility'.",
      },
      {
        title: "Update Security Method or Settings",
        detail: "If you know the Permissions Password, click Change Settings, either set Security Method to 'No Security' or check 'Enable text access for screen reader devices for the visually impaired', click OK, and save.",
      },
      {
        title: "What if the PDF needs an Open Password?",
        detail: "Remove the Open Password locally first using the document's password before uploading to an LMS or accessibility tool.",
      },
    ],
    automatedRebuildDetail:
      "PDFtoUA's on-device pre-check detects password-locked PDFs immediately (blocking them at $0 so you never pay for an unreadable file) and asks for an explicit authorization confirmation on owner-restricted PDFs before rebuilding an unrestricted, zero-error PDF/UA-1.",
    verificationChecklist: [
      "Document Properties → Security shows 'Content Copying for Accessibility: Allowed'.",
      "No Open Password blocks assistive technology or LMS users.",
      "Adobe Acrobat Accessibility Check shows green on Permission Flag.",
    ],
    conversion: {
      eyebrow: "Authorized to fix a restricted legacy PDF?",
      heading: "Check permissions upfront before spending a cent.",
      headingAside: "Instant device pre-check.",
      body: "PDFtoUA flags open-password locks at $0 and confirms authorization on owner-restricted files before rebuilding clean PDF/UA-1 and HTML.",
      primaryLabel: "Get started",
      secondaryHref: "/free-pdf-accessibility-checker",
      secondaryLabel: "See what the pre-check catches",
    },
    faqs: [
      {
        q: "Can I prevent people from editing a PDF while still allowing screen readers?",
        a: "Yes. Under Adobe Acrobat Pro's Password Security settings (using 128-bit or 256-bit AES encryption), you can restrict editing while keeping 'Enable text access for screen reader devices for the visually impaired' checked.",
      },
      {
        q: "Why does PDFtoUA block PDFs that require a password to open?",
        a: "We cannot—and will not try to—crack an encrypted file's Open Password. Our local pre-check spots open-password files immediately at $0 and instructs you to remove the password locally first.",
      },
      {
        q: "Why does PDFtoUA show a checkbox on owner-restricted PDFs?",
        a: "If a PDF opens without a password but carries an owner copy-restriction flag, we ask you to confirm you are legally authorized by your organization to remediate the file before uploading.",
      },
      {
        q: "Does Canvas Ally fail encrypted or locked PDFs?",
        a: "Yes. Locked or password-protected PDFs receive a red warning in Canvas and Blackboard Ally because Ally cannot generate alternative formats or verify structure.",
      },
      {
        q: "Should public government or university PDFs ever have copy restrictions enabled?",
        a: "No. Public policies, syllabi, agendas, and handbooks should never carry copy locks—they hurt assistive technology, translation tools, and note-taking apps without meaningfully stopping screenshots.",
      },
    ],
    relatedLinks: [
      { href: "/free-pdf-accessibility-checker", label: "ISO 14289-1 PDF Checker", note: "Instant local permission screening" },
      { href: "/pdf-accessibility-errors/tagged-pdf-failed", label: "Tagged PDF — Failed", note: "Tagging unlocked files cleanly" },
      { href: "/guides/ada-title-ii-april-2027-checklist", label: "ADA Title II 2027 checklist", note: "Public-entity accessibility requirements" },
      { href: "/trust", label: "Privacy & 14-day auto-deletion", note: "How PDFtoUA handles public files safely" },
    ],
  },
};
