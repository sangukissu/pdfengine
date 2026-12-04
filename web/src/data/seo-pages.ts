export interface SeoPageSpec {
  slug: string;
  title: string;
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  h1: string;
  intro: string;
  checkerHeading: string;
  highlights: Array<{ heading: string; body: string }>;
  faqs: Array<{ q: string; a: string }>;
}

export const CORE_TOOL_PAGES: Record<string, SeoPageSpec> = {
  "free-pdf-accessibility-checker": {
    slug: "free-pdf-accessibility-checker",
    title: "Free PDF Accessibility Checker Online (veraPDF ISO 14289-1)",
    metaTitle: "Free PDF Accessibility Checker Online — Real veraPDF & ADA Title II Audit",
    metaDescription:
      "Check any PDF free online using official veraPDF (ISO 14289-1 PDF/UA-1) and Canvas Ally 8-point checks. Instant plain-English violation report with zero signup.",
    eyebrow: "Free Online Validator • Powered by veraPDF",
    h1: "Free PDF Accessibility Checker Online (ISO 14289-1 & ADA Title II)",
    intro:
      "Upload any PDF to run real machine validation against ISO 14289-1 (PDF/UA-1) using veraPDF alongside our 8-point Canvas Ally & WCAG 2.1 AA readiness matrix. Zero login required.",
    checkerHeading: "Upload a PDF for an instant free veraPDF ISO 14289-1 audit",
    highlights: [
      {
        heading: "Real veraPDF engine — not fake checkbox guesswork",
        body: "Unlike lightweight JS checkers that only inspect metadata, every upload runs through veraPDF (the PDF Association's reference ISO 14289-1 validator) to surface exact failing clauses.",
      },
      {
        heading: "Plain-English Canvas Ally & WCAG mapping",
        body: "See immediately whether your PDF is an unscanned image, missing structure tags, missing /Lang or Title, lacking table <TH> headers, or missing image alt text.",
      },
      {
        heading: "Fix failing PDFs to 0 veraPDF errors in ~60 seconds",
        body: "Preview Page 1 fixed for free, then unlock our Split-Screen Review Studio to export both a 0-error PDF/UA-1 file and clean WCAG 2.1 AA HTML.",
      },
    ],
    faqs: [
      {
        q: "Why did my PDF pass Adobe Acrobat Checker but fail veraPDF or PAC?",
        a: "Adobe Acrobat's built-in checker skips dozens of machine-verifiable ISO 14289-1 Matterhorn rules (including nested tag validity, font ToUnicode CMaps, and page tab order). veraPDF enforces the full ISO 14289-1 specification.",
      },
      {
        q: "Is the PDF accessibility checker really free?",
        a: "Yes. Auditing PDFs with veraPDF and seeing your 8-point Canvas Ally scorecard is completely free with no account required. You only pay page credits if you choose to remediate and download verified 0-error outputs.",
      },
    ],
  },
  "pdf-to-accessible-html": {
    slug: "pdf-to-accessible-html",
    title: "Convert PDF to Accessible HTML (WCAG 2.1 AA)",
    metaTitle: "Convert PDF to Accessible HTML (WCAG 2.1 AA) for Canvas, WordPress & CivicPlus",
    metaDescription:
      "Convert legacy and scanned PDFs into clean, responsive WCAG 2.1 AA semantic HTML5 with H1–H6 headings, <th scope> tables, alt text, and Canvas LMS copy-paste.",
    eyebrow: "PDF to WCAG 2.1 AA HTML5",
    h1: "Convert Legacy & Scanned PDFs into Clean WCAG 2.1 AA HTML",
    intro:
      "Accessibility officers agree: replacing legacy PDFs with semantic HTML is the fastest, cleanest way to meet ADA Title II (April 26, 2027) and EU EAA rules. Export standalone HTML5, a Canvas LMS/WordPress paste snippet, and a 0-error PDF/UA-1 file together.",
    checkerHeading: "Drop a PDF to audit it & preview Page 1 as WCAG 2.1 AA HTML",
    highlights: [
      {
        heading: "Zero external widget overlays or vendor lock-in",
        body: "Download clean, self-contained HTML5 with semantic <main>, skip links, strict H1–H6 hierarchy, <th scope='col'> tables, and 17.7:1 contrast — you own the code forever.",
      },
      {
        heading: "One-click Canvas LMS, Blackboard & WordPress snippet",
        body: "Copy inline-safe semantic HTML directly into Canvas Rich Content Editor, WordPress Gutenberg, Drupal, or CivicPlus without breaking site styles.",
      },
      {
        heading: "Real cropped figures & spoken math descriptions",
        body: "Charts and diagrams are cropped at 250 DPI from your original PDF with editable alt-text, and STEM equations include screen-reader ARIA descriptions.",
      },
    ],
    faqs: [
      {
        q: "Does converting a PDF to accessible HTML satisfy ADA Title II?",
        a: "Yes. Replacing a legacy PDF directly with a native WCAG 2.1 Level AA web page is the DOJ-preferred accessibility strategy, and you also receive a 0-error PDF/UA-1 file if a downloadable PDF is required.",
      },
      {
        q: "Does it work on scanned PDFs with no selectable text?",
        a: "Yes. Our hybrid vision OCR pipeline extracts reading order, multi-column text, tables, math, and cropped diagrams from scanned PDFs automatically.",
      },
    ],
  },
  "canvas-ally-pdf-fixer": {
    slug: "canvas-ally-pdf-fixer",
    title: "Fix Red Canvas Ally PDF Scores to 100% Green",
    metaTitle: "Fix Red Canvas Ally PDF Scores to 100% Green Without Adobe Acrobat",
    metaDescription:
      "Turn red and orange Canvas Ally scanned PDFs, syllabi, and STEM readings into 100% green accessible PDF/UA-1 files and Canvas-ready HTML in 60 seconds.",
    eyebrow: "Higher-Ed & Faculty Tool • ADA Title II April 2027",
    h1: "Fix Red Canvas Ally PDF Scores Without Fighting Adobe Acrobat",
    intro:
      "Drowning in red Canvas Ally gauges on scanned book chapters, course syllabi, and STEM PDFs before the April 26, 2027 ADA Title II deadline? Upload your PDF to inspect all 8 Ally checkpoints and rebuild a 0-error PDF/UA-1 + Canvas HTML page in under a minute.",
    checkerHeading: "Upload your Canvas PDF to check all 8 Anthology Ally rules free",
    highlights: [
      {
        heading: "Fixes every automated Canvas Ally check at once",
        body: "Selectable OCR text, tagged structure tree, /Lang declaration, Document Title metadata, sequential H1–H6 headings, image alt text, <TH> table headers, and WCAG AAA 17.7:1 contrast.",
      },
      {
        heading: "Built for STEM syllabi, equations & figures",
        body: "Extracts LaTeX formulas with spoken PDF/UA-1 Clause 7.7 alt text and crops every chart/diagram into our 30-second Review Studio so faculty can verify descriptions quickly.",
      },
      {
        heading: "No RFP needed — $19 one-time credit pack",
        body: "50 pages for $19 ($0.38/page) or 200 pages for $49 ($0.25/page) fits effortlessly on a department P-card or personal card — zero annual enterprise contract.",
      },
    ],
    faqs: [
      {
        q: "How do I replace the failing PDF in Canvas?",
        a: "Click the red or orange Ally gauge next to your file in Canvas, upload the verified PDF/UA-1 file downloaded from our Review Studio — or paste our Canvas HTML snippet straight into a Canvas Page.",
      },
      {
        q: "What if a complex PDF still fails veraPDF verification?",
        a: "Every compiled file must pass veraPDF (ISO 14289-1) with 0 errors before delivery. If a file cannot pass our verification gate, your page credits are refunded automatically.",
      },
    ],
  },
};

