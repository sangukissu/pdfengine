export interface SeoPageSpec {
  slug: string;
  title: string;
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  h1: string;
  h1Aside?: string;
  intro: string;
  highlights: Array<{ heading: string; body: string }>;
  faqs: Array<{ q: string; a: string }>;
}

export const CORE_TOOL_PAGES: Record<string, SeoPageSpec> = {
  "free-pdf-accessibility-checker": {
    slug: "free-pdf-accessibility-checker",
    title: "PDF accessibility checker",
    metaTitle: "PDF Accessibility Checker: Full PDF/UA (ISO 14289-1) Compliance Test",
    metaDescription:
      "Check a PDF against every PDF/UA (ISO 14289-1) rule, explained in plain English: scanned pages, tags, headings, tables, image descriptions and form fields. Then fix it for $0.50 a page.",
    eyebrow: "PDF accessibility checker",
    h1: "Check a PDF against PDF/UA.",
    h1Aside: "Every rule, in plain words.",
    intro:
      "Add a PDF and see at once what stops a screen reader: scanned pages, headings, tables, image descriptions and form fields. The full check tests every page against every rule in the ISO 14289-1 (PDF/UA-1) standard.",
    highlights: [
      {
        heading: "A quick look, then the full test",
        body: "The first look reads the file on your computer: every page's text, the tag tree, headings, tables, image descriptions, bookmarks and form fields. The full check runs our complete PDF/UA validation against every rule on every page.",
      },
      {
        heading: "Written in plain English",
        body: "Instead of cryptic code numbers, you see straight answers: whether pages are scanned images, whether headings are out of order, and which tables or images need attention.",
      },
      {
        heading: "See real before and after files",
        body: "Real public documents, fixed and left as they came out: the original, the accessible PDF, and the web page—ready to test in your validator or screen reader. Then fix yours for $0.50 a page.",
      },
    ],
    faqs: [
      {
        q: "Why did my PDF pass Adobe Acrobat's checker but still get flagged elsewhere?",
        a: "Adobe Acrobat's built-in checker skips many structural and font checks that strict ISO 14289-1 validators and learning platforms catch. We test every rule in the PDF/UA-1 standard, and every file we fix passes with zero failed checks before you download.",
      },
      {
        q: "What does a check cost?",
        a: "Your first full PDF/UA check is on us when you create an account. Fixing a file is $0.50 a page, and every fixed file is checked again before you download it.",
      },
    ],
  },
  "pdf-to-accessible-html": {
    slug: "pdf-to-accessible-html",
    title: "Convert PDF to an accessible web page (HTML)",
    metaTitle: "Convert PDF to Accessible HTML for Canvas, WordPress and Municipal Sites",
    metaDescription:
      "Turn scanned and broken PDFs into clean, readable HTML web pages with proper headings, tables, image descriptions and Canvas copy-paste.",
    eyebrow: "PDF to accessible web page",
    h1: "Turn any PDF into a clean web page.",
    h1Aside: "Readable on phones and screen readers.",
    intro:
      "Publishing a real web page instead of a hard-to-read PDF is often the cleanest answer to the ADA Title II and European Accessibility Act deadlines. Every fix exports a standalone HTML page, a Canvas or WordPress paste copy, and an accessible PDF together.",
    highlights: [
      {
        heading: "Clean files you own outright",
        body: "Download standalone HTML with skip links, logical headings, clear table headers and readable contrast. No overlay widgets, no third-party scripts, and no ongoing lock-in.",
      },
      {
        heading: "Ready for Canvas, Blackboard and WordPress",
        body: "Copy the clean page markup straight into Canvas, WordPress, Drupal or CivicPlus without breaking your site's own styling.",
      },
      {
        heading: "Cropped charts and spoken math included",
        body: "Diagrams and charts are cropped sharply from your original PDF with editable descriptions, and math formulas carry spoken descriptions for screen readers.",
      },
    ],
    faqs: [
      {
        q: "Is a web page better than a PDF for ADA Title II?",
        a: "Often. The rule asks for WCAG 2.1 AA, and a plain web page is easier to get there and easier to read on a phone. You get the accessible PDF too, for when a download is needed. Review both before you publish.",
      },
      {
        q: "Does it work on scanned PDFs where you cannot highlight text?",
        a: "Yes. We read scanned pages automatically, keeping multi-column reading order, tables, math formulas and cropped images intact so you can review them quickly.",
      },
    ],
  },
  "canvas-ally-pdf-fixer": {
    slug: "canvas-ally-pdf-fixer",
    title: "Fix red Canvas Ally PDF scores",
    metaTitle: "Fix Red Canvas Ally PDF Scores Without Adobe Acrobat",
    metaDescription:
      "Turn red and orange Canvas Ally course PDFs, scanned syllabi and STEM readings into accessible PDFs and Canvas pages in minutes.",
    eyebrow: "Higher-ed and faculty",
    h1: "Fix red Canvas Ally PDF scores.",
    h1Aside: "Without fighting Adobe Acrobat.",
    intro:
      "Facing a pile of red Canvas Ally dials on scanned book chapters, course syllabi and handouts? Rebuild each file into an accessible PDF plus a Canvas page copy in minutes.",
    highlights: [
      {
        heading: "What Ally flags, fixed in one pass",
        body: "Selectable text on scans, document structure, language, title, sequential headings, image descriptions, table headers and high-contrast text all come out clean together.",
      },
      {
        heading: "Built for STEM syllabi, equations and charts",
        body: "Equations get spoken descriptions for screen readers, and every chart or diagram is cropped into the Images tab so faculty can confirm descriptions in seconds.",
      },
      {
        heading: "P-card friendly, no procurement wait",
        body: "$0.50 a page for one document, or 300 pages for $89 for a whole course. Pages never expire and there's no contract.",
      },
    ],
    faqs: [
      {
        q: "How do I replace the failing PDF in Canvas?",
        a: "Click the red or orange Ally dial next to your file in Canvas and upload the accessible PDF you downloaded, or copy the Canvas version straight into a Canvas Page.",
      },
      {
        q: "What if a complicated document cannot be fixed?",
        a: "Every rebuilt PDF is checked automatically before download. If a file cannot pass, your pages return to your balance automatically.",
      },
    ],
  },
};

