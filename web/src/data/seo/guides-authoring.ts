import { SEO_LAST_UPDATED, type GuidePageSpec } from "./types";

export const AUTHORING_GUIDES: Record<string, GuidePageSpec> = {
  "microsoft-word-to-accessible-pdf": {
    slug: "microsoft-word-to-accessible-pdf",
    path: "/guides/microsoft-word-to-accessible-pdf",
    category: "Authoring Tools & Formats",
    readingTime: "7 min read",
    standards: ["WCAG 2.1 AA", "PDF/UA-1 (ISO 14289-1)", "Microsoft 365"],
    title: "How to Convert Microsoft Word to an Accessible PDF (Without Breaking Tags)",
    metaTitle: "Microsoft Word to Accessible PDF: Exact 2026 Export Guide",
    metaDescription:
      "Step-by-step guide to exporting ADA-compliant, screen-reader-ready PDFs from Microsoft Word on Windows and Mac—plus the 4 strict PDF/UA checks Word still misses.",
    keywords: [
      "microsoft word to accessible pdf",
      "how to save word document as accessible pdf",
      "word export tagged pdf mac windows",
      "word pdf accessibility checker fails pac 2026",
    ],
    eyebrow: "Authoring tools · Microsoft Word",
    h1: "Microsoft Word to accessible PDF.",
    h1Aside: "The only office tool that passed our 100-PDF test—when exported right.",
    intro:
      "In our 2026 audit of 100 real public-domain PDFs, Microsoft Word produced the single document that passed every strict ISO 14289-1 check with zero errors (Virginia Beach City Public Schools' 16-page student handbook, 67,160 checks passed). Yet 12 of the other 13 Word PDFs (92.3%) still failed—almost always because of one wrong export button, missing table headers, or skipped headings. Here is the exact checklist that gets Word exports clean on Windows and Mac.",
    updatedAt: SEO_LAST_UPDATED,
    takeaways: [
      "Never use File → Print → Microsoft Print to PDF or macOS Save as PDF from the Print dialog—printing strips every heading, link, table header, and image description.",
      "Across 13 real Word PDFs in our 2026 public study, 76.9% were tagged (median 122 failed checks), outperforming Google Docs (1,004 median failures) and InDesign (513 median failures).",
      "Even a spotless Word file exported with Save As → PDF still lacks the XMP PDF/UA compliance label that PAC 2026 checks—and often drops column/row Scope on complex tables.",
      "If you only have an exported Word PDF and lost the .docx source—or your Word export still fails PAC 2026—PDFtoUA rebuilds it to zero failed checks in about a minute.",
    ],
    sections: [
      {
        id: "word-study-data",
        heading: "What actually breaks in real-world Microsoft Word PDFs",
        summary:
          "Word's built-in Accessibility Checker catches missing alt text and basic reading issues, yet 92.3% of real Word PDFs in our 2026 study still failed strict ISO 14289-1 checks after export.",
        table: {
          caption: "Real Microsoft Word performance vs. other tools in our 2026 audit of 100 public PDFs",
          headers: ["Authoring tool", "Docs audited", "Tagged rate", "Median failed checks", "Avg accessibility score"],
          rows: [
            ["Microsoft Word", "13", "76.9%", "122", "63.1 / 100"],
            ["Adobe InDesign / Illustrator", "34", "70.6%", "513", "60.2 / 100"],
            ["Google Docs / Chrome Print", "7", "71.4%", "1,004", "53.0 / 100"],
            ["Microsoft PowerPoint", "6", "33.3%", "3,029", "33.5 / 100"],
          ],
        },
        paragraphs: [
          "The most common surprises in real Word PDFs—such as California Secretary of State Form LLC-12 (340 failed checks) and Wake County's Spanish school absence form (549 failed checks)—stem from four predictable habits: using bold enlarged text instead of true Heading styles, using borderless tables to arrange letterhead, forgetting the File → Info Title field, and printing to PDF instead of saving as PDF.",
        ],
      },
      {
        id: "word-before-export",
        heading: "6 things to fix inside Word before you export",
        summary:
          "Spend five minutes fixing structure inside Word so every future revision stays clean instead of repairing tags in Adobe Acrobat every month.",
        steps: [
          {
            title: "1. Apply real Heading 1, Heading 2, and Heading 3 styles in order",
            detail: "Start with one Heading 1 for the document title (not Word's 'Title' style, which exports as a plain paragraph in many versions). Never jump straight from Heading 1 to Heading 3 just to get smaller text—modify Heading 2's font size instead.",
          },
          {
            title: "2. Fill in the hidden Document Title",
            detail: "Go to File → Info → Properties → Title (on Mac: File → Properties → Summary → Title) and type a clear human title like '2026–2027 Middle School Student Handbook'. Otherwise screen readers announce the raw filename.",
          },
          {
            title: "3. Set Repeat Header Row on every real data table",
            detail: "Click the top row of each table → Table Design → check Header Row. Then right-click the top row → Table Properties → Row → check 'Repeat as header row at the top of each page' and uncheck 'Allow row to break across pages'. Never use invisible tables just to line up two columns.",
          },
          {
            title: "4. Add concise alt text (and mark decorations decorative)",
            detail: "Right-click every photo, logo, or chart → View Alt Text. Write 1–2 direct sentences stating the takeaway—replace any filename like 'IMG_4021.jpg'. Check 'Mark as decorative' on horizontal divider lines and visual accents.",
          },
          {
            title: "5. Use real Word bullet lists, meaningful links, and high contrast",
            detail: "Use the built-in Bullet and Numbering buttons instead of typing hyphens manually. Link clear action phrases ('Apply for Resident Parking') instead of pasting raw URLs or 'click here'. Keep body text contrast at 4.5:1 or higher.",
          },
          {
            title: "6. Run Review → Check Accessibility before saving",
            detail: "Fix every Error and Warning in Word's Accessibility Assistant pane—especially missing alt text, merged table cells, and hard-to-read contrast.",
          },
        ],
      },
      {
        id: "word-windows-vs-mac",
        heading: "Exact export settings: Windows vs. Mac",
        summary:
          "The single biggest reason Word PDFs end up completely untagged is clicking Print instead of Save As — and Mac Word hides a critical radio button inside Save As.",
        table: {
          caption: "Correct vs. broken PDF export paths in Microsoft Word",
          headers: ["Platform", "Correct accessible export", "Broken path (NEVER use)"],
          rows: [
            [
              "Word for Windows",
              "File → Save As → PDF → Options → check 'Document structure tags for accessibility', 'Document properties', and 'Create bookmarks using Headings'",
              "File → Print → Microsoft Print to PDF (wipes all tags, links, and alt text)",
            ],
            [
              "Word for Mac",
              "File → Save As → File Format: PDF → select 'Best for electronic distribution and accessibility' (uses Microsoft's cloud tagging service)",
              "File → Print → Save as PDF OR 'Best for printing' (produces untagged PDF)",
            ],
            [
              "Word for the Web",
              "File → Export → Download as PDF (preserves basic tags when headings and alt text are properly set)",
              "Browser Print (Ctrl+P / Cmd+P → Save as PDF)",
            ],
          ],
        },
        callout: {
          tone: "warn",
          title: "Watch out on Word for Mac",
          body: "Selecting 'Best for printing' in Mac Word's Save As dialog strips accessibility tags just like File → Print does. Always choose 'Best for electronic distribution and accessibility' and confirm your file actually has tags afterward.",
        },
      },
      {
        id: "what-word-still-misses",
        heading: "4 strict PDF/UA-1 rules Word still misses after export",
        summary:
          "Even after a clean Save As → PDF export, strict validators like PAC 2026 often flag four technical gaps that Word doesn't write automatically.",
        bullets: [
          "Missing PDF/UA compliance label: Word exports a standard tagged PDF without writing the ISO 14289-1 XMP identifier (`pdfuaid:part=1`), which PAC 2026 flags immediately.",
          "Display Document Title setting: Older Word versions leave the window title set to the filename until updated in Acrobat Document Properties.",
          "Complex table Scope and multi-row headers: Tables with both top column headers and left-hand row labels—or merged sub-headers—frequently drop Scope attributes on export.",
          "Decorative borders and footnotes: Shaded callout boxes, shape borders, and Word Text Boxes frequently export as untagged path objects or appear out of reading order.",
        ],
      },
    ],
    howToTitle: "How to finish a Word PDF to zero ISO 14289-1 errors",
    howToSteps: [
      {
        title: "Clean up styles, alt text, and tables inside Word",
        detail: "Apply Headings 1–3, set Document Title, mark table Header Rows, and run Review → Check Accessibility.",
      },
      {
        title: "Export via Save As → PDF (never Print to PDF)",
        detail: "Enable structure tags and heading bookmarks on Windows, or 'Best for electronic distribution and accessibility' on Mac.",
      },
      {
        title: "Test the exported PDF against strict ISO 14289-1 rules",
        detail: "Upload the exported PDF to PDFtoUA's free browser check or server audit (or PAC 2026) to spot any leftover table Scope, untagged path, or PDF/UA metadata failures.",
      },
      {
        title: "Fix leftovers automatically or in Acrobat Pro",
        detail: "For simple metadata tweaks, finish in Acrobat Pro — or convert your first document (up to 5 pages) free in PDFtoUA, with non-expiring packs from $24 (60 pages).",
      },
    ],
    conversion: {
      eyebrow: "Word PDF still failing PAC 2026 or Canvas Ally?",
      heading: "Turn any Word export into verified PDF/UA-1.",
      headingAside: "1st doc free (≤5p) · packs from $24.",
      body: "Pass all 87 automated PDF/UA-1 checks (with proper metadata, bookmarks, and scoped tables) plus get a mobile-friendly WCAG 2.1 AA web page.",
      primaryLabel: "Get started",
      secondaryHref: "/free-pdf-accessibility-checker",
      secondaryLabel: "Audit your Word PDF first",
    },
    faqs: [
      {
        q: "Does 'Check Accessibility' in Microsoft Word guarantee my exported PDF passes ADA Title II and PAC 2026?",
        a: "No. Word's built-in checker catches huge upstream issues (missing alt text, merged cells, low contrast), which is why our lone 100%-passing PDF in the 2026 study came from Microsoft 365 Word. However, Word's exporter can still omit the PDF/UA metadata flag, Display Document Title setting, or complex table Scope—so always test the final PDF.",
      },
      {
        q: "Why did my Word PDF lose all its headings when I emailed it from my Mac?",
        a: "Almost certainly because someone used File → Print → Save as PDF or picked 'Best for printing' in Save As. Mac Word only exports a tagged PDF when you select 'Best for electronic distribution and accessibility'.",
      },
      {
        q: "Should I use Word's built-in 'Title' style or 'Heading 1' for my document title?",
        a: "Use Heading 1 (styled to look however you want) so the document opens cleanly with an H1 tag. Word's built-in 'Title' style often exports as a plain Paragraph tag, causing checkers to flag 'First heading is not H1'.",
      },
      {
        q: "Why do floating Text Boxes in Word break PDF accessibility?",
        a: "Word Text Boxes float outside the main text flow, so screen readers either skip them entirely or read them at the very bottom of the page out of context. Use bordered paragraphs with shading instead of floating Text Boxes.",
      },
      {
        q: "Should I check 'ISO 19005-1 compliant (PDF/A)' in Word's PDF Options?",
        a: "Not for accessibility unless an archiving system explicitly demands PDF/A. Checking PDF/A in Word can interfere with transparency, tags, and interactive links needed for clean PDF/UA-1 files.",
      },
      {
        q: "What if I only have the exported PDF and no longer have the Word .docx file?",
        a: "Upload the PDF to PDFtoUA—our pipeline rebuilds the headings, lists, tables, links, and alt text directly into a verified PDF/UA-1 file and WCAG 2.1 AA HTML page without needing the original .docx.",
      },
    ],
    relatedLinks: [
      { href: "/pdf-accessibility-errors/tagged-pdf-failed", label: "Tagged PDF — Failed", note: "Fixing Print-to-PDF Word exports" },
      { href: "/pdf-accessibility-errors/pdf-ua-identifier-missing", label: "PDF/UA identifier missing", note: "Why Word exports fail PAC 2026 Metadata" },
      { href: "/pdf-accessibility-errors/table-headers-missing-scope", label: "Table headers missing Scope", note: "Fixing Word tables after export" },
      { href: "/research/2026-public-pdf-accessibility-study", label: "2026 Public PDF Study", note: "How Word ranked across 100 real PDFs" },
    ],
  },

  "google-docs-to-accessible-pdf": {
    slug: "google-docs-to-accessible-pdf",
    path: "/guides/google-docs-to-accessible-pdf",
    category: "Authoring Tools & Formats",
    readingTime: "6 min read",
    standards: ["WCAG 2.1 AA", "PDF/UA-1 (ISO 14289-1)", "Google Workspace"],
    title: "How to Make a Google Docs PDF Accessible (2026 Reality Check)",
    metaTitle: "Google Docs to Accessible PDF: Fix What Google Export Breaks",
    metaDescription:
      "Honest 2026 guide to Google Docs PDF accessibility: why 7 of 7 Google Docs exports failed our real public audit, how to prep Docs properly, and the fastest way to pass.",
    keywords: [
      "google docs to accessible pdf",
      "is google docs pdf accessible",
      "google docs export tagged pdf",
      "grackle docs alternative pdf accessibility",
      "fix google docs pdf canvas ally",
    ],
    eyebrow: "Authoring tools · Google Docs",
    h1: "Google Docs to accessible PDF.",
    h1Aside: "What Google exports cleanly—and what it still breaks.",
    intro:
      "Google Docs finally added basic tagged PDF export in recent years, which leads many school districts, nonprofits, and faculty to assume `File → Download → PDF` is ADA compliant. In our 2026 audit of 100 real public PDFs, 7 of 7 Google Docs / Chrome Print exports (100%) still failed strict ISO 14289-1 validation—with a median of 1,004 failed checks (including University of Florida's 20-page biology syllabus and Elk Grove USD's 77-page student handbook). Here is how to prep Google Docs properly and close the remaining export gaps.",
    updatedAt: SEO_LAST_UPDATED,
    takeaways: [
      "Every single Google Docs / Chrome PDF in our 2026 public study (7 of 7) failed ISO 14289-1—averaging 53/100 on Canvas Ally-style checks with a median of 1,004 failed checks.",
      "Always use File → Download → PDF Document (.pdf)—using Ctrl+P / File → Print → Save as PDF destroys links and increases structural errors.",
      "Google Docs does NOT natively support pinning table header rows with Column/Row Scope, marking images purely decorative, setting Display Document Title, or writing PDF/UA-1 metadata.",
      "Two reliable finishing paths: export from Google Docs to Microsoft Word (.docx) for final polish, or run the exported PDF through PDFtoUA for verified zero-error PDF/UA-1 + HTML.",
    ],
    sections: [
      {
        id: "why-google-docs-fails",
        heading: "Why Google Docs PDFs still fail PAC 2026 and Canvas Ally",
        summary:
          "Google Docs exports basic headings and paragraphs, but leaves behind four structural holes that fail strict accessibility checks every single time.",
        bullets: [
          "No real table header Scope: Google Docs lets you pin a visual header row, yet exported PDF tables routinely lack proper TH Column/Row Scope attributes (failing PAC 2026 and Acrobat).",
          "No 'Mark as decorative' option for images: Every divider graphic, icon, or logo placed in Google Docs exports as a Figure requiring alt text—you cannot mark it as a decorative Artifact inside Docs.",
          "Hundreds of untagged borders and link issues: In our 2026 study, University of Florida's 20-page Google Docs syllabus had 871 untagged path/content failures and 62 link annotation failures; Chardon Local Schools' 70-page handbook had 755 failures.",
          "Missing PDF/UA metadata and document language quirks: Google Docs never stamps the PDF/UA-1 identifier and frequently omits Display Document Title.",
        ],
      },
      {
        id: "prep-in-google-docs",
        heading: "Step 1: Build clean structure inside Google Docs first",
        summary:
          "Good authoring habits inside Google Docs cut downstream remediation work dramatically—even if you finish the PDF in Word or PDFtoUA afterward.",
        steps: [
          {
            title: "Use real Heading 1, Heading 2, and Heading 3 styles",
            detail: "Pick styles from the Styles dropdown (Normal text → Heading 1/2/3) rather than manually bolding 16pt text. Check View → Show outline on the left sidebar—if your outline looks clean, your headings are structured properly.",
          },
          {
            title: "Add alt text to every informative image",
            detail: "Right-click each photo or chart → Alt text (Ctrl+Alt+Y / Cmd+Option+Y). Put your clear 1–2 sentence description in the Description box (leave Title blank so screen readers don't read two things).",
          },
          {
            title: "Pin header rows on data tables (and skip layout tables)",
            detail: "Right-click the top row of any data table → Pin header row. Keep tables simple without merged cells, and never use invisible tables just to place text in columns.",
          },
          {
            title: "Write descriptive link text and check language",
            detail: "Replace bare URLs and 'click here' with descriptive phrases. Confirm File → Language is set to the document's primary language (e.g., English (United States) or Español).",
          },
          {
            title: "Export via File → Download → PDF Document (.pdf)",
            detail: "Never use File → Print → Save as PDF in Chrome—Download as PDF produces far cleaner baseline tags and preserves clickable URLs.",
          },
        ],
      },
      {
        id: "finishing-options",
        heading: "Step 2: Choose how to close Google Docs' export gaps",
        summary:
          "Because Google Docs cannot produce a zero-error PDF/UA-1 file on its own, teams choose one of three finishing workflows depending on volume and budget.",
        table: {
          caption: "Comparing the 3 ways to make a Google Docs document genuinely accessible",
          headers: ["Workflow", "Best for", "Cost", "Passes strict ISO 14289-1?"],
          rows: [
            [
              "Download as .docx → polish in Word → Save As PDF",
              "Short text memos when you own Microsoft Word + Acrobat Pro",
              "Requires Office + Acrobat licenses",
              "Usually needs Acrobat Preflight for PDF/UA flag & Scope",
            ],
            [
              "Grackle Docs add-on inside Google Workspace",
              "Google-only schools checking documents before export",
              "Paid add-on license per user/domain",
              "Improves Docs tagging; still watch complex tables & scans",
            ],
            [
              "Download PDF → rebuild in PDFtoUA",
              "Syllabi, K-12 handbooks, board packets, and mixed-source docs",
              "1st doc free (≤5p) or packs $0.18–$0.40/p",
              "Yes — passes all 87 automated checks + WCAG 2.1 AA HTML",
            ],
          ],
        },
      },
    ],
    conversion: {
      eyebrow: "Your Google Docs PDF failed Canvas Ally or PAC 2026?",
      heading: "Fix Google Docs exports to zero ISO 14289-1 errors.",
      headingAside: "1st doc free (≤5p) · packs from $24.",
      body: "Upload your downloaded Google Docs PDF and get a verified PDF/UA-1 file, a WCAG 2.1 AA web page, and Canvas-ready HTML in about a minute.",
      primaryLabel: "Get started",
      secondaryHref: "/canvas-ally-pdf-fixer",
      secondaryLabel: "Fix Google Docs PDFs in Canvas",
    },
    faqs: [
      {
        q: "Does Google Docs export tagged PDFs in 2026?",
        a: "Yes—using File → Download → PDF Document (.pdf) now exports basic structure tags in most cases (5 of 7 Google Docs files in our 2026 study were tagged). However, 100% of them still failed strict ISO 14289-1 due to untagged borders, link annotation rules, missing table Scope, and missing PDF/UA metadata.",
      },
      {
        q: "Why did my Google Docs calendar have thousands of PDF accessibility errors?",
        a: "Visual grid calendars and multi-column flyers built in Google Docs or Google Slides export hundreds of individual cell borders and shapes as untagged vector paths. In our 2026 study, two 1–2 page district calendars exported via Google/Chrome had 3,750 and 10,031 failed checks! Publishing calendars as accessible HTML tables or rebuilding cleanly solves it.",
      },
      {
        q: "Is sharing a live Google Doc link accessible instead of a PDF?",
        a: "Sometimes for internal collaborators, though public websites, Canvas courses, and government portals rarely publish editable Google Docs links because mobile formatting, permission prompts, and screen-reader mode settings confuse public visitors. A clean WCAG 2.1 AA web page or PDF/UA-1 file is far more reliable.",
      },
      {
        q: "What is the difference between Grackle Docs and PDFtoUA?",
        a: "Grackle Docs is a paid Google Workspace add-on that checks and exports documents while you author inside Google Docs. PDFtoUA works directly on any finished PDF (from Google Docs, Word, Canva, InDesign, or scanners) with pay-as-you-go pricing, zero annual subscriptions, and outputs both zero-error PDF/UA-1 and WCAG 2.1 AA HTML.",
      },
      {
        q: "Does downloading a Google Doc as Microsoft Word (.docx) preserve headings and alt text?",
        a: "Mostly yes—Headings 1–3, bullet lists, hyperlinks, and image alt text transfer cleanly to Word. Check table header rows and spacing after opening in Word, since minor layout shifts are common.",
      },
      {
        q: "How do I mark a decorative divider or logo inside Google Docs?",
        a: "Google Docs still lacks a native 'Mark as decorative' checkbox. Either remove purely decorative lines, mark them decorative after exporting to Word/Acrobat, or toggle them Decorative with one click in PDFtoUA's Review Studio.",
      },
    ],
    relatedLinks: [
      { href: "/guides/microsoft-word-to-accessible-pdf", label: "Microsoft Word to accessible PDF", note: "Finishing .docx exports cleanly" },
      { href: "/guides/k12-school-district-pdfs", label: "K-12 school district PDFs", note: "Fixing Google Docs calendars & handbooks" },
      { href: "/pdf-accessibility-errors/path-or-text-object-not-tagged", label: "Untagged shapes & borders", note: "Why Docs tables trigger hundreds of errors" },
      { href: "/research/2026-public-pdf-accessibility-study", label: "2026 Public PDF Study", note: "See real Google Docs PDF audit scores" },
    ],
  },

  "indesign-to-accessible-pdf": {
    slug: "indesign-to-accessible-pdf",
    path: "/guides/indesign-to-accessible-pdf",
    category: "Authoring Tools & Formats",
    readingTime: "8 min read",
    standards: ["PDF/UA-1 (ISO 14289-1)", "WCAG 2.1 AA", "Adobe InDesign"],
    title: "Adobe InDesign to Accessible PDF/UA: Complete Designer Checklist",
    metaTitle: "Adobe InDesign to Accessible PDF: Exact 2026 Tagging Checklist",
    metaDescription:
      "InDesign was the #1 tool in our 100-PDF public audit—and 34 of 34 failed strict PDF/UA-1. Follow this plain-English InDesign checklist for Articles, Export Tags, and Artifacts.",
    keywords: [
      "indesign to accessible pdf",
      "accessible pdf from indesign checklist",
      "indesign articles panel reading order",
      "indesign export tags pdf/ua",
      "indesign pac 2026 errors",
    ],
    eyebrow: "Authoring tools · Adobe InDesign",
    h1: "Adobe InDesign to accessible PDF.",
    h1Aside: "Why 34 of 34 public InDesign PDFs still failed strict validation.",
    intro:
      "Adobe InDesign is the workhorse behind public annual reports, driver handbooks, college viewbooks, tax booklets, and brochures—accounting for 34 of the 100 real public PDFs in our 2026 audit. Surprisingly, every single one of those 34 InDesign PDFs (100%) failed strict ISO 14289-1 validation—from San Francisco Public Library's annual reports (up to 40,765 untagged failures) down to California FTB Form 3519 (just 1 remaining error). Here is how designers get InDesign layouts 95% of the way there before export.",
    updatedAt: SEO_LAST_UPDATED,
    takeaways: [
      "In our 2026 public study, Adobe InDesign / Illustrator produced 34 of 100 audited PDFs: 70.6% were tagged, median 513 failed checks, and 0 of 34 reached zero ISO 14289-1 errors.",
      "Exporting via Adobe PDF (Print) with 'Create Tagged PDF' unchecked—or forgetting the Articles panel—turns beautiful multi-column reports into completely untagged or scrambled screen-reader mazes.",
      "Four InDesign panels control almost everything: Paragraph Styles (Export Tagging), Articles panel (Reading Order), Object Export Options (Alt Text & Artifacts), and File Info (Title & Language).",
      "Honest reflow vs. print layout rule: keep editing in InDesign/Acrobat whenever millimeter-exact graphic brochure branding cannot move. Use PDFtoUA when you lost the `.indd` source package or want to replace a rigid print PDF with a clean mobile WCAG 2.1 AA HTML page and reflowed PDF/UA-1.",
    ],
    sections: [
      {
        id: "why-indesign-fails",
        heading: "Where real-world InDesign PDFs break in our 2026 audit",
        summary:
          "Because InDesign was built for freeform visual print pages, anything a designer doesn't explicitly wire into Styles, Articles, and Object Export Options breaks on export.",
        bullets: [
          "Unlinked multi-column text frames: Visually balanced sidebars, callouts, and hero quotes read in the order they were drawn (often jumping backwards from page 2 to page 1) unless sequenced in the Articles panel.",
          "Untagged decorative shapes and rules: Colored sidebar boxes, pull-quote lines, and background washes caused thousands of 'Path object not tagged' failures across library annual reports and state handbooks (including California DMV's 92-page Driver Handbook with 374 failures and Texas Property Tax Basics with 903 failures).",
          "Custom unmapped paragraph styles: Style names like 'Callout_Subhead_Blue' export with custom tags that fail RoleMap validation if left on 'Automatic' instead of mapped to H2, H3, or P.",
          "Anchored images & missing table Scope: Images placed without anchoring float to the bottom of the reading order, and InDesign tables still drop Column/Row Scope unless checked after export.",
        ],
      },
      {
        id: "indesign-checklist",
        heading: "The 7-step Adobe InDesign accessibility setup",
        summary:
          "Configure these seven settings inside your InDesign template once so every issue of your annual report, catalog, or handbook exports cleanly.",
        steps: [
          {
            title: "1. Map every Paragraph Style to an exact PDF Export Tag",
            detail: "Open Paragraph Styles → Edit Style → Export Tagging → PDF Tag. Map your main title to H1, section headers to H2, subheads to H3, and body copy to P. Never leave key headings set to '[Automatic]'.",
          },
          {
            title: "2. Sequence reading order in the Articles panel",
            detail: "Open Window → Articles. Drag text frames and anchored images into an Article in the exact top-to-bottom order a blind reader should hear. Open the Articles panel menu (top-right) and CHECK 'Use for Tagging Order in Tagged PDF'.",
          },
          {
            title: "3. Anchor meaningful images and add Object Export Options",
            detail: "Anchor photos and charts directly into the relevant paragraph (or drag them in exact position inside the Articles panel). Select each image → Object → Object Export Options → Alt Text → Custom, and write a concise description.",
          },
          {
            title: "4. Mark all decorative shapes, borders, and parent-page headers as Artifacts",
            detail: "Select decorative rules, tinted boxes, and repeated Parent (Master) page running headers/footers → Object → Object Export Options → Tagged PDF → Apply Tag: Artifact. (Any frame left out of the Articles panel also artifacts automatically when Articles tagging is active.)",
          },
          {
            title: "5. Set Header Rows on tables and Language on styles",
            detail: "Highlight the top row of each InDesign table → Table → Convert Rows → To Header. Under Paragraph Styles → Advanced Character Formats, confirm the Language dropdown matches the document's language.",
          },
          {
            title: "6. Fill in File → File Info metadata",
            detail: "Open File → File Info → Basic tab and enter a clear Document Title (e.g., '2026 Public Library Annual Impact Report') and Author.",
          },
          {
            title: "7. Export with Tagged PDF, Bookmarks, and Display Document Title turned on",
            detail: "Use File → Export → Adobe PDF (Interactive) — or Adobe PDF (Print) with 'Create Tagged PDF' and 'Bookmarks' checked. In the Advanced tab, set Display Title to Document Title and pick the Document Language. Check 'Use Structure for Tab Order'.",
          },
        ],
      },
      {
        id: "indesign-post-export",
        heading: "Finishing touches InDesign still leaves for post-export",
        summary:
          "Even with every InDesign switch enabled, verify your exported PDF against strict ISO 14289-1 rules before uploading it to your public site.",
        bullets: [
          "Check table Header Scope (`Column` / `Row`) and multi-page table continuity in Adobe Acrobat Pro or PAC 2026.",
          "Add the PDF/UA-1 compliance identifier (`Set PDF/UA-1 entry` in Acrobat Preflight) ONLY after every structural warning is resolved.",
          "Double-check multi-column reading order with a real screen reader or PAC 2026's Screen Reader Preview so sidebars don't interrupt a sentence mid-thought.",
          "Have an archive of old InDesign brochures where the original design agency never sent the `.indd` files? Convert the finished PDF into a clean mobile WCAG 2.1 AA web page + reflowed PDF/UA-1 in PDFtoUA.",
        ],
        callout: {
          tone: "warn",
          title: "When to stay in InDesign vs. when to use PDFtoUA",
          body: "PDFtoUA uses Semantic Reflow Rebuild — it replaces decorative print page layouts with crisp, high-contrast accessible typography and responsive web HTML. If your brand team requires millimeter-exact print layout preservation, fix the source `.indd` file using the checklist above (or use manual in-place Acrobat/CommonLook tagging). Use PDFtoUA when the `.indd` is lost or you want a mobile-friendly HTML replacement alongside a clean PDF/UA-1.",
        },
      },
    ],
    conversion: {
      eyebrow: "Lost the .indd source — or need a mobile HTML edition?",
      heading: "Replace broken InDesign PDFs with WCAG HTML & PDF/UA-1.",
      headingAside: "1st doc free (≤5p) · reflowed, not print-locked.",
      body: "Turn legacy brochures, reports, and handbooks (where the `.indd` is gone or mobile reading matters most) into clean WCAG 2.1 AA HTML and rebuilt PDF/UA-1 passing all 87 automated checks.",
      primaryLabel: "Test 1 legacy PDF free",
      secondaryHref: "/examples",
      secondaryLabel: "Preview reflowed before/after files first",
    },
    faqs: [
      {
        q: "Should I export accessible PDFs from InDesign using 'Adobe PDF (Interactive)' or 'Adobe PDF (Print)'?",
        a: "Adobe PDF (Interactive) turns on Tagged PDF, Structure Tab Order, Hyperlinks, and Display Document Title by default, making it safer for digital distribution. Adobe PDF (Print) also works if you manually check 'Create Tagged PDF', 'Bookmarks', and 'Hyperlinks'—and remember to set Display Title and Language in Acrobat or InDesign's latest accessibility export dialog.",
      },
      {
        q: "Why did my carefully ordered InDesign Articles panel get ignored in the exported PDF?",
        a: "Nine times out of ten, the tiny checkbox 'Use for Tagging Order in Tagged PDF' inside the Articles panel flyout menu (top-right hamburger icon) was left unchecked!",
      },
      {
        q: "Do items on InDesign Parent (Master) pages automatically become Artifacts?",
        a: "Yes—in modern InDesign versions, static Parent page items like page numbers and running headers are automatically treated as decorative Artifacts UNLESS you override them onto a live page.",
      },
      {
        q: "Why did Adobe Illustrator exports fail so badly in accessibility checkers?",
        a: "Adobe Illustrator has NO real accessibility tagging engine at all—it exports raw untagged vector paths and outlines. Always place Illustrator artwork as linked graphics inside InDesign (with Alt Text) rather than publishing raw Illustrator PDFs.",
      },
      {
        q: "How can I make a 50-page InDesign annual report mobile-friendly too?",
        a: "Multi-column InDesign PDFs are notoriously hard to pinch-and-zoom on smartphones. Running the final PDF through PDFtoUA gives you a verified PDF/UA-1 file AND a crisp responsive WCAG 2.1 AA web page you can publish right alongside it.",
      },
      {
        q: "What if our design agency sent us a PDF years ago and we don't own Adobe InDesign?",
        a: "You don't need InDesign or the `.indd` package to remediate the PDF. Upload the exported PDF to PDFtoUA to extract the content cleanly, review images and headings in Review Studio, and download a verified zero-error PDF/UA-1 file.",
      },
    ],
    relatedLinks: [
      { href: "/pdf-accessibility-errors/role-map-invalid-or-unmapped-tag", label: "Unmapped custom InDesign tags", note: "Fixing Export Tagging / RoleMap failures" },
      { href: "/pdf-accessibility-errors/logical-reading-order-needs-manual-check", label: "Logical reading order guide", note: "Preventing scrambled multi-column flow" },
      { href: "/pdf-accessibility-errors/path-or-text-object-not-tagged", label: "Untagged shapes & borders", note: "Artifacting decorative design boxes" },
      { href: "/research/2026-public-pdf-accessibility-study", label: "2026 Public PDF Study", note: "How 34 real InDesign PDFs scored" },
    ],
  },

  "excel-to-accessible-pdf": {
    slug: "excel-to-accessible-pdf",
    path: "/guides/excel-to-accessible-pdf",
    category: "Authoring Tools & Formats",
    readingTime: "6 min read",
    standards: ["WCAG 2.1 AA", "PDF/UA-1 (ISO 14289-1)", "Microsoft Excel"],
    title: "How to Export Microsoft Excel Spreadsheets to Accessible PDFs",
    metaTitle: "Microsoft Excel to Accessible PDF: Fix Broken Budget Tables",
    metaDescription:
      "Stop Excel from slicing budget columns across pages, dropping table headers, and failing ADA Title II. Exact Excel Page Setup, Table, and HTML alternatives guide.",
    keywords: [
      "excel to accessible pdf",
      "accessible pdf from excel spreadsheet",
      "fix excel table pdf accessibility",
      "municipal budget spreadsheet pdf ada",
    ],
    eyebrow: "Authoring tools · Microsoft Excel",
    h1: "Microsoft Excel to accessible PDF.",
    h1Aside: "Stop wide financial sheets from slicing into unreadable grids.",
    intro:
      "Municipal budgets, fee schedules, tuition tables, and financial audits almost always start in Microsoft Excel—and in our 2026 audit of 100 public PDFs, 10 of 10 Public Financial Budgets failed strict ISO 14289-1 with a median of 886 failed checks (avg score 47.2/100). Excel's default PDF exporter slices wide sheets horizontally onto overflow pages, drops column headers, and wraps blank spacer rows into broken table grids. Here is how to export clean spreadsheets—and when to publish an accessible web table instead.",
    updatedAt: SEO_LAST_UPDATED,
    takeaways: [
      "Never let Excel split columns horizontally across pages (columns A–E on page 1, columns F–J on page 2)—that severs every dollar figure from its row label for blind and sighted readers alike.",
      "Format data ranges as real Excel Tables (`Ctrl+T` with 'My table has headers'), eliminate blank spacer rows, and unmerge decorative banner titles before saving as PDF.",
      "Always save via File → Save As → PDF → Options with 'Document structure tags for accessibility' checked—and still verify `<TH>` Column/Row Scope afterward, because Excel drops Scope on complex budgets.",
      "For wide 10+ column budgets or rate schedules, publishing a responsive WCAG 2.1 AA HTML web page (included with every PDFtoUA run) beats cramming 5-point font onto landscape paper.",
    ],
    sections: [
      {
        id: "why-excel-pdfs-break",
        heading: "The 5 ways Excel PDFs fail screen readers and ADA checks",
        summary:
          "Spreadsheets are two-dimensional visual grids, so small visual shortcuts in Excel create massive structural bugs once frozen into a PDF.",
        bullets: [
          "Horizontal page slicing: Printing a 12-column budget onto Portrait paper dumps columns 8–12 onto page 2 with no department names beside the numbers.",
          "Merged title banners and blank spacer rows: Putting a merged 8-column banner in Row 1 and leaving Row 2 completely blank triggers 'Table regularity — Failed' and forces screen readers to announce 'blank, blank, blank'.",
          "No explicit Table Header formatting: Simply bolding Row 1 makes it look like a header to sighted users, but Excel exports every cell as plain data unless formatted as a real Table or fixed post-export.",
          "Cryptic tab names & missing Document Title: Default names like `Sheet1` or `FY27_Final_v4_CLEAN.xlsx` become the PDF title read aloud by screen readers.",
          "Charts pasted on top of cells: Floating Excel pie and bar charts often overlap grid borders and export without concise alt text describing the data trend.",
        ],
      },
      {
        id: "excel-prep-steps",
        heading: "Step-by-step: Preparing an Excel workbook for accessible PDF export",
        summary:
          "Clean up the worksheet layout first—every minute spent simplifying the grid in Excel saves ten minutes fixing table tags later.",
        steps: [
          {
            title: "1. Remove blank spacer rows/columns and unmerge top banner cells",
            detail: "Delete empty rows added purely for breathing room—increase row height instead. Avoid stacked multi-tier merged headers whenever you can write one clear column name (e.g., 'FY 2026 Adopted' and 'FY 2027 Proposed').",
          },
          {
            title: "2. Convert each data range into a real Excel Table",
            detail: "Select your data grid, press Ctrl+T (Cmd+T on Mac), and check 'My table has headers'. Open Table Design and ensure 'Header Row' is checked.",
          },
          {
            title: "3. Set Landscape and Fit All Columns on One Page",
            detail: "Open Page Layout → Orientation → Landscape. Under Page Setup → Scaling, set Width = 1 page and Height = Automatic so rows can flow cleanly downward while columns NEVER slice horizontally.",
          },
          {
            title: "4. Name worksheet tabs clearly and add a Document Title",
            detail: "Rename `Sheet1` to 'General Fund Summary' and delete unused blank tabs. Open File → Info → Properties → Title and enter a clear human document title.",
          },
          {
            title: "5. Add alt text to charts and run Excel's Accessibility Checker",
            detail: "Right-click every Excel chart → View Alt Text and summarize the trend clearly. Run Review → Check Accessibility and resolve flagged warnings.",
          },
          {
            title: "6. Export via File → Save As → PDF with tags enabled",
            detail: "On Windows, click File → Save As → PDF → Options and verify 'Document structure tags for accessibility' and 'Document properties' are checked. Never use Microsoft Print to PDF.",
          },
        ],
      },
      {
        id: "excel-pdf-vs-html",
        heading: "When an Excel budget should be HTML instead of (or alongside) PDF",
        summary:
          "Even a spotless landscape Excel PDF shrinks text below 8pt when a table has 10 or more columns—making it punishing on phones and for low-vision readers.",
        table: {
          caption: "Choosing the right accessible format for spreadsheet data",
          headers: ["Spreadsheet size", "Best accessible output", "Why"],
          rows: [
            ["3–6 columns, 1–3 pages (fee schedule, tuition scale)", "PDF/UA-1 + WCAG 2.1 AA HTML", "Clean landscape/portrait tables read smoothly in both formats"],
            ["7–14 columns, multi-page (city budget, grant ledger)", "WCAG 2.1 AA HTML table + PDF/UA-1 companion", "Web tables let readers scroll cleanly at 200% zoom without slicing columns"],
            ["Raw 5,000-row open dataset", "Downloadable CSV + plain-English HTML summary", "Never freeze thousands of raw spreadsheet rows into a 120-page PDF"],
          ],
        },
      },
    ],
    conversion: {
      eyebrow: "Budget PDF failing table header or regularity checks?",
      heading: "Turn financial PDFs into scoped PDF/UA-1 and web tables.",
      headingAside: "1st doc free (≤5p) · packs from $24.",
      body: "PDFtoUA stitches multi-page tables, sets Column & Row scope, verifies 100% numeric accuracy against the original text, and delivers a responsive WCAG 2.1 AA HTML page.",
      primaryLabel: "Get started",
      secondaryHref: "/pdf-accessibility-errors/table-split-across-pages-broken",
      secondaryLabel: "Fixing multi-page budget tables",
    },
    faqs: [
      {
        q: "Does Microsoft Excel's 'Save As PDF' automatically set Column and Row Scope on table headers?",
        a: "Only partially—simple single-header tables sometimes export usable `<TH>` tags, while multi-page tables, row headers, and financial subtotal sheets routinely lose Scope attributes or break table regularity, requiring a post-export check.",
      },
      {
        q: "Are raw `.xlsx` Excel files exempt from ADA Title II?",
        a: "No! Downloadable spreadsheets posted on public agency or university websites are covered digital documents just like PDFs. If residents only need to view a fee schedule or budget summary, publishing an accessible HTML page + verified PDF/UA-1 is usually easier to maintain than remediating complex `.xlsx` files.",
      },
      {
        q: "Will PDFtoUA keep every single dollar amount and percentage accurate when rebuilding a budget PDF?",
        a: "Yes. On every digital page, PDFtoUA automatically compares every rebuilt number against the original PDF's text layer and displays exact word and number match counts inside Review Studio so a transposed digit never slips by unnoticed.",
      },
      {
        q: "How should I handle currency cells that display dashes (`-`) or blank zeros in an accessible budget?",
        a: "Use `$0` or `None` instead of ambiguous bare hyphens or empty cells when clarity matters—screen readers often skip hyphens completely depending on punctuation settings.",
      },
      {
        q: "What if my Excel workbook has 10 tabs—should I export them into one giant PDF?",
        a: "Only if they belong in one logical report under 150 pages and every tab has a clear heading at the top. Splitting unrelated financial tabs into focused documents (or web sections) makes navigation dramatically faster for everyone.",
      },
      {
        q: "Why did Excel's 'Repeat rows at top' Print Title create accessibility warnings?",
        a: "Repeating a visual header row on every printed page helps sighted readers, but Excel often exports pages 2+ as separate tables or duplicate header rows mid-table. PDFtoUA automatically stitches multi-page financial tables into one clean logical table.",
      },
    ],
    relatedLinks: [
      { href: "/pdf-accessibility-errors/table-headers-missing-scope", label: "Table headers missing Scope", note: "Fixing TH Scope and regularity failures" },
      { href: "/pdf-accessibility-errors/table-split-across-pages-broken", label: "Multi-page split tables", note: "Keeping long budgets unified across pages" },
      { href: "/guides/municipal-board-agendas", label: "Municipal budgets & agendas", note: "Weekly government finance PDF workflows" },
      { href: "/research/2026-public-pdf-accessibility-study", label: "2026 Public PDF Study", note: "See how 10 public financial budgets scored" },
    ],
  },
};