export const ALTERNATIVE_PAGES: Record<string, SeoPageSpec> = {
  equidox: {
    slug: "equidox",
    title: "Equidox Alternative (Self-Serve Transparent Pricing)",
    metaTitle: "Self-Serve Equidox Alternative — Transparent Pricing ($19 Pack, 0-Error veraPDF)",
    metaDescription:
      "Looking for an affordable, self-serve Equidox alternative without enterprise sales calls? Remediate PDFs for $0.17–$0.38/page with veraPDF 0-error verification.",
    eyebrow: "Self-Serve Alternative to Equidox",
    h1: "The Self-Serve Equidox Alternative With Transparent Pricing",
    intro:
      "Equidox is built for enterprise teams with multi-thousand-dollar annual contracts and custom sales quotes. If you need to remediate 20 to 600 pages right now on a P-card or agency card, audit your PDF free and start at $19 for 50 pages.",
    checkerHeading: "Test your PDF against veraPDF right now (no sales demo required)",
    highlights: [
      {
        heading: "Start in 60 seconds — zero 'Book a Demo' gate",
        body: "Upload a PDF immediately, inspect every ISO 14289-1 violation with veraPDF, preview Page 1 fixed for free, and buy only the pages you need.",
      },
      {
        heading: "Both PDF/UA-1 and WCAG 2.1 AA HTML included",
        body: "Every credit unlocks a rebuilt 0-error PDF/UA-1 file, clean WCAG HTML5, a Canvas/WordPress snippet, and a SHA-256 veraPDF Compliance Certificate.",
      },
      {
        heading: "Honest scope boundary",
        body: "Best for syllabi, agendas, policies, reports, and scanned readings (~90% of compliance backlogs). For millimeter-locked interactive government AcroForms, stick with Equidox or CommonLook.",
      },
    ],
    faqs: [
      {
        q: "How does pricing compare to Equidox?",
        a: "Equidox requires custom annual enterprise quotes (typically thousands per year). Our self-serve packs start at $19 one-time for 50 pages ($0.38/page) or $49 for 200 pages ($0.25/page).",
      },
    ],
  },
  commonlook: {
    slug: "commonlook",
    title: "CommonLook (Allyant) Alternative for Small Teams & Higher-Ed",
    metaTitle: "CommonLook Alternative — Fast Online PDF/UA-1 Remediation Without Acrobat Plugins",
    metaDescription:
      "Browser-based CommonLook alternative with built-in veraPDF validation, 30-second Review Studio, and self-serve credit packs starting at $19.",
    eyebrow: "Browser-Based CommonLook Alternative",
    h1: "A Fast, Browser-Based CommonLook Alternative for Lean Teams",
    intro:
      "CommonLook (Allyant) requires desktop Acrobat plugins, steep training, and enterprise licensing. Fix everyday ADA Title II PDFs directly in your browser with automated veraPDF verification.",
    checkerHeading: "Audit your PDF free with ISO 14289-1 veraPDF validation",
    highlights: [
      {
        heading: "Zero Windows/Acrobat plugin installation",
        body: "Works on Mac, Windows, and Chromebook directly in the browser with no Adobe Acrobat Pro subscription required.",
      },
      {
        heading: "30-second human review instead of hours in tag trees",
        body: "Edit document title, heading levels, table headers, cropped figure alt text, and math descriptions visually, then compile to verified 0-error PDF/UA-1.",
      },
    ],
    faqs: [
      {
        q: "Do you provide a compliance audit report like CommonLook?",
        a: "Yes. Every remediated document includes a downloadable PDF/UA-1 Compliance Certificate recording the veraPDF profile, SHA-256 hashes, and before/after check counts.",
      },
    ],
  },
  "adobe-acrobat-accessibility": {
    slug: "adobe-acrobat-accessibility",
    title: "Make PDFs ADA Compliant Without Adobe Acrobat Pro",
    metaTitle: "Make PDFs ADA Compliant Online Without Adobe Acrobat Pro Tag Trees",
    metaDescription:
      "Stop wasting hours in Adobe Acrobat Pro's fragile tag tree. Automatically rebuild scanned and failing PDFs into veraPDF-verified PDF/UA-1 and WCAG 2.1 AA HTML.",
    eyebrow: "Escape Adobe Acrobat Tag-Tree Hell",
    h1: "Make Any PDF ADA Compliant Without Adobe Acrobat Pro",
    intro:
      "Accessibility practitioners know the pain: one wrong drag in Adobe Acrobat's tag tree ruins an hour of work — and passing Acrobat's own checker still fails veraPDF and PAC. Rebuild clean 0-error PDF/UA-1 files in 60 seconds instead.",
    checkerHeading: "Check what Adobe Acrobat's checker missed using veraPDF",
    highlights: [
      {
        heading: "Never corrupt a tag tree again",
        body: "Instead of manually dragging <P>, <H2>, <TR>, and <Artifact> nodes in Acrobat, verify clean semantic blocks in our Split-Screen Studio and compile a fresh ISO 14289-1 PDF.",
      },
      {
        heading: "Passes veraPDF (ISO 14289-1) — not just Acrobat",
        body: "Every exported PDF is validated automatically by veraPDF with /Tabs /S page tab order, embedded Unicode fonts, and 17.7:1 WCAG AAA contrast.",
      },
    ],
    faqs: [
      {
        q: "Do I still need an Adobe Acrobat Pro license?",
        a: "No. Everything runs in your browser and outputs ready-to-publish PDF/UA-1 and WCAG 2.1 AA HTML files.",
      },
    ],
  },
  docaccess: {
    slug: "docaccess",
    title: "DocAccess Alternative (Self-Serve HTML + Real PDF/UA-1)",
    metaTitle: "DocAccess Alternative — Owned WCAG HTML + Real 0-Error PDF/UA-1 Files",
    metaDescription:
      "Unlike hosted HTML-only overlay layers with custom enterprise quotes, get both clean owned WCAG 2.1 AA HTML and real veraPDF-verified PDF/UA-1 files starting at $19.",
    eyebrow: "Self-Serve Alternative to DocAccess",
    h1: "Owned WCAG 2.1 AA HTML + Real PDF/UA-1 Files — Zero Lock-In",
    intro:
      "Hosted PDF transcript layers keep your documents locked behind an ongoing vendor subscription and can raise questions around ADA Title II 'conforming alternate version' rules. Export BOTH owned semantic HTML and a real 0-error PDF/UA-1 file you keep forever.",
    checkerHeading: "Audit any public PDF free before converting",
    highlights: [
      {
        heading: "No ongoing subscription lock-in to keep files accessible",
        body: "Download the actual HTML5 files and remediated PDF/UA-1 documents and host them directly on your CMS — cancel anytime and your files stay 100% compliant.",
      },
      {
        heading: "Real PDF/UA-1 remediation included alongside HTML",
        body: "Satisfies both web-first accessibility policies and legal requirements for downloadable accessible PDFs.",
      },
    ],
    faqs: [
      {
        q: "Do my downloaded HTML and PDF/UA-1 files keep working if I stop paying?",
        a: "Yes — 100%. There are zero third-party scripts, hosted viewer iframes, or recurring per-view fees.",
      },
    ],
  },
};