export const ALTERNATIVE_PAGES: Record<string, SeoPageSpec> = {
  equidox: {
    slug: "equidox",
    title: "Equidox alternative with clear self-serve pricing",
    metaTitle: "Self-Serve Equidox Alternative with Clear Pricing ($0.50 a Page)",
    metaDescription:
      "Need a self-serve Equidox alternative without enterprise sales calls? Fix PDFs for $0.50 a page, or $0.16 to $0.40 with a pack that never expires.",
    eyebrow: "Alternative to Equidox",
    h1: "A self-serve Equidox alternative.",
    h1Aside: "Clear pricing, no sales calls.",
    intro:
      "Equidox is built for large enterprise teams on annual contracts and custom quotes. If you need to fix 20 to 600 pages right now on a department card, pay $0.50 a page and start today.",
    highlights: [
      {
        heading: "Start immediately with no demo gate",
        body: "Sign up, add a PDF and see every issue in plain English, then pay for exactly the pages you fix.",
      },
      {
        heading: "Accessible PDF and web page together",
        body: "Every fix includes a rebuilt accessible PDF (with fillable fields for forms), a clean WCAG 2.1 AA web page, and a Canvas or WordPress copy.",
      },
      {
        heading: "Honest about what fits best",
        body: "Built for syllabi, agendas, policies, reports and scanned readings. If you need to keep exact graphic layouts on print brochures or complex fillable desktop forms, stick with an enterprise studio tool.",
      },
    ],
    faqs: [
      {
        q: "How does pricing compare to Equidox?",
        a: "Equidox uses custom annual enterprise quotes that typically run thousands of dollars a year. Here it's $0.50 a page for one document, or packs from $24 for 60 pages down to $0.16 a page for 30,000. Pages never expire.",
      },
    ],
  },
  commonlook: {
    slug: "commonlook",
    title: "CommonLook alternative for small teams and schools",
    metaTitle: "CommonLook Alternative: Browser-Based PDF Accessibility Fixer",
    metaDescription:
      "Fix PDFs directly in your browser without Windows Acrobat plugins or steep training. $0.50 a page, no subscription.",
    eyebrow: "Alternative to CommonLook",
    h1: "A browser-based CommonLook alternative.",
    h1Aside: "No Acrobat plugin required.",
    intro:
      "CommonLook requires desktop Adobe Acrobat plugins, Windows setup and enterprise licensing. Fix everyday ADA Title II documents straight in your browser on Mac, Windows or Chromebook.",
    highlights: [
      {
        heading: "Nothing to install",
        body: "Runs completely in your browser on Mac, Windows and Chromebook, with no Adobe Acrobat Pro subscription needed.",
      },
      {
        heading: "Quick visual review instead of tag trees",
        body: "Review the title, headings, table headers, cropped image descriptions and spoken math visually, then download ready files.",
      },
    ],
    faqs: [
      {
        q: "How do I verify the fixed PDF before publishing?",
        a: "Every fixed PDF passes automated PDF/UA-1 validation with zero failed checks before download, and text PDFs show exact original-to-rebuilt word and number counts in the Studio alongside side-by-side review for images, headings, and tables.",
      },
    ],
  },
  "adobe-acrobat-accessibility": {
    slug: "adobe-acrobat-accessibility",
    title: "Make PDFs accessible without Adobe Acrobat Pro",
    metaTitle: "Make PDFs ADA Accessible Online Without Adobe Acrobat Pro",
    metaDescription:
      "Stop spending hours repairing broken tag trees in Adobe Acrobat Pro. Rebuild scanned and failing PDFs into accessible files and web pages in minutes.",
    eyebrow: "Without Adobe Acrobat",
    h1: "Make PDFs accessible.",
    h1Aside: "Without fighting Acrobat tag trees.",
    intro:
      "Anyone who has repaired a PDF in Adobe Acrobat knows the drill: one wrong drag breaks an hour of work, and passing Acrobat's own check still fails strict school and government checks. Rebuild a clean file in minutes instead.",
    highlights: [
      {
        heading: "No brittle tag trees to drag by hand",
        body: "Instead of repairing tangled internal tags one node at a time, review clean headings, paragraphs, tables and images side by side with the original page.",
      },
      {
        heading: "Checked automatically before download",
        body: "Every exported PDF is verified automatically on our server before you download it.",
      },
    ],
    faqs: [
      {
        q: "Do I still need an Adobe Acrobat Pro subscription?",
        a: "No. Everything runs in your browser and exports ready-to-publish accessible PDFs and web pages.",
      },
    ],
  },
  docaccess: {
    slug: "docaccess",
    title: "DocAccess alternative with files you own",
    metaTitle: "DocAccess Alternative: Owned Accessible HTML and Fixed PDFs",
    metaDescription:
      "Instead of a hosted viewer tied to a recurring contract, download clean HTML web pages and fixed accessible PDFs you keep forever. $0.50 a page.",
    eyebrow: "Alternative to DocAccess",
    h1: "Accessible HTML and fixed PDFs.",
    h1Aside: "Files you keep forever.",
    intro:
      "Hosted document viewers tie your public files to an ongoing vendor contract. Download both clean semantic HTML and a real accessible PDF you host on your own site with zero ongoing lock-in.",
    highlights: [
      {
        heading: "No subscription required to keep files accessible",
        body: "Download the actual HTML web page and fixed PDF and upload them straight to your site. Cancel anytime and every file keeps working.",
      },
      {
        heading: "Real accessible PDF included alongside HTML",
        body: "Meets both web-first accessibility policies and legal requirements whenever residents or students need a downloadable PDF.",
      },
    ],
    faqs: [
      {
        q: "Do my downloaded files keep working if I stop paying?",
        a: "Yes. Every file is self-contained with zero third-party scripts, hosted viewers or per-view fees.",
      },
    ],
  },
};

