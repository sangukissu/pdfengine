import { SEO_LAST_UPDATED, type CorePageSpec } from "./types";

export const CORE_TOOL_PAGES: Record<string, CorePageSpec> = {
  "free-pdf-accessibility-checker": {
    slug: "free-pdf-accessibility-checker",
    path: "/free-pdf-accessibility-checker",
    title: "Free Online PDF/UA & Matterhorn Checker (No Windows PAC 2026 Required)",
    metaTitle: "Free Online PDF/UA & Matterhorn Checker (Mac, Linux & Windows)",
    metaDescription:
      "Check any PDF against all 87 automated ISO 14289-1 (PDF/UA-1) & Matterhorn rules on Mac, Linux, or Windows — no Windows PAC 2026 install. Convert 1st file (<=5p) free.",
    keywords: [
      "mac pdf accessibility checker free",
      "free online pdf/ua checker",
      "matterhorn pdf checker mac linux",
      "pac 2026 alternative mac",
      "iso 14289-1 validator online",
      "wcag pdf checker",
    ],
    eyebrow: "Mac, Linux & Windows · No PAC install",
    h1: "Free online PDF/UA & Matterhorn checker.",
    h1Aside: "Works on Mac and Linux — no Windows PAC 2026 required.",
    intro:
      "PAC 2026 (release 26.1) is still Windows-only, leaving Mac, Linux, and Chromebook users stuck guessing whether a PDF passes ISO 14289-1. PDFtoUA runs an instant 9-point local check on your device plus all 87 automated PDF/UA-1 checks on our server — and lets every signed-in account convert 1 complete file (up to 5 pages) free to test Review Studio, rebuilt PDF/UA-1, and Canvas HTML before paying.",
    updatedAt: SEO_LAST_UPDATED,
    keyFacts: [
      {
        label: "Operating systems",
        value: "Mac, Linux, Windows & ChromeOS",
        note: "100% browser-based — no Windows PAC 2026 install or Acrobat plugin.",
      },
      {
        label: "Automated rules",
        value: "All 87 Matterhorn 1.1 checks",
        note: "Plus side-by-side Review Studio for the 47 human-judgment checks.",
      },
      {
        label: "First document free",
        value: "1 full conversion (<=5 pages)",
        note: "Signed-in accounts test PDF/UA-1, WCAG HTML & Canvas snippet free.",
      },
      {
        label: "Pre-check privacy",
        value: "Runs locally first",
        note: "Nothing leaves your device until you start a check or fix; 14-day purge.",
      },
    ],
    visualKind: "checker-sample",
    sections: [
      {
        id: "two-stage-check",
        heading: "How PDFtoUA checks a PDF in two stages",
        summary:
          "PDFtoUA separates instant structural screening from full ISO 14289-1 conformance testing so you get an immediate page count and plain-English triage without waiting for a server queue.",
        paragraphs: [
          "The moment you add a file inside your account, the on-device pre-check reads the file locally—nothing is uploaded yet. In seconds it inspects nine core screen-reader prerequisites: selectable text per page (flagging image-only scans), structure tag presence, document language, display title, marked headings, figure descriptions, table headers, navigation bookmarks on 10+ page documents, and interactive form field tooltips.",
          "It also screens upfront for files that cannot be remediated automatically—password-locked PDFs, dynamic Adobe LiveCycle XFA forms, PDF portfolios, and files over 150 pages—so you never waste money on a blocked document. When you trigger your included full PDF/UA-1 check, PDFtoUA validates every page, font CMap, tag tree node, annotation, and XMP metadata dictionary against ISO 14289-1.",
        ],
        table: {
          caption: "What the 9-point device pre-check catches vs. the full PDF/UA-1 audit",
          headers: ["Accessibility requirement", "Instant on-device pre-check", "Full PDF/UA-1 server audit"],
          rows: [
            [
              "Scanned / image-only pages",
              "Counts exact pages with zero selectable text",
              "Verifies embedded Unicode text & /ToUnicode font CMaps on every glyph",
            ],
            [
              "Tag tree & reading order",
              "Detects missing /MarkInfo and empty structure trees",
              "Checks every text, path, and image object for tagging or /Artifact marking",
            ],
            [
              "Headings hierarchy (H1–H6)",
              "Flags documents with zero marked headings",
              "Catches skipped levels (H1 → H3), empty headings, and wrong opening level",
            ],
            [
              "Tables (TH / TD / Scope)",
              "Flags tagged tables missing TH header cells",
              "Validates row/column regularity, /Scope attributes, and cell header associations",
            ],
            [
              "Images & decorative graphics",
              "Counts figures missing /Alt descriptions",
              "Verifies /Alt text, /BBox bounding boxes, and /Artifact status on decorative paths",
            ],
            [
              "Metadata, title & language",
              "Checks /Title, /DisplayDocTitle, and catalog /Lang",
              "Validates XMP pdfuaid:part=1 identifier, dc:title, and BCP-47 language tags",
            ],
            [
              "Links & fillable form fields",
              "Flags unlabeled widgets and printed flat blanks",
              "Checks <Form>/<Link> tag nesting, /StructParent, /TU tooltip, /AP, and /Tabs /S",
            ],
          ],
        },
      },
      {
        id: "why-acrobat-misses-errors",
        heading: "Why a PDF passes Adobe Acrobat's checker but still fails strict audits",
        summary:
          "Adobe Acrobat Pro's built-in Accessibility Checker tests roughly 32 high-level heuristics and skips dozens of ISO 14289-1 structural, font-encoding, and annotation-nesting rules that PAC 2026, Canvas Ally, and government auditors reject.",
        paragraphs: [
          "Teams routinely send out a PDF with all green checkmarks in Acrobat, only to have a university LMS, state agency, or PAC 2026 validator return hundreds of red errors. Acrobat does not strictly enforce the XMP PDF/UA identifier, often overlooks untagged vector lines and table borders (path objects not marked as /Artifact), skips deep font CMap and Private Use Area glyph checks, and allows mismatched /StructParent references on links and form widgets.",
          "Conversely, every document rebuilt by PDFtoUA is tested against all 87 automated ISO 14289-1 checks before download is unlocked — and if your original PDF already passes with zero errors when you click Fix, every page credit (or your free trial) returns automatically to your account.",
        ],
        table: {
          caption: "Adobe Acrobat Built-in Checker vs. PAC 2026 vs. PDFtoUA",
          headers: ["Capability", "Adobe Acrobat Checker", "PAC 2026 (Desktop)", "PDFtoUA"],
          rows: [
            ["Operating system", "Windows / macOS (paid license)", "Windows desktop only", "Any browser (Mac, Windows, Chromebook)"],
            ["Tests full ISO 14289-1 (PDF/UA-1)", "Partial (~32 heuristic checks)", "Yes (strict Matterhorn rules)", "Yes (full rule set, plain English)"],
            ["Catches untagged paths & font CMaps", "Frequently missed", "Yes", "Yes"],
            ["Flags statutory / XFA / locked forms", "No upfront triage", "Error codes only", "Plain-English triage before spend"],
            ["Fixes errors automatically", "Manual tag-tree work required", "Checker only (cannot fix)", "Rebuilds PDF/UA-1 + WCAG HTML + Web Form"],
            ["Human review workflow", "Tag tree & Reading Order panels", "Screen Reader Preview", "Side-by-side Studio + Read-aloud script"],
          ],
        },
      },
      {
        id: "automated-vs-human",
        heading: "What automated PDF checkers can verify — and why 47 checks still need human eyes",
        summary:
          "Matterhorn Protocol 1.1 defines 136 failure conditions across 31 checkpoints: 87 (64%) can be verified by software, 47 (34.6%) require human judgment, and 2 (1.5%) have no specific test — so no automated tool alone can promise 100% compliance.",
        paragraphs: [
          "An automated validator can prove with mathematical certainty that every font carries a valid Unicode mapping, every heading nests without skipping levels, every figure carries an /Alt string, every table header declares /Scope, and every interactive widget sits inside a tagged <Form> element with tab order set to document structure.",
          "What software cannot judge is meaning: whether an AI-drafted chart description explains the key trend accurately, whether two columns read in natural sequence on a crooked scan, or whether a faded email address misread a character. That is why every PDFtoUA rebuild passes all 87 automated PDF/UA-1 checks and opens straight into side-by-side Review Studio (with unlimited free rebuilds) so you finish the human spot-check in about 2 minutes.",
        ],
        callout: {
          tone: "neutral",
          title: "Scope honesty: technical verification vs. legal advice",
          body: "Automated PDF/UA-1 validation proves technical conformance to ISO 14289-1 structural rules. Before publishing under ADA Title II, Section 508, AODA, or the European Accessibility Act, always review image descriptions, complex tables, and reading order in Review Studio.",
        },
      },
      {
        id: "real-benchmark-examples",
        heading: "Real public PDFs audited and verified to zero failed checks",
        summary:
          "Every benchmark shown on PDFtoUA is a real public-domain government, court, or university document processed through the exact same pipeline paid accounts run—with zero hand-touchups.",
        bullets: [
          "U.S. Courts Subpoena Form (AO 88, 3 pages): 859 failed ISO 14289-1 checks reduced to 0 failed checks (18,306 passed checks), with 1,428 of 1,435 words and 29 of 29 numbers matched plus interactive fillable PDF fields and a WCAG 2.1 AA web form.",
          "NASA Technical Report CR-2674 (1976 image-only scan): 346 failed ISO 14289-1 checks reduced to 0 failed checks (1,982 passed checks) with full Vision OCR, restored reading order, and side-by-side review.",
          "Public University 20-Page Biology Syllabus: 1,004 failed ISO 14289-1 checks reduced to 0 failed checks, 32 properly nested headings, 122 tagged links, and 100% numeric recall.",
          "Municipal Board Agenda Packets (20 to 102 pages): 148 to 434 failed checks reduced to 0 failed checks with automatic 50-page splitting for packets over 50 pages.",
        ],
      },
    ],
    scopeDisclosure: {
      handlesWell: [
        "Course syllabi, scanned textbook chapters, journal articles, and STEM handouts",
        "Municipal council agendas, school board packets, budgets, and policy manuals",
        "Internal intake, registration, consent, and HR forms (rebuilt as fillable PDF/UA-1 + HTML web form)",
        "Multilingual documents across Latin, Arabic/Hebrew (RTL), CJK, Cyrillic, Greek, Devanagari, and Thai",
      ],
      upfrontLimits: [
        "Password-locked PDFs, dynamic Adobe LiveCycle XFA forms, PDF portfolios, and oversized CAD maps/blueprints are flagged and blocked upfront at $0.",
        "Files over 150 pages must be split before uploading; 51–150 page packets are split automatically into 50-page jobs.",
        "PDFtoUA uses semantic reflow rather than millimeter-locked in-place tagging—do not use reflowed PDFs for statutory court or tax filings whose official box coordinates are mandated by law.",
      ],
    },
    howToTitle: "How to audit a PDF for ISO 14289-1 and WCAG 2.1 AA compliance",
    howToSteps: [
      {
        title: "Create a free account and select your PDF",
        detail: "Sign in with a 6-digit email code (no credit card needed) and drop your PDF into /fix. Your browser immediately runs the 9-point local pre-check without uploading the file.",
      },
      {
        title: "Review the plain-English pre-check and triage status",
        detail: "Check page count, scanned pages without selectable text, missing tags, form field gaps, and any upfront scope disclosures (such as digital signatures or statutory forms).",
      },
      {
        title: "Run your included full PDF/UA-1 audit",
        detail: "Click 'Run the full PDF/UA check first, free' to test every page on our server against the full ISO 14289-1 rule set and inspect every failing clause.",
      },
      {
        title: "Convert your first file free (up to 5 pages) and spot-check in Review Studio",
        detail: "Click 'Fix free' on any document up to 5 pages (or pick a non-expiring pack from $24 for 60 pages) to rebuild a PDF/UA-1 passing all 87 automated checks plus a WCAG 2.1 AA web page and Canvas HTML — then review images and reading order in ~2 minutes.",
      },
    ],
    faqs: [
      {
        q: "Why did my PDF pass Adobe Acrobat's accessibility checker but still fail PAC 2026 or Canvas Ally?",
        a: "Adobe Acrobat's built-in checker evaluates roughly 32 high-level heuristics and skips strict ISO 14289-1 rules — such as missing pdfuaid:part=1 XMP metadata, untagged path objects (lines/borders), invalid font /ToUnicode CMaps, and unnested link or form annotations. PDFtoUA audits all 87 automated ISO 14289-1 checks so there are no surprises.",
      },
      {
        q: "Does the accessibility checker cost anything to try?",
        a: "Every signed-in account includes unlimited local 9-point browser quick checks, 1 complete document conversion free (up to 5 pages — with Review Studio, PDF/UA-1, WCAG HTML, and Canvas snippet), plus 1 free full server audit for longer files. No credit card is required to sign up. Paid packs start at $24 for 60 pages ($0.40/p) down to $899 for 5,000 pages ($0.18/p), or $49/mo for agencies (200 rolling pages/mo).",
      },
      {
        q: "Does checking my PDF upload private documents to a server?",
        a: "Not during the initial quick check — it runs 100% locally in your browser. Your file uploads only when you start a server audit or conversion. Uploaded files auto-delete after 14 days, or immediately when you click 'Delete my files now'. Built for public and instructional files only (never upload FERPA student records or HIPAA/PHI patient data).",
      },
      {
        q: "What happens if I start a fix on a PDF that already passes PDF/UA-1?",
        a: "Every job runs all 87 automated ISO 14289-1 checks first. If your document already passes with zero failed checks, the job stops immediately and every page credit (or your free trial) returns automatically.",
      },
      {
        q: "Can this checker test scanned PDFs where I cannot highlight text?",
        a: "Yes. Both the local quick check and full audit detect exactly which pages contain images of text with no selectable Unicode text layer. When you remediate, PDFtoUA runs Vision OCR, straightens rotated scans, splits two-page spreads, excludes decorative stamps/letterheads, and rebuilds real selectable text.",
      },
      {
        q: "Does checking a PDF work on Mac, Chromebook, or Linux without Windows PAC 2026?",
        a: "Yes. PAC 2026 (release 26.1) is still a Windows-only desktop application, and CommonLook requires Windows Adobe Acrobat plugins. PDFtoUA runs completely in Chrome, Safari, Firefox, or Edge on macOS, Linux, Windows, and Chromebook.",
      },
      {
        q: "Does passing automated PDF/UA-1 checks mean my PDF is legally ADA Title II or Section 508 compliant?",
        a: "Automated checks verify every machine-testable structural rule in ISO 14289-1 (tags, headings, table scope, font mappings, language, title, tab order, form bindings). Legal compliance under ADA Title II, Section 508, AODA, and the EAA also requires accurate human-reviewed alt text, logical reading order, and verified OCR on scanned pages—all of which you can inspect and edit for free inside Review Studio before publishing.",
      },
      {
        q: "What is the maximum file size and page count the checker supports?",
        a: "PDFtoUA checks and remediates files up to 50 MB and 150 pages. Documents between 51 and 150 pages are automatically processed in 50-page ranges so validation remains fast and reliable.",
      },
    ],
    relatedLinks: [
      { href: "/pdf-accessibility-errors", label: "PDF/UA & PAC 2026 error encyclopedia", note: "Plain-English fixes for the 30 most common failures" },
      { href: "/guides/pdf-ua-vs-wcag", label: "PDF/UA-1 vs. WCAG 2.1 AA", note: "How the two standards overlap and differ" },
      { href: "/examples", label: "Real before and after files", note: "Inspect raw Form AO 88 and NASA CR-2674 outputs" },
      { href: "/pdf-remediation-cost-calculator", label: "PDF remediation cost calculator", note: "Compare PDFtoUA vs. agencies and Acrobat hours" },
      { href: "/alternatives/adobe-acrobat-accessibility", label: "Without Adobe Acrobat Pro", note: "Why rebuilding beats manual tag-tree repairs" },
    ],
  },

  "pdf-to-accessible-html": {
    slug: "pdf-to-accessible-html",
    path: "/pdf-to-accessible-html",
    title: "Convert PDF to Accessible HTML (WCAG 2.1 AA Web Pages)",
    metaTitle: "Convert PDF to Accessible HTML (WCAG 2.1 AA) — Clean Owned Files",
    metaDescription:
      "Turn scanned or untagged PDFs into clean, responsive WCAG 2.1 AA HTML5 web pages with semantic headings, data tables, MathML, and zero third-party scripts.",
    keywords: [
      "pdf to accessible html",
      "convert pdf to wcag html",
      "accessible html from pdf",
      "replace pdf with html ada title ii",
      "pdf to canvas html",
      "pdf to wordpress accessible page",
    ],
    eyebrow: "PDF to accessible HTML",
    h1: "Turn any PDF into a WCAG 2.1 AA web page.",
    h1Aside: "Clean HTML you host and own forever.",
    intro:
      "Publishing real HTML instead of a rigid PDF is the single highest-impact accessibility upgrade for mobile readers and assistive technology—and the DOJ explicitly highlights HTML as a primary path for ADA Title II compliance. Every PDFtoUA job delivers a standalone WCAG 2.1 AA HTML5 page, a CMS/Canvas paste snippet, and a zero-error PDF/UA-1 file together.",
    updatedAt: SEO_LAST_UPDATED,
    keyFacts: [
      {
        label: "HTML conformance",
        value: "WCAG 2.1 Level AA",
        note: "Semantic landmarks, skip link, >= 4.5:1 contrast, 320px reflow.",
      },
      {
        label: "Vendor lock-in",
        value: "Zero scripts or overlays",
        note: "Self-contained HTML & CSS files that stay live even if you never pay again.",
      },
      {
        label: "CMS & LMS ready",
        value: "Canvas, WP, Drupal, CivicPlus",
        note: "Clean semantic body markup that inherits your site's stylesheet.",
      },
      {
        label: "Dual delivery",
        value: "HTML + PDF/UA-1 + Web Form",
        note: "All formats generated from one conversion — 1st doc free (≤5p), then $0.18–$0.40/p.",
      },
    ],
    visualKind: "html-outputs",
    sections: [
      {
        id: "why-html-beats-pdf",
        heading: "When should you convert a PDF to HTML instead of only fixing the PDF?",
        summary:
          "Convert a PDF to HTML whenever residents, students, or customers read the document on phones, fill out information online, or navigate long policies—and keep a downloadable PDF/UA-1 alongside it when printing or archiving is required.",
        paragraphs: [
          "Even a perfectly tagged PDF/UA-1 document suffers from fixed paper geometry on smartphones: readers must pinch and zoom horizontally across multi-column layouts, and WCAG 2.1 Success Criterion 1.4.10 (Reflow at 320 CSS pixels) is notoriously difficult to satisfy inside mobile PDF viewers.",
          "Native HTML solves reflow, browser zoom to 200%, custom user stylesheets, dark/high-contrast OS modes, instant search engine indexing, and built-in browser translation in one stroke. Because PDFtoUA generates both the standalone HTML5 web page and the verified PDF/UA-1 from the same normalized document structure, your team never has to maintain two separate copies by hand.",
        ],
        table: {
          caption: "Decision matrix: Publishing Accessible HTML vs. Remediated PDF/UA-1 vs. Both",
          headers: ["Document type", "Recommended format", "Why"],
          rows: [
            ["Course syllabi, policies & handbooks", "HTML page + PDF/UA-1 download", "Students search and read HTML on phones; PDF supports offline printing."],
            ["Public notices, FAQs & library guides", "Accessible HTML primary", "Indexed by Google, mobile-friendly, and fastest to update in CMS."],
            ["Intake, permit & registration forms", "WCAG HTML web form + fillable PDF", "Native HTML inputs beat PDF viewers on mobile and screen readers."],
            ["Council agendas & board packets", "PDF/UA-1 + HTML archive page", "Meets public-record download norms while giving screen readers crisp navigation."],
            ["Official court / IRS statutory forms", "Official PDF + accessible HTML alongside", "Preserves legally mandated filing geometry while offering an accessible alternative."],
          ],
        },
      },
      {
        id: "inside-the-html-output",
        heading: "What is inside the HTML5 file PDFtoUA exports?",
        summary:
          "Every exported page.html is a self-contained, script-free WCAG 2.1 AA document built around W3C landmarks, strict heading hierarchy, accessible data tables, native MathML equations, and guaranteed contrast ratios.",
        bullets: [
          "Landmarks and bypass blocks: <a class='skip-link' href='#main-content'>, semantic <main>, <header>, <nav>, and strictly nested <h1> through <h6> headings with zero skipped levels.",
          "WCAG 1.4.3 & 1.4.11 contrast enforced automatically: primary text at 17.7:1 (#111827 on #FFFFFF), headings at 19.0:1, links underlined at 6.70:1 (#1D4ED8), and form input borders >= 7.2:1. Colored emphasis words retain bold weight so color is never the sole cue (WCAG 1.4.1).",
          "Accessible tables (W3C H43): <table> elements wrapped in keyboard-focusable scrollable containers (.table-wrap) with <thead>, <th scope='col'> / <th scope='row'>, and explicit id/headers bindings on complex multi-level spans.",
          "STEM math and figures: equations render as native W3C <math> MathML paired with spoken aria-label text; diagrams and charts are cropped crisply from the source PDF with your reviewed alt text (or hidden cleanly as decorative).",
          "Bidirectional footnotes and language spans: footnote references link forward and back (#fn-N / #fnref-N), and inline Arabic, Hebrew (dir='rtl'), CJK, Cyrillic, Greek, Devanagari, and Thai passages receive automatic BCP-47 lang attributes (WCAG 3.1.2).",
          "Zero overlay JavaScript: no third-party widgets, no tracking pixels, no hosted iframe lock-in. Host it on your own server or paste the CMS snippet into Canvas, WordPress, Drupal, or CivicPlus.",
        ],
      },
      {
        id: "platform-paste-workflows",
        heading: "How to publish converted HTML in Canvas, WordPress, Drupal, and CivicPlus",
        summary:
          "Every PDFtoUA job includes both a full standalone page.html (for direct web hosting) and a stripped body-only canvas.html snippet designed to paste cleanly into any CMS or LMS rich-text code editor.",
        steps: [
          {
            title: "Canvas & Blackboard LMS",
            detail: "Click Copy for Canvas in PDFtoUA, open your Canvas Page, switch to the HTML Editor (</>), and paste. Canvas preserves headings, lists, tables, and links cleanly—for image-heavy PDFs where Canvas strips pasted inline images, upload the matching PDF/UA-1 file or attach the cropped PNGs from the ZIP bundle.",
          },
          {
            title: "WordPress (Gutenberg / Classic)",
            detail: "Insert a Custom HTML block (or paste into the Code Editor) using the clean semantic snippet, then link the matching PDF/UA-1 download button from your Media Library for visitors who want a printable copy.",
          },
          {
            title: "Drupal & CivicPlus",
            detail: "Switch the Body field text format to Full HTML, paste the semantic body markup, verify images are uploaded to your media folder from the ZIP bundle, and publish—zero recurring hosted-viewer subscription required.",
          },
        ],
      },
      {
        id: "owned-html-vs-hosted-viewers",
        heading: "Owned HTML files vs. hosted JavaScript PDF viewers",
        summary:
          "Hosted PDF overlay viewers inject a third-party script that stops working the day you cancel your annual contract; PDFtoUA exports real HTML and PDF/UA-1 files you host on your own domain permanently.",
        paragraphs: [
          "Several municipal vendors sell JavaScript snippets that intercept PDF links on your site and render a remote transcript viewer on their servers. While convenient to toggle on, that architecture leaves your original PDFs unfixed, creates permanent subscription lock-in, breaks if someone shares a direct PDF link or downloads the file for offline reading, and fails when third-party scripts are blocked.",
          "Downloading clean HTML5 and a verified PDF/UA-1 file gives you permanent digital assets: Google indexes the HTML under your own domain URL, residents get fast native mobile pages, and your compliance investment never expires.",
        ],
      },
    ],
    scopeDisclosure: {
      handlesWell: [
        "Multi-column academic articles, scanned book chapters, syllabi, and research reports",
        "Municipal policies, ordinances, public notices, meeting agendas, and annual reports",
        "Documents with complex tables, footnotes, lists, foreign-language phrases, and STEM equations",
        "Fillable and printed intake forms (exported as script-free WCAG 2.1 AA HTML5 web forms)",
      ],
      upfrontLimits: [
        "Graphic marketing brochures or event flyers are converted into clean semantic reading layouts rather than pixel-identical CSS posters.",
        "Canvas's HTML sanitizer strips pasted base64/inline images; for image-heavy documents in Canvas, upload the companion PDF/UA-1 or attach the cropped PNGs included in the ZIP download.",
        "Always spot-check OCR text on scanned pages and domain-specific figure descriptions inside Review Studio before publishing.",
      ],
    },
    howToTitle: "How to convert a PDF into a WCAG 2.1 AA HTML web page",
    howToSteps: [
      {
        title: "Upload your PDF inside /fix",
        detail: "Sign in and drop any digital or scanned PDF up to 150 pages to run the instant pre-check. Convert your first document (up to 5 pages) free, or pick a non-expiring pack from $24.",
      },
      {
        title: "Extract structure, tables, equations, and cropped figures",
        detail: "PDFtoUA reads both the embedded text layer and visual layout, fixes multi-column order, rotates sideways scans, stitches split tables, and drafts alt text.",
      },
      {
        title: "Review and refine in Review Studio",
        detail: "Check headings, table headers, cropped image descriptions, and the Read-aloud screen-reader script side by side with the original pages—rebuilds are unlimited and free.",
      },
      {
        title: "Download standalone HTML, Canvas snippet, and PDF/UA-1",
        detail: "Export page.html, copy the CMS/Canvas snippet, grab web-form.html (for forms), and download the verified PDF/UA-1 together in one ZIP.",
      },
    ],
    faqs: [
      {
        q: "Is converting a PDF to HTML better than remediating a PDF for ADA Title II?",
        a: "For most text-heavy policies, syllabi, guides, and forms, HTML is easier to read on mobile phones, naturally satisfies WCAG 2.1 AA reflow (1.4.10), and improves site search. Because PDFtoUA includes both a standalone WCAG 2.1 AA web page and a PDF/UA-1 file passing all 87 automated checks in every conversion (first document up to 5 pages free, packs $0.18–$0.40/page), you can publish HTML as the primary page and offer the accessible PDF for printing.",
      },
      {
        q: "Do my exported HTML pages stop working if I stop using PDFtoUA?",
        a: "Never. Every HTML file is completely self-contained with inline semantic CSS and zero third-party scripts, API calls, or hosted viewers. Once downloaded, you own the files permanently with no recurring fees.",
      },
      {
        q: "Does PDF-to-HTML conversion work on scanned PDFs where text cannot be highlighted?",
        a: "Yes. Scanned pages are automatically deskewed, two-page book spreads are split left to right, and Vision OCR extracts text, headings, tables, and equations while cropping figures cleanly for alt text.",
      },
      {
        q: "How are data tables and math equations represented in the exported HTML?",
        a: "Data tables use proper <thead>, <th scope='col'> / <th scope='row'>, and W3C H43 id/headers bindings inside keyboard-scrollable containers so mobile users never lose page reflow. Math equations render as native W3C <math> MathML paired with spoken aria-label descriptions.",
      },
      {
        q: "Will pasting the HTML snippet into WordPress or Canvas break my existing site theme?",
        a: "No. The Canvas/CMS snippet outputs clean semantic HTML elements (<h2>, <p>, <ul>, <table>, <figure>) without bloated inline font overrides or absolute-positioned PDF-to-HTML div soup, so it inherits your site's own typography and spacing.",
      },
      {
        q: "What happens to images inside my PDF when converting to HTML?",
        a: "Informative charts, diagrams, and photos are cropped cleanly from the source PDF and bundled with your reviewed alt text. Purely decorative borders, watermarks, and repeated headers/footers are stripped automatically, and you can toggle any image to decorative in Review Studio.",
      },
      {
        q: "Does PDFtoUA preserve HTML accessibility for right-to-left and multilingual PDFs?",
        a: "Yes. The HTML compiler sets the document lang attribute (WCAG 3.1.1), adds inline lang spans for foreign-script phrases (WCAG 3.1.2), and applies proper dir='rtl' directionality for Arabic and Hebrew content.",
      },
    ],
    relatedLinks: [
      { href: "/alternatives/docaccess", label: "PDFtoUA vs. DocAccess", note: "Owned HTML & PDFs vs. hosted viewer lock-in" },
      { href: "/guides/wordpress", label: "WordPress PDF accessibility guide", note: "Replacing broken media-library PDFs cleanly" },
      { href: "/guides/drupal", label: "Drupal PDF accessibility workflow", note: "HTML-first publishing for universities & states" },
      { href: "/accessible-pdf-forms", label: "Accessible PDF & HTML web forms", note: "Script-free WCAG 2.1 AA web forms from PDFs" },
      { href: "/guides/ada-title-ii-april-2027-checklist", label: "ADA Title II 2027 checklist", note: "April 26, 2027 & 2028 deadlines and exceptions" },
    ],
  },

  "canvas-ally-pdf-fixer": {
    slug: "canvas-ally-pdf-fixer",
    path: "/canvas-ally-pdf-fixer",
    title: "Fix Red & Orange Canvas Ally PDF Scores Without Adobe Acrobat",
    metaTitle: "Fix Red Canvas Ally PDF Scores Without Adobe Acrobat Pro",
    metaDescription:
      "Turn 0% red and orange Canvas Ally course PDFs, scanned book chapters, syllabi, and STEM readings into green PDF/UA-1 files and Canvas Pages in minutes.",
    keywords: [
      "canvas ally pdf fixer",
      "fix red canvas ally score",
      "canvas ally pdf untagged",
      "canvas ally scanned pdf 0%",
      "how to fix red dial in canvas ally",
      "accessible course pdf canvas",
    ],
    eyebrow: "Higher education & faculty",
    h1: "Turn red Canvas Ally PDF dials green.",
    h1Aside: "Without fighting Adobe Acrobat tag trees.",
    intro:
      "Every Canvas Ally red gauge on a scanned chapter, syllabus, or STEM handout means students using screen readers cannot navigate headings, read tables, or even select text. PDFtoUA rebuilds failing course PDFs into PDF/UA-1 documents (passing all 87 automated checks) and paste-ready Canvas Pages in minutes — starting with 1 free document (up to 5 pages) or $89 for an entire 300-page semester.",
    updatedAt: SEO_LAST_UPDATED,
    keyFacts: [
      {
        label: "Ally PDF checks covered",
        value: "All 8 core criteria",
        note: "OCR text, tags, language, title, headings, alt text, table headers, contrast.",
      },
      {
        label: "Dual Canvas output",
        value: "Accessible PDF + Canvas HTML",
        note: "Replace the file directly in Ally or paste straight into a Canvas Page.",
      },
      {
        label: "Semester pack",
        value: "$89 for 300 pages",
        note: "$0.30/page on a department P-card—no IT ticket or annual contract.",
      },
      {
        label: "STEM & scans ready",
        value: "Math + two-page spreads",
        note: "Splits crooked book scans, strips JSTOR/ERIC stamps, speaks equations.",
      },
    ],
    visualKind: "ally-matrix",
    sections: [
      {
        id: "why-ally-flags-pdfs",
        heading: "What every red Canvas Ally PDF error actually means—and why Ally's Quick Fix stalls",
        summary:
          "Anthology Ally scores PDFs from 0% to 100% across eight structural checks; while Ally's built-in Quick Fix handles simple titles or basic OCR, it cannot repair missing table headers, broken reading order, multi-column scans, or STEM equations.",
        paragraphs: [
          "University instructional designers hear the same complaint every term: faculty click the red Ally dial, add a title or run basic OCR, and the score stays stuck in orange or red because the underlying PDF is still untagged, has skipped heading levels, lacks table header scope, or has low-contrast scanned ink.",
          "When you no longer have the original Word document—or when the reading is a 1990s scanned book chapter, a publisher PDF, or a LaTeX math handout—fixing tags manually inside Adobe Acrobat Pro takes 15 to 45 minutes per file. PDFtoUA extracts every visual block and text span, rebuilds a clean ISO 14289-1 tag tree from scratch, enforces >= 4.5:1 text contrast, and gives you a side-by-side Review Studio to confirm image descriptions in seconds.",
        ],
      },
      {
        id: "replace-pdf-vs-canvas-page",
        heading: "Should you replace the PDF in Canvas or paste a native Canvas Page?",
        summary:
          "Use a native Canvas Page for text-focused syllabi and weekly assignment sheets; upload the rebuilt accessible PDF/UA-1 when students need equations, cropped figures, pagination, or offline downloads.",
        table: {
          caption: "Choosing between uploading the rebuilt PDF vs. pasting a Canvas Page",
          headers: ["Course material", "Best Canvas workflow", "Why"],
          rows: [
            ["Course syllabus & grading schedule", "Paste Canvas HTML Page + link PDF", "Mobile Canvas app renders native pages cleanly; PDF stays downloadable."],
            ["Scanned book chapters & JSTOR articles", "Replace PDF directly via Ally dial", "Preserves cropped diagrams, footnotes, and downloadable reading workflow."],
            ["STEM problem sets & calculus handouts", "Upload rebuilt PDF/UA-1 (or host HTML)", "Keeps crisp rendered equations paired with spoken screen-reader descriptions."],
            ["Exported PowerPoint lecture decks", "Replace PDF via Ally dial", "Recovers slide titles, bullet hierarchy, and figure descriptions in order."],
            ["Multi-page research readings with tables", "Replace PDF directly via Ally dial", "Proper <TH> column/row headers pass Ally and work in JAWS/NVDA/VoiceOver."],
          ],
        },
        callout: {
          tone: "warn",
          title: "Important Canvas editor note about images",
          body: "Canvas's Rich Content Editor strips pasted inline images for security. When a course PDF contains diagrams, charts, or scientific figures, upload the rebuilt PDF/UA-1 directly through the Ally dial (or upload the cropped PNGs from your ZIP bundle into Canvas Files).",
        },
      },
      {
        id: "stem-and-library-scans",
        heading: "Built for real course reserves: crooked book scans, JSTOR stamps, and STEM math",
        summary:
          "Course readings are rarely clean Word exports—PDFtoUA automatically straightens sideways photocopies, splits two-page textbook spreads, strips repeated library watermarks, and converts equations into spoken screen-reader descriptions.",
        bullets: [
          "Two-page book spreads split automatically left-to-right so screen readers never read line 1 of page 14 straight into line 1 of page 15.",
          "Repeated JSTOR, ERIC, ProQuest, and 'CONFIDENTIAL / DRAFT' watermarks and running page headers are marked as decorative artifacts so assistive technology stops announcing them mid-sentence.",
          "Multi-column academic papers are segmented into column zones before ordering text blocks, keeping reading flow accurate across two- and three-column journal pages.",
          "Mathematical formulas are tagged as <Formula> elements with spoken alt text in the PDF and W3C MathML in HTML, and every chart is cropped into the Studio Images tab for fast faculty verification.",
        ],
      },
      {
        id: "department-budget-math",
        heading: "What fixing a full Canvas course costs on a department P-card",
        summary:
          "A typical 15-week course has 120 to 300 pages of failing PDFs — costing $89 in PDFtoUA (with credits that never expire) compared to $600–$3,000 through a manual remediation vendor or 20+ hours of faculty labor in Acrobat.",
        table: {
          caption: "Real course remediation budget examples (no annual contract)",
          headers: ["Higher-ed use case", "Typical pages", "PDFtoUA cost", "Manual vendor ($5–$15/p)"],
          rows: [
            ["First syllabus test (up to 5 pages)", "5 pages", "Free (1st document trial)", "$25 – $75"],
            ["Single syllabus + 3 handouts", "20 pages", "$24 Starter (60p pack, 40p left)", "$100 – $300"],
            ["One faculty member's full course", "300 pages", "$89 ($0.30/p pack)", "$1,500 – $4,500"],
            ["Academic department (5–10 courses)", "1,500 pages", "$349 ($0.23/p pack)", "$7,500 – $22,500"],
            ["Disability services office (academic year)", "5,000 pages", "$899 ($0.18/p, under $1,000 P-card)", "$25,000 – $75,000"],
            ["Whole college ADA Title II backlog", "5,000+ pages", "Custom quote (invoice or PO)", "$150,000+"],
          ],
        },
      },
    ],
    scopeDisclosure: {
      handlesWell: [
        "Scanned textbook chapters, course packs, and photocopied primary sources",
        "Syllabi with complex grading rubrics, schedules, and embedded links",
        "STEM PDFs with calculus, physics, chemistry equations, and lab diagrams",
        "Exported PowerPoint / Keynote / Google Slides lecture handouts",
      ],
      upfrontLimits: [
        "Rebuilt PDFs use clean, high-contrast reflowed typography rather than preserving original photocopy page numbers millimeter-for-millimeter.",
        "Faculty should always spot-check AI-drafted alt text on specialized scientific charts and verify OCR spelling on noisy 1970s scans in Review Studio before uploading to Canvas.",
        "Files over 150 pages (such as full scanned textbooks) should be split by chapter before upload—which also helps students download only the week's assigned chapter.",
      ],
    },
    howToTitle: "How to turn a red Canvas Ally PDF dial green in under 5 minutes",
    howToSteps: [
      {
        title: "Download the failing PDF from Canvas Files",
        detail: "In your Canvas course, click the red or orange Ally indicator next to the PDF (or open Files) and download the original PDF.",
      },
      {
        title: "Run the instant pre-check and rebuild in PDFtoUA",
        detail: "Drop the PDF into /fix. Your first document (up to 5 pages) is free; longer files use non-expiring pack credits (from $24 for 60 pages). PDFtoUA rebuilds and verifies all 87 automated ISO 14289-1 checks.",
      },
      {
        title: "Spot-check figures and reading order in Review Studio",
        detail: "Open the Images tab to confirm or tweak descriptions on charts and diagrams, and skim the Read-aloud tab—especially on scanned chapters.",
      },
      {
        title: "Upload the fixed PDF through the Ally feedback panel",
        detail: "Back in Canvas, click the red Ally gauge, drop the downloaded accessible.pdf into the 'Upload a version with...' box, and watch the gauge re-score to green.",
      },
    ],
    faqs: [
      {
        q: "How do I replace a failing PDF inside Canvas without breaking links in Modules or Assignments?",
        a: "Click the red or orange Ally dial directly beside the file inside your Canvas Module, Page, or Files list, then drop your rebuilt PDF into Ally's 'Drop file to upload' replacement box. Ally replaces the file in place across every module link automatically.",
      },
      {
        q: "Why does a 0% scanned PDF stay orange even after I run OCR in Adobe Acrobat?",
        a: "Running OCR only adds invisible text behind the scanned image—it does not add structural tags (<H1>, <P>, <Table>, <TH>), fix skipped heading levels, add alt text to figures, set document language/title, or guarantee text contrast. PDFtoUA rebuilds the entire tagged document cleanly in one pass.",
      },
      {
        q: "Will a rebuilt PDF reach 100% green in Canvas Ally?",
        a: "Every rebuilt PDF clears all automated ISO 14289-1 structural rules (selectable text, tags, language, title, sequential headings, table headers, contrast, and figure alt text). If you confirm or customize every image description in Review Studio before downloading, the file addresses every automated check Ally evaluates.",
      },
      {
        q: "Can faculty buy a 300-page pack on a university P-card without waiting for IT procurement?",
        a: "Yes. Every self-serve pack — from Starter ($24 / 60p) and Pro ($89 / 300p) up to Department ($899 / 5,000p) — stays safely under standard $1,000 P-card single-transaction limits with instant emailed receipts. Need 5,000+ pages, a tax-exempt invoice, or a PO? Request one directly on our procurement page.",
      },
      {
        q: "Are student or faculty course files used to train AI models?",
        a: "No. Uploaded files are processed through Google's paid Gemini API, which contractually does not use customer inputs or outputs to train or improve Google's models. Files are deleted automatically after 14 days, or immediately whenever you click 'Delete my files now'. Do not upload private student records (FERPA).",
      },
      {
        q: "Does this work for Blackboard Learn, D2L Brightspace, and Moodle with Anthology Ally too?",
        a: "Yes. Anthology Ally runs the exact same PDF accessibility engine across Canvas, Blackboard Learn, D2L Brightspace, and Moodle. Replacing the PDF inside any Ally feedback panel follows the same workflow.",
      },
      {
        q: "What if a scanned chapter has handwritten professor notes in the margins?",
        a: "Printed text, typed equations, and standard figures extract cleanly; messy cursive margin notes on photocopies should be inspected in the side-by-side Review Studio so you can edit or remove stray margin annotations before publishing.",
      },
      {
        q: "Do unused pages expire at the end of the semester?",
        a: "No. Page credits never expire and there is no recurring monthly subscription. Buy a 300-page or 1,500-page pack once and use it across Fall, Spring, and Summer terms.",
      },
    ],
    relatedLinks: [
      { href: "/guides/canvas-lms", label: "Full Canvas LMS accessibility guide", note: "Course-wide ADA Title II strategy for faculty" },
      { href: "/guides/scanned-course-syllabi", label: "Fixing scanned syllabi & chapters", note: "Handling two-page spreads, OCR & library stamps" },
      { href: "/guides/stem-math-pdfs", label: "Accessible STEM & math PDFs", note: "Spoken equations, MathML & scientific diagrams" },
      { href: "/guides/blackboard-ally", label: "Blackboard Ally PDF guide", note: "Clearing red scores in Blackboard Learn" },
      { href: "/alternatives/adobe-acrobat-accessibility", label: "PDFtoUA vs. Adobe Acrobat Pro", note: "Why faculty skip manual tag-tree editing" },
    ],
  },

  "accessible-pdf-forms": {
    slug: "accessible-pdf-forms",
    path: "/accessible-pdf-forms",
    title: "Accessible Fillable PDF Forms & WCAG 2.1 AA HTML Web Forms",
    metaTitle: "Accessible Fillable PDF Forms (PDF/UA-1) & WCAG 2.1 AA Web Forms",
    metaDescription:
      "Turn flat printed blanks or untagged AcroForms into keyboard-accessible PDF/UA-1 fillable forms plus standalone script-free WCAG 2.1 AA HTML5 web forms. 1st doc free.",
    keywords: [
      "accessible pdf forms",
      "fillable accessible pdf form",
      "pdf/ua form fields",
      "wcag accessible forms from pdf",
      "fix untagged pdf form fields",
      "convert pdf form to accessible html",
    ],
    eyebrow: "Accessible PDF & web forms",
    h1: "Turn flat or untagged PDFs into accessible forms.",
    h1Aside: "Fillable PDF/UA-1 and WCAG HTML together.",
    intro:
      "Forms are the hardest documents to remediate by hand: every text box, checkbox, and radio group needs a <Form> structure tag, /StructParent link, /TU screen-reader tooltip, >= 3:1 border contrast, and structural tab order (/Tabs /S). PDFtoUA rebuilds both a keyboard-fillable PDF/UA-1 form and a standalone script-free WCAG 2.1 AA HTML5 web form from one upload.",
    updatedAt: SEO_LAST_UPDATED,
    keyFacts: [
      {
        label: "Dual form output",
        value: "PDF/UA-1 + HTML5 web form",
        note: "Keyboard-fillable AcroForm PDF plus script-free web-form.html.",
      },
      {
        label: "ISO 14289-1 Clause 7.18",
        value: "0 failed form checks",
        note: "<Form> tags, /TU tooltips, /AP streams, Print flags & /Tabs /S.",
      },
      {
        label: "WCAG 1.4.11 contrast",
        value: ">= 7.2:1 control borders",
        note: "Enclosed #475569 field borders exceed the 3:1 non-text contrast floor.",
      },
      {
        label: "Flat page credit",
        value: "$0.18 – $0.40 / page",
        note: "1st doc free (≤5p) · no $100+ manual form surcharge — same 1 credit = 1 page.",
      },
    ],
    visualKind: "form-triage",
    sections: [
      {
        id: "why-pdf-forms-fail",
        heading: "Why most PDF forms fail ADA Title II, Section 508, and PAC 2026",
        summary:
          "PDF forms fail accessibility audits for two completely different reasons: either they are flat printed blanks (underscores and box characters with zero interactive fields) or they contain untagged Acrobat widgets missing /TU tooltips and structure-order tabbing.",
        paragraphs: [
          "When a blind keyboard user tabs through a flat PDF form made of typed underscores (Name: ____________), the cursor lands on nothing—they cannot type a single character. Even when an author adds interactive boxes in Adobe Acrobat, Acrobat frequently leaves widgets outside the tag tree, omits /TU accessible tooltips (so screen readers announce 'Text14' instead of 'Applicant Mailing Address'), uses faint 1.5:1 border lines that fail WCAG 1.4.11, or tabs visually left-to-right across unrelated columns.",
          "Human remediation agencies charge $50 to $150+ per form page because wiring /StructParent entries, /ParentTree maps, appearance streams (/AP), and tab order manually is brutally slow. PDFtoUA automates both ISO 14289-1 Clause 7.18 AcroForm wiring and native HTML5 <label>/<fieldset> generation in one pass.",
        ],
      },
      {
        id: "what-pdftoua-builds-for-forms",
        heading: "What PDFtoUA delivers for every form PDF",
        summary:
          "Every form job produces two synchronized, keyboard-operable deliverables—a tagged fillable PDF/UA-1 and a standalone WCAG 2.1 AA HTML5 web form—so you can publish web-first while still serving downloadable PDF workflows.",
        bullets: [
          "Fillable PDF/UA-1 (accessible.pdf): real interactive /Widget annotations nested inside <Form> structure tags, wired into /StructParent and /ParentTree, carrying descriptive /TU tooltips, clean appearance streams (/AP), Print flags, and page /Tabs /S structure tab order.",
          "Standalone WCAG 2.1 AA Web Form (web-form.html): native <input>, <select>, <textarea>, <fieldset>, and <legend> controls with explicit <label for> bindings, required / aria-required='true' states, format hints (e.g., mm/dd/yyyy), high-contrast 3px focus rings, and zero JavaScript dependencies.",
          "Review Studio Form tab: inspect every extracted field label, required state, input type, and option list before rebuilding.",
          "Real public benchmark: U.S. Courts Form AO 88 (3 pages) went from 859 failed ISO 14289-1 checks to 0 failed checks (18,306 passed checks), with 1,428 of 1,435 words and 29 of 29 numbers matched.",
        ],
      },
      {
        id: "honest-form-boundaries",
        heading: "Critical upfront rules: statutory court/tax forms, XFA forms, and JavaScript calculations",
        summary:
          "Because PDFtoUA rebuilds forms into a clean, single-column reflowable layout, we disclose exact technical and legal boundaries before you spend a single page credit.",
        table: {
          caption: "Form type compatibility and recommended handling",
          headers: ["Form category", "PDFtoUA handling", "What to do"],
          rows: [
            [
              "Internal university, school, municipal & HR forms (intake, consent, registration, permits)",
              "Fully supported (rebuilt as reflowed fillable PDF/UA-1 + HTML web form)",
              "Review field labels in Studio and publish web-form.html and/or accessible.pdf.",
            ],
            [
              "Flat printable forms with typed blanks (____) or Unicode checkboxes (☐)",
              "Fully supported (detects prompts & generates real interactive fields)",
              "Confirm field types (text, date, checkbox, signature line) in Studio Form tab.",
            ],
            [
              "Statutory court, IRS/state tax & OMB locked-geometry forms",
              "Pre-payment warning displayed automatically",
              "Do not submit a reflowed PDF if filing rules lock millimeter box/barcode coordinates. Keep the official agency PDF and publish web-form.html alongside it, or tag in place.",
            ],
            [
              "Dynamic Adobe LiveCycle XFA forms (e.g. legacy IRS W-9 XFA)",
              "Blocked upfront at $0",
              "Dynamic XFA is deprecated in PDF 2.0 / PDF/UA. Print to a flat PDF first or rebuild as a native web form.",
            ],
            [
              "AcroForms with Acrobat JavaScript auto-sum calculations or Print/Reset buttons",
              "Static prompts kept; non-portable JS scripts stripped",
              "Screen readers and mobile PDF viewers do not run Acrobat JS reliably; keep calculations server-side in your web portal.",
            ],
          ],
        },
      },
    ],
    scopeDisclosure: {
      handlesWell: [
        "Municipal permit applications, public records requests, and volunteer/event registration forms",
        "University advising, registrar, financial aid, accommodation, and lab consent forms",
        "HR onboarding, patient intake, scholarship, and membership forms",
        "Both flat printed-blank PDFs and existing untagged AcroForm PDFs",
      ],
      upfrontLimits: [
        "Fields are arranged in a clean, accessible reflowable layout rather than preserving fixed original (x, y) box coordinates.",
        "Dynamic Adobe LiveCycle XFA forms are blocked automatically at $0 before payment.",
        "Existing cryptographic PKI digital signatures cannot carry forward into any rebuilt PDF; apply cryptographic signatures after remediation if required.",
      ],
    },
    howToTitle: "How to convert a flat or untagged PDF into an accessible fillable form",
    howToSteps: [
      {
        title: "Add your form PDF in /fix",
        detail: "Our local pre-check immediately inspects whether the file has interactive AcroForm fields, missing tooltips, flat underscore blanks, dynamic XFA scripts, or statutory form notices.",
      },
      {
        title: "Rebuild interactive PDF/UA-1 widgets and HTML5 markup",
        detail: "PDFtoUA maps every prompt to a real keyboard-operable control with /TU tooltips, <Form> tag nesting, /Tabs /S order, and matching native HTML5 controls.",
      },
      {
        title: "Inspect every control in the Studio Form tab",
        detail: "Verify field names, required flags, checkbox/radio groupings, and helper hints side by side with the original form, then rebuild for free if you edit anything.",
      },
      {
        title: "Publish the web form and/or fillable PDF/UA-1",
        detail: "Download both accessible.pdf and web-form.html from your job bundle—zero per-submission fees and zero third-party form scripts.",
      },
    ],
    faqs: [
      {
        q: "Can PDFtoUA turn a flat, scanned, or non-fillable PDF into an interactive fillable form?",
        a: "Yes. When a PDF contains printed fill-in lines (like Name: ______) or drawn checkboxes instead of interactive widgets, PDFtoUA detects the form prompts and builds both keyboard-fillable PDF/UA-1 fields and a standalone WCAG 2.1 AA HTML5 web form.",
      },
      {
        q: "What is the difference between a reflowed fillable PDF/UA-1 and an in-place tagged form?",
        a: "In-place tagging keeps every original box at its exact millimeter (x, y) coordinate on the source page, which is essential for statutory government/court filing forms with optical scanners or fixed barcodes. PDFtoUA rebuilds your form into a clean, high-contrast reflowable layout that guarantees >= 7.2:1 control contrast, proper tab order, and all 87 automated PDF/UA-1 checks passing at $0.18–$0.40/page instead of $100+/page.",
      },
      {
        q: "Why does PDFtoUA block dynamic Adobe LiveCycle XFA forms?",
        a: "Dynamic XFA forms embed proprietary XML templates that were deprecated in PDF 2.0, fail PDF/UA-1 validation, and cannot even open in Chrome, Safari, Firefox, or mobile viewers. We block them upfront at $0 and guide you to print them to a standard flat PDF first.",
      },
      {
        q: "Does the exported HTML web form include backend submission hosting?",
        a: "web-form.html is a clean, self-contained, script-free HTML5 form using standard <form>, <fieldset>, <label>, and <input> elements. Your web developer can point its action attribute to your existing form handler, CMS backend, or print-to-submit workflow with zero third-party script lock-in.",
      },
      {
        q: "Are interactive PDF forms charged more per page than regular text documents?",
        a: "No. Every page uses the exact same 1 credit = 1 page rate: your first complete document (up to 5 pages) is free, and non-expiring packs run $24 for 60 pages ($0.40/p) down to $899 for 5,000 pages ($0.18/p), or $49/month for 200 rolling pages.",
      },
      {
        q: "How do I test whether my rebuilt PDF form is truly keyboard accessible?",
        a: "Open accessible.pdf in Adobe Reader, Chrome, or Edge and press Tab repeatedly without touching the mouse. Focus should move cleanly in exact reading order through every text field, checkbox, and radio option, and a screen reader (NVDA, JAWS, or VoiceOver) will announce each field's accessible tooltip (/TU), role, and required state.",
      },
      {
        q: "What happens if my original PDF form had Acrobat JavaScript sum calculations?",
        a: "Proprietary Acrobat JavaScript (such as AFSimple_Calculate and viewer-only Reset/Print buttons) does not run consistently across assistive technologies or browser PDF viewers. PDFtoUA strips non-portable viewer scripts cleanly while keeping all static labels and fillable fields intact.",
      },
    ],
    relatedLinks: [
      { href: "/examples", label: "Inspect real Form AO 88 output", note: "859 → 0 failed checks + live web-form.html" },
      { href: "/pdf-accessibility-errors/untagged-link-or-form-annotation", label: "Fix untagged form widget errors", note: "ISO 14289-1 Clause 7.18 & /TU tooltips" },
      { href: "/pdf-accessibility-errors/tab-order-not-set-to-structure", label: "Fix Tab Order /Tabs /S errors", note: "Aligning keyboard focus with structure order" },
      { href: "/pdf-to-accessible-html", label: "PDF to accessible HTML", note: "When web pages outperform downloadable PDFs" },
      { href: "/guides/ada-title-ii-april-2027-checklist", label: "ADA Title II 2027 checklist", note: "Why active public forms never qualify for archive exemptions" },
    ],
  },
};
