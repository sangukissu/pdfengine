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
      { href: "/procurement", label: "Public-sector procurement & POs", note: "Data retention, P-cards & W-9 info" },
    ],
  },

  "section-508-pdf-compliance": {
    slug: "section-508-pdf-compliance",
    path: "/guides/section-508-pdf-compliance",
    category: "Compliance & Regulations",
    readingTime: "7 min read",
    standards: ["Section 508", "WCAG 2.0/2.1 AA", "PDF/UA-1 (ISO 14289-1)"],
    title: "Section 508 PDF Compliance Guide for Federal Agencies & Contractors",
    metaTitle: "Section 508 PDF Compliance Guide (2026): Requirements & Remediation",
    metaDescription:
      "How federal agencies, contractors, and grant recipients meet Revised Section 508 (36 CFR Part 1194) for PDFs using ISO 14289-1 (PDF/UA-1), WCAG AA, and accessible HTML.",
    keywords: [
      "section 508 pdf compliance",
      "section 508 pdf checklist",
      "508 compliant pdf",
      "section 508 document remediation",
      "36 cfr 1194 pdf accessibility",
    ],
    eyebrow: "Compliance guide · Section 508",
    h1: "Section 508 PDF compliance guide.",
    h1Aside: "For federal agencies, contractors, and grantees.",
    intro:
      "Under Revised Section 508 of the Rehabilitation Act (36 CFR Part 1194), every public-facing and agency-official electronic document produced by federal agencies—or delivered under federal contracts and grants—must conform to WCAG 2.0 Level AA (with PDF/UA-1 widely enforced as the structural proof gate). Here is what federal reviewers actually test and how to deliver passing PDFs fast.",
    updatedAt: SEO_LAST_UPDATED,
    takeaways: [
      "Revised Section 508 (E205.4) incorporates WCAG 2.0 Level A & AA for all public-facing and eight categories of internal agency-official electronic documents.",
      "Federal reviewers (including HHS, GSA, VA, and DHS Trusted Tester workflows) routinely require both WCAG AA conformance and clean ISO 14289-1 (PDF/UA-1) structure.",
      "Deliverables from federal contractors—proposals, research reports, training manuals, policy guides, and forms—must be accessible at handoff, not fixed later.",
      "Passing Adobe Acrobat's basic checker is rarely enough for agency 508 offices that test with PAC 2026 and assistive tech like JAWS or NVDA.",
    ],
    sections: [
      {
        id: "what-section-508-covers",
        heading: "Which PDFs are legally covered under Revised Section 508 (E205)?",
        summary:
          "Section 508 applies to every public-facing PDF on federal websites and to eight categories of internal agency-official communication, including HR notices, training materials, forms, and policy directives.",
        bullets: [
          "Public-facing federal agency PDFs: reports, press packets, grant notices, clinical/scientific publications, regulatory guides, and downloadable forms.",
          "Agency-official internal communications (E205.4): emergency notifications, administrative decisions, HR/benefits announcements, program eligibility notices, educational/training materials, and official forms/questionnaires.",
          "Federal contractor & grantee deliverables: contract reports, technical documentation, white papers, and public research outputs funded under federal solicitations containing FAR 39.2 accessibility clauses.",
        ],
      },
      {
        id: "section-508-testing-matrix",
        heading: "Mapping Section 508 PDF testing checkpoints to technical rules",
        summary:
          "Federal 508 coordinators evaluate PDFs across structure, reading order, visual contrast, tables, alt text, metadata, links, and keyboard-operable forms—closely tracking ISO 14289-1 and Matterhorn Protocol 1.1.",
        table: {
          caption: "Section 508 PDF verification checkpoints",
          headers: ["508 / WCAG Requirement", "ISO 14289-1 / Matterhorn rule", "How PDFtoUA handles it"],
          rows: [
            ["1.1.1 Non-text Content", "Clause 7.3 / CP 13 (<Figure> /Alt & /BBox)", "AI-drafted alt text + bulk human Review Studio + decorative /Artifact marking"],
            ["1.3.1 Info & Relationships", "Clauses 7.4–7.6 / CP 14–16", "Strict H1–H6 nesting, <Table>/<TH> /Scope, and recursive <L>/<LI> lists"],
            ["1.3.2 Meaningful Sequence", "Clause 7.2 / CP 09", "Multi-column zone detection + linear Read-aloud script verification"],
            ["1.4.3 & 1.4.11 Contrast", "Visual legibility & control contrast", "Body text >= 17.7:1, links >= 6.7:1, form controls >= 7.2:1 automatically"],
            ["2.1.1 & 4.1.2 Interactive Forms", "Clause 7.18 / CP 28", "Tagged <Form> widgets, /TU tooltips, /AP streams, /Tabs /S + HTML5 web form"],
            ["2.4.2 Page Titled", "Clause 7.1 / CP 07", "Meaningful dc:title + DisplayDocTitle=true enforced automatically"],
            ["3.1.1 & 3.1.2 Language", "Clause 7.2 / CP 11", "Catalog BCP-47 /Lang + inline foreign-script language tagging"],
          ],
        },
      },
      {
        id: "contractor-handoff-workflow",
        heading: "Fast 508 handoff workflow for federal contractors and consultants",
        summary:
          "Consultancies and research contractors often lose days at the end of a project waiting on $15/page remediation subcontractors—running final deliverables through PDFtoUA cuts handoff turnaround to minutes while preserving 100% word and number fidelity on digital PDFs.",
        paragraphs: [
          "For every digital text PDF, Review Studio reports exact original-to-rebuilt word and number match counts before you deliver to the agency's Contracting Officer's Representative (COR), catching any dropped footnote or budget figure before handoff. And because every job also exports a clean WCAG 2.1 AA HTML5 page, contractors can hand agencies both web-ready HTML and verified PDF/UA-1 files starting with 1 free document (≤5p) and non-expiring packs ($0.18–$0.40/page).",
        ],
        callout: {
          tone: "warn",
          title: "Security & CUI/classified boundary",
          body: "PDFtoUA is designed for public-facing and standard unclassified documents. Do not upload classified, ITAR, FERPA student records, HIPAA PHI, or FedRAMP-restricted Controlled Unclassified Information (CUI) files — our service runs on commercial cloud infrastructure with 14-day automatic deletion (plus instant 'Delete my files now') and Google paid API zero-training terms.",
        },
      },
    ],
    conversion: {
      eyebrow: "Built for Section 508 teams & contractors",
      heading: "Deliver verified PDF/UA-1 and WCAG HTML in minutes.",
      headingAside: "1st doc free (≤5p) · packs from $24.",
      body: "Skip multi-day $15/page vendor queues. Verify every rule against ISO 14289-1 and inspect word and number counts side by side before client delivery.",
      primaryLabel: "Get started",
      secondaryHref: "/free-pdf-accessibility-checker",
      secondaryLabel: "See what the audit checks",
    },
    faqs: [
      {
        q: "Does Section 508 require WCAG 2.0 AA, WCAG 2.1 AA, or PDF/UA-1?",
        a: "Revised Section 508 legally incorporates WCAG 2.0 Level AA, while many agencies (and DOJ ADA Title II for state/local partners) now standardize on WCAG 2.1 Level AA and enforce ISO 14289-1 (PDF/UA-1) via PAC 2026 as the structural verification standard for PDFs. Meeting WCAG 2.1 AA + verified PDF/UA-1 satisfies WCAG 2.0 AA as a strict superset.",
      },
      {
        q: "Does PDFtoUA help with HHS, GSA, or DHS Section 508 PDF checklists?",
        a: "Yes. All federal agency PDF checklists evaluate the same core technical foundation: complete tag trees, artifacted headers/footers/borders, sequential headings, table header scope, figure alt text, bookmarks on long docs, document title/language, readable contrast, and tagged form fields with structure tab order—all verified automatically before download.",
      },
      {
        q: "Why do federal 508 offices reject PDFs that passed Adobe Acrobat's checker?",
        a: "Agency 508 teams frequently validate deliverables in PAC 2026 and test with JAWS or NVDA. Acrobat's built-in checker ignores untagged vector paths, missing PDF/UA identifiers, broken Unicode font CMaps, and incomplete table header scopes that cause immediate rejection.",
      },
      {
        q: "Can federal contractors use PDFtoUA for statutory agency forms like OMB or SF forms?",
        a: "Only as a companion accessible HTML web form—never submit a reflowed PDF if an agency mandates exact millimeter box coordinates or barcode alignment for official filing. PDFtoUA flags statutory OMB/court/tax forms automatically before payment.",
      },
      {
        q: "How are federal contractor documents handled for privacy and data retention?",
        a: "Files stay on your computer during the local pre-check. Uploaded files are read via Google's paid Gemini API (zero AI model training on customer data) and automatically purged after 14 days — or immediately when you click 'Delete my files now'.",
      },
      {
        q: "Can agencies or contractors pay by purchase order or government purchase card (GPC)?",
        a: "Yes. Every self-serve credit pack up to 5,000 pages ($899) stays safely under $1,000 micro-purchase card limits, and custom quotes, tax-exempt invoices, and POs are available via our procurement page.",
      },
    ],
    relatedLinks: [
      { href: "/guides/pdf-ua-vs-wcag", label: "PDF/UA-1 vs. WCAG 2.1 AA", note: "Exact technical mapping between both standards" },
      { href: "/accessible-pdf-forms", label: "Accessible PDF & HTML forms", note: "Section 508 Clause 7.18 form fields" },
      { href: "/pdf-accessibility-errors", label: "PDF/UA error reference", note: "Fixes for PAC 2026 & Acrobat 508 failures" },
      { href: "/alternatives/allyant-remediation-services", label: "Alternative to $15/page agencies", note: "Hybrid workflow for contractor budgets" },
      { href: "/procurement", label: "Procurement, POs & data retention", note: "Subprocessors, retention & W-9 details" },
    ],
  },

  "eu-eaa-pdf-compliance": {
    slug: "eu-eaa-pdf-compliance",
    path: "/guides/eu-eaa-pdf-compliance",
    category: "Compliance & Regulations",
    readingTime: "7 min read",
    standards: ["EAA (Directive (EU) 2019/882)", "EN 301 549", "WCAG 2.1 AA", "PDF/UA-1"],
    title: "European Accessibility Act (EAA) PDF Compliance Guide",
    metaTitle: "European Accessibility Act (EAA) PDF Compliance & EN 301 549 Guide",
    metaDescription:
      "The European Accessibility Act (Directive (EU) 2019/882) is enforceable since June 28, 2025. Learn EN 301 549 PDF rules, exemptions, and remediation workflows.",
    keywords: [
      "european accessibility act pdf",
      "eaa pdf compliance",
      "en 301 549 pdf requirements",
      "directive eu 2019 882 pdf",
      "accessible customer pdf eu",
    ],
    eyebrow: "Compliance guide · European Accessibility Act",
    h1: "European Accessibility Act PDF compliance.",
    h1Aside: "EN 301 549 rules already in force.",
    intro:
      "Directive (EU) 2019/882—the European Accessibility Act (EAA)—became enforceable across EU member states on June 28, 2025, making digital accessibility mandatory for private-sector businesses serving EU consumers. Downloadable customer PDFs (terms, invoices, policy guides, product manuals, and e-commerce documents) fall directly under EN 301 549's non-web document clauses.",
    updatedAt: SEO_LAST_UPDATED,
    takeaways: [
      "Enforceable since June 28, 2025 across all 27 EU member states for private-sector consumer products and services—including non-EU companies selling into the EU.",
      "Covered industries include e-commerce, consumer banking, telecoms, passenger transport, audiovisual media, and e-books.",
      "Technical conformance maps to EN 301 549 (v3.2.1 aligned to WCAG 2.1 AA for presumption of conformity, with v4.1.1 advancing toward WCAG 2.2), explicitly covering non-web documents such as PDFs (Clause 10).",
      "Microenterprises providing services (<10 employees AND <= €2M annual turnover/balance sheet) are generally exempt, though product manufacturers and supply-chain contractors face stricter rules.",
    ],
    sections: [
      {
        id: "who-must-comply-eaa",
        heading: "Which businesses and PDFs are covered under the EAA?",
        summary:
          "Any medium or large private business offering covered consumer services in the EU—regardless of where the company is headquartered—must make consumer-facing PDFs accessible.",
        table: {
          caption: "EAA covered sectors and typical customer PDFs requiring accessibility",
          headers: ["Covered sector", "Customer PDFs typically audited", "Recommended output"],
          rows: [
            ["E-commerce & online retail", "Sizing charts, product manuals, return policies, warranty booklets, invoices", "WCAG 2.1 AA HTML page + PDF/UA-1 download"],
            ["Consumer banking & fintech", "Fee schedules, account disclosures, loan agreements, monthly statements", "Verified PDF/UA-1 (ISO 14289-1) + HTML view"],
            ["Passenger transport (air, rail, bus, water)", "Ticketing terms, route timetables, fare guides, passenger rights booklets", "Responsive WCAG 2.1 AA HTML + PDF/UA-1"],
            ["Telecommunications & digital services", "Plan brochures, contract summaries, setup guides, billing disclosures", "Accessible HTML + PDF/UA-1 download"],
            ["Publishing & e-books", "Digital catalogs, sample chapters, companion guides", "Tagged PDF/UA-1 + semantic HTML"],
          ],
        },
      },
      {
        id: "en-301-549-clause-10",
        heading: "What EN 301 549 Clause 10 requires for PDF documents",
        summary:
          "Clause 10 of EN 301 549 applies WCAG 2.1 Level AA success criteria directly to non-web documents like PDFs—covering text alternatives, logical structure, contrast, keyboard navigation, language tagging, and programmatic labels.",
        bullets: [
          "Selectable text and valid character encoding so assistive technology in any EU language reads accurately.",
          "Logical document structure (headings, lists, data table headers, reading order) verified cleanly under ISO 14289-1 (PDF/UA-1).",
          "Document language (e.g., de, fr, es, it, nl, pl, sv, el) set accurately in catalog metadata plus inline BCP-47 language spans for multilingual documents.",
          "Minimum 4.5:1 text contrast and 3:1 UI/form control contrast without relying on color alone.",
          "Alternative text on informative charts/diagrams and decorative artifacting on visual flourishes.",
          "Accessible customer forms with programmatic labels, required states, and structure-order keyboard tabbing.",
        ],
      },
      {
        id: "eaa-exemptions",
        heading: "EAA exemptions: microenterprises and disproportionate burden",
        summary:
          "Exemptions under the EAA are narrow and must be documented—businesses cannot simply assume an exemption without checking headcount, turnover, and service-vs-product classification.",
        paragraphs: [
          "Service microenterprises employing fewer than 10 people AND generating no more than €2 million in annual turnover or balance sheet total are exempt from EAA service obligations. However, companies supplying hardware products, or agencies contracting with covered enterprises, may still be required contractually to deliver accessible PDFs.",
          "Larger companies claiming 'disproportionate burden' must complete and retain a formal written assessment weighing remediation cost against organizational resources and user benefit — and with automated remediation priced at $0.18–$0.40 per page, claiming PDF remediation is financially disproportionate is difficult to defend before national market surveillance authorities.",
        ],
      },
    ],
    conversion: {
      eyebrow: "Built for EU & international teams",
      heading: "Make EU customer PDFs EN 301 549 ready in minutes.",
      headingAside: "Multilingual & owned forever.",
      body: "Export verified PDF/UA-1 and WCAG 2.1 AA HTML across Latin, Greek, Cyrillic, Arabic, and more — 1st doc free (≤5p), packs from $24 with zero ongoing viewer lock-in.",
      primaryLabel: "Get started",
      secondaryHref: "/pdf-to-accessible-html",
      secondaryLabel: "See HTML + PDF outputs",
    },
    faqs: [
      {
        q: "Does the European Accessibility Act apply to US or UK companies selling to EU consumers?",
        a: "Yes. Jurisdiction follows the consumer, not company headquarters. Any non-EU business providing covered e-commerce, banking, software, transport, or digital services to consumers inside the EU must comply with EAA and EN 301 549 requirements.",
      },
      {
        q: "Does PDFtoUA support European languages with accents, Cyrillic, or Greek scripts?",
        a: "Yes. PDFtoUA preserves UTF-8 Unicode across all European Latin languages (French, German, Spanish, Italian, Polish, Nordic, Baltic, Central European), Greek, and Cyrillic, sets accurate BCP-47 document and inline language tags, and embeds complete Unicode fonts.",
      },
      {
        q: "What is the relationship between EN 301 549, WCAG 2.1 AA, and PDF/UA-1?",
        a: "EN 301 549 is the European harmonized technical standard that grants presumption of conformity under the EAA. Its non-web document section (Clause 10) maps directly to WCAG 2.1 Level AA, and PDF/UA-1 (ISO 14289-1) provides the machine-verifiable structural specification for compliant PDFs.",
      },
      {
        q: "Should EU e-commerce companies convert product manuals to HTML or fix the PDF?",
        a: "Doing both is ideal: publish the WCAG 2.1 AA HTML page on your site for mobile shoppers and search engines, and offer the verified PDF/UA-1 download for customers who print or save manuals offline. PDFtoUA outputs both from one conversion (1st doc up to 5p free, packs $0.18–$0.40/p).",
      },
      {
        q: "Are PDFs published before June 28, 2025 exempt under the EAA?",
        a: "Pre-existing office file formats published before June 28, 2025 have limited transition carve-outs ONLY if they are not required for active administrative or consumer service processes. Active product manuals, terms of service, pricing guides, and customer forms must be accessible now.",
      },
      {
        q: "Do I still need to publish an EU Accessibility Statement after fixing my PDFs?",
        a: "Yes. The EAA requires covered businesses to publish an Accessibility Statement describing how their digital services meet accessibility requirements, noting any known limitations, and giving consumers a contact channel to request assistance.",
      },
    ],
    relatedLinks: [
      { href: "/guides/pdf-ua-vs-wcag", label: "PDF/UA-1 vs. WCAG 2.1 AA", note: "Understand the technical standards behind EN 301 549" },
      { href: "/pdf-to-accessible-html", label: "PDF to WCAG 2.1 AA HTML", note: "Turn product manuals & terms into clean web pages" },
      { href: "/guides/wordpress", label: "WordPress PDF accessibility", note: "For European agencies managing client sites" },
      { href: "/free-pdf-accessibility-checker", label: "ISO 14289-1 PDF checker", note: "Audit EU customer PDFs in plain English" },
      { href: "/pricing", label: "Transparent pay-per-page pricing", note: "No subscription; packs never expire" },
    ],
  },

  "aoda-pdf-compliance": {
    slug: "aoda-pdf-compliance",
    path: "/guides/aoda-pdf-compliance",
    category: "Compliance & Regulations",
    readingTime: "6 min read",
    standards: ["AODA (Ontario)", "IASR", "WCAG 2.0/2.1 AA", "PDF/UA-1"],
    title: "AODA PDF Accessibility Guide for Ontario Organizations",
    metaTitle: "AODA PDF Compliance Guide (Ontario): WCAG AA & PDF/UA-1 Checklist",
    metaDescription:
      "How Ontario public-sector bodies, nonprofits, and businesses with 50+ employees meet AODA IASR PDF accessibility requirements using PDF/UA-1 and WCAG HTML.",
    keywords: [
      "aoda pdf compliance",
      "aoda pdf accessibility checklist",
      "ontario accessible pdf requirements",
      "aoda wcag 2.0 aa pdf",
      "make pdf aoda compliant",
    ],
    eyebrow: "Compliance guide · Ontario AODA",
    h1: "AODA PDF accessibility guide.",
    h1Aside: "Meeting Ontario's IASR without vendor overhead.",
    intro:
      "Under Ontario's Accessibility for Ontarians with Disabilities Act (AODA) and its Integrated Accessibility Standards Regulation (IASR), designated public-sector organizations—as well as private businesses and nonprofits with 50 or more employees—must ensure public websites and downloadable web content like PDFs meet WCAG 2.0 Level AA. Meeting WCAG 2.1 AA and ISO 14289-1 keeps your organization ahead of audits and future updates.",
    updatedAt: SEO_LAST_UPDATED,
    takeaways: [
      "Applies to all Ontario public-sector organizations (municipalities, school boards, colleges, universities, hospitals) and private/nonprofit organizations with 50+ employees in Ontario.",
      "Public websites and web content (including PDFs, reports, forms, and menus posted since January 1, 2012) must conform to WCAG 2.0 Level AA (excluding live captions and prerecorded audio descriptions).",
      "Providing a clean WCAG 2.1 AA HTML web page alongside a zero-error PDF/UA-1 file satisfies WCAG 2.0 Level AA as a strict superset while improving mobile access.",
      "Bilingual English/French documents (common across Ontario municipalities and agencies) require proper catalog and inline language tagging so screen readers switch pronunciation cleanly.",
    ],
    sections: [
      {
        id: "who-aoda-covers",
        heading: "Who must make PDFs AODA-compliant in Ontario?",
        summary:
          "Ontario's WCAG 2.0 Level AA web content mandate has been in full force since January 1, 2021 for every public-sector entity and every private or nonprofit organization with 50 or more employees.",
        table: {
          caption: "AODA web & PDF obligations by organization type",
          headers: ["Organization in Ontario", "Web & PDF standard", "Ongoing obligations"],
          rows: [
            ["Public sector (municipalities, universities, school boards, transit, libraries)", "WCAG 2.0 Level AA on all public web content & PDFs", "Biennial accessibility compliance reports + accessible formats on request"],
            ["Large private & nonprofit organizations (50+ employees)", "WCAG 2.0 Level AA on public websites & PDFs", "Compliance reporting every 3 years + accessible public information on request"],
            ["Small businesses & nonprofits (1–49 employees)", "Exempt from proactive WCAG web rule", "Still must provide accessible customer formats/communication supports on request"],
          ],
        },
      },
      {
        id: "bilingual-and-public-records",
        heading: "Handling bilingual English/French PDFs and municipal packets",
        summary:
          "Ontario agencies frequently publish bilingual notices, municipal budgets, and accessibility reports where unmarked French passages get butchered by English screen-reader voices.",
        paragraphs: [
          "PDFtoUA sets the primary document language (en-CA / fr-CA) cleanly and lets you verify bilingual reading flow in Review Studio before exporting both a verified ISO 14289-1 PDF and a standalone WCAG 2.1 AA HTML page. For long council packets or school-board reports, automatic heading bookmarks and regular table header scopes satisfy both WCAG 2.0 AA and strict PDF/UA-1 auditors.",
        ],
      },
      {
        id: "aoda-audit-checklist",
        heading: "Practical AODA PDF compliance checklist",
        summary:
          "Confirm these seven requirements on every annual report, policy, brochure, syllabus, or form before uploading to an Ontario website.",
        bullets: [
          "Real selectable text (OCR verified on any scanned legacy document).",
          "Complete logical tag tree with sequential H1–H6 headings and bookmarks on multi-page documents.",
          "Descriptive document Title set to display in window/tab bars and accurate primary language set.",
          "Concise alt text on every meaningful photo, chart, or map—with decorative dividers hidden as artifacts.",
          "Data tables structured with <TH> column/row headers and proper /Scope attributes.",
          "Text contrast >= 4.5:1 (3:1 large text) and links distinguishable without relying on color alone.",
          "Interactive forms equipped with keyboard tab order matching visual flow, descriptive tooltips, and an accessible HTML alternative where practical.",
        ],
      },
    ],
    conversion: {
      eyebrow: "Fast AODA PDF & HTML remediation",
      heading: "Fix Ontario public PDFs from $24 — 1st doc free.",
      headingAside: "Zero lock-in.",
      body: "Rebuild failing PDFs into zero-error PDF/UA-1 and WCAG 2.1 AA HTML pages in minutes—with non-expiring packs priced cleanly for Ontario municipalities, colleges, and nonprofits.",
      primaryLabel: "Get started",
      secondaryHref: "/pdf-remediation-cost-calculator",
      secondaryLabel: "Calculate your cost",
    },
    faqs: [
      {
        q: "Does meeting WCAG 2.1 AA and PDF/UA-1 satisfy AODA's WCAG 2.0 Level AA requirement?",
        a: "Yes. WCAG 2.1 Level AA is a strict backward-compatible superset of WCAG 2.0 Level AA—every WCAG 2.0 AA criterion is included in WCAG 2.1 AA—and ISO 14289-1 (PDF/UA-1) verifies the underlying PDF tag structure screen readers rely on.",
      },
      {
        q: "Are PDFs posted on our Ontario website before 2012 covered by AODA?",
        a: "AODA's proactive WCAG 2.0 Level AA web rule covers websites and web content published on or after January 1, 2012. However, even for older archived PDFs, organizations must still provide an accessible format upon request under IASR Information and Communications Standards.",
      },
      {
        q: "Is converting a PDF to an accessible HTML web page accepted under AODA?",
        a: "Yes. Publishing clean, WCAG-conformant HTML is often preferred by Ontario accessibility reviewers because it works seamlessly across mobile devices and assistive technologies. PDFtoUA exports both the WCAG HTML page and a verified PDF/UA-1 together.",
      },
      {
        q: "Can Ontario municipalities, school boards, or nonprofits pay by invoice or PO?",
        a: "Yes. Pay directly by corporate card (every self-serve pack up to 5,000 pages / $899 USD stays safely under typical $1,000 P-card limits) or request a custom quote and invoice/PO on our procurement page.",
      },
      {
        q: "How does PDFtoUA handle annual reports and municipal budgets with wide tables?",
        a: "PDFtoUA regularizes multi-column and multi-page tables, applies explicit column/row header scopes, wraps HTML tables in keyboard-scrollable containers so mobile zoom never breaks, and matches original-to-rebuilt numbers on digital pages so financial figures are never silently altered.",
      },
      {
        q: "Does PDFtoUA work for Canadian federal ACA (Accessible Canada Act) PDFs too?",
        a: "Yes. Federal entities under the Accessible Canada Act align with CAN/ASC - EN 301 549, which points directly to WCAG 2.1 Level AA and PDF/UA structure.",
      },
    ],
    relatedLinks: [
      { href: "/guides/pdf-ua-vs-wcag", label: "PDF/UA-1 vs. WCAG 2.1 AA", note: "How technical standards align across laws" },
      { href: "/pdf-to-accessible-html", label: "PDF to accessible HTML", note: "Publish WCAG web pages alongside PDFs" },
      { href: "/guides/municipal-board-agendas", label: "Board agendas & minutes guide", note: "Streamline council & school board packets" },
      { href: "/accessible-pdf-forms", label: "Accessible PDF & HTML forms", note: "Make public intake & permit forms compliant" },
      { href: "/procurement", label: "Procurement, invoices & POs", note: "Card, invoice & retention documentation" },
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
      { href: "/guides/section-508-pdf-compliance", label: "Section 508 PDF guide", note: "Federal compliance requirements" },
      { href: "/guides/eu-eaa-pdf-compliance", label: "European Accessibility Act guide", note: "EN 301 549 Clause 10 rules" },
    ],
  },
};