const GUIDE_DEFINITIONS: Array<[string, string, string, string, string]> = [
  [
    "ada-title-ii-april-2027-checklist",
    "ADA Title II April 2027 PDF checklist.",
    "What public teams need to fix first.",
    "Plain-English checklist for cities, counties, public universities and school districts preparing PDFs for the April 26, 2027 ADA Title II deadline.",
    "Public entities serving 50,000 or more residents must make public-facing websites and PDFs accessible by April 26, 2027, with smaller districts following on April 26, 2028. Start by checking the documents people open most.",
  ],
  [
    "canvas-lms",
    "ADA Title II PDF guide for Canvas.",
    "Turn red course files green.",
    "How faculty and instructional designers fix failing PDFs inside Canvas to reach green Anthology Ally scores.",
    "Canvas courses often carry years of scanned readings, syllabi and handouts. Turn failing files into either clean accessible PDFs or native Canvas Pages in minutes.",
  ],
  [
    "blackboard-ally",
    "Fix red Blackboard Ally PDF scores.",
    "Fast cleanup for course readings.",
    "Simple workflow to fix scanned and broken PDFs flagged red by Blackboard Ally.",
    "Blackboard Ally checks every uploaded course PDF for selectable text, structure, language, headings, table headers, contrast and image descriptions. Rebuild flagged files cleanly in one pass.",
  ],
  [
    "wordpress",
    "Accessible PDFs for WordPress sites.",
    "For agencies and site admins.",
    "How WordPress teams check client PDFs and publish clean accessible web pages or fixed PDF downloads.",
    "WordPress agencies serving towns, nonprofits, schools and European clients get regular ADA and EAA remediation requests. Paste clean page markup straight into WordPress or replace broken media-library PDFs.",
  ],
  [
    "drupal",
    "Drupal PDF accessibility workflow.",
    "Built for universities and agencies.",
    "Convert Drupal media-library PDFs into clean accessible web pages and verified PDF downloads.",
    "Drupal powers thousands of public university and state portals. Convert legacy media-library attachments and text-heavy PDFs cleanly.",
  ],
  [
    "civicplus",
    "CivicPlus municipal PDF accessibility.",
    "Without enterprise add-on quotes.",
    "Fix town notices, ordinances and packets for CivicPlus portals using transparent P-card pricing.",
    "Local governments running CivicPlus portals often face steep add-on quotes. Fix public notices, agendas and policies on demand for $0.50 a page, or less with a pack, ready to verify in any PDF/UA checker.",
  ],
  [
    "powerpoint-to-pdf",
    "Make exported PowerPoint PDFs accessible.",
    "Keep slide order and descriptions.",
    "Why Print to PDF breaks screen readers on slide decks and how to fix exported decks cleanly.",
    "Saving slides via Print to PDF strips slide titles, reading order, lists and image descriptions. Upload your exported deck to recover clear landscape slides and spoken descriptions.",
  ],
  [
    "scanned-course-syllabi",
    "Fix scanned course syllabi and chapters.",
    "Turn pictures of pages into real text.",
    "Turn image-only scanned PDFs into readable, accessible documents and Canvas web pages.",
    "Scanned PDFs score near zero in Canvas Ally because screen readers see only blank pictures. We read the text, grading tables and figures automatically so you can review and export in minutes.",
  ],
  [
    "municipal-board-agendas",
    "City council and school board agendas.",
    "Fast turnaround for weekly packets.",
    "Simple workflow for city clerks and school boards publishing accessible meeting agendas and minutes every week.",
    "Weekly council packets, school board agendas and approved minutes make up the bulk of local government PDFs. Convert recurring packets into verified PDF/UA-1 documents and WCAG 2.1 AA web pages in minutes.",
  ],
  [
    "public-library-pdfs",
    "Accessible guides for public libraries.",
    "Priced for library budgets.",
    "Affordable PDF accessibility built for public library teams preparing for ADA Title II deadlines.",
    "Public libraries serve every patron on tight budgets and cannot justify $5 to $25 a page vendors. Pay $0.50 a page, or $24 for 60 pages that never expire.",
  ],
  [
    "stem-math-pdfs",
    "Accessible STEM and math PDFs.",
    "Equations and diagrams read clearly.",
    "How to make calculus, physics, chemistry and engineering PDFs with equations and charts work for screen readers.",
    "Math formulas and scientific diagrams are the hardest part of STEM accessibility. Our editor turns equations into spoken descriptions you can read aloud and crops every diagram cleanly for alt text.",
  ],
  [
    "eu-eaa-pdf-compliance",
    "European Accessibility Act PDF guide.",
    "Ready for EU rules already in force.",
    "Meet European Accessibility Act rules for customer statements, guides and e-commerce PDFs.",
    "The European Accessibility Act applies across banking, e-commerce, telecoms, transport and digital services. Turn customer PDFs into accessible documents and web pages.",
  ],
];

