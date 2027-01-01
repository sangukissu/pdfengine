import { standardsGuide } from "./guides/standards";
import { SEO_LAST_UPDATED, type GuidePageSpec } from "./types";

export const COMPLIANCE_GUIDES: Record<string, GuidePageSpec> = {
  "ada-title-ii-april-2027-checklist": {
    slug: "ada-title-ii-april-2027-checklist",
    path: "/guides/ada-title-ii-april-2027-checklist",
    category: "Compliance & Regulations",
    readingTime: "8 min read",
    standards: [
      "ADA Title II",
      "WCAG 2.1 AA",
      "PDF/UA-1 (ISO 14289-1)"
    ],
    title: "ADA Title II April 2027 & 2028 PDF Accessibility Checklist",
    metaTitle: "ADA Title II PDF Checklist for 2027 and 2028",
    metaDescription: "Find your ADA Title II web deadline, check which older PDFs may qualify for an exception and download a free inventory template for forms, notices and packets.",
    keywords: [
      "ada title ii pdf checklist",
      "ada title ii april 2027 deadline",
      "ada title ii pdf exceptions",
      "preexisting conventional electronic documents ada",
      "wcag 2.1 aa pdf compliance checklist"
    ],
    eyebrow: "Compliance guide · ADA Title II",
    h1: "ADA Title II PDF accessibility checklist",
    h1Aside: "What to fix by April 2027 or 2028",
    intro: "Start with the PDFs people need to use a public service today. A permit application can still need work even if it went online years ago. Record when each file was posted, what it lets a resident do and who will verify the replacement.",
    updatedAt: "2027-01-01",
    takeaways: [
      "April 26, 2027 applies to state and local governments with at least 50,000 people, except special district governments.",
      "April 26, 2028 applies to smaller governments and all special district governments. Independent school districts use a separate population calculation.",
      "Check the date the file became available online. A creation date in PDF metadata cannot establish that it was posted before your deadline.",
      "The rule specifies WCAG 2.1 Level AA. A PDF/UA report can help find structural problems, but cannot establish compliance by itself."
    ],
    sections: [
      {
        id: "deadlines-and-coverage",
        heading: "Who must comply by April 26, 2027 vs. April 26, 2028?",
        summary: "Under the DOJ's revised ADA Title II web accessibility rule (28 CFR Part 35, Subpart H), compliance dates depend on your public entity's Census population size—except special districts, which always fall in the 2028 tier.",
        table: {
          caption: "DOJ ADA Title II web & conventional electronic document compliance dates",
          headers: [
            "Public entity category",
            "Compliance deadline",
            "Technical standard"
          ],
          rows: [
            [
              "State governments & state agencies",
              "April 26, 2027",
              "WCAG 2.1 Level AA"
            ],
            [
              "Cities, counties & school districts (50,000+ population)",
              "April 26, 2027",
              "WCAG 2.1 Level AA"
            ],
            [
              "Public universities & state colleges (part of state government)",
              "April 26, 2027",
              "WCAG 2.1 Level AA"
            ],
            [
              "Cities, towns & counties (<50,000 population)",
              "April 26, 2028",
              "WCAG 2.1 Level AA"
            ],
            [
              "Special district governments (water, library, transit, hospital)",
              "April 26, 2028",
              "WCAG 2.1 Level AA"
            ]
          ]
        },
        paragraphs: [
          "For independent school districts, use the district population in the 2022 Small Area Income and Poverty Estimates. For a department or college without its own Census population, check the government it belongs to. Enrollment and employee counts are unreliable here."
        ]
      },
      {
        id: "five-exceptions-and-active-use-trap",
        heading: "Does an older PDF qualify for an exception?",
        summary: "For the preexisting document exception, a PDF must have been on the entity’s site or app before its compliance date and no longer be used to apply for, access or participate in a service, program or activity. Updating the file after the deadline can change the answer. Archived web content has a separate test.",
        table: {
          caption: "Examples under the preexisting document exception",
          headers: [
            "Document example",
            "Covered or exempt?",
            "Why"
          ],
          rows: [
            [
              "Active permit, benefit, FOIA, or enrollment PDF form (even if created in 2019)",
              "Outside this exception",
              "Actively used to apply for or access a current service."
            ],
            [
              "Current academic-term Canvas syllabi, handouts & course readings",
              "Outside this exception",
              "Used by currently enrolled students to participate in an active course."
            ],
            [
              "Current municipal code, fee schedule, transit map, or park rules",
              "Outside this exception",
              "Actively relied on by residents to use public services."
            ],
            [
              "Weekly city council / school board agendas posted on or after deadline",
              "Outside this exception",
              "Created/posted on or after compliance date; no preexisting exception."
            ],
            [
              "2018 historical annual report kept untouched in a clearly labeled Archive section",
              "May qualify",
              "Preexisting, retained solely for reference/recordkeeping—must still provide accessible version on request."
            ]
          ]
        },
        callout: {
          tone: "warn",
          title: "Exemptions do not cancel accommodation requests",
          body: "Effective communication duties still apply. Keep a clear way to request access and decide how staff will respond. For the separate archive exception, check the age or source of the content, its reference-only purpose, its designated archive location and whether it has remained unchanged."
        }
      },
      {
        id: "four-tier-remediation-triage",
        heading: "How to prioritize a public PDF backlog",
        summary: "Keep a row for every public URL. A low download count can hide an important task, such as appealing a benefits decision.",
        steps: [
          {
            title: "Review retention with the records owner",
            detail: "Identify superseded versions and duplicates. Confirm retention and access rules before removing or archiving anything."
          },
          {
            title: "Start with time-sensitive tasks",
            detail: "Test an application, a payment instruction and the next meeting packet. Include files behind portal sign-in where appropriate."
          },
          {
            title: "Choose the publishing format",
            detail: "Move short notices into accessible page text. If you keep a downloadable PDF, check that version too. A second format alone does not resolve a barrier in a covered file."
          },
          {
            title: "Retest the public URL",
            detail: "Open the replacement as a resident. Test the main task with the keyboard and a screen reader and record the date, reviewer and unresolved barriers."
          }
        ]
      },
      {
        id: "technical-pdf-checklist",
        heading: "Ten practical checks before publishing a PDF",
        summary: "Use these checks to guide review. They do not cover every WCAG criterion.",
        bullets: [
          "Selectable Unicode text on every page (no image-only scans; OCR text reviewed for accuracy).",
          "Complete structure tag tree (<Document>, <H1>–<H6>, <P>, <L>/<LI>, <Table>, <Figure>) with decorative borders/watermarks marked as /Artifact.",
          "Descriptive Document Title set in metadata with DisplayDocTitle enabled (so screen readers announce the title instead of 'FINAL_v3_scan.pdf').",
          "Primary language set in document catalog (/Lang 'en-US') plus inline language spans on foreign-language passages.",
          "Check heading levels and provide useful navigation such as bookmarks on long reports.",
          "Informative images, charts, and graphs carry concise, meaningful /Alt text; decorative dividers are hidden from screen readers.",
          "Data tables declare explicit <TH> header cells with /Scope (/Col or /Row) and never use layout tables for visual spacing.",
          "Text contrast >= 4.5:1 (3:1 for large text) and form field boundary contrast >= 3:1; color is never the sole indicator of meaning.",
          "Interactive links carry descriptive text and tagged <Link> annotations; interactive forms expose tagged <Form> fields, /TU tooltips, and /Tabs /S structure tab order.",
          "Verified zero automated ISO 14289-1 errors plus a human spot-check of reading order and alt text."
        ]
      }
    ],
    howToTitle: "How to prepare your organization's PDFs for ADA Title II",
    howToSteps: [
      {
        title: "Inventory and sort by active use",
        detail: "Crawl your website and LMS for .pdf URLs, then separate active service documents and forms from obsolete or truly archival PDFs."
      },
      {
        title: "Decide HTML-first vs. dual-format publishing",
        detail: "Convert notices, guides, and forms to responsive HTML pages; keep verified PDF/UA-1 downloads for printable policies and board packets."
      },
      {
        title: "Audit and remediate active backlogs",
        detail: "Run active PDFs through PDFtoUA to produce PDF files checked against PDF/UA-1 and responsive HTML files simultaneously, reviewing images and reading order in Review Studio."
      },
      {
        title: "Set up an upstream publishing workflow",
        detail: "Train clerks, faculty, and staff on accessible source exports plus a fast self-serve remediation pass for scans and third-party PDFs before every new upload."
      }
    ],
    conversion: {
      eyebrow: "Try a public document",
      heading: "Check a public PDF",
      body: "Check structure locally. Verify all important instructions and dates in the final version.",
      primaryLabel: "Check a PDF",
      secondaryHref: "/examples",
      secondaryLabel: "Compare page previews"
    },
    faqs: [
      {
        q: "Did the DOJ actually extend the ADA Title II deadline from April 2026 to April 2027?",
        a: "Yes. In April 2026 the Department of Justice issued an Interim Final Rule extending compliance deadlines by one year: April 26, 2027 for public entities serving 50,000 or more residents (and state agencies and universities that are part of state government), and April 26, 2028 for entities under 50,000 and all special districts."
      },
      {
        q: "Are password-protected Canvas or Blackboard course PDFs covered by ADA Title II?",
        a: "Yes. At public universities, community colleges, and K-12 public school districts, password-protected course content for currently enrolled students is covered by Title II. Only individualized, password-protected documents about a specific person (like a private tax bill or personal medical record) fall under the individualized-document exception."
      },
      {
        q: "Does ADA Title II require PDF/UA-1 specifically, or WCAG 2.1 Level AA?",
        a: "The web rule names WCAG 2.1 Level AA. PDF/UA-1 provides additional technical checks for PDFs. A passing report alone does not show that an application can be completed or a chart understood."
      },
      {
        q: "What if we have 10,000 old PDFs on our city website—do we really have to fix every single one?",
        a: "Review the online publication date and current purpose of each file. Document the basis for any exception and consult your records officer before retiring an outdated copy."
      },
      {
        q: "Are third-party PDFs posted on a government website exempt under ADA Title II?",
        a: "Only if the third party posted the content independently without a contractual, licensing, or other arrangement with your public entity. A PDF created by a hired engineering firm, contractor, or vendor on behalf of your city or university is NOT exempt."
      },
      {
        q: "Can a public department buy PDFtoUA without going through a formal RFP?",
        a: "Ask the purchasing office to confirm thresholds, approval rules and payment methods before committing funds."
      },
      {
        q: "Is automated PDF remediation legally sufficient on its own for ADA Title II?",
        a: "No automated tool alone can guarantee legal compliance because contextual alt text, scanned OCR accuracy, and complex reading order require human verification. PDFtoUA enforces zero failed automated ISO 14289-1 structural checks and includes Review Studio so staff can verify images and reading order before publishing."
      }
    ],
    relatedLinks: [
      {
        href: "/pdf-remediation-cost-calculator",
        label: "ADA Title II budget calculator",
        note: "Estimate PDFtoUA vs. agency costs"
      },
      {
        href: "/guides/municipal-board-agendas",
        label: "Municipal board agendas workflow",
        note: "Weekly council & school board packets"
      },
      {
        href: "/guides/canvas-lms",
        label: "Canvas LMS ADA Title II guide",
        note: "Faculty & instructional designer playbook"
      },
      {
        href: "/guides/pdf-ua-vs-wcag",
        label: "PDF/UA-1 vs. WCAG 2.1 AA",
        note: "How both standards fit together"
      },
      {
        href: "/guides/special-district-ada-title-ii-pdf-compliance",
        label: "Small towns & special districts (2028)",
        note: "Under-$1,000 P-card plan for districts"
      }
    ]
  },

  "pdf-ua-vs-wcag": standardsGuide,
};
