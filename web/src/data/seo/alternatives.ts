import { docAccessComparison } from "./docaccess";
import { SEO_LAST_UPDATED, type AlternativePageSpec } from "./types";

export interface MasterComparisonEntry {
  slug?: string;
  name: string;
  pricingModel: string;
  workflow: string;
  osRequirement: string;
  outputs: string;
  bestFor: string;
}

export const MASTER_COMPARISON_TABLE: readonly MasterComparisonEntry[] = [
  {
    "name": "PDFtoUA",
    "pricingModel": "1st doc free (<=5p); packs $24–$899 ($0.40–$0.18/p) or $49/mo Agency (200p/mo)",
    "workflow": "Automated semantic rebuild (87 PDF/UA-1 checks) + visual Review Studio",
    "osRequirement": "Any browser (Mac, Linux, Windows, Chromebook)",
    "outputs": "Tagged PDF, HTML and supported form outputs",
    "bestFor": "Small agencies, towns, instructors & clinics fixing public files without sales calls"
  },
  {
    "slug": "docaccessible",
    "name": "DocAccessible",
    "pricingModel": "Confirm current quote",
    "workflow": "Comparing reading formats",
    "osRequirement": "Check vendor requirements",
    "outputs": "Verify required formats",
    "bestFor": "Pilot with a long public handbook"
  },
  {
    "slug": "accessibility-on-demand",
    "name": "Accessibility On Demand",
    "pricingModel": "Confirm current quote",
    "workflow": "Assessing review options",
    "osRequirement": "Check vendor requirements",
    "outputs": "Verify required formats",
    "bestFor": "Pilot with an illustrated course reading"
  },
  {
    "slug": "pdfxt",
    "name": "PDFxt",
    "pricingModel": "Confirm current quote",
    "workflow": "Comparing export requirements",
    "osRequirement": "Check vendor requirements",
    "outputs": "Verify required formats",
    "bestFor": "Pilot with a textbook chapter"
  },
  {
    "slug": "equidox",
    "name": "Equidox",
    "pricingModel": "Confirm current quote",
    "workflow": "Tag editing or rebuilding",
    "osRequirement": "Check vendor requirements",
    "outputs": "Verify required formats",
    "bestFor": "Pilot with a policy with sidebars"
  },
  {
    "slug": "commonlook",
    "name": "CommonLook PDF (Allyant)",
    "pricingModel": "Request a license quote and include Acrobat",
    "workflow": "Expert manual tag-tree plugin inside Adobe Acrobat",
    "osRequirement": "Windows + Acrobat Standard or Pro",
    "outputs": "In-place tagged PDF/UA-1, WCAG, HHS",
    "bestFor": "Trained accessibility specialists fixing pixel-locked legal & regulatory PDFs"
  },
  {
    "slug": "adobe-acrobat-accessibility",
    "name": "Adobe Acrobat Pro",
    "pricingModel": "Confirm current quote",
    "workflow": "Editing an existing PDF",
    "osRequirement": "Check vendor requirements",
    "outputs": "Verify required formats",
    "bestFor": "Pilot with a report with existing tags"
  },
  {
    "slug": "docaccess",
    "name": "CivicPlus DocAccess",
    "pricingModel": "Ask for pricing for your sites and document volume",
    "workflow": "Integrate HTML transcripts with a website",
    "osRequirement": "Website script embed (hosted cloud viewer)",
    "outputs": "Hosted HTML transcripts with plan-specific export options",
    "bestFor": "Portals that need document search and translation"
  },
  {
    "slug": "allyant-remediation-services",
    "name": "Manual remediation services",
    "pricingModel": "Confirm current quote",
    "workflow": "Specialist review or self-service",
    "osRequirement": "Check vendor requirements",
    "outputs": "Verify required formats",
    "bestFor": "Pilot with a signed or regulated form"
  },
  {
    "slug": "grackledocs",
    "name": "GrackleDocs",
    "pricingModel": "Confirm current quote",
    "workflow": "Source editing or PDF repair",
    "osRequirement": "Check vendor requirements",
    "outputs": "Verify required formats",
    "bestFor": "Pilot with a frequently revised handout"
  }
];

