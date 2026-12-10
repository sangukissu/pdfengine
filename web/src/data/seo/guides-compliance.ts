import { SEO_LAST_UPDATED, type GuidePageSpec } from "./types";

export const COMPLIANCE_GUIDES: Record<string, GuidePageSpec> = {
  "ada-title-ii-april-2027-checklist": {
    slug: "ada-title-ii-april-2027-checklist",
    path: "/guides/ada-title-ii-april-2027-checklist",
    category: "Compliance & Regulations",
    readingTime: "8 min read",
    standards: ["ADA Title II", "WCAG 2.1 AA", "PDF/UA-1 (ISO 14289-1)"],
    title: "ADA Title II April 2027 & 2028 PDF Accessibility Checklist",
    metaTitle: "ADA Title II April 2027 PDF Checklist: Deadlines, Exceptions & Triage",
    metaDescription:
      "Plain-English PDF compliance checklist for cities, counties, public universities, and school districts preparing for the April 26, 2027 and April 26, 2028 DOJ ADA Title II deadlines.",
    keywords: [
      "ada title ii pdf checklist",
      "ada title ii april 2027 deadline",
      "ada title ii pdf exceptions",
      "preexisting conventional electronic documents ada",
      "wcag 2.1 aa pdf compliance checklist",
    ],
    eyebrow: "Compliance guide · ADA Title II",
    h1: "ADA Title II April 2027 PDF checklist.",
    h1Aside: "Deadlines, exceptions, and what to fix first.",
    intro:
      "Following the DOJ's April 2026 Interim Final Rule extension, state and local governments, public universities, and K-12 districts serving 50,000+ residents must meet WCAG 2.1 Level AA for public web content and PDFs by April 26, 2027 (and smaller entities plus special districts by April 26, 2028). Here is how to triage your backlog without wasting budget on exempt archives.",
    updatedAt: SEO_LAST_UPDATED,
    takeaways: [
      "April 26, 2027 deadline: public entities with 50,000+ population (including public universities and large school districts).",
      "April 26, 2028 deadline: entities under 50,000 population and all special district governments (water, transit, library, fire).",
      "The 'Active Use Trap': preexisting PDFs posted before your deadline are NOT exempt if residents still use them to apply for, access, or participate in a current service or program.",
      "Every new or modified PDF published on or after your compliance date must meet WCAG 2.1 Level AA from day one—or be published as an accessible HTML web page.",
    ],
    sections: [
      {
        id: "deadlines-and-coverage",
        heading: "Who must comply by April 26, 2027 vs. April 26, 2028?",
        summary:
          "Under the DOJ's revised ADA Title II web accessibility rule (28 CFR Part 35, Subpart H), compliance dates depend on your public entity's Census population size—except special districts, which always fall in the 2028 tier.",
        table: {
          caption: "DOJ ADA Title II web & conventional electronic document compliance dates",
          headers: ["Public entity category", "Compliance deadline", "Technical standard"],
          rows: [
            ["State governments & state agencies", "April 26, 2027", "WCAG 2.1 Level AA"],
            ["Cities, counties & school districts (50,000+ population)", "April 26, 2027", "WCAG 2.1 Level AA"],
            ["Public universities & state colleges (part of state government)", "April 26, 2027", "WCAG 2.1 Level AA"],
            ["Cities, towns & counties (<50,000 population)", "April 26, 2028", "WCAG 2.1 Level AA"],
            ["Special district governments (water, library, transit, hospital)", "April 26, 2028", "WCAG 2.1 Level AA"],
          ],
        },
        paragraphs: [
          "The DOJ explicitly includes 'conventional electronic documents'—PDFs, Microsoft Word files, PowerPoint slide decks, and Excel spreadsheets—whenever they are available on a public entity's website or mobile app (including password-protected Canvas or Blackboard courses at public universities).",
        ],
      },
      {
        id: "five-exceptions-and-active-use-trap",
        heading: "The preexisting PDF exception—and the 'Active Use Trap' teams miss",
        summary:
          "The DOJ carved out a narrow exception for preexisting conventional electronic documents posted before your compliance date, but ONLY if they are strictly for reference and NOT used to apply for or participate in current programs or services.",
        table: {
          caption: "Common public PDFs: Exempt vs. Must Remediate",
          headers: ["Document example", "Covered or exempt?", "Why"],
          rows: [
            ["Active permit, benefit, FOIA, or enrollment PDF form (even if created in 2019)", "Must fix", "Actively used to apply for or access a current service—never exempt."],
            ["Current academic-term Canvas syllabi, handouts & course readings", "Must fix", "Used by currently enrolled students to participate in an active course."],
            ["Current municipal code, fee schedule, transit map, or park rules", "Must fix", "Actively relied on by residents to use public services."],
            ["Weekly city council / school board agendas posted on or after deadline", "Must fix", "Created/posted on or after compliance date; no preexisting exception."],
            ["2018 historical annual report kept untouched in a clearly labeled Archive section", "Likely exempt*", "Preexisting, retained solely for reference/recordkeeping—must still provide accessible version on request."],
          ],
        },
        callout: {
          tone: "warn",
          title: "Exemptions do not cancel accommodation requests",
          body: "Even when an older archival PDF qualifies under the preexisting document exception, Title II's general effective communication mandate still obligates public entities to supply an accessible version promptly if a resident or student requests one.",
        },
      },
      {
        id: "four-tier-remediation-triage",
        heading: "4-tier triage checklist: what to delete, convert to HTML, rebuild, or outsource",
        summary:
          "Never remediate your entire PDF folder blindly—most public websites can eliminate 30–40% of their PDF count immediately by retiring obsolete flyers and converting short text notices into native HTML.",
        steps: [
          {
            title: "Tier 1: Delete & Archive (Days 1–14)",
            detail: "Pull your top 12 months of web analytics. Delete outdated event flyers, expired RFPs, and duplicate drafts. Move genuinely historical records into a clearly labeled Archive area.",
          },
          {
            title: "Tier 2: Fix Active High-Traffic PDFs & Forms First (Days 15–45)",
            detail: "Prioritize active forms, current policies, top-100 downloaded PDFs, current semester Canvas files, and weekly board agenda templates. Publish accessible HTML pages alongside PDF/UA-1 downloads wherever mobile readability matters.",
          },
          {
            title: "Tier 3: Batch-Rebuild Core Backlogs with Self-Serve Tools",
            detail: "Process syllabi, meeting packets, budgets, handbooks, and scanned readings through PDFtoUA ($0.18–$0.40/page with packs, first doc ≤5p free), spot-checking cropped image alt text and reading order in Review Studio.",
          },
          {
            title: "Tier 4: Reserve Manual Vendors for Special Artifacts",
            detail: "Save $10–$25/page manual agencies strictly for glossy print viewbooks, dense zoning/GIS maps, and statutory court or tax forms with legally locked box coordinates.",
          },
        ],
      },
      {
        id: "technical-pdf-checklist",
        heading: "10 technical PDF checkpoints required for WCAG 2.1 AA & PDF/UA-1",
        summary:
          "Whether you publish an accessible PDF or convert it to an accessible HTML web page, verify every one of these ten checkpoints before posting.",
        bullets: [
          "Selectable Unicode text on every page (no image-only scans; OCR text reviewed for accuracy).",
          "Complete structure tag tree (<Document>, <H1>–<H6>, <P>, <L>/<LI>, <Table>, <Figure>) with decorative borders/watermarks marked as /Artifact.",
          "Descriptive Document Title set in metadata with DisplayDocTitle enabled (so screen readers announce the title instead of 'FINAL_v3_scan.pdf').",
          "Primary language set in document catalog (/Lang 'en-US') plus inline language spans on foreign-language passages.",
          "Strictly nested heading levels (starting at H1 with zero skipped levels such as H2 → H4) plus PDF bookmarks on documents 10+ pages.",
          "Informative images, charts, and graphs carry concise, meaningful /Alt text; decorative dividers are hidden from screen readers.",
          "Data tables declare explicit <TH> header cells with /Scope (/Col or /Row) and never use layout tables for visual spacing.",
          "Text contrast >= 4.5:1 (3:1 for large text) and form field boundary contrast >= 3:1; color is never the sole indicator of meaning.",
          "Interactive links carry descriptive text and tagged <Link> annotations; interactive forms expose tagged <Form> fields, /TU tooltips, and /Tabs /S structure tab order.",
          "Verified zero automated ISO 14289-1 errors plus a human spot-check of reading order and alt text.",
        ],
      },
    ],
    howToTitle: "How to prepare your organization's PDFs for ADA Title II",
    howToSteps: [
      {
        title: "Inventory and sort by active use",
        detail: "Crawl your website and LMS for .pdf URLs, then separate active service documents and forms from obsolete or truly archival PDFs.",
      },
      {
        title: "Decide HTML-first vs. dual-format publishing",
        detail: "Convert notices, guides, and forms to WCAG 2.1 AA HTML pages; keep verified PDF/UA-1 downloads for printable policies and board packets.",
      },
      {
        title: "Audit and remediate active backlogs",
        detail: "Run active PDFs through PDFtoUA to produce zero-error PDF/UA-1 and WCAG 2.1 AA HTML files simultaneously, reviewing images and reading order in Review Studio.",
      },
      {
        title: "Set up an upstream publishing workflow",
        detail: "Train clerks, faculty, and staff on accessible source exports plus a fast self-serve remediation pass for scans and third-party PDFs before every new upload.",
      },
    ],
    conversion: {
      eyebrow: "Ready for your Title II backlog",
      heading: "Fix active PDFs and publish WCAG HTML together.",
      headingAside: "No annual contract.",
      body: "Convert your first document (up to 5 pages) free, or pick a non-expiring pack up to 5,000 pages ($899) — all sized under standard $1,000 P-card limits, with custom quotes for 5,000+ pages.",
      primaryLabel: "Get started",
      secondaryHref: "/pdf-remediation-cost-calculator",
      secondaryLabel: "Estimate your backlog cost",
    },
    faqs: [
      {
        q: "Did the DOJ actually extend the ADA Title II deadline from April 2026 to April 2027?",
        a: "Yes. In April 2026 the Department of Justice issued an Interim Final Rule extending compliance deadlines by one year: April 26, 2027 for public entities serving 50,000 or more residents (and state agencies/public universities), and April 26, 2028 for entities under 50,000 and all special districts.",
      },
      {
        q: "Are password-protected Canvas or Blackboard course PDFs covered by ADA Title II?",
        a: "Yes. At public universities, community colleges, and K-12 public school districts, password-protected course content for currently enrolled students is covered by Title II. Only individualized, password-protected documents about a specific person (like a private tax bill or personal medical record) fall under the individualized-document exception.",
      },
      {
        q: "Does ADA Title II require PDF/UA-1 specifically, or WCAG 2.1 Level AA?",
        a: "The legal technical standard named in the rule is WCAG 2.1 Level AA. In practice, making a PDF reliably satisfy WCAG 2.1 AA across screen readers requires valid ISO 14289-1 (PDF/UA-1) structure—and publishing a matching WCAG 2.1 AA HTML web page guarantees mobile reflow (1.4.10). PDFtoUA delivers both together.",
      },
      {
        q: "What if we have 10,000 old PDFs on our city website—do we really have to fix every single one?",
        a: "No. First delete obsolete files nobody downloads. Second, genuinely historical records posted before your deadline that are not used to apply for or access current services may qualify as exempt preexisting documents (though you must provide an accessible copy upon request). Focus remediation budget on active forms, current policies, agendas, and high-traffic documents.",
      },
      {
        q: "Are third-party PDFs posted on a government website exempt under ADA Title II?",
        a: "Only if the third party posted the content independently without a contractual, licensing, or other arrangement with your public entity. A PDF created by a hired engineering firm, contractor, or vendor on behalf of your city or university is NOT exempt.",
      },
      {
        q: "Can a public department buy PDFtoUA without going through a formal RFP?",
        a: "Yes. Every self-serve pack — from Starter ($24 / 60p) up to Department ($899 / 5,000p) — stays safely below standard $1,000 P-card micro-purchase thresholds and requires no annual contract. Custom quotes, tax-exempt invoices, and POs are available on our procurement page.",
      },
      {
        q: "Is automated PDF remediation legally sufficient on its own for ADA Title II?",
        a: "No automated tool alone can guarantee legal compliance because contextual alt text, scanned OCR accuracy, and complex reading order require human verification. PDFtoUA enforces zero failed automated ISO 14289-1 structural checks and includes Review Studio so staff can verify images and read-aloud order before publishing.",
      },
    ],
    relatedLinks: [
      { href: "/pdf-remediation-cost-calculator", label: "ADA Title II budget calculator", note: "Estimate PDFtoUA vs. agency costs" },
      { href: "/guides/municipal-board-agendas", label: "Municipal board agendas workflow", note: "Weekly council & school board packets" },
      { href: "/guides/canvas-lms", label: "Canvas LMS ADA Title II guide", note: "Faculty & instructional designer playbook" },
      { href: "/guides/pdf-ua-vs-wcag", label: "PDF/UA-1 vs. WCAG 2.1 AA", note: "How both standards fit together" },
      { href: "/guides/special-district-ada-title-ii-pdf-compliance", label: "Small towns & special districts (2028)", note: "Under-$1,000 P-card plan for districts" },
    ],
  },

  "pdf-ua-vs-wcag": {
    slug: "pdf-ua-vs-wcag",
    path: "/guides/pdf-ua-vs-wcag",
    category: "Compliance & Regulations",
    readingTime: "7 min read",
    standards: ["ISO 14289-1 (PDF/UA-1)", "WCAG 2.1 AA", "Matterhorn Protocol 1.1"],
    title: "PDF/UA-1 (ISO 14289-1) vs. WCAG 2.1 AA: What's the Difference?",
    metaTitle: "PDF/UA-1 (ISO 14289-1) vs. WCAG 2.1 AA: Complete Side-by-Side Guide",
    metaDescription:
      "Understand the exact difference between PDF/UA-1 (ISO 14289-1) and WCAG 2.1 Level AA, where they overlap, what each standard catches, and why compliant PDFs need both.",
    keywords: [
      "pdf/ua vs wcag",
      "iso 14289-1 vs wcag 2.1 aa",
      "difference between pdf ua and wcag",
      "matterhorn protocol vs wcag",
      "do i need pdf/ua for ada title ii",
    ],
    eyebrow: "Technical reference · Standards",
    h1: "PDF/UA-1 vs. WCAG 2.1 AA.",
    h1Aside: "Where they overlap—and why you need both.",
    intro:
      "Laws like ADA Title II, Section 508, AODA, and EN 301 549 legally reference WCAG, while PDF validators like PAC 2026 test ISO 14289-1 (PDF/UA-1). They are not competing standards: WCAG defines the user-experience outcomes people with disabilities need, and PDF/UA-1 specifies the exact binary PDF syntax required to deliver those outcomes reliably.",
    updatedAt: SEO_LAST_UPDATED,
    takeaways: [
      "WCAG 2.1 AA is technology-agnostic: it sets user outcomes (contrast, reflow, alt text, logical sequence, keyboard access) across websites, apps, and documents.",
      "PDF/UA-1 (ISO 14289-1) is PDF-specific: it enforces strict internal file syntax (tag trees, font Unicode CMaps, /Artifact marking, /StructParent bindings, XMP pdfuaid metadata).",
      "A PDF can pass PDF/UA-1 while failing WCAG (for example, low 2.5:1 text contrast or poor link text like 'click here').",
      "Conversely, a PDF can seem fine visually under WCAG heuristics while failing PDF/UA-1 (missing /ToUnicode font maps or untagged vector lines that break screen readers).",
    ],
    sections: [
      {
        id: "side-by-side-matrix",
        heading: "Side-by-side comparison: PDF/UA-1 (ISO 14289-1) vs. WCAG 2.1 Level AA",
        summary:
          "Use this reference table to see exactly which accessibility requirements belong to ISO 14289-1, which belong to WCAG 2.1 AA, and which appear in both.",
        table: {
          caption: "Technical scope of ISO 14289-1 (PDF/UA-1) vs. WCAG 2.1 Level AA",
          headers: ["Dimension", "PDF/UA-1 (ISO 14289-1)", "WCAG 2.1 Level AA"],
          rows: [
            ["Governing body", "ISO (International Organization for Standardization)", "W3C (World Wide Web Consortium)"],
            ["Scope", "PDF files and PDF readers/assistive tech exclusively", "Websites, web apps, mobile apps & electronic documents"],
            ["Color contrast (4.5:1 text / 3:1 UI)", "Not explicitly measured by automated PDF/UA syntax rules", "Strictly required (SC 1.4.3 & SC 1.4.11)"],
            ["Mobile 320px reflow (SC 1.4.10)", "Not enforced in fixed-page PDF layout", "Required on web content (solved cleanly via companion HTML)"],
            ["Font embedding & /ToUnicode CMaps", "Strictly required (Clause 7.21 — zero PUA/.notdef glyphs)", "Addressed indirectly via readable text / parsing"],
            ["Untagged path/text objects & /Artifact", "Strictly required (Clause 7.1 — every content object tagged or artifacted)", "Not specified at PDF content-stream level"],
            ["XMP pdfuaid:part=1 & DisplayDocTitle", "Strictly required (Clause 5 & 7.1)", "Display title maps to SC 2.4.2; XMP flag is PDF/UA-specific"],
            ["Strict heading nesting (no skipped levels)", "Strictly required (Clause 7.4 — H2 → H4 fails)", "Recommended best practice under SC 1.3.1 / 2.4.6"],
            ["Table headers (<TH> /Scope) & Form tooltips", "Strictly required (Clauses 7.5 & 7.18)", "Strictly required (SC 1.3.1, 3.3.2, 4.1.2)"],
            ["Primary automated test protocol", "Matterhorn Protocol 1.1 (87 machine + 47 human + 2 N/A = 136)", "W3C PDF Techniques (PDF1–PDF23) + HTML/DOM checks"],
          ],
        },
      },
      {
        id: "blind-spots-of-only-one",
        heading: "What goes wrong when you only test one standard",
        summary:
          "Testing PDF/UA-1 alone misses visual contrast and mobile usability; testing only WCAG heuristics in Adobe Acrobat misses low-level PDF syntax bugs that silence screen readers.",
        paragraphs: [
          "Example 1 — Passes PDF/UA-1, fails WCAG 2.1 AA: A light-grey #999999 caption on white paper has valid <P> tags and embedded fonts, so PAC 2026 awards a green checkmark—yet its 2.8:1 contrast fails WCAG 1.4.3 and leaves low-vision readers squinting.",
          "Example 2 — Passes Acrobat's basic WCAG check, fails PDF/UA-1: An exported Word or Canva PDF has visible dark text and looks tagged, yet leaves table border paths untagged, uses Private Use Area bullet glyphs that JAWS reads as 'square', and omits /Tabs /S on form pages—failing PAC 2026 and frustrating keyboard users.",
        ],
      },
      {
        id: "how-pdftoua-satisfies-both",
        heading: "How PDFtoUA enforces both ISO 14289-1 and WCAG 2.1 AA simultaneously",
        summary:
          "Every PDFtoUA rebuild applies WCAG 2.1 AA visual/semantic rules during compilation AND blocks download until the output PDF passes ISO 14289-1 with zero failed checks—while also exporting a responsive WCAG 2.1 AA HTML5 page.",
        bullets: [
          "Enforces >= 17.7:1 body text contrast, >= 6.7:1 underlined links, >= 7.2:1 form control borders, and bold weight alongside colored emphasis (WCAG 1.4.1, 1.4.3, 1.4.11).",
          "Compiles complete embedded Unicode fonts with zero PUA glyphs, strict H1–H6 nesting, /Scope table headers, /Artifact headers/footers, and Clause 7.18 AcroForm widgets (ISO 14289-1).",
          "Generates a companion responsive WCAG 2.1 AA HTML5 web page (320px reflow, skip links, MathML, keyboard-scrollable tables) so mobile users never have to pinch-zoom a PDF (WCAG 1.4.10).",
          "Provides Review Studio so humans verify the 47 contextual Matterhorn / WCAG judgment checks (meaningful alt text, complex reading order, scanned OCR accuracy) before publishing.",
        ],
      },
    ],
    conversion: {
      eyebrow: "Both standards, one pass",
      heading: "All 87 automated PDF/UA-1 checks plus WCAG 2.1 AA HTML.",
      headingAside: "1st doc free (≤5p) · packs from $24.",
      body: "Stop juggling separate validators and HTML converters. Rebuild any PDF once and verify the remaining human checks in Review Studio before you publish.",
      primaryLabel: "Get started",
      secondaryHref: "/free-pdf-accessibility-checker",
      secondaryLabel: "Explore the ISO 14289-1 checker",
    },
    faqs: [
      {
        q: "What is the Matterhorn Protocol 1.1?",
        a: "The Matterhorn Protocol is the official testing checklist published by the PDF Association for ISO 14289-1 (PDF/UA-1). It breaks PDF/UA-1 into 31 checkpoints and 136 failure conditions — 87 testable by automated software, 47 requiring human judgment, and 2 with no specific test.",
      },
      {
        q: "Does ADA Title II require PDF/UA-1?",
        a: "ADA Title II legally names WCAG 2.1 Level AA as its standard. However, PDF/UA-1 (ISO 14289-1) is the technical specification that makes PDFs reliably pass WCAG 2.1 AA with assistive technology, which is why universities and government agencies routinely test PDFs against PDF/UA-1.",
      },
      {
        q: "What about PDF/UA-2 (ISO 14289-2)?",
        a: "PDF/UA-2 (published in 2024) aligns with PDF 2.0 and introduces newer structure elements like native MathML inside PDF 2.0. Today, nearly all government procurement portals, LMS platforms (Anthology Ally), and desktop screen readers still standardize on PDF/UA-1 (ISO 14289-1) paired with WCAG 2.1 AA HTML—which is why PDFtoUA outputs verified PDF/UA-1 plus native W3C MathML HTML.",
      },
      {
        q: "Can a PDF ever satisfy WCAG 2.1 SC 1.4.10 (Reflow at 320px)?",
        a: "Fixed-layout PDFs struggle to reflow cleanly across every mobile PDF viewer. Publishing a companion responsive WCAG 2.1 AA HTML5 page (included automatically in every PDFtoUA job) solves SC 1.4.10 completely.",
      },
      {
        q: "Why does PAC 2026 report errors that Adobe Acrobat's Accessibility Checker ignores?",
        a: "Adobe Acrobat's built-in checker uses simplified WCAG heuristics and skips many ISO 14289-1 rules such as XMP PDF/UA identifiers, untagged path objects, font /ToUnicode CMaps, and strict heading nesting—all of which PAC 2026 and PDFtoUA validate.",
      },
      {
        q: "If my PDF passes automated PDF/UA-1 validation with zero errors, am I done?",
        a: "Almost—you still need a brief human check of the contextual rules no software can judge: confirming that image alt text accurately describes charts/diagrams, decorative graphics are hidden, and scanned OCR text matches the source. Review Studio surfaces those exact items in one pass.",
      },
    ],
    relatedLinks: [
      { href: "/free-pdf-accessibility-checker", label: "ISO 14289-1 PDF checker", note: "See every rule audited before you pay" },
      { href: "/pdf-accessibility-errors", label: "30 PDF/UA error fix guides", note: "Exact ISO clauses & Matterhorn checkpoints" },
      { href: "/guides/ada-title-ii-april-2027-checklist", label: "ADA Title II 2027 checklist", note: "How DOJ applies WCAG 2.1 AA to PDFs" },
      { href: "/guides/hhs-section-504-healthcare-clinic-pdfs", label: "HHS Section 504 clinic PDF guide", note: "WCAG 2.1 AA rules for blank clinic forms" },
      { href: "/guides/special-district-ada-title-ii-pdf-compliance", label: "Small towns & special districts (2028)", note: "April 26, 2028 deadlines & budget triage" },
    ],
  },
};
