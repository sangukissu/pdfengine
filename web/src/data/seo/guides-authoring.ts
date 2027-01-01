import { SEO_LAST_UPDATED, type GuidePageSpec } from "./types";

export const AUTHORING_GUIDES: Record<string, GuidePageSpec> = {
  "microsoft-word-to-accessible-pdf": {
    slug: "microsoft-word-to-accessible-pdf",
    path: "/guides/microsoft-word-to-accessible-pdf",
    category: "Authoring Tools & Formats",
    readingTime: "3 min read",
    standards: [
      "WCAG 2.1 AA",
      "PDF/UA-1 (ISO 14289-1)",
      "Microsoft 365"
    ],
    title: "How to Create an Accessible PDF from Microsoft Word",
    metaTitle: "How to Create an Accessible PDF from Microsoft Word",
    metaDescription: "Start in the Word navigation pane. A heading that looks bold on the page may still be an ordinary paragraph in the exported PDF.",
    keywords: [
      "Export an accessible PDF from Microsoft Word"
    ],
    eyebrow: "Authoring tools · Microsoft Word",
    h1: "How to Create an Accessible PDF from Microsoft Word",
    intro: "Start in the Word navigation pane. A heading that looks bold on the page may still be an ordinary paragraph in the exported PDF.",
    updatedAt: "2027-01-01",
    takeaways: [
      "Compare the exported heading list with the navigation pane.",
      "Apply heading styles in order. Give linked text a purpose and define the header row of each data table."
    ],
    sections: [
      {
        id: "review-steps",
        heading: "Word heading navigation",
        summary: "Compare the exported heading list with the navigation pane. If a section is missing, repair the paragraph style in the source and export again.",
        bullets: [
          "Use an export option that preserves structure tags. Reopen the PDF and navigate from the contents to the first subsection."
        ]
      }
    ],
    conversion: {
      eyebrow: "Try a public document",
      heading: "Review a sample before publishing",
      body: "Use the local checker first. A rebuild can change layout. Compare the output with the source before replacing a public file.",
      primaryLabel: "Check a PDF",
      secondaryHref: "/examples",
      secondaryLabel: "Compare page previews"
    },
    faqs: [
      {
        q: "Does 'Check Accessibility' in Microsoft Word guarantee my exported PDF passes ADA Title II and PAC 2026?",
        a: "Word checks help find source issues. Validate the exported file and test its reading order separately."
      },
      {
        q: "Why did my Word PDF lose all its headings when I emailed it from my Mac?",
        a: "A print driver can discard structure. Check the saved attachment before sending it and compare the export settings."
      },
      {
        q: "Should I use Word's built-in 'Title' style or 'Heading 1' for my document title?",
        a: "Use a heading style for the top section and inspect the exported hierarchy. A title style alone may not create a heading."
      },
      {
        q: "Why do floating Text Boxes in Word break PDF accessibility?",
        a: "Floating objects can be read at the anchor position. Try placing short text in the normal paragraph flow."
      },
      {
        q: "Should I check 'ISO 19005-1 compliant (PDF/A)' in Word's PDF Options?",
        a: "PDF/A addresses preservation. Check structure and accessibility separately when publishing an archival copy."
      },
      {
        q: "What if I only have the exported PDF and no longer have the Word .docx file?",
        a: "Request the editable document if possible. Otherwise inspect the existing tags before choosing repair or reflow."
      }
    ],
    relatedLinks: [
      {
        href: "/pdf-accessibility-errors/tagged-pdf-failed",
        label: "Tagged PDF — Failed"
      },
      {
        href: "/pdf-accessibility-errors/pdf-ua-identifier-missing",
        label: "PDF/UA identifier missing"
      },
      {
        href: "/pdf-accessibility-errors/table-headers-missing-scope",
        label: "Table headers missing Scope"
      },
      {
        href: "/research/2026-public-pdf-accessibility-study",
        label: "2026 Public PDF Study"
      }
    ]
  },

  "google-docs-to-accessible-pdf": {
    slug: "google-docs-to-accessible-pdf",
    path: "/guides/google-docs-to-accessible-pdf",
    category: "Authoring Tools & Formats",
    readingTime: "3 min read",
    standards: [
      "WCAG 2.1 AA",
      "PDF/UA-1 (ISO 14289-1)",
      "Google Workspace"
    ],
    title: "How to Export an Accessible PDF from Google Docs",
    metaTitle: "How to Export an Accessible PDF from Google Docs",
    metaDescription: "Format the editable document first. After downloading a PDF, test its headings, links and reading order independently of the Docs editor.",
    keywords: [
      "Check a PDF exported from Google Docs"
    ],
    eyebrow: "Authoring tools · Google Docs",
    h1: "How to Export an Accessible PDF from Google Docs",
    intro: "Format the editable document first. After downloading a PDF, test its headings, links and reading order independently of the Docs editor.",
    updatedAt: "2027-01-01",
    takeaways: [
      "Check that substeps remain inside their parent item.",
      "Use a real list for numbered steps and check that a continuation paragraph belongs to its step."
    ],
    sections: [
      {
        id: "review-steps",
        heading: "Docs list structure",
        summary: "Check that substeps remain inside their parent item. If the exported PDF loses list structure, supply an accessible page or repair the PDF tags.",
        bullets: [
          "Select a sentence that follows an image. Confirm its location in the reading order of the downloaded file."
        ]
      }
    ],
    conversion: {
      eyebrow: "Try a public document",
      heading: "Review a sample before publishing",
      body: "Use the local checker first. A rebuild can change layout. Compare the output with the source before replacing a public file.",
      primaryLabel: "Check a PDF",
      secondaryHref: "/examples",
      secondaryLabel: "Compare page previews"
    },
    faqs: [
      {
        q: "Does Google Docs export tagged PDFs in 2026?",
        a: "Check the downloaded file itself. A heading in the editor may not survive every PDF export path."
      },
      {
        q: "Why did my Google Docs calendar have thousands of PDF accessibility errors?",
        a: "A calendar can use visual position to imply dates. Add a list of events with explicit dates and links."
      },
      {
        q: "Is sharing a live Google Doc link accessible instead of a PDF?",
        a: "Check sharing permissions and test keyboard access. Offer a download if readers need offline access."
      },
      {
        q: "What is the difference between Grackle Docs and PDFtoUA?",
        a: "A source checker works while you can edit the document. A PDF repair checks what actually survived the export."
      },
      {
        q: "Does downloading a Google Doc as Microsoft Word (.docx) preserve headings and alt text?",
        a: "A Word copy gives you another export path. Verify list nesting and table headers after conversion."
      },
      {
        q: "How do I mark a decorative divider or logo inside Google Docs?",
        a: "Remove decorative dividers from the reading order or use a paragraph border instead of an image."
      }
    ],
    relatedLinks: [
      {
        href: "/guides/microsoft-word-to-accessible-pdf",
        label: "Microsoft Word to accessible PDF"
      },
      {
        href: "/guides/k12-school-district-pdfs",
        label: "K-12 school district PDFs"
      },
      {
        href: "/pdf-accessibility-errors/path-or-text-object-not-tagged",
        label: "Untagged shapes & borders"
      },
      {
        href: "/research/2026-public-pdf-accessibility-study",
        label: "2026 Public PDF Study"
      }
    ]
  },

  "indesign-to-accessible-pdf": {
    slug: "indesign-to-accessible-pdf",
    path: "/guides/indesign-to-accessible-pdf",
    category: "Authoring Tools & Formats",
    readingTime: "3 min read",
    standards: [
      "PDF/UA-1 (ISO 14289-1)",
      "WCAG 2.1 AA",
      "Adobe InDesign"
    ],
    title: "InDesign PDF Accessibility Checklist for Tagged Exports",
    metaTitle: "InDesign PDF Accessibility Checklist for Tagged Exports",
    metaDescription: "Compare the sequence of text frames with the intended reading order. A sidebar beside a story may interrupt a paragraph in the exported tags.",
    keywords: [
      "Accessible PDF export from Adobe InDesign"
    ],
    eyebrow: "Authoring tools · Adobe InDesign",
    h1: "InDesign PDF Accessibility Checklist for Tagged Exports",
    intro: "Compare the sequence of text frames with the intended reading order. A sidebar beside a story may interrupt a paragraph in the exported tags.",
    updatedAt: "2027-01-01",
    takeaways: [
      "Read the last line in one column and the first line in the next.",
      "Map paragraph styles to headings. Anchor images near the text that explains their purpose."
    ],
    sections: [
      {
        id: "review-steps",
        heading: "InDesign article order",
        summary: "Read the last line in one column and the first line in the next. A pull quote should not cause the same sentence to be announced twice.",
        bullets: [
          "Export a tagged PDF and inspect the first transition between frames, including captions and pull quotes."
        ]
      },
      {
        id: "indesign-checklist",
        heading: "The 7-step Adobe InDesign accessibility setup",
        summary: "Configure these seven settings inside your InDesign template once so every issue of your annual report, catalog, or handbook exports cleanly.",
        steps: [
          {
            title: "2. Sequence reading order in the Articles panel",
            detail: "Open Window → Articles. Drag text frames and anchored images into an Article in the exact top-to-bottom order a blind reader should hear. Open the Articles panel menu (top-right) and CHECK 'Use for Tagging Order in Tagged PDF'."
          },
          {
            title: "3. Anchor meaningful images and add Object Export Options",
            detail: "Anchor photos and charts directly into the relevant paragraph (or drag them in exact position inside the Articles panel). Select each image → Object → Object Export Options → Alt Text → Custom, and write a concise description."
          },
          {
            title: "5. Set Header Rows on tables and Language on styles",
            detail: "Highlight the top row of each InDesign table → Table → Convert Rows → To Header. Under Paragraph Styles → Advanced Character Formats, confirm the Language dropdown matches the document's language."
          },
          {
            title: "7. Export with Tagged PDF, Bookmarks, and Display Document Title turned on",
            detail: "Use File → Export → Adobe PDF (Interactive) — or Adobe PDF (Print) with 'Create Tagged PDF' and 'Bookmarks' checked. In the Advanced tab, set Display Title to Document Title and pick the Document Language. Check 'Use Structure for Tab Order'."
          }
        ]
      },
      {
        id: "indesign-post-export",
        heading: "Finishing touches InDesign still leaves for post-export",
        summary: "Even with every InDesign switch enabled, verify your exported PDF against strict ISO 14289-1 rules before uploading it to your public site.",
        bullets: [
          "Add the PDF/UA-1 compliance identifier (`Set PDF/UA-1 entry` in Acrobat Preflight) ONLY after every structural warning is resolved."
        ]
      }
    ],
    conversion: {
      eyebrow: "Try a public document",
      heading: "Review a sample before publishing",
      body: "Use the local checker first. A rebuild can change layout. Compare the output with the source before replacing a public file.",
      primaryLabel: "Check a PDF",
      secondaryHref: "/examples",
      secondaryLabel: "Compare page previews"
    },
    faqs: [
      {
        q: "Should I export accessible PDFs from InDesign using 'Adobe PDF (Interactive)' or 'Adobe PDF (Print)'?",
        a: "Use a tagged export workflow and verify hyperlinks and reading order in the resulting document."
      },
      {
        q: "Why did my carefully ordered InDesign Articles panel get ignored in the exported PDF?",
        a: "Check article order, anchors and the export settings. The stacking order can differ from the intended narrative."
      },
      {
        q: "Do items on InDesign Parent (Master) pages automatically become Artifacts?",
        a: "Inspect the tag tree for repeated furniture. Keep essential instructions in the main story where possible."
      },
      {
        q: "Why did Adobe Illustrator exports fail so badly in accessibility checkers?",
        a: "Outlined text can become paths. Keep text editable and add descriptions for complex illustrations."
      },
      {
        q: "How can I make a 50-page InDesign annual report mobile-friendly too?",
        a: "Test a representative spread and a financial table first. Apply fixes to shared styles before exporting the full report."
      },
      {
        q: "What if our design agency sent us a PDF years ago and we don't own Adobe InDesign?",
        a: "Ask for the source package. If it is unavailable, use an in-place repair for a fixed design or prepare a separate reading version."
      }
    ],
    relatedLinks: [
      {
        href: "/pdf-accessibility-errors/role-map-invalid-or-unmapped-tag",
        label: "Unmapped custom InDesign tags"
      },
      {
        href: "/pdf-accessibility-errors/logical-reading-order-needs-manual-check",
        label: "Logical reading order guide"
      },
      {
        href: "/pdf-accessibility-errors/path-or-text-object-not-tagged",
        label: "Untagged shapes & borders"
      },
      {
        href: "/research/2026-public-pdf-accessibility-study",
        label: "2026 Public PDF Study"
      }
    ]
  },

  "excel-to-accessible-pdf": {
    slug: "excel-to-accessible-pdf",
    path: "/guides/excel-to-accessible-pdf",
    category: "Authoring Tools & Formats",
    readingTime: "3 min read",
    standards: [
      "WCAG 2.1 AA",
      "PDF/UA-1 (ISO 14289-1)",
      "Microsoft Excel"
    ],
    title: "How to Export Accessible PDF Tables from Excel",
    metaTitle: "How to Export Accessible PDF Tables from Excel",
    metaDescription: "A print area can split column names from their values. Test a row near the right edge and one that continues across a page break.",
    keywords: [
      "Export an Excel table to a readable PDF"
    ],
    eyebrow: "Authoring tools · Microsoft Excel",
    h1: "How to Export Accessible PDF Tables from Excel",
    intro: "A print area can split column names from their values. Test a row near the right edge and one that continues across a page break.",
    updatedAt: "2027-01-01",
    takeaways: [
      "Find the last column in a landscape sheet.",
      "Give each column a meaningful name and include its unit. Avoid merged headings where a simple table will work."
    ],
    sections: [
      {
        id: "review-steps",
        heading: "Worksheet print range",
        summary: "Find the last column in a landscape sheet. Check its header, the first value and whether a repeated total is read as another transaction.",
        bullets: [
          "Compare a negative value, subtotal and grand total with the workbook. Offer the accessible workbook when readers need formulas."
        ]
      },
      {
        id: "why-excel-pdfs-break",
        heading: "The 5 ways Excel PDFs fail screen readers and ADA checks",
        summary: "Spreadsheets are two-dimensional visual grids, so small visual shortcuts in Excel create massive structural bugs once frozen into a PDF.",
        bullets: [
          "Horizontal page slicing: Printing a 12-column budget onto Portrait paper dumps columns 8–12 onto page 2 with no department names beside the numbers.",
          "Merged title banners and blank spacer rows: Putting a merged 8-column banner in Row 1 and leaving Row 2 completely blank triggers 'Table regularity — Failed' and forces screen readers to announce 'blank, blank, blank'.",
          "No explicit Table Header formatting: Simply bolding Row 1 makes it look like a header to sighted users, but Excel exports every cell as plain data unless formatted as a real Table or fixed post-export.",
          "Cryptic tab names & missing Document Title: Default names like `Sheet1` or `FY27_Final_v4_CLEAN.xlsx` become the PDF title read aloud by screen readers.",
          "Charts pasted on top of cells: Floating Excel pie and bar charts often overlap grid borders and export without concise alt text describing the data trend."
        ]
      }
    ],
    conversion: {
      eyebrow: "Try a public document",
      heading: "Review a sample before publishing",
      body: "Use the local checker first. A rebuild can change layout. Compare the output with the source before replacing a public file.",
      primaryLabel: "Check a PDF",
      secondaryHref: "/examples",
      secondaryLabel: "Compare page previews"
    },
    faqs: [
      {
        q: "Does Microsoft Excel's 'Save As PDF' automatically set Column and Row Scope on table headers?",
        a: "Inspect the exported table tags. Printed column labels may be present visually without a header association."
      },
      {
        q: "Are raw `.xlsx` Excel files exempt from ADA Title II?",
        a: "File type alone does not determine coverage. Check the workbook and confirm the requirements with the publisher."
      },
      {
        q: "Will PDFtoUA keep every single dollar amount and percentage accurate when rebuilding a budget PDF?",
        a: "No automated check can establish financial correctness. Reconcile every material value with the original workbook."
      },
      {
        q: "How should I handle currency cells that display dashes (`-`) or blank zeros in an accessible budget?",
        a: "Explain any meaning conveyed by color in text. Check that negative signs and units survive copying and reading aloud."
      },
      {
        q: "What if my Excel workbook has 10 tabs—should I export them into one giant PDF?",
        a: "List the sheets readers need and provide navigation. Remove hidden or sensitive material from the public copy."
      },
      {
        q: "Why did Excel's 'Repeat rows at top' Print Title create accessibility warnings?",
        a: "Repeating a print row controls its appearance. Verify its header role and associated cells in the finished PDF."
      }
    ],
    relatedLinks: [
      {
        href: "/pdf-accessibility-errors/table-headers-missing-scope",
        label: "Table headers missing Scope"
      },
      {
        href: "/pdf-accessibility-errors/table-split-across-pages-broken",
        label: "Multi-page split tables"
      },
      {
        href: "/guides/municipal-board-agendas",
        label: "Municipal budgets & agendas"
      },
      {
        href: "/research/2026-public-pdf-accessibility-study",
        label: "2026 Public PDF Study"
      }
    ]
  },
};
