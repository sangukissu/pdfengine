import { SEO_LAST_UPDATED, type GuidePageSpec } from "./types";

export const EDUCATION_GUIDES: Record<string, GuidePageSpec> = {
  "canvas-lms": {
    slug: "canvas-lms",
    path: "/guides/canvas-lms",
    category: "Higher Ed & LMS",
    readingTime: "3 min read",
    standards: [
      "ADA Title II",
      "WCAG 2.1 AA",
      "PDF/UA-1 (ISO 14289-1)"
    ],
    title: "Canvas LMS PDF Accessibility Guide for Instructors",
    metaTitle: "Canvas LMS PDF Accessibility Guide for Instructors",
    metaDescription: "Open a module in student view. Follow the assigned reading link and check whether the file students receive matches the version you reviewed.",
    keywords: [
      "Review Canvas PDFs and course pages"
    ],
    eyebrow: "Higher-ed guide · Canvas LMS",
    h1: "Canvas LMS PDF Accessibility Guide for Instructors",
    intro: "Open a module in student view. Follow the assigned reading link and check whether the file students receive matches the version you reviewed.",
    updatedAt: "2027-01-01",
    takeaways: [
      "Replace a file in a test module, then check links from the syllabus, announcements and assignments.",
      "For a Canvas page, save the pasted content and reopen it before running the editor checker."
    ],
    sections: [
      {
        id: "review-steps",
        heading: "Canvas module links",
        summary: "Replace a file in a test module, then check links from the syllabus, announcements and assignments. A link in an old announcement may still target the original.",
        bullets: [
          "For a PDF, inspect the downloaded file separately. Changing a page heading in Canvas does not repair its attachment."
        ]
      },
      {
        id: "canvas-upload-and-verify",
        heading: "Replacing a file in Canvas",
        summary: "Use the replacement option in your course if available. Confirm that links still open the intended file in student view.",
        steps: [
          {
            title: "Review images and reading order in Review Studio",
            detail: "Faculty confirm subject-specific chart descriptions in the bulk Images tab and spot-check OCR text on scanned pages. Each document includes up to ten post-edit rebuilds."
          }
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
        q: "Does Canvas's built-in Accessibility Checker check uploaded PDFs?",
        a: "The editor checks page content. Download and inspect each linked PDF separately before relying on it."
      },
      {
        q: "Why does Canvas strip images when I paste HTML into the Canvas HTML Editor?",
        a: "An editor may filter embedded data or refer to a private file. Upload approved images to the course and check student access."
      },
      {
        q: "Are scanned textbook chapters uploaded to Canvas legally covered by ADA Title II?",
        a: "First check distribution rights. Use a readable scan and verify its transcription and order against the printed pages."
      },
      {
        q: "How many pages does a typical university course need to remediate?",
        a: "Count assigned pages after removing duplicate files. A typical course length is a poor proxy for your reading list."
      },
      {
        q: "Can our disability services or instructional design team share one page pack across courses?",
        a: "Ask your department to review one module first and agree who will maintain each file when the course is copied."
      },
      {
        q: "Will replacing a PDF via the Ally panel change the file URL in my Canvas Modules?",
        a: "Test the module link and any links in assignments after replacement. They can reference different copies."
      }
    ],
    relatedLinks: [
      {
        href: "/canvas-ally-pdf-fixer",
        label: "Canvas Ally PDF Fixer"
      },
      {
        href: "/guides/scanned-course-syllabi",
        label: "Fixing scanned syllabi & chapters"
      },
      {
        href: "/guides/stem-math-pdfs",
        label: "STEM & math PDF accessibility"
      },
      {
        href: "/guides/ada-title-ii-april-2027-checklist",
        label: "ADA Title II 2027 checklist"
      },
      {
        href: "/alternatives/adobe-acrobat-accessibility",
        label: "Skip Adobe Acrobat Pro"
      }
    ]
  },

  "blackboard-ally": {
    slug: "blackboard-ally",
    path: "/guides/blackboard-ally",
    category: "Higher Ed & LMS",
    readingTime: "3 min read",
    standards: [
      "WCAG 2.1 AA",
      "PDF/UA-1 (ISO 14289-1)",
      "ADA Title II"
    ],
    title: "How to Fix PDF Accessibility Issues in Blackboard Ally",
    metaTitle: "How to Fix PDF Accessibility Issues in Blackboard Ally",
    metaDescription: "Open the feedback for the actual course file. Use the issue description to decide whether to edit the source, replace a scan or repair the tags.",
    keywords: [
      "Understand Blackboard Ally feedback on PDFs"
    ],
    eyebrow: "Higher-ed guide · Blackboard Ally",
    h1: "How to Fix PDF Accessibility Issues in Blackboard Ally",
    intro: "Open the feedback for the actual course file. Use the issue description to decide whether to edit the source, replace a scan or repair the tags.",
    updatedAt: "2027-01-01",
    takeaways: [
      "Use the feedback panel to locate a specific issue.",
      "Record the affected pages and compare the revised upload with the original feedback after processing."
    ],
    sections: [
      {
        id: "review-steps",
        heading: "Ally feedback",
        summary: "Use the feedback panel to locate a specific issue. If the score changes, verify the repair in the file itself and check for unrelated content loss.",
        bullets: [
          "Ask a reader to locate a due date or follow a numbered procedure. A score alone cannot show whether that task works."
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
        q: "Why does Blackboard Ally say 'This PDF is scanned' with a 0% score?",
        a: "Check whether text is selectable. A scan may need recognition and structure before readers can navigate it."
      },
      {
        q: "Does Blackboard Ally's Alternative Formats feature make my original PDF compliant?",
        a: "Alternative formats can help students access material. Inspect the original PDF separately if it remains available."
      },
      {
        q: "Can Blackboard Ally's built-in Quick Fix repair missing table headers?",
        a: "Use available feedback tools for the issues they cover. Complex reading order may require editing the original file."
      },
      {
        q: "Will my students see the red Ally dial while I'm fixing course PDFs?",
        a: "Use student preview to check the actual interface. Visibility of feedback depends on roles and institutional setup."
      },
      {
        q: "Does this workflow also apply to D2L Brightspace and Moodle sites running Ally?",
        a: "Use the same document checks across platforms. Verify replacement and alternative format behavior locally."
      },
      {
        q: "What if a Blackboard course PDF is over 50 pages long?",
        a: "Check the page limit before upload. Divide long readings at meaningful section boundaries and verify references."
      }
    ],
    relatedLinks: [
      {
        href: "/canvas-ally-pdf-fixer",
        label: "Ally PDF error breakdown"
      },
      {
        href: "/guides/scanned-course-syllabi",
        label: "Scanned course syllabi guide"
      },
      {
        href: "/guides/stem-math-pdfs",
        label: "STEM & math PDFs guide"
      },
      {
        href: "/guides/canvas-lms",
        label: "Canvas LMS accessibility guide"
      },
      {
        href: "/free-pdf-accessibility-checker",
        label: "ISO 14289-1 PDF checker"
      }
    ]
  },

  "scanned-course-syllabi": {
    slug: "scanned-course-syllabi",
    path: "/guides/scanned-course-syllabi",
    category: "Higher Ed & LMS",
    readingTime: "3 min read",
    standards: [
      "PDF/UA-1 (ISO 14289-1)",
      "WCAG 2.1 AA",
      "ADA Title II"
    ],
    title: "Convert a Scanned Syllabus to an Accessible Canvas Page",
    metaTitle: "Convert a Scanned Syllabus to an Accessible Canvas Page",
    metaDescription: "Before copying a syllabus into Canvas, compare the OCR text with the printed deadlines, grading weights and instructor contact details.",
    keywords: [
      "Convert a scanned syllabus into a Canvas page"
    ],
    eyebrow: "Higher-ed guide · Scanned syllabi & Canvas",
    h1: "Convert a Scanned Syllabus to an Accessible Canvas Page",
    intro: "Before copying a syllabus into Canvas, compare the OCR text with the printed deadlines, grading weights and instructor contact details.",
    updatedAt: "2027-01-01",
    takeaways: [
      "Compare similar characters in course codes and email addresses.",
      "Separate weekly topics from dates. Check that a holiday or a canceled class has not shifted the remaining schedule."
    ],
    sections: [
      {
        id: "review-steps",
        heading: "Syllabus OCR",
        summary: "Compare similar characters in course codes and email addresses. Check every date, percentage and room number before students receive the page.",
        bullets: [
          "Save the page, reopen it as a student and follow the link to the first assignment."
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
        q: "Does PDFtoUA charge extra per page for scanned PDFs that require OCR?",
        a: "Scans use the same page credits as digital files. Allow extra review time for names, dates and small print."
      },
      {
        q: "How does PDFtoUA handle two-page textbook scans where two book pages appear on one landscape sheet?",
        a: "Check that the left and right pages are read separately. Crop a cleaner source if the reading order crosses the gutter."
      },
      {
        q: "Why doesn't PDFtoUA show word-match counts on scanned pages?",
        a: "An image may have no reliable source text to compare against. Check the recognized words against the image directly."
      },
      {
        q: "Can PDFtoUA fix scans that have faded grey text or dark photocopier shadows around the edges?",
        a: "Faint printing can lose letters. Obtain a clearer scan if a reader cannot confidently identify the original text."
      },
      {
        q: "What if a scanned syllabus or chapter includes highlighted or handwritten margin notes?",
        a: "Use an authorized copy and divide long readings at chapter boundaries. Check course links and printed page references."
      },
      {
        q: "Should I upload a 350-page scanned textbook as one PDF?",
        a: "A 350-page file exceeds the single-file limit. Confirm distribution rights and use manageable assigned sections."
      }
    ],
    relatedLinks: [
      {
        href: "/examples",
        label: "See real 1976 NASA scan before/after"
      },
      {
        href: "/canvas-ally-pdf-fixer",
        label: "Canvas Ally PDF Fixer"
      },
      {
        href: "/guides/blackboard-ally",
        label: "Blackboard Ally guide"
      },
      {
        href: "/guides/stem-math-pdfs",
        label: "Accessible STEM & math PDFs"
      },
      {
        href: "/pdf-accessibility-errors/tagged-pdf-failed",
        label: "Fix 'Tagged PDF — Failed'"
      }
    ]
  },

  "stem-math-pdfs": {
    slug: "stem-math-pdfs",
    path: "/guides/stem-math-pdfs",
    category: "Higher Ed & LMS",
    readingTime: "3 min read",
    standards: [
      "PDF/UA-1 Clause 7.7",
      "WCAG 2.1 AA",
      "W3C MathML"
    ],
    title: "Accessible Math PDFs – Check Equations and Diagrams",
    metaTitle: "Accessible Math PDFs – Check Equations and Diagrams",
    metaDescription: "Test one expression by listening without looking at the source. Can you reconstruct the signs, variables and the extent of each exponent?",
    keywords: [
      "Check equations and diagrams in STEM PDFs"
    ],
    eyebrow: "Higher-ed guide · STEM & Math",
    h1: "Accessible Math PDFs – Check Equations and Diagrams",
    intro: "Test one expression by listening without looking at the source. Can you reconstruct the signs, variables and the extent of each exponent?",
    updatedAt: "2027-01-01",
    takeaways: [
      "Compare x raised to three halves with x cubed divided by two.",
      "In our calculus worksheet test, Orca in Chrome’s PDF viewer lost variables and a fractional exponent even though the PDF tag contained the description."
    ],
    sections: [
      {
        id: "review-steps",
        heading: "Equation grouping",
        summary: "Compare x raised to three halves with x cubed divided by two. If a listener cannot distinguish them, revise the description and test an alternative format.",
        bullets: [
          "The saved editor copy preserved the equation labels in that test. Check the actual course page and PDF separately in the reader your students use."
        ]
      },
      {
        id: "why-stem-pdfs-break-screen-readers",
        heading: "Why math, physics, and LaTeX PDFs fail blind and low-vision students",
        summary: "Visual math typesetting places numerators, exponents, integral limits, and matrix entries at arbitrary 2D coordinates—without semantic <Formula> tags or MathML, screen readers read linear garbage.",
        bullets: [
          "Broken math font CMaps: legacy Computer Modern and Type 3 math fonts map symbols like ∑, ∫, ≤, and α to Private Use Area code points that read aloud as silence or 'box'.",
          "Flattened fractions and exponents: x² + 1/2 frequently gets read as 'x 2 plus 1 2', making exam problems and formulas completely ambiguous.",
          "Multi-column arXiv and IEEE journal papers: untagged two-column papers cause screen readers to read line 1 of column A straight into line 1 of column B.",
          "Unlabeled plots and chemical diagrams: graphs containing data trends, axes, and equilibrium reactions often get exported as dozens of untagged vector path fragments instead of a single <Figure>."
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
        q: "Can PDFtoUA make an existing LaTeX-compiled PDF accessible without editing my .tex source?",
        a: "A rebuild can provide structured formulas and descriptions. Compare each expression to the source before relying on it."
      },
      {
        q: "Can I edit the spoken math description if an equation uses specialized notation?",
        a: "Review the spoken description alongside the visible expression, then listen again after rebuilding it."
      },
      {
        q: "Does PDFtoUA charge a higher rate for STEM math PDFs?",
        a: "There is no separate math rate. Include time for a subject expert to check expressions and diagrams."
      },
      {
        q: "Which format should I give blind STEM students: the PDF/UA-1 or the MathML HTML page?",
        a: "Offer the formats the student can use. Test MathML and PDF speech separately because viewer support varies."
      },
      {
        q: "How does PDFtoUA handle two-column arXiv or IEEE papers?",
        a: "Check where the first column ends and the second begins, especially around wide equations and figures."
      },
      {
        q: "Does PDFtoUA preserve chemical formulas and superscripts/subscripts?",
        a: "Verify subscripts, charges and reaction arrows independently. Ask a subject expert to review ambiguous notation."
      }
    ],
    relatedLinks: [
      {
        href: "/canvas-ally-pdf-fixer",
        label: "Canvas Ally PDF Fixer"
      },
      {
        href: "/pdf-to-accessible-html",
        label: "PDF to accessible HTML (MathML)"
      },
      {
        href: "/pdf-accessibility-errors/character-encoding-tounicode-failed",
        label: "Fix font CMap / PUA errors"
      },
      {
        href: "/pdf-accessibility-errors/figure-missing-alt-text-or-bbox",
        label: "Fix Figure alt-text & BBox errors"
      },
      {
        href: "/guides/scanned-course-syllabi",
        label: "Scanned course readings"
      }
    ]
  },
};