export const GUIDE_PAGES: Record<string, SeoPageSpec> = Object.fromEntries(
  GUIDE_DEFINITIONS.map(([slug, h1, h1Aside, metaDescription, intro]) => [
    slug,
    {
      slug,
      title: h1.replace(/\.$/, ""),
      metaTitle: `${h1.replace(/\.$/, "")} | PDF Accessibility Fixer`,
      metaDescription,
      eyebrow: "Accessibility guide",
      h1,
      h1Aside,
      intro,
      highlights: [
        {
          heading: "Know what a file needs first",
          body: "Add a PDF and see in plain English what blocks screen readers, with the page count, before you pay.",
        },
        {
          heading: "Review text, images and read-aloud order",
          body: "Check cropped figures, edit descriptions, mark decorations and read the linear screen-reader script before building.",
        },
        {
          heading: "Download ready files",
          body: "Export an accessible PDF, clean WCAG 2.1 AA web page, Canvas copy, and fillable web form for form PDFs.",
        },
      ],
      faqs: [
        {
          q: "What files do I get after fixing a document?",
          a: "Every fixed document includes a verified accessible PDF (with interactive fields for forms), a standalone WCAG 2.1 AA web page, a Canvas paste copy, and a standalone web form if your PDF is a form.",
        },
        {
          q: "Can we buy pages without an enterprise procurement process?",
          a: "Yes. Pay by card at checkout: $0.50 a page for one document, or a pack from $24 to $4,800, all under a $5,000 card limit. Need an invoice or a PO? Ask on the procurement page.",
        },
      ],
    },
  ])
);
