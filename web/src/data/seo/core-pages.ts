import { SEO_LAST_UPDATED, type CorePageSpec } from "./types";

export const CORE_TOOL_PAGES: Record<string, CorePageSpec> = {
  "free-pdf-accessibility-checker": {
    slug: "free-pdf-accessibility-checker",
    path: "/free-pdf-accessibility-checker",
    title: "Free PDF Accessibility Checker",
    metaTitle: "Free PDF Accessibility Checker – No Upload or Sign-In",
    metaDescription:
      "Check up to 20 PDFs at once for tags, alt text, headings, form labels and more. Get a free CSV report and step-by-step fixes. Files stay on your device.",
    keywords: ["free PDF accessibility checker", "batch PDF accessibility check", "PDF accessibility report"],
    eyebrow: "Free online tool",
    h1: "Free PDF accessibility checker",
    intro:
      "Check one PDF or a batch of 20 for nine common accessibility issues. Get a CSV report and links to fixes. No sign-in, no upload.",
    updatedAt: "2026-12-31",
    keyFacts: [
      { label: "Privacy", value: "Runs on your device", note: "The check works in your browser without saving the PDFs to your account." },
      { label: "Report", value: "Free CSV export", note: "One row per file with space to assign an owner and next action." },
      { label: "Scope", value: "Nine initial checks", note: "Manual review and full PDF/UA validation are separate steps." },
      { label: "Optional repair", value: "One free fix up to 5 pages", note: "Sign in to rebuild a file. Additional fixes use page credits." },
    ],
    visualKind: "checker-sample",
    sections: [
      {
        id: "two-stage-check",
        heading: "What does the free PDF checker look for?",
        summary:
          "Start with the rows marked Review. Detected means the checker found a signal, such as a heading tag. It cannot tell you whether the heading makes sense. Not tested means a check did not apply or the file lacked enough structure to run it.",
        table: {
          caption: "Nine checks and what to verify by hand",
          headers: ["Check", "What the browser looks for", "What to verify"],
          rows: [
            ["Selectable text", "Pages with little or no extractable text", "Try copying a name, a date and a number. Compare them with the scan."],
            ["Structure tags", "Evidence of a tag tree", "Listen to a full page. Does a two-column layout read down each column?"],
            ["Language", "A document language setting", "Listen for language changes in translated sections."],
            ["Title", "A title and the setting to show it", "Can you distinguish this file from last year’s version?"],
            ["Headings", "Marked headings in text-heavy documents", "Navigate by heading and check that levels follow the outline."],
            ["Image descriptions", "Missing descriptions on detected figures", "Does the description explain the main finding of a chart?"],
            ["Table headers", "Header cells in detected tables", "Move between cells. Can you identify the row and column for a value?"],
            ["Bookmarks", "An outline for documents of 10 pages or more", "Follow each bookmark to its destination. Ten pages is our screening threshold."],
            ["Form labels", "Field labels or possible printed blanks", "Tab through the form and listen for the purpose of each control."],
          ],
        },
      },
      {
        id: "batch-report",
        heading: "Build a PDF accessibility inventory for a website",
        summary:
          "For a school district, start with this term’s enrollment packet, calendar, fee table and lunch menu. Download the current copies from the site so you check what families actually receive.",
        paragraphs: [
          "Export the CSV and add the public URL for each file. Assign an owner and a next action. A registration form with one unlabeled field may block a family today, even if a longer report has more flags.",
          "After a fix, replace the published copy, follow its public link and check the downloaded file again. Keep the earlier CSV to compare results. Review any files the checker could not open separately.",
        ],
      },
      {
        id: "automated-vs-human",
        heading: "Can this check prove PDF/UA or WCAG conformance?",
        summary:
          "No. A quick screen can identify missing features. Full PDF/UA-1 validation examines additional rules about fonts, annotations and tag relationships. Neither result establishes that a reader can complete a task.",
        paragraphs: [
          "For example, a form can have a label on every field while all five labels say “Name”. Use a keyboard and screen reader to check whether you can tell the applicant’s name from a parent’s or witness’s name.",
          "If you choose a rebuild, PDFtoUA runs automated PDF/UA-1 validation and opens the result in Review Studio. Compare order, tables, descriptions and any recognized text against the original before publishing.",
        ],
      },
    ],
    scopeDisclosure: {
      handlesWell: ["School newsletters, course syllabi and reading lists", "Public meeting agendas, minutes and notices", "Blank application forms and public instructions"],
      upfrontLimits: [
        "Split files over 50 MB or 150 pages before checking them. The checker reads up to 20 files in sequence.",
        "Password-protected PDFs, portfolios and dynamic XFA forms can require an accessible copy from the publisher.",
        "Use the original authoring tool if a signed document or official form must keep a fixed layout. A rebuild changes the layout.",
      ],
    },
    howToTitle: "How to check a PDF for accessibility",
    howToSteps: [
      { title: "Choose one or more PDFs", detail: "Use Choose PDFs or drag files onto the checker. Leave the tab open while it reads each file locally." },
      { title: "Open a file’s results", detail: "Start with missing structure tags and possible scans. Other checks can depend on having tags and readable text first." },
      { title: "Save the CSV and choose a fix", detail: "Follow the linked repair guides, correct the editable original if available, or sign in to start a separate rebuild." },
      { title: "Retest the published file", detail: "Run the checker again, then try the document’s main task using a keyboard and a screen reader." },
    ],
    faqs: [
      { q: "Can I check a PDF without signing in or uploading it?", a: "Yes. Choose files on this page and the browser reads them locally. To start a separate fix, sign in and select the file again. Only starting the fix uploads it." },
      { q: "How do I check several PDFs at once?", a: "Select up to 20 PDFs at once. The checker processes them one by one and exports the results together. Download the report before clearing the batch." },
      { q: "What is included in the free accessibility report?", a: "The CSV includes filenames, screening status, page counts for checked files, possible scan pages and a result for each of the nine checks. It also has blank columns for the owner and next action." },
      { q: "Can I use this PDF checker on Mac, Linux or Chromebook?", a: "Yes. Use a current browser with JavaScript enabled. You can also check files on Windows without installing Acrobat or a desktop validator." },
      { q: "Will it find a scanned PDF?", a: "Pages with little or no selectable text can indicate scans. A cover or divider can also have very little text, so inspect each flagged page before running OCR." },
      { q: "Why might Acrobat or PAC report more failures?", a: "Those tools run different checks. For example, the browser screen looks for form labels but does not test every annotation’s position in the PDF tag tree." },
      { q: "Can I fix accessibility issues for free?", a: "You can follow the manual repair guides for free. PDFtoUA also offers one free rebuild of up to five pages per account. Additional pages require credits." },
      { q: "What does zero flags mean in this PDF checker?", a: "None of the checks that ran raised a warning. Still examine skipped checks, reading order, contrast, chart descriptions and keyboard focus before publishing." },
    ],
    relatedLinks: [
      { href: "/pdf-accessibility-errors", label: "PDF error fixes", note: "Look up a message from Acrobat or PAC" },
      { href: "/pdf-accessibility-errors/tab-order-not-set-to-structure", label: "Check PDF tab order", note: "Test links and form fields with a keyboard" },
      { href: "/guides/pdf-ua-vs-wcag", label: "PDF/UA-1 vs. WCAG", note: "Compare the two standards" },
      { href: "/examples", label: "Before and after examples", note: "Compare pages from real rebuilds" },
      { href: "/pdf-remediation-cost-calculator", label: "PDF remediation cost calculator", note: "Estimate costs from your inventory" },
    ],
  },

  "pdf-to-accessible-html": {
    slug: "pdf-to-accessible-html",
    path: "/pdf-to-accessible-html",
    title: "Convert PDF to Accessible HTML for Websites and LMS",
    metaTitle: "Convert PDF to Accessible HTML for Websites and LMS",
    metaDescription: "Build a reading version of a PDF for a website or course. Review headings, table relationships, images and math in the published page.",
    keywords: [
      "Convert PDF content to HTML for review"
    ],
    eyebrow: "PDFtoUA workflow",
    h1: "Convert PDF to Accessible HTML for Websites and LMS",
    intro: "Build a reading version of a PDF for a website or course. Review headings, table relationships, images and math in the published page.",
    updatedAt: "2027-01-01",
    keyFacts: [
      {
        label: "Source",
        value: "Public PDFs",
        note: "Use only material you have permission to process."
      },
      {
        label: "Output",
        value: "PDF and HTML",
        note: "Review the two formats independently."
      },
      {
        label: "Verification",
        value: "Manual review",
        note: "A CMS may filter markup, alter styles or remove embedded assets. Verify the saved page separately."
      }
    ],
    visualKind: "html-outputs",
    sections: [
      {
        id: "why-html-beats-pdf",
        heading: "Inspect the original",
        summary: "Follow the heading outline and open each link. Read a row with its column heading at a narrow width.",
        bullets: [
          "Record the page number and the result you expect before converting."
        ]
      },
      {
        id: "inside-the-html-output",
        heading: "Test the delivered version",
        summary: "Compare an image caption and its description. Listen to a formula in the intended browser before sharing it.",
        bullets: [
          "A CMS may filter markup, alter styles or remove embedded assets. Verify the saved page separately."
        ]
      }
    ],
    scopeDisclosure: {
      handlesWell: [
        "Follow the heading outline and open each link. Read a row with its column heading at a narrow width.",
        "Compare an image caption and its description. Listen to a formula in the intended browser before sharing it."
      ],
      upfrontLimits: [
        "A CMS may filter markup, alter styles or remove embedded assets. Verify the saved page separately.",
        "Exclude confidential material and completed forms."
      ]
    },
    faqs: [
      {
        q: "Is converting a PDF to HTML better than remediating a PDF for ADA Title II?",
        a: "Choose HTML for flexible reading and navigation. Keep a PDF when readers need an offline or printable copy."
      },
      {
        q: "Do my exported HTML pages stop working if I stop using PDFtoUA?",
        a: "Save the output and required assets to your own storage. Test the standalone page before removing the project."
      },
      {
        q: "Does PDF-to-HTML conversion work on scanned PDFs where text cannot be highlighted?",
        a: "Readable scans can be recognized, but compare the transcription with the original and replace illegible pages."
      },
      {
        q: "How are data tables and math equations represented in the exported HTML?",
        a: "Inspect header relationships in a real table and check equations in a compatible math reader. Review any missing notation."
      },
      {
        q: "Will pasting the HTML snippet into WordPress or Canvas break my existing site theme?",
        a: "WordPress may filter the snippet. Save a draft, reopen it and check headings, links and media in the active theme."
      },
      {
        q: "What happens to images inside my PDF when converting to HTML?",
        a: "Check that each meaningful image appears with the correct description. A pasted snippet may require media uploads."
      },
      {
        q: "Does PDFtoUA preserve HTML accessibility for right-to-left and multilingual PDFs?",
        a: "Retest the public version after each template or editor change. A conversion alone cannot establish WCAG conformance."
      }
    ],
    relatedLinks: [
      {
        href: "/alternatives/docaccess",
        label: "PDFtoUA vs. DocAccess"
      },
      {
        href: "/guides/wordpress",
        label: "WordPress PDF accessibility guide"
      },
      {
        href: "/guides/drupal",
        label: "Drupal PDF accessibility workflow"
      },
      {
        href: "/accessible-pdf-forms",
        label: "Accessible PDF & HTML web forms"
      },
      {
        href: "/guides/ada-title-ii-april-2027-checklist",
        label: "ADA Title II 2027 checklist"
      }
    ]
  },

  "canvas-ally-pdf-fixer": {
    slug: "canvas-ally-pdf-fixer",
    path: "/canvas-ally-pdf-fixer",
    title: "How to Fix PDF Accessibility Issues in Canvas Ally",
    metaTitle: "How to Fix PDF Accessibility Issues in Canvas Ally",
    metaDescription: "Use Ally feedback to locate the issue. Check a replacement PDF or a Canvas reading page in student view and verify the actual course links.",
    keywords: [
      "Review PDFs flagged by Canvas Ally"
    ],
    eyebrow: "PDFtoUA workflow",
    h1: "How to Fix PDF Accessibility Issues in Canvas Ally",
    intro: "Use Ally feedback to locate the issue. Check a replacement PDF or a Canvas reading page in student view and verify the actual course links.",
    updatedAt: "2027-01-01",
    keyFacts: [
      {
        label: "Source",
        value: "Public PDFs",
        note: "Use only material you have permission to process."
      },
      {
        label: "Output",
        value: "PDF and HTML",
        note: "Review the two formats independently."
      },
      {
        label: "Verification",
        value: "Manual review",
        note: "The score depends on the uploaded file and the platform. No particular score is promised."
      }
    ],
    visualKind: "ally-matrix",
    sections: [
      {
        id: "why-ally-flags-pdfs",
        heading: "Inspect the original",
        summary: "Record the original feedback. Inspect the affected pages for missing tags, poor recognition or a misleading reading sequence.",
        bullets: [
          "Record the page number and the result you expect before converting."
        ]
      },
      {
        id: "replace-pdf-vs-canvas-page",
        heading: "Test the delivered version",
        summary: "Replace a test copy and wait for processing. Test both the course link and the downloaded file.",
        bullets: [
          "The score depends on the uploaded file and the platform. No particular score is promised."
        ]
      }
    ],
    scopeDisclosure: {
      handlesWell: [
        "Record the original feedback. Inspect the affected pages for missing tags, poor recognition or a misleading reading sequence.",
        "Replace a test copy and wait for processing. Test both the course link and the downloaded file."
      ],
      upfrontLimits: [
        "The score depends on the uploaded file and the platform. No particular score is promised.",
        "Exclude confidential material and completed forms."
      ]
    },
    faqs: [
      {
        q: "How do I replace a failing PDF inside Canvas without breaking links in Modules or Assignments?",
        a: "Update the intended course file, then follow links from modules and assignments in student view to confirm the replacement."
      },
      {
        q: "Why does a 0% scanned PDF stay orange even after I run OCR in Adobe Acrobat?",
        a: "Text recognition alone may leave untagged paragraphs and missing headings. Inspect the remaining feedback."
      },
      {
        q: "Will a rebuilt PDF reach 100% green in Canvas Ally?",
        a: "No. Ally scores depend on the file and platform. Review the new feedback and verify the student task separately."
      },
      {
        q: "Can faculty buy a 300-page pack on a university P-card without waiting for IT procurement?",
        a: "The 300-page pack costs $89 before applicable taxes. Check local purchasing approvals and card restrictions."
      },
      {
        q: "Are student or faculty course files used to train AI models?",
        a: "Use only authorized public material. Review processing terms with your institution and exclude private student records."
      },
      {
        q: "Does this work for Blackboard Learn, D2L Brightspace, and Moodle with Anthology Ally too?",
        a: "The file can be checked separately from the LMS. Test the published result in the actual platform and course role."
      },
      {
        q: "What if a scanned chapter has handwritten professor notes in the margins?",
        a: "Compare handwritten notes with the source and supply an accurate transcription when recognition is unreliable."
      },
      {
        q: "Do unused pages expire at the end of the semester?",
        a: "Check the pricing page for current credit terms. One-time page packs do not expire."
      }
    ],
    relatedLinks: [
      {
        href: "/guides/canvas-lms",
        label: "Full Canvas LMS accessibility guide"
      },
      {
        href: "/guides/scanned-course-syllabi",
        label: "Fixing scanned syllabi & chapters"
      },
      {
        href: "/guides/stem-math-pdfs",
        label: "Accessible STEM & math PDFs"
      },
      {
        href: "/guides/blackboard-ally",
        label: "Blackboard Ally PDF guide"
      },
      {
        href: "/alternatives/adobe-acrobat-accessibility",
        label: "PDFtoUA vs. Adobe Acrobat Pro"
      }
    ]
  },

  "accessible-pdf-forms": {
    slug: "accessible-pdf-forms",
    path: "/accessible-pdf-forms",
    title: "Accessible Fillable PDF Forms and HTML Web Forms",
    metaTitle: "Accessible Fillable PDF Forms and HTML Web Forms",
    metaDescription: "Check public blank forms for field names, group labels and keyboard order. Review reflowed PDF and HTML versions before making them available.",
    keywords: [
      "Review PDF forms and web form exports"
    ],
    eyebrow: "PDFtoUA workflow",
    h1: "Accessible Fillable PDF Forms and HTML Web Forms",
    intro: "Check public blank forms for field names, group labels and keyboard order. Review reflowed PDF and HTML versions before making them available.",
    updatedAt: "2027-01-01",
    keyFacts: [
      {
        label: "Source",
        value: "Public PDFs",
        note: "Use only material you have permission to process."
      },
      {
        label: "Output",
        value: "PDF and HTML",
        note: "Review the two formats independently."
      },
      {
        label: "Verification",
        value: "Manual review",
        note: "A rebuilt form may change layout and behavior. Keep official originals for signatures, fixed boxes or scripts."
      }
    ],
    visualKind: "form-triage",
    sections: [
      {
        id: "why-pdf-forms-fail",
        heading: "Inspect the original",
        summary: "Tab through every field. Confirm the spoken label includes the question and the available options belong to the right group.",
        bullets: [
          "Record the page number and the result you expect before converting."
        ]
      },
      {
        id: "what-pdftoua-builds-for-forms",
        heading: "Test the delivered version",
        summary: "Check a required field, a radio group and a multiline response with synthetic values. Test navigation in both directions.",
        bullets: [
          "A rebuilt form may change layout and behavior. Keep official originals for signatures, fixed boxes or scripts."
        ]
      }
    ],
    scopeDisclosure: {
      handlesWell: [
        "Tab through every field. Confirm the spoken label includes the question and the available options belong to the right group.",
        "Check a required field, a radio group and a multiline response with synthetic values. Test navigation in both directions."
      ],
      upfrontLimits: [
        "A rebuilt form may change layout and behavior. Keep official originals for signatures, fixed boxes or scripts.",
        "Exclude confidential material and completed forms."
      ]
    },
    faqs: [
      {
        q: "Can PDFtoUA turn a flat, scanned, or non-fillable PDF into an interactive fillable form?",
        a: "Supported blanks and controls can become fields. Verify that the number, order and purpose of responses survived."
      },
      {
        q: "What is the difference between a reflowed fillable PDF/UA-1 and an in-place tagged form?",
        a: "Reflow changes placement. Use in-place repair when a form must retain its approved layout or original controls."
      },
      {
        q: "Why does PDFtoUA block dynamic Adobe LiveCycle XFA forms?",
        a: "XFA behavior can depend on scripts and dynamic fields. Obtain an approved alternative from the issuer."
      },
      {
        q: "Does the exported HTML web form include backend submission hosting?",
        a: "An HTML form is a starting point for integration. Your team must provide approved submission, security and storage."
      },
      {
        q: "Are interactive PDF forms charged more per page than regular text documents?",
        a: "Page credits apply to the pages processed. Include time for field-level testing and any integration work."
      },
      {
        q: "How do I test whether my rebuilt PDF form is truly keyboard accessible?",
        a: "Test every field in sequence, select each option and check the accessible names and required states."
      },
      {
        q: "What happens if my original PDF form had Acrobat JavaScript sum calculations?",
        a: "Do not assume calculations, signatures or scripts transfer. Compare the intended behavior with the existing workflow."
      }
    ],
    relatedLinks: [
      {
        href: "/pdf-accessibility-errors/dynamic-xfa-form-not-accessible",
        label: "Free XFA form checker"
      },
      {
        href: "/examples",
        label: "Inspect real Form AO 88 output"
      },
      {
        href: "/pdf-accessibility-errors/untagged-link-or-form-annotation",
        label: "Fix untagged form widget errors"
      },
      {
        href: "/pdf-accessibility-errors/tab-order-not-set-to-structure",
        label: "Fix Tab Order /Tabs /S errors"
      },
      {
        href: "/pdf-to-accessible-html",
        label: "PDF to accessible HTML"
      },
      {
        href: "/guides/ada-title-ii-april-2027-checklist",
        label: "ADA Title II 2027 checklist"
      }
    ]
  },
};