const GUIDE_DEFINITIONS: Array<[string, string, string, string]> = [
  [
    "ada-title-ii-april-2027-checklist",
    "ADA Title II April 26, 2027 PDF Compliance Checklist",
    "Complete checklist for US public entities (50,000+ pop.) facing the April 26, 2027 DOJ ADA Title II WCAG 2.1 AA deadline for websites and PDFs.",
    "Under the DOJ's Interim Final Rule, public entities serving 50,000+ residents (state agencies, cities, counties, public universities, community colleges, and large school districts) must make public-facing PDFs WCAG 2.1 AA compliant by April 26, 2027, with smaller districts following April 26, 2028.",
  ],
  [
    "canvas-lms",
    "ADA Title II PDF Compliance Guide for Canvas LMS",
    "How faculty and instructional designers fix failing PDFs inside Canvas LMS to reach 100% green Anthology Ally scores.",
    "Canvas LMS instructors face massive legacy archives of scanned readings, syllabi, and handouts. Convert failing PDFs into either 0-error PDF/UA-1 replacements or clean semantic HTML pasted straight into Canvas Pages.",
  ],
  [
    "blackboard-ally",
    "Fix Red Blackboard Ally PDF Accessibility Scores",
    "Step-by-step workflow to remediate scanned and untagged PDFs flagged red by Blackboard Ally.",
    "Blackboard Ally audits every uploaded course PDF against WCAG 2.1 AA structure, OCR text, language, headings, table headers, contrast, and image alt text. Rebuild failing PDFs to pass all 8 automated checks in under 60 seconds.",
  ],
  [
    "wordpress",
    "ADA & EAA Accessible PDFs for WordPress Websites",
    "How WordPress agencies and site admins audit client PDFs and publish WCAG 2.1 AA HTML or verified PDF/UA-1 downloads.",
    "WordPress agencies serving municipal, nonprofit, higher-ed, and EU clients increasingly receive urgent ADA/EAA PDF remediation requests. Paste our sanitized WCAG HTML directly into Gutenberg blocks or replace broken media-library PDFs with 0-error PDF/UA-1 files.",
  ],
  [
    "drupal",
    "Drupal Government & Higher-Ed PDF Accessibility Workflow",
    "Convert Drupal media-library PDFs into WCAG 2.1 AA HTML pages and veraPDF-verified PDF/UA-1 documents.",
    "Drupal powers thousands of public university and state agency portals facing the April 26, 2027 ADA Title II deadline. Audit legacy attachments free and batch-convert text-heavy PDFs cleanly.",
  ],
  [
    "civicplus",
    "CivicPlus Municipal PDF Accessibility Without Enterprise Add-Ons",
    "Remediate town notices, ordinances, and packets for CivicPlus portals using transparent P-card pricing.",
    "Local governments running CivicPlus portals often face steep enterprise document add-on quotes. Remediate public notices, agendas, and policies on demand for $0.17–$0.38/page with verifiable veraPDF certificates.",
  ],
  [
    "powerpoint-to-pdf",
    "Make PowerPoint-Exported PDFs ADA Compliant",
    "Why PowerPoint 'Print to PDF' fails screen readers and how to fix exported slide decks to 0 veraPDF errors.",
    "Exporting PowerPoint or Keynote decks via Print-to-PDF strips slide titles, reading order, alt text, and lists. Upload your exported deck PDF to recover logical headings, bullets, and figure descriptions.",
  ],
  [
    "scanned-course-syllabi",
    "Make Scanned Course Syllabi & Book Chapters Accessible",
    "Turn image-only scanned course PDFs into OCR-verified PDF/UA-1 documents and Canvas HTML pages.",
    "Scanned PDFs score under 15% in Canvas Ally because screen readers see only blank images. Our hybrid vision OCR pipeline extracts verbatim text, grading tables, and figures with editable alt text.",
  ],
  [
    "municipal-board-agendas",
    "ADA Title II Compliance for City Council & School Board Agendas",
    "Fast workflow for city clerks and school boards publishing accessible meeting agendas and minutes every week.",
    "Recurring council packets, school board agendas, and approved minutes make up the bulk of public-sector PDF uploads. Convert weekly packets in 60 seconds with a downloadable veraPDF Compliance Certificate for public records.",
  ],
  [
    "public-library-pdfs",
    "Accessible PDF Guides & Handouts for Public Libraries",
    "Budget-friendly PDF/UA-1 remediation built for public library budgets ahead of ADA Title II deadlines.",
    "Public libraries serve diverse communities on tight budgets and cannot afford $5–$25/page vendors. Start with $19 for 50 pages (credits never expire) and verify every program guide with veraPDF.",
  ],
  [
    "stem-math-pdfs",
    "Accessible STEM & Math PDFs (PDF/UA-1 Clause 7.7)",
    "How to make calculus, physics, chemistry, and engineering PDFs with equations and diagrams accessible for screen readers.",
    "ISO 14289-1 Clause 7.7 requires every mathematical formula to carry a screen-reader alternative description (/Alt). Our Review Studio extracts LaTeX formulas alongside editable spoken English alt text and crops scientific diagrams at 250 DPI.",
  ],
  [
    "eu-eaa-pdf-compliance",
    "European Accessibility Act (EAA) PDF/UA Compliance Guide",
    "Meet EU EAA PDF accessibility rules (in force since June 28, 2025) for customer statements, guides, and e-commerce PDFs.",
    "The European Accessibility Act (Directive EU 2019/882) enforces EN 301 549 / WCAG 2.1 AA across banking, e-commerce, telecoms, transport, and digital services. Validate customer PDFs free with veraPDF and export multilingual UTF-8 PDF/UA-1 files.",
  ],
];