export const ALTERNATIVE_PAGES: Record<string, AlternativePageSpec> = {
  "equidox": {
    slug: "equidox",
    path: "/alternatives/equidox",
    competitorName: "Equidox",
    competitorCategory: "Enterprise AI-Assisted PDF Tagging Software",
    title: "Equidox vs PDFtoUA · Tag editing or rebuilding",
    metaTitle: "Equidox vs PDFtoUA · Tag editing or rebuilding",
    metaDescription: "Compare Equidox and PDFtoUA using a policy with sidebars. Ask for a demonstration of table repair and export from your browser.",
    keywords: [
      "Equidox",
      "Tag editing or rebuilding"
    ],
    eyebrow: "Product comparison by PDFtoUA",
    h1: "Equidox vs PDFtoUA · Tag editing or rebuilding",
    intro: "Compare Equidox and PDFtoUA using a policy with sidebars. Ask for a demonstration of table repair and export from your browser.",
    updatedAt: "2027-01-01",
    verdictSummary: "Check whether the original layout is required. Compare delivery requirements and review effort before choosing.",
    comparisonRows: [
      {
        criterion: "A table crosses a page break",
        competitor: "Can the operator change reading order without moving the printed sidebar?",
        pdftoua: "Rebuild a reading copy from the supplied PDF and review the result in the browser."
      },
      {
        criterion: "Setup",
        competitor: "Confirm current platform support, training and account permissions.",
        pdftoua: "Browser workflow with a local check before upload."
      },
      {
        criterion: "Delivery",
        competitor: "Ask for the actual outputs included in the proposed plan.",
        pdftoua: "Tagged PDF and HTML. Forms depend on the source and supported fields."
      },
      {
        criterion: "Quality evidence",
        competitor: "Request automated findings and a separate record of manual checks.",
        pdftoua: "Automated PDF checks and an editor for reviewing content. Human sign-off remains with the publisher."
      }
    ],
    costScenarios: [
      {
        scenario: "One pilot using a policy with sidebars",
        competitorCost: "Confirm trial terms with Equidox",
        pdftouaCost: "One eligible document up to five pages free",
        note: "Include staff review time."
      },
      {
        scenario: "300 pages in eligible files",
        competitorCost: "Obtain a quote for the same files and deliverables.",
        pdftouaCost: "$89 for a 300-page pack",
        note: "Example purchase before tax. Excludes staff time."
      }
    ],
    chooseCompetitorWhen: [
      "You need operators to adjust tags and table associations in an existing policy.",
      "Run the same test after inserting a row and recheck the new header associations."
    ],
    choosePdftouaWhen: [
      "A reflowed reading version is acceptable and you need both PDF and HTML.",
      "Someone on your team can compare the result with the original and correct errors."
    ],
    sections: [
      {
        id: "pilot",
        heading: "A table crosses a page break",
        summary: "Ask the operator to associate a value on the second page with the original column heading. Repeat the exercise after a late row is inserted.",
        bullets: []
      }
    ],
    faqs: [
      {
        q: "How do I evaluate Equidox for a policy with sidebars?",
        a: "Ask for a demonstration of table repair and export from your browser. Keep a copy of the result for an independent check."
      },
      {
        q: "What happens when the policy gains a new sidebar?",
        a: "Test whether the operator can update the reading sequence without disturbing links and footnotes on nearby pages."
      },
      {
        q: "What should a Equidox quote include?",
        a: "Request the billing unit, minimum charge, correction policy and a list of included formats for a policy with sidebars."
      },
      {
        q: "How should I assess Equidox training costs?",
        a: "Have a second staff member repeat the repair using the available instructions. Record both training and operator time."
      },
      {
        q: "Does this page certify Equidox outputs?",
        a: "No. This comparison is written by PDFtoUA. Validate the actual files you receive from each provider."
      },
      {
        q: "When should I keep my existing Equidox workflow?",
        a: "Keep it if your pilot meets reader needs, publication requirements and review budget. Include any retraining or migration costs."
      }
    ],
    relatedLinks: [
      {
        href: "/alternatives",
        label: "All PDF remediation tools compared"
      },
      {
        href: "/pdf-remediation-cost-calculator",
        label: "PDF remediation cost calculator"
      },
      {
        href: "/alternatives/commonlook",
        label: "PDFtoUA vs. CommonLook"
      },
      {
        href: "/alternatives/docaccess",
        label: "PDFtoUA vs. DocAccess"
      },
      {
        href: "/trust",
        label: "Trust, privacy & VPAT 2.5Rev"
      }
    ]
  },

  commonlook: {
    slug: "commonlook",
    path: "/alternatives/commonlook",
    competitorName: "CommonLook PDF (Allyant)",
    competitorCategory: "Desktop Enterprise Acrobat Plugin",
    title: "CommonLook Alternative: Browser-Based PDF Accessibility Without Plugins",
    metaTitle: "CommonLook Alternative for Mac and Browser Workflows",
    metaDescription:
      "Compare CommonLook PDF and PDFtoUA for in-place tagging, layout changes, HTML export, Windows requirements and the cost of a 300-page project.",
    keywords: [
      "commonlook alternative",
      "commonlook pdf pricing",
      "commonlook vs pdftoua",
      "mac alternative to commonlook",
      "browser based pdf remediation",
    ],
    eyebrow: "Alternative to CommonLook",
    h1: "A browser-based CommonLook alternative.",
    h1Aside: "Runs on Mac, Windows, and Chromebook.",
    intro:
      "CommonLook PDF lets you work on tags in the original PDF on Windows. PDFtoUA rebuilds the document in a browser and gives you a tagged PDF and a separate HTML page. The deciding question is whether your page layout can change.",
    updatedAt: "2026-12-31",
    verdictSummary:
      "If a cross-reference must still point to page 18 or a printed form must line up with a template, favor in-place repair. If the goal is to publish a syllabus as a mobile page and a downloadable PDF, try a rebuild and check both outputs.",
    comparisonRows: [
      {
        criterion: "Platform & installation",
        competitor: "Windows desktop plugin for Acrobat Standard or Pro. Pro is recommended for untagged files.",
        pdftoua: "100% browser-based (macOS, Windows, Linux, Chromebook); nothing to install",
      },
      {
        criterion: "Annual cost & licensing",
        competitor: "Ask Allyant for a quote. Budget for Acrobat and reviewer time.",
        pdftoua: "1st doc free (≤5p); non-expiring packs $24–$899; Agency $49/mo; no Adobe needed",
      },
      {
        criterion: "Learning curve",
        competitor: "Steep; designed for dedicated PDF/UA specialists (certification courses common)",
        pdftoua: "Plain-English visual Studio (Text, Images, Details, Form, Reading order tabs)",
      },
      {
        criterion: "Layout approach",
        competitor: "Deep in-place tag manipulation preserving exact original visual layout",
        pdftoua: "Semantic reflow rebuild for clean high-contrast PDF/UA-1 and mobile HTML",
      },
      {
        criterion: "Outputs included",
        competitor: "Remediated PDF/UA-1 / WCAG / HHS + compliance reports",
        pdftoua: "PDF/UA-1 + standalone WCAG 2.1 AA HTML + Canvas HTML + WCAG HTML web form",
      },
      {
        criterion: "Verification gate",
        competitor: "Built-in interactive validator inside Acrobat plugin",
        pdftoua: "Automated PDF/UA-1 validation + original word/number match counts",
      },
      {
        criterion: "Review task for a 20-page document",
        competitor: "Check the corrected tag tree, reading sequence and links in the existing layout",
        pdftoua: "Check the new pagination, reading sequence and completeness of both outputs",
      },
    ],
    costScenarios: [
      {
        scenario: "Mac-based university department (300 pages/term)",
        competitorCost: "Include Windows access, Acrobat and the quoted license",
        pdftouaCost: "$89 ($0.30/page pack)",
        note: "Works directly in Safari or Chrome on faculty Macs with a supported browser.",
      },
      {
        scenario: "Small city or library district (1,500 pages/year)",
        competitorCost: "Use the current quote plus specialist time",
        pdftouaCost: "$349 ($0.23/page pack)",
        note: "Compare against the total cost for one year at your actual page volume.",
      },
      {
        scenario: "Single urgent 14-page policy or board packet",
        competitorCost: "Not available self-serve per document",
        pdftouaCost: "$24 Starter (60p pack, 46p left)",
        note: "Test 1 file (≤5p) free first, then buy by card, verify in Studio, publish the same hour.",
      },
    ],
    chooseCompetitorWhen: [
      "You have dedicated accessibility specialists working on Windows who need low-level ISO 14289-1 tag surgery without changing original document typography or pagination.",
      "You remediate regulated financial disclosures, statutory court filings, or clinical documents where pixel-locked appearance is legally mandated.",
      "You need CommonLook Office plugins integrated directly inside corporate Microsoft Word/PowerPoint authoring environments.",
    ],
    choosePdftouaWhen: [
      "Your staff use Macs, Chromebooks, or locked-down institutional machines where installing Windows Acrobat plugins is impractical.",
      "You do not have dedicated PDF/UA specialists and need ordinary faculty, clerks, or web editors to review a reflowed reading copy.",
      "You want responsive WCAG 2.1 AA HTML and Canvas Pages generated alongside every accessible PDF at a fraction of annual enterprise licensing.",
    ],
    sections: [
      {
        id: "mac-and-chromebook-gap",
        heading: "Why Mac and Chromebook teams look for a CommonLook alternative",
        summary:
          "Check what staff can install and which tasks they can complete on their usual devices before buying licenses.",
        paragraphs: [
          "Run a short pilot. Choose a native Word export, a scan and a packet with a table spanning a page break. Ask reviewers to find the same item in each output, read its column heading and follow a link back to the source.",
          "PDFtoUA shifts routine document remediation—syllabi, agendas, handouts, scans, policies, and internal forms—into a clean browser Studio that any department member can operate safely, freeing accessibility specialists to focus on truly complex custom work.",
        ],
      },
      {
        id: "verification-without-tag-trees",
        heading: "Reviewing accessibility visually instead of debugging raw tag trees",
        summary:
          "Because PDFtoUA compiles the ISO 14289-1 structure deterministically from a validated semantic model, your team reviews actual meaning (text, headings, alt text, table headers, and spoken order) instead of repairing broken PDF internals.",
        paragraphs: [
          "Every digital PDF shows original-to-rebuilt word and number match counts right in Review Studio so you know immediately that no figures or paragraphs were dropped. Uncertain image descriptions are surfaced automatically in bulk, and every rebuild after an edit is free and re-verified to zero failed PDF/UA-1 checks.",
        ],
      },
    ],
    faqs: [
      {
        q: "Does PDFtoUA work on macOS and Chromebook without Adobe Acrobat Pro?",
        a: "Yes. Everything runs in Chrome, Safari, Firefox, or Edge with nothing to install and no Adobe Acrobat Pro subscription required.",
      },
      {
        q: "How strict is PDFtoUA's verification compared to CommonLook Validator and PAC 2026?",
        a: "Every rebuilt PDF is validated against all 87 automated ISO 14289-1 (PDF/UA-1) Matterhorn rules (headings, table /Scope, figure /Alt and /BBox, widget /TU and /AP, /Tabs /S, and embedded Unicode fonts) with zero failed checks required before download. You can open any downloaded PDF directly in PAC 2026 or CommonLook Validator to verify independently.",
      },
      {
        q: "When should we keep CommonLook instead of switching to PDFtoUA?",
        a: "Keep CommonLook when exact print pagination, custom branded multi-column brochure layouts, or statutory court/tax form coordinates must remain visually unchanged. PDFtoUA rebuilds into a clean reflowable layout rather than tagging graphic artboards in place.",
      },
      {
        q: "Does PDFtoUA offer an alternative to CommonLook's manual remediation services?",
        a: "For ordinary reading copies, compare page credits and staff review with a quote for the same document. Confirm whether the quote covers manual testing and corrections.",
      },
      {
        q: "Can we buy PDFtoUA via purchase order or invoice like CommonLook?",
        a: "Yes. You can pay instantly by card (all packs up to $899 are priced before tax and subject to your approval rules) or submit a quick invoice/PO request on our procurement page for 5,000+ pages or tax-exempt invoices.",
      },
      {
        q: "Does PDFtoUA handle multi-column layouts and complex tables?",
        a: "Yes. Our column layout detector orders multi-column pages cleanly, stitches multi-page tables across page breaks, assigns proper column and row header scopes, and formats complex spans cleanly in both PDF/UA-1 and WCAG 2.1 AA HTML.",
      },
      {
        q: "How can I check the quality of PDFtoUA's output before paying?",
        a: "Compare the page images on the Examples page. For a test you can run through your own validator, sign in and rebuild one file of up to five pages free.",
      },
    ],
    relatedLinks: [
      { href: "/alternatives", label: "All PDF remediation tools compared", note: "See how 8 platforms stack up" },
      { href: "/alternatives/equidox", label: "PDFtoUA vs. Equidox", note: "Self-serve pricing vs. annual SaaS quotes" },
      { href: "/alternatives/allyant-remediation-services", label: "Alternative to manual agencies", note: "Compare scopes and correction rounds" },
      { href: "/free-pdf-accessibility-checker", label: "ISO 14289-1 PDF checker", note: "Compare PAC 2026, Acrobat & PDFtoUA audits" },
      { href: "/trust", label: "Trust, privacy & VPAT 2.5Rev", note: "Encryption, 14-day deletion & subprocessors" },
    ],
  },

  "adobe-acrobat-accessibility": {
    slug: "adobe-acrobat-accessibility",
    path: "/alternatives/adobe-acrobat-accessibility",
    competitorName: "Adobe Acrobat Pro",
    competitorCategory: "Manual Desktop PDF Editor",
    title: "Adobe Acrobat Pro vs PDFtoUA · Editing an existing PDF",
    metaTitle: "Adobe Acrobat Pro vs PDFtoUA · Editing an existing PDF",
    metaDescription: "Compare Adobe Acrobat Pro and PDFtoUA using a report with existing tags. Time the repair of one tag and the verification of its reading order.",
    keywords: [
      "Adobe Acrobat Pro",
      "Editing an existing PDF"
    ],
    eyebrow: "Product comparison by PDFtoUA",
    h1: "Adobe Acrobat Pro vs PDFtoUA · Editing an existing PDF",
    intro: "Compare Adobe Acrobat Pro and PDFtoUA using a report with existing tags. Time the repair of one tag and the verification of its reading order.",
    updatedAt: "2027-01-01",
    verdictSummary: "Start by inspecting the existing tag tree. Compare delivery requirements and review effort before choosing.",
    comparisonRows: [
      {
        criterion: "One damaged heading or an untagged scan?",
        competitor: "Check whether the tag can be edited without rebuilding the whole file.",
        pdftoua: "Rebuild a reading copy from the supplied PDF and review the result in the browser."
      },
      {
        criterion: "Setup",
        competitor: "Confirm current platform support, training and account permissions.",
        pdftoua: "Browser workflow with a local check before upload."
      },
      {
        criterion: "Delivery",
        competitor: "Ask for the actual outputs included in the proposed plan.",
        pdftoua: "Tagged PDF and HTML. Forms depend on the source and supported fields."
      },
      {
        criterion: "Quality evidence",
        competitor: "Request automated findings and a separate record of manual checks.",
        pdftoua: "Automated PDF checks and an editor for reviewing content. Human sign-off remains with the publisher."
      }
    ],
    costScenarios: [
      {
        scenario: "One pilot using a report with existing tags",
        competitorCost: "Confirm trial terms with Adobe Acrobat Pro",
        pdftouaCost: "One eligible document up to five pages free",
        note: "Include staff review time."
      },
      {
        scenario: "300 pages in eligible files",
        competitorCost: "Obtain a quote for the same files and deliverables.",
        pdftouaCost: "$89 for a 300-page pack",
        note: "Example purchase before tax. Excludes staff time."
      }
    ],
    chooseCompetitorWhen: [
      "A local correction in the original PDF preserves useful work that has already been done.",
      "Take one tagged page and time the correction of a single heading before considering a full conversion."
    ],
    choosePdftouaWhen: [
      "A reflowed reading version is acceptable and you need both PDF and HTML.",
      "Someone on your team can compare the result with the original and correct errors."
    ],
    sections: [
      {
        id: "pilot",
        heading: "One damaged heading or an untagged scan?",
        summary: "For a single faulty heading, inspect the tag and its children in Acrobat. For a scan, include OCR correction and the order of every text region in the estimate.",
        bullets: []
      }
    ],
    faqs: [
      {
        q: "How do I evaluate Adobe Acrobat Pro for a report with existing tags?",
        a: "Time the repair of one tag and the verification of its reading order. Keep a copy of the result for an independent check."
      },
      {
        q: "Should I rebuild a PDF just to change its title?",
        a: "Usually a metadata edit and a check of the initial view are enough for that issue. Retest before deciding to rebuild."
      },
      {
        q: "What should a Adobe Acrobat Pro quote include?",
        a: "Request the billing unit, minimum charge, correction policy and a list of included formats for a report with existing tags."
      },
      {
        q: "What should I include in an Acrobat labor estimate?",
        a: "Time the first pass, keyboard review and correction pass. Include licenses only to the extent they are additional costs."
      },
      {
        q: "Does this page certify Adobe Acrobat Pro outputs?",
        a: "No. This comparison is written by PDFtoUA. Validate the actual files you receive from each provider."
      },
      {
        q: "When should I keep my existing Adobe Acrobat Pro workflow?",
        a: "Keep it if your pilot meets reader needs, publication requirements and review budget. Include any retraining or migration costs."
      }
    ],
    relatedLinks: [
      {
        href: "/pdf-accessibility-errors",
        label: "Fix common Acrobat & PAC errors"
      },
      {
        href: "/pdf-remediation-cost-calculator",
        label: "Acrobat labor cost calculator"
      },
      {
        href: "/free-pdf-accessibility-checker",
        label: "Why Acrobat's checker misses errors"
      },
      {
        href: "/canvas-ally-pdf-fixer",
        label: "Fix red Canvas Ally scores"
      },
      {
        href: "/guides/powerpoint-to-pdf",
        label: "Fix PowerPoint Print-to-PDF decks"
      }
    ]
  },

  docaccess: docAccessComparison,

  "allyant-remediation-services": {
    slug: "allyant-remediation-services",
    path: "/alternatives/allyant-remediation-services",
    competitorName: "Manual remediation services",
    competitorCategory: "Outsourced Human PDF Remediation Vendors",
    title: "Manual remediation services vs PDFtoUA · Specialist review or self-service",
    metaTitle: "Manual remediation services vs PDFtoUA · Specialist review or self-service",
    metaDescription: "Compare Manual remediation services and PDFtoUA using a signed or regulated form. Ask who verifies field instructions, tab order and the final submission route.",
    keywords: [
      "Manual remediation services",
      "Specialist review or self-service"
    ],
    eyebrow: "Product comparison by PDFtoUA",
    h1: "Manual remediation services vs PDFtoUA · Specialist review or self-service",
    intro: "Compare Manual remediation services and PDFtoUA using a signed or regulated form. Ask who verifies field instructions, tab order and the final submission route.",
    updatedAt: "2027-01-01",
    verdictSummary: "Request a statement of work covering layout, manual tests and corrections. Compare delivery requirements and review effort before choosing.",
    comparisonRows: [
      {
        criterion: "Agree on a correction policy",
        competitor: "Request an acceptance report for two fields that share the same visible label.",
        pdftoua: "Rebuild a reading copy from the supplied PDF and review the result in the browser."
      },
      {
        criterion: "Setup",
        competitor: "Confirm current platform support, training and account permissions.",
        pdftoua: "Browser workflow with a local check before upload."
      },
      {
        criterion: "Delivery",
        competitor: "Ask for the actual outputs included in the proposed plan.",
        pdftoua: "Tagged PDF and HTML. Forms depend on the source and supported fields."
      },
      {
        criterion: "Quality evidence",
        competitor: "Request automated findings and a separate record of manual checks.",
        pdftoua: "Automated PDF checks and an editor for reviewing content. Human sign-off remains with the publisher."
      }
    ],
    costScenarios: [
      {
        scenario: "One pilot using a signed or regulated form",
        competitorCost: "Confirm trial terms with Manual remediation services",
        pdftouaCost: "One eligible document up to five pages free",
        note: "Include staff review time."
      },
      {
        scenario: "300 pages in eligible files",
        competitorCost: "Obtain a quote for the same files and deliverables.",
        pdftouaCost: "$89 for a 300-page pack",
        note: "Example purchase before tax. Excludes staff time."
      }
    ],
    chooseCompetitorWhen: [
      "The publisher needs a specialist to verify each field and document the manual tests.",
      "Agree on how to handle failed checks and who will approve corrections before signing a work order."
    ],
    choosePdftouaWhen: [
      "A reflowed reading version is acceptable and you need both PDF and HTML.",
      "Someone on your team can compare the result with the original and correct errors."
    ],
    sections: [
      {
        id: "pilot",
        heading: "Agree on a correction policy",
        summary: "Give the provider a test case with repeated fields, such as applicant and guardian names. Ask for evidence that each field announces the right person and whether a failed retest is covered.",
        bullets: []
      }
    ],
    faqs: [
      {
        q: "How do I evaluate Manual remediation services for a signed or regulated form?",
        a: "Ask who verifies field instructions, tab order and the final submission route. Keep a copy of the result for an independent check."
      },
      {
        q: "Who signs off on a specialist repair?",
        a: "Name the person who checks the content and the person who approves the filing layout. Attach their findings to the version delivered."
      },
      {
        q: "What should a Manual remediation services quote include?",
        a: "Request the billing unit, minimum charge, correction policy and a list of included formats for a signed or regulated form."
      },
      {
        q: "What should the service report contain?",
        a: "Request the checker version, tested reader and browser, sample tasks and any known failures that remain."
      },
      {
        q: "Does this page certify Manual remediation services outputs?",
        a: "No. This comparison is written by PDFtoUA. Validate the actual files you receive from each provider."
      },
      {
        q: "When should I keep my existing Manual remediation services workflow?",
        a: "Keep it if your pilot meets reader needs, publication requirements and review budget. Include any retraining or migration costs."
      }
    ],
    relatedLinks: [
      {
        href: "/pdf-remediation-cost-calculator",
        label: "PDF remediation cost calculator"
      },
      {
        href: "/guides/ada-title-ii-april-2027-checklist",
        label: "ADA Title II triage checklist"
      },
      {
        href: "/alternatives/equidox",
        label: "PDFtoUA vs. Equidox"
      },
      {
        href: "/alternatives/commonlook",
        label: "PDFtoUA vs. CommonLook"
      },
      {
        href: "/trust",
        label: "Trust, privacy & VPAT 2.5Rev"
      }
    ]
  },

  "grackledocs": {
    slug: "grackledocs",
    path: "/alternatives/grackledocs",
    competitorName: "GrackleDocs",
    competitorCategory: "Google Workspace Accessibility Add-On",
    title: "GrackleDocs vs PDFtoUA · Source editing or PDF repair",
    metaTitle: "GrackleDocs vs PDFtoUA · Source editing or PDF repair",
    metaDescription: "Compare GrackleDocs and PDFtoUA using a frequently revised handout. Confirm which authoring application and export settings the proposed workflow requires.",
    keywords: [
      "GrackleDocs",
      "Source editing or PDF repair"
    ],
    eyebrow: "Product comparison by PDFtoUA",
    h1: "GrackleDocs vs PDFtoUA · Source editing or PDF repair",
    intro: "Compare GrackleDocs and PDFtoUA using a frequently revised handout. Confirm which authoring application and export settings the proposed workflow requires.",
    updatedAt: "2027-01-01",
    verdictSummary: "If the editable source is available, repair styles there so later editions benefit. Compare delivery requirements and review effort before choosing.",
    comparisonRows: [
      {
        criterion: "Follow a second edition through export",
        competitor: "Check whether another author can repeat the export using the corrected template.",
        pdftoua: "Rebuild a reading copy from the supplied PDF and review the result in the browser."
      },
      {
        criterion: "Setup",
        competitor: "Confirm current platform support, training and account permissions.",
        pdftoua: "Browser workflow with a local check before upload."
      },
      {
        criterion: "Delivery",
        competitor: "Ask for the actual outputs included in the proposed plan.",
        pdftoua: "Tagged PDF and HTML. Forms depend on the source and supported fields."
      },
      {
        criterion: "Quality evidence",
        competitor: "Request automated findings and a separate record of manual checks.",
        pdftoua: "Automated PDF checks and an editor for reviewing content. Human sign-off remains with the publisher."
      }
    ],
    costScenarios: [
      {
        scenario: "One pilot using a frequently revised handout",
        competitorCost: "Confirm trial terms with GrackleDocs",
        pdftouaCost: "One eligible document up to five pages free",
        note: "Include staff review time."
      },
      {
        scenario: "300 pages in eligible files",
        competitorCost: "Obtain a quote for the same files and deliverables.",
        pdftouaCost: "$89 for a 300-page pack",
        note: "Example purchase before tax. Excludes staff time."
      }
    ],
    chooseCompetitorWhen: [
      "The team owns the editable source and will publish several revised editions.",
      "Correct a recurring source issue and confirm that the next exported edition retains the fix."
    ],
    choosePdftouaWhen: [
      "A reflowed reading version is acceptable and you need both PDF and HTML.",
      "Someone on your team can compare the result with the original and correct errors."
    ],
    sections: [
      {
        id: "pilot",
        heading: "Follow a second edition through export",
        summary: "Correct a heading style in the source and publish a second edition. Compare how much work survives the update against the effort to repair each exported copy separately.",
        bullets: []
      }
    ],
    faqs: [
      {
        q: "How do I evaluate GrackleDocs for a frequently revised handout?",
        a: "Confirm which authoring application and export settings the proposed workflow requires. Keep a copy of the result for an independent check."
      },
      {
        q: "What if my team only has a scanned PDF?",
        a: "Check whether anyone can obtain an editable source. Otherwise evaluate recognition and transcription review on the scan itself."
      },
      {
        q: "What should a GrackleDocs quote include?",
        a: "Request the billing unit, minimum charge, correction policy and a list of included formats for a frequently revised handout."
      },
      {
        q: "How should we test a shared document template?",
        a: "Have another author create a copy and add a table. Check that headings and table headers still work in the exported PDF."
      },
      {
        q: "Does this page certify GrackleDocs outputs?",
        a: "No. This comparison is written by PDFtoUA. Validate the actual files you receive from each provider."
      },
      {
        q: "When should I keep my existing GrackleDocs workflow?",
        a: "Keep it if your pilot meets reader needs, publication requirements and review budget. Include any retraining or migration costs."
      }
    ],
    relatedLinks: [
      {
        href: "/guides/canva-pdf-accessibility",
        label: "Canva PDF accessibility guide"
      },
      {
        href: "/guides/powerpoint-to-pdf",
        label: "PowerPoint to accessible PDF"
      },
      {
        href: "/guides/scanned-course-syllabi",
        label: "Scanned syllabi & chapters"
      },
      {
        href: "/alternatives",
        label: "All PDF remediation tools compared"
      },
      {
        href: "/pdf-remediation-cost-calculator",
        label: "PDF remediation cost calculator"
      }
    ]
  },

  "docaccessible": {
    slug: "docaccessible",
    path: "/alternatives/docaccessible",
    competitorName: "DocAccessible",
    competitorCategory: "Self-Serve Reflow SaaS & Manual Desktop Tagging",
    title: "DocAccessible vs PDFtoUA · Comparing reading formats",
    metaTitle: "DocAccessible vs PDFtoUA · Comparing reading formats",
    metaDescription: "Compare DocAccessible and PDFtoUA using a long public handbook. Test the longest document and ask how revisions and document limits are counted.",
    keywords: [
      "DocAccessible",
      "Comparing reading formats"
    ],
    eyebrow: "Product comparison by PDFtoUA",
    h1: "DocAccessible vs PDFtoUA · Comparing reading formats",
    intro: "Compare DocAccessible and PDFtoUA using a long public handbook. Test the longest document and ask how revisions and document limits are counted.",
    updatedAt: "2027-01-01",
    verdictSummary: "Check whether readers need a hosted page, a file for offline use or markup for your own CMS. Compare delivery requirements and review effort before choosing.",
    comparisonRows: [
      {
        criterion: "Model two different months",
        competitor: "Ask how a corrected edition counts against the applicable document limit.",
        pdftoua: "Rebuild a reading copy from the supplied PDF and review the result in the browser."
      },
      {
        criterion: "Setup",
        competitor: "Confirm current platform support, training and account permissions.",
        pdftoua: "Browser workflow with a local check before upload."
      },
      {
        criterion: "Delivery",
        competitor: "Ask for the actual outputs included in the proposed plan.",
        pdftoua: "Tagged PDF and HTML. Forms depend on the source and supported fields."
      },
      {
        criterion: "Quality evidence",
        competitor: "Request automated findings and a separate record of manual checks.",
        pdftoua: "Automated PDF checks and an editor for reviewing content. Human sign-off remains with the publisher."
      }
    ],
    costScenarios: [
      {
        scenario: "One pilot using a long public handbook",
        competitorCost: "Confirm trial terms with DocAccessible",
        pdftouaCost: "One eligible document up to five pages free",
        note: "Include staff review time."
      },
      {
        scenario: "300 pages in eligible files",
        competitorCost: "Obtain a quote for the same files and deliverables.",
        pdftouaCost: "$89 for a 300-page pack",
        note: "Example purchase before tax. Excludes staff time."
      }
    ],
    chooseCompetitorWhen: [
      "Document-based billing and the available delivery formats suit your actual mix of files.",
      "Compare a long handbook with the same number of pages spread across short notices."
    ],
    choosePdftouaWhen: [
      "A reflowed reading version is acceptable and you need both PDF and HTML.",
      "Someone on your team can compare the result with the original and correct errors."
    ],
    sections: [
      {
        id: "pilot",
        heading: "Model two different months",
        summary: "Compare one 120-page handbook with twelve 10-page notices. Both total 120 pages, but a plan that counts documents can treat them differently. Check limits and how a revised edition is billed.",
        bullets: []
      }
    ],
    faqs: [
      {
        q: "How do I evaluate DocAccessible for a long public handbook?",
        a: "Test the longest document and ask how revisions and document limits are counted. Keep a copy of the result for an independent check."
      },
      {
        q: "Can a reader keep an offline handbook?",
        a: "Download the actual file, disconnect and open its contents and internal links. Verify what remains available outside a hosted viewer."
      },
      {
        q: "What should a DocAccessible quote include?",
        a: "Request the billing unit, minimum charge, correction policy and a list of included formats for a long public handbook."
      },
      {
        q: "How should I compare a document plan to page credits?",
        a: "Use your actual distribution of file lengths and revisions. Include any maximum size and charges for repeated versions."
      },
      {
        q: "Does this page certify DocAccessible outputs?",
        a: "No. This comparison is written by PDFtoUA. Validate the actual files you receive from each provider."
      },
      {
        q: "When should I keep my existing DocAccessible workflow?",
        a: "Keep it if your pilot meets reader needs, publication requirements and review budget. Include any retraining or migration costs."
      }
    ],
    relatedLinks: [
      {
        href: "/alternatives",
        label: "All PDF remediation tools compared"
      },
      {
        href: "/alternatives/docaccess",
        label: "CivicPlus DocAccess alternatives"
      },
      {
        href: "/alternatives/adobe-acrobat-accessibility",
        label: "Without Adobe Acrobat Pro"
      },
      {
        href: "/pdf-remediation-cost-calculator",
        label: "Backlog cost calculator"
      },
      {
        href: "/trust",
        label: "Trust, privacy & VPAT 2.5Rev"
      }
    ]
  },

  "accessibility-on-demand": {
    slug: "accessibility-on-demand",
    path: "/alternatives/accessibility-on-demand",
    competitorName: "Accessibility On Demand",
    competitorCategory: "Self-Serve In-Place Automated PDF Tagging",
    title: "Accessibility On Demand vs PDFtoUA · Assessing review options",
    metaTitle: "Accessibility On Demand vs PDFtoUA · Assessing review options",
    metaDescription: "Compare Accessibility On Demand and PDFtoUA using an illustrated course reading. Request the scope of manual review and a sample report for the exact service quoted.",
    keywords: [
      "Accessibility On Demand",
      "Assessing review options"
    ],
    eyebrow: "Product comparison by PDFtoUA",
    h1: "Accessibility On Demand vs PDFtoUA · Assessing review options",
    intro: "Compare Accessibility On Demand and PDFtoUA using an illustrated course reading. Request the scope of manual review and a sample report for the exact service quoted.",
    updatedAt: "2027-01-01",
    verdictSummary: "Decide which parts need human review before comparing service levels. Compare delivery requirements and review effort before choosing.",
    comparisonRows: [
      {
        criterion: "Distinguish a service tier from a test result",
        competitor: "Ask whether the quoted tier includes checking descriptions against the chart data.",
        pdftoua: "Rebuild a reading copy from the supplied PDF and review the result in the browser."
      },
      {
        criterion: "Setup",
        competitor: "Confirm current platform support, training and account permissions.",
        pdftoua: "Browser workflow with a local check before upload."
      },
      {
        criterion: "Delivery",
        competitor: "Ask for the actual outputs included in the proposed plan.",
        pdftoua: "Tagged PDF and HTML. Forms depend on the source and supported fields."
      },
      {
        criterion: "Quality evidence",
        competitor: "Request automated findings and a separate record of manual checks.",
        pdftoua: "Automated PDF checks and an editor for reviewing content. Human sign-off remains with the publisher."
      }
    ],
    costScenarios: [
      {
        scenario: "One pilot using an illustrated course reading",
        competitorCost: "Confirm trial terms with Accessibility On Demand",
        pdftouaCost: "One eligible document up to five pages free",
        note: "Include staff review time."
      },
      {
        scenario: "300 pages in eligible files",
        competitorCost: "Obtain a quote for the same files and deliverables.",
        pdftouaCost: "$89 for a 300-page pack",
        note: "Example purchase before tax. Excludes staff time."
      }
    ],
    chooseCompetitorWhen: [
      "You need a service level that includes independent review of complex illustrations.",
      "Specify the reader task that the chart must support and confirm who checks it."
    ],
    choosePdftouaWhen: [
      "A reflowed reading version is acceptable and you need both PDF and HTML.",
      "Someone on your team can compare the result with the original and correct errors."
    ],
    sections: [
      {
        id: "pilot",
        heading: "Distinguish a service tier from a test result",
        summary: "Pick a chart that conveys a change over time. Ask who writes its description, whether a reviewer checks it against the data and what happens when a value is wrong.",
        bullets: []
      }
    ],
    faqs: [
      {
        q: "How do I evaluate Accessibility On Demand for an illustrated course reading?",
        a: "Request the scope of manual review and a sample report for the exact service quoted. Keep a copy of the result for an independent check."
      },
      {
        q: "What should I ask about a fast turnaround option?",
        a: "Confirm whether delivery time includes a human review and the time to process corrections to the first draft."
      },
      {
        q: "What should a Accessibility On Demand quote include?",
        a: "Request the billing unit, minimum charge, correction policy and a list of included formats for an illustrated course reading."
      },
      {
        q: "How do I check a chart description without relying on a score?",
        a: "Ask a listener to name the trend, the units and the largest change. Compare the answers with the original data."
      },
      {
        q: "Does this page certify Accessibility On Demand outputs?",
        a: "No. This comparison is written by PDFtoUA. Validate the actual files you receive from each provider."
      },
      {
        q: "When should I keep my existing Accessibility On Demand workflow?",
        a: "Keep it if your pilot meets reader needs, publication requirements and review budget. Include any retraining or migration costs."
      }
    ],
    relatedLinks: [
      {
        href: "/alternatives",
        label: "All PDF remediation tools compared"
      },
      {
        href: "/alternatives/pdfxt",
        label: "PDFtoUA vs. PDFxt"
      },
      {
        href: "/alternatives/docaccessible",
        label: "PDFtoUA vs. DocAccessible & Acrobat"
      },
      {
        href: "/pdf-to-accessible-html",
        label: "PDF to WCAG 2.1 AA HTML"
      },
      {
        href: "/trust",
        label: "Trust, privacy & VPAT 2.5Rev"
      }
    ]
  },

  "pdfxt": {
    slug: "pdfxt",
    path: "/alternatives/pdfxt",
    competitorName: "PDFxt",
    competitorCategory: "Self-Serve In-Place PDF/UA & EPUB Converter",
    title: "PDFxt vs PDFtoUA · Comparing export requirements",
    metaTitle: "PDFxt vs PDFtoUA · Comparing export requirements",
    metaDescription: "Compare PDFxt and PDFtoUA using a textbook chapter. Verify footnotes, navigation and illustrations on the device students use.",
    keywords: [
      "PDFxt",
      "Comparing export requirements"
    ],
    eyebrow: "Product comparison by PDFtoUA",
    h1: "PDFxt vs PDFtoUA · Comparing export requirements",
    intro: "Compare PDFxt and PDFtoUA using a textbook chapter. Verify footnotes, navigation and illustrations on the device students use.",
    updatedAt: "2027-01-01",
    verdictSummary: "List required formats before comparing quotes. Compare delivery requirements and review effort before choosing.",
    comparisonRows: [
      {
        criterion: "Check navigation after changing formats",
        competitor: "Request a sample of the required format before paying for a large batch.",
        pdftoua: "Rebuild a reading copy from the supplied PDF and review the result in the browser."
      },
      {
        criterion: "Setup",
        competitor: "Confirm current platform support, training and account permissions.",
        pdftoua: "Browser workflow with a local check before upload."
      },
      {
        criterion: "Delivery",
        competitor: "Ask for the actual outputs included in the proposed plan.",
        pdftoua: "Tagged PDF and HTML. Forms depend on the source and supported fields."
      },
      {
        criterion: "Quality evidence",
        competitor: "Request automated findings and a separate record of manual checks.",
        pdftoua: "Automated PDF checks and an editor for reviewing content. Human sign-off remains with the publisher."
      }
    ],
    costScenarios: [
      {
        scenario: "One pilot using a textbook chapter",
        competitorCost: "Confirm trial terms with PDFxt",
        pdftouaCost: "One eligible document up to five pages free",
        note: "Include staff review time."
      },
      {
        scenario: "300 pages in eligible files",
        competitorCost: "Obtain a quote for the same files and deliverables.",
        pdftouaCost: "$89 for a 300-page pack",
        note: "Example purchase before tax. Excludes staff time."
      }
    ],
    chooseCompetitorWhen: [
      "Your publishing contract requires a specific delivery format or reading system.",
      "Check a footnote round trip and a figure reference in each required export."
    ],
    choosePdftouaWhen: [
      "A reflowed reading version is acceptable and you need both PDF and HTML.",
      "Someone on your team can compare the result with the original and correct errors."
    ],
    sections: [
      {
        id: "pilot",
        heading: "Check navigation after changing formats",
        summary: "Choose a chapter containing a footnote, a heading and a figure reference. Follow each link and return to the reading position. If EPUB is required, obtain and test an EPUB sample before buying.",
        bullets: []
      }
    ],
    faqs: [
      {
        q: "How do I evaluate PDFxt for a textbook chapter?",
        a: "Verify footnotes, navigation and illustrations on the device students use. Keep a copy of the result for an independent check."
      },
      {
        q: "What if our library specifically needs EPUB?",
        a: "Include EPUB in the written requirements. PDFtoUA supplies PDF and HTML outputs and does not supply an EPUB export."
      },
      {
        q: "What should a PDFxt quote include?",
        a: "Request the billing unit, minimum charge, correction policy and a list of included formats for a textbook chapter."
      },
      {
        q: "Can a chapter look correct but be hard to navigate?",
        a: "Yes. Try moving by heading, following a reference and returning to the previous paragraph with only a keyboard."
      },
      {
        q: "Does this page certify PDFxt outputs?",
        a: "No. This comparison is written by PDFtoUA. Validate the actual files you receive from each provider."
      },
      {
        q: "When should I keep my existing PDFxt workflow?",
        a: "Keep it if your pilot meets reader needs, publication requirements and review budget. Include any retraining or migration costs."
      }
    ],
    relatedLinks: [
      {
        href: "/alternatives",
        label: "All PDF remediation tools compared"
      },
      {
        href: "/alternatives/accessibility-on-demand",
        label: "PDFtoUA vs. Accessibility On Demand"
      },
      {
        href: "/alternatives/docaccessible",
        label: "PDFtoUA vs. DocAccessible & Acrobat"
      },
      {
        href: "/guides/web-agency-pdf-remediation",
        label: "Web agency PDF workflow"
      },
      {
        href: "/pdf-remediation-cost-calculator",
        label: "Backlog cost calculator"
      }
    ]
  },
};