export const GUIDE_PAGES: Record<string, SeoPageSpec> = Object.fromEntries(
  GUIDE_DEFINITIONS.map(([slug, title, metaDescription, intro]) => [
    slug,
    {
      slug,
      title,
      metaTitle: `${title} | Free veraPDF Checker & Fixer`,
      metaDescription,
      eyebrow: "ADA Title II & WCAG 2.1 AA Compliance Guide",
      h1: title,
      intro,
      checkerHeading: "Test your PDF right now with our free veraPDF ISO 14289-1 checker",
      highlights: [
        {
          heading: "1. Diagnose real machine-verifiable failures free",
          body: "Drop any PDF above to see exact ISO 14289-1 clauses flagged by veraPDF plus all 8 automated Canvas Ally & WCAG 2.1 AA checkpoints.",
        },
        {
          heading: "2. Review extracted headings, tables, figures & math in 30 seconds",
          body: "Verify cropped charts, edit alt text, mark decorative elements as artifacts, and preview linear NVDA/JAWS/VoiceOver screen-reader reading order.",
        },
        {
          heading: "3. Export 0-error PDF/UA-1 + WCAG HTML + Compliance Certificate",
          body: "Every compiled file passes veraPDF with 0 errors before download — or your page credits are automatically refunded.",
        },
      ],
      faqs: [
        {
          q: "What standards do your remediated outputs meet?",
          a: "Every compiled PDF passes veraPDF validation for ISO 14289-1 (PDF/UA-1) with 0 errors, and the companion HTML5 file conforms to WCAG 2.1 Level AA with 17.7:1 AAA text contrast.",
        },
        {
          q: "Can we buy credits without an enterprise procurement process?",
          a: "Yes. One-time credit packs start at $19 for 50 pages and $49 for 200 pages — well under standard $500–$2,500 P-card thresholds, with instant invoices from Dodo Payments.",
        },
      ],
    },
  ])
);
