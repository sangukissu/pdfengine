import { californiaGuide } from "./guides/california";
import { SEO_LAST_UPDATED, type GuidePageSpec } from "./types";

export const STATE_VERTICAL_GUIDES: Record<string, GuidePageSpec> = {
  "colorado-hb21-1110-pdf-compliance": {
    slug: "colorado-hb21-1110-pdf-compliance",
    path: "/guides/colorado-hb21-1110-pdf-compliance",
    category: "State Laws & Verticals",
    readingTime: "3 min read",
    standards: [
      "Colorado HB21-1110",
      "HB24-1454",
      "8 CCR 1501-11",
      "WCAG 2.1 AA"
    ],
    title: "Colorado HB21-1110 PDF Accessibility Guide",
    metaTitle: "Colorado HB21-1110 PDF Accessibility Guide",
    metaDescription: "Separate Colorado technology accessibility obligations from federal web deadlines. Start with one public service, such as a water bill appeal.",
    keywords: [
      "Colorado HB21-1110 and public PDF review"
    ],
    eyebrow: "State law · Colorado HB21-1110",
    h1: "Colorado HB21-1110 PDF Accessibility Guide",
    intro: "Separate Colorado technology accessibility obligations from federal web deadlines. Start with one public service, such as a water bill appeal.",
    updatedAt: "2027-01-01",
    takeaways: [
      "Find the appeal form from the payment page. Follow its instructions by keyboard and confirm the destination for supporting records.",
      "Document the barrier, the person responsible for repairs and how a resident can get help while work is underway."
    ],
    sections: [
      {
        id: "review-steps",
        heading: "Review an actual service",
        summary: "Start with a permit or appeal that residents must complete. The downloadable form, instructions and submission route all matter.",
        bullets: [
          "Use a keyboard to open the form from the department page and move to the first required response.",
          "Record the issue, available assistance and next review date in the agency’s accessibility log."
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
        q: "Is the federal deadline a Colorado exemption?",
        a: "No automatic exemption should be inferred. Review state obligations separately with the agency’s accessibility coordinator."
      },
      {
        q: "What about a Colorado district with few staff?",
        a: "Check how the state rules apply to the district. Document available resources and an owner for requests."
      },
      {
        q: "Can a website widget fix a downloaded permit?",
        a: "Open the downloaded copy offline. A website control cannot supply missing tags inside that saved file."
      },
      {
        q: "What should we record for an archived Colorado report?",
        a: "Record why the report is retained, how residents use it and whether it is needed for any current service."
      },
      {
        q: "How can a library test its permit process?",
        a: "Follow a room booking from the public link through the fee table and the contact for accommodations."
      },
      {
        q: "Does the Colorado review establish a penalty amount?",
        a: "No. A scanner cannot establish liability or a remedy. Consult the current state guidance and qualified counsel."
      }
    ],
    relatedLinks: [
      {
        href: "/guides/ada-title-ii-april-2027-checklist",
        label: "Federal ADA Title II checklist"
      },
      {
        href: "/guides/municipal-board-agendas",
        label: "Weekly board agenda packets"
      },
      {
        href: "/guides/k12-school-district-pdfs",
        label: "K-12 school district PDFs"
      },
      {
        href: "/research/2026-public-pdf-accessibility-study",
        label: "2026 Public PDF Study"
      }
    ]
  },

  "california-ab-434-pdf-compliance": californiaGuide,

  "texas-1-tac-206-213-pdf-compliance": {
    slug: "texas-1-tac-206-213-pdf-compliance",
    path: "/guides/texas-1-tac-206-213-pdf-compliance",
    category: "State Laws & Verticals",
    readingTime: "3 min read",
    standards: [
      "Texas 1 TAC 206",
      "Texas 1 TAC 213",
      "Texas HB 5195",
      "WCAG 2.1 AA"
    ],
    title: "Texas PDF Accessibility Under 1 TAC 206 and 213",
    metaTitle: "Texas PDF Accessibility Under 1 TAC 206 and 213",
    metaDescription: "Map the agency website, downloadable document and purchased service separately. A public benefits form may cross all three.",
    keywords: [
      "Texas PDF review under 1 TAC 206 and 213"
    ],
    eyebrow: "State law · Texas 1 TAC 206 & 213",
    h1: "Texas PDF Accessibility Under 1 TAC 206 and 213",
    intro: "Map the agency website, downloadable document and purchased service separately. A public benefits form may cross all three.",
    updatedAt: "2027-01-01",
    takeaways: [
      "Check the form version and edition date against the issuing agency. Follow the link to the application and back to its instructions.",
      "Ask the accessibility coordinator which requirements, exceptions and evidence apply to this agency or institution."
    ],
    sections: [
      {
        id: "review-steps",
        heading: "Separate publishing and procurement checks",
        summary: "A university buying software and a department publishing a document may have different review processes.",
        bullets: [
          "For a purchase, request a sample output, accessibility documentation and a procedure for unresolved barriers.",
          "For a form, compare the public download with the approved version and test every route through the questions."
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
        q: "Who can confirm Texas rule coverage?",
        a: "Start with the institution’s accessibility coordinator and DIR guidance on scope, exceptions and exemptions."
      },
      {
        q: "What should a Texas buyer request from a vendor?",
        a: "Ask for a representative output and testing notes that identify which tasks and platforms were evaluated."
      },
      {
        q: "Does a one-page Texas permit need testing?",
        a: "A single page can have complex form labels or a missing reading order. Test the actual task irrespective of length."
      },
      {
        q: "Can we replace an official Texas application with a reflowed PDF?",
        a: "Confirm the issuing authority accepts an altered layout before replacing an official filing document."
      },
      {
        q: "Do Texas school districts follow the same procurement workflow as state agencies?",
        a: "Do not assume that they do. Confirm the rules for your organization and consider federal obligations separately."
      },
      {
        q: "How should we review a Texas agency handbook?",
        a: "Navigate to a benefit using the contents, follow its application link and verify the current edition date."
      }
    ],
    relatedLinks: [
      {
        href: "/guides/k12-school-district-pdfs",
        label: "K-12 school district PDFs"
      },
      {
        href: "/accessible-pdf-forms",
        label: "Accessible PDF Forms"
      },
      {
        href: "/guides/ada-title-ii-april-2027-checklist",
        label: "ADA Title II 2027 checklist"
      },
      {
        href: "/research/2026-public-pdf-accessibility-study",
        label: "2026 Public PDF Study"
      }
    ]
  },

  "k12-school-district-pdfs": {
    slug: "k12-school-district-pdfs",
    path: "/guides/k12-school-district-pdfs",
    category: "State Laws & Verticals",
    readingTime: "7 min read",
    standards: [
      "ADA Title II (2027/2028)",
      "Section 504 / OCR",
      "WCAG 2.1 AA"
    ],
    title: "K-12 School District PDF Accessibility Guide (Handbooks, Calendars & Flyers)",
    metaTitle: "K–12 PDF Accessibility Checklist for School Districts",
    metaDescription: "Test school calendars, handbooks, translated forms and board packets. Get a free district PDF inventory template and compare results from ten public school PDFs.",
    keywords: [
      "k12 school district pdf accessibility",
      "school website ada compliance pdf",
      "accessible student handbook pdf",
      "school district calendar pdf accessibility",
      "ocr section 504 school pdf compliance"
    ],
    eyebrow: "Education · K-12 School Districts",
    h1: "School district PDF accessibility checklist",
    intro: "Can a parent find the next early dismissal, request an absence in Spanish and locate the public comment period? Start with those tasks. Use the district inventory to assign each file to a staff member and record the results.",
    updatedAt: "2027-01-01",
    takeaways: [
      "For an independent school district, use the district population from the 2022 Small Area Income and Poverty Estimates. Student enrollment is a different figure.",
      "The Title II web deadline is April 26, 2027 for a district with at least 50,000 people and April 26, 2028 for a smaller one. For a dependent district, check its parent government.",
      "Publish events as text as well as a calendar grid. Spell out the dates and the meaning of colors and symbols.",
      "Check a blank sample of each translated form. Keep completed forms and private student records out of the upload workflow."
    ],
    sections: [
      {
        id: "k12-audit-findings",
        heading: "What we found auditing 10 real K-12 school district PDFs",
        summary: "Our sample covers 392 pages. Eight files had automated failures, one returned zero and a 220-page handbook exceeded the processing limit. The table shows eight examples. Repeated errors can produce thousands of failures in one file. A zero count still requires manual review.",
        table: {
          caption: "Real K-12 public school district PDFs audited in our 2026 study",
          headers: [
            "School district document",
            "Pages",
            "Authoring tool",
            "Failed ISO checks",
            "Result"
          ],
          rows: [
            [
              "Virginia Beach CPS Middle School Handbook (VA)",
              "16",
              "Microsoft Word 365",
              "0",
              "PASS (100/100)"
            ],
            [
              "Austin ISD 2026-27 Calendar (TX)",
              "2",
              "Google Docs / Chrome",
              "16",
              "FAIL (77/100)"
            ],
            [
              "Wake County Excused Absence Form — Spanish (NC)",
              "1",
              "Microsoft Word",
              "549",
              "FAIL (35/100)"
            ],
            [
              "Chardon Local Schools Parent Handbook (OH)",
              "70",
              "Google Docs / Chrome",
              "755",
              "FAIL (47/100)"
            ],
            [
              "Elk Grove USD Student Handbook (CA)",
              "77",
              "Google Docs / Chrome",
              "1,478",
              "FAIL (55/100)"
            ],
            [
              "North East ISD Instructional Calendar (TX)",
              "2",
              "Adobe InDesign",
              "4,043",
              "FAIL (35/100)"
            ],
            [
              "Austin ISD ADSY Calendar (TX)",
              "2",
              "Google Docs / Chrome",
              "10,031",
              "FAIL (20/100)"
            ],
            [
              "Ohio Virtual Academy Handbook & Calendar (OH)",
              "220",
              "Microsoft Word",
              "Blocked >150p",
              "Split first ($0 block)"
            ]
          ]
        }
      },
      {
        id: "k12-priority-order",
        heading: "The 4 K-12 document types to fix first (and what to turn into HTML)",
        summary: "Choose an everyday task and ask someone who did not prepare the file to try it. Record where they got stuck.",
        bullets: [
          "Calendar. Locate an early dismissal by date. Each symbol needs a text equivalent. Include a chronological list with start and end times.",
          "Handbook. Navigate to the attendance policy by heading, then test the bookmark and any links to forms.",
          "Family form. Listen for the right language, check every label and try completing the blank form without a mouse.",
          "Board packet. Find the meeting time and public comment instructions. Check the reading order again after merging attachments."
        ]
      },
      {
        id: "k12-cms-tips",
        heading: "Working with Finalsite, Apptegy, ParentSquare, and BoardDocs",
        summary: "Your school CMS doesn't automatically make uploaded PDFs accessible—even if the website theme itself passes WCAG 2.1 AA.",
        paragraphs: [
          "Test the link from the school homepage and from a family notification. The portal may still point to last year’s copy even after you replace a file in the website library.",
          "Give school secretaries and communications staff a simple two-rule habit: (1) if it's a short announcement or school supply list, paste it straight into the CMS page instead of uploading a PDF; (2) if families need a downloadable PDF (handbook, form, calendar, board packet), run it through PDFtoUA first and upload both the verified PDF/UA-1 and HTML companion."
        ]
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
        q: "How do public schools determine which Title II web deadline applies?",
        a: "Public school districts are covered. For a charter school, confirm its legal status and which entity provides the service. Check the DOJ guidance on the relevant population and deadline."
      },
      {
        q: "Are PDFs inside password-protected parent portals (like PowerSchool, Infinite Campus, or Google Classroom) covered?",
        a: "A password alone does not exclude general classroom or family materials. The rule includes a narrower exception for certain secured documents about an individual, their property or their account."
      },
      {
        q: "How did Virginia Beach City Public Schools get a automatically checked passing handbook in your study?",
        a: "The handbook passed the automated checks in our sample. That result cannot identify the author’s exact process or establish manual accessibility."
      },
      {
        q: "What should we do with our 200-page district handbook that exceeds PDFtoUA's 150-page single-file cap?",
        a: "Split it cleanly into logical sections (e.g., Part 1: Student Rights & Attendance, Part 2: Code of Conduct & Discipline) before uploading—or better yet, publish each section as a fast, searchable HTML web page on your district site."
      },
      {
        q: "What about translated Spanish or Arabic parent permission forms?",
        a: "PDFtoUA handles multilingual documents (including Spanish, Arabic, Chinese, and Cyrillic) and sets the proper language code so screen readers use the right accent and voice instead of trying to read Spanish with an English voice."
      },
      {
        q: "Do school cafeteria lunch menus uploaded as Canva PDFs need to be accessible?",
        a: "Publish menu items and dates as text families can navigate. Include the meaning of dietary symbols in words and verify the reading order of any PDF you keep."
      }
    ],
    relatedLinks: [
      {
        href: "/guides/canva-pdf-accessibility",
        label: "Canva PDF accessibility guide",
        note: "Fixing school flyers & lunch menus"
      },
      {
        href: "/guides/google-docs-to-accessible-pdf",
        label: "Google Docs to accessible PDF",
        note: "Fixing Google Docs handbooks & calendars"
      },
      {
        href: "/guides/municipal-board-agendas",
        label: "School board agenda packets",
        note: "Weekly BoardDocs & agenda PDFs"
      },
      {
        href: "/research/2026-public-pdf-accessibility-study",
        label: "2026 Public PDF Study",
        note: "Inspect all 10 K-12 district audit rows"
      }
    ]
  },

  "nonprofit-grant-pdf-accessibility": {
    slug: "nonprofit-grant-pdf-accessibility",
    path: "/guides/nonprofit-grant-pdf-accessibility",
    category: "State Laws & Verticals",
    readingTime: "3 min read",
    standards: [
      "Section 504",
      "ADA Title III",
      "WCAG 2.1 AA",
      "PDF/UA-1 (ISO 14289-1)"
    ],
    title: "PDF Accessibility for Nonprofit Grants and Reports",
    metaTitle: "PDF Accessibility for Nonprofit Grants and Reports",
    metaDescription: "Review the award terms before promising a particular standard. Identify the submission format and who accepts the final packet.",
    keywords: [
      "Accessible grant packets and nonprofit annual reports"
    ],
    eyebrow: "Nonprofits · Grants & Reports",
    h1: "PDF Accessibility for Nonprofit Grants and Reports",
    intro: "Review the award terms before promising a particular standard. Identify the submission format and who accepts the final packet.",
    updatedAt: "2027-01-01",
    takeaways: [
      "Read a grant budget across rows. Confirm that the request, matching contribution and total still belong to the same program.",
      "For a public report, describe the trend in a chart and provide the underlying figures in a table."
    ],
    sections: [
      {
        id: "review-steps",
        heading: "Separate the public report from the application",
        summary: "A grant application and the public outcomes report can have different recipients, formatting constraints and review deadlines.",
        bullets: [
          "For the application, preserve the funder’s required form and check every attachment.",
          "For a report, test the financial statements and provide text for any chart that carries an outcome measure."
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
        q: "Does accepting a grant automatically set a PDF standard?",
        a: "Read the award terms and confirm applicable requirements with the grant manager. Funding arrangements vary."
      },
      {
        q: "Can the grant cover document review costs?",
        a: "Check the award’s eligible costs and obtain approval before charging the project for remediation."
      },
      {
        q: "What if the annual report is a designed brochure?",
        a: "Keep the print original. Provide a reading version with equivalent text, figures and financial tables."
      },
      {
        q: "Can we reflow a signed funding application?",
        a: "Preserve the signed copy. Ask the recipient which alternative formats they accept before preparing a reading copy."
      },
      {
        q: "How should nonprofit impact charts be described?",
        a: "State the period, unit, change and key comparison. Include exact values in accessible text where readers need them."
      },
      {
        q: "Should donor records go through this service?",
        a: "Use public reports only. Remove personal and confidential information before preparing any sample."
      }
    ],
    relatedLinks: [
      {
        href: "/guides/canva-pdf-accessibility",
        label: "Canva PDF accessibility guide"
      },
      {
        href: "/guides/indesign-to-accessible-pdf",
        label: "InDesign to accessible PDF"
      },
      {
        href: "/guides/wordpress",
        label: "WordPress PDF workflow"
      },
      {
        href: "/pdf-remediation-cost-calculator",
        label: "PDF Remediation Cost Calculator"
      }
    ]
  },

  "special-district-ada-title-ii-pdf-compliance": {
    slug: "special-district-ada-title-ii-pdf-compliance",
    path: "/guides/special-district-ada-title-ii-pdf-compliance",
    category: "State Laws & Verticals",
    readingTime: "3 min read",
    standards: [
      "ADA Title II (April 26, 2028)",
      "Colorado HB21-1110",
      "WCAG 2.1 AA",
      "PDF/UA-1 (ISO 14289-1)"
    ],
    title: "ADA Title II PDF Accessibility for Special Districts",
    metaTitle: "ADA Title II PDF Accessibility for Special Districts",
    metaDescription: "For the federal Title II web rule, special district governments have an April 26, 2028 compliance date. Confirm your entity classification before scheduling work.",
    keywords: [
      "PDF accessibility for special districts and small towns"
    ],
    eyebrow: "Local government · Special districts & towns <50k",
    h1: "ADA Title II PDF Accessibility for Special Districts",
    intro: "For the federal Title II web rule, special district governments have an April 26, 2028 compliance date. Confirm your entity classification before scheduling work.",
    updatedAt: "2027-01-01",
    takeaways: [
      "Start with a water quality report. Check that each contaminant name, unit, limit and result stays connected when read aloud.",
      "Add a plain-language explanation of any action a resident should take and provide a working contact method."
    ],
    sections: [
      {
        id: "review-steps",
        heading: "Build a district inventory",
        summary: "List the notices, meeting materials, fee schedules and reports that residents actually need this month.",
        bullets: [
          "Record the service, public link, publication date and document owner. Check whether the source can be repaired before the next edition.",
          "Keep separate entries for older records. Have the responsible official document the basis for any exception."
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
        q: "Does district population change the special district date?",
        a: "The federal web rule groups special district governments separately. Confirm that your entity meets that definition."
      },
      {
        q: "How should a small town confirm its date?",
        a: "Use DOJ guidance on population and entity type. Do not use website visitor counts or the number of utility accounts."
      },
      {
        q: "Which water report should staff check first?",
        a: "Start with the current report. Confirm units, results and instructions for customers affected by an advisory."
      },
      {
        q: "How do we make a zoning map useful without sight?",
        a: "Provide the affected parcels or boundaries in text and a way to ask detailed location questions."
      },
      {
        q: "Should we rebuild a signed district resolution?",
        a: "Retain the official record. Label a separate reading copy and compare its wording with the approved text."
      },
      {
        q: "Is the converter a district archive?",
        a: "No. Retain public records and working sources in the district’s own approved storage system."
      }
    ],
    relatedLinks: [
      {
        href: "/alternatives/docaccess",
        label: "CivicPlus DocAccess alternatives"
      },
      {
        href: "/guides/colorado-hb21-1110-pdf-compliance",
        label: "Colorado HB 21-1110 guide"
      },
      {
        href: "/guides/municipal-board-agendas",
        label: "Board agendas & minutes workflow"
      },
      {
        href: "/pdf-remediation-cost-calculator",
        label: "ADA Title II backlog calculator"
      },
      {
        href: "/trust",
        label: "Trust, privacy & VPAT 2.5Rev"
      }
    ]
  },

  "hhs-section-504-healthcare-clinic-pdfs": {
    slug: "hhs-section-504-healthcare-clinic-pdfs",
    path: "/guides/hhs-section-504-healthcare-clinic-pdfs",
    category: "Compliance & Regulations",
    readingTime: "3 min read",
    standards: [
      "HHS Section 504",
      "WCAG 2.1 AA",
      "PDF/UA-1 (ISO 14289-1)"
    ],
    title: "HHS Section 504 PDF Accessibility for Clinic Forms",
    metaTitle: "HHS Section 504 PDF Accessibility for Clinic Forms",
    metaDescription: "The HHS web rule applies to covered recipients of federal financial assistance. Confirm coverage and employee count with your compliance lead.",
    keywords: [
      "HHS Section 504 and blank clinic forms"
    ],
    eyebrow: "Healthcare clinics · HHS Section 504",
    h1: "HHS Section 504 PDF Accessibility for Clinic Forms",
    intro: "The HHS web rule applies to covered recipients of federal financial assistance. Confirm coverage and employee count with your compliance lead.",
    updatedAt: "2027-01-01",
    takeaways: [
      "HHS lists May 11, 2027 for recipients with 15 or more employees and May 10, 2028 for those with fewer than 15.",
      "Only use approved public blank templates. Check metadata, annotations, hidden fields and saved values before selecting a file."
    ],
    sections: [
      {
        id: "review-steps",
        heading: "Follow the intake process without patient data",
        summary: "Use a blank public copy. Inspect the first required question, any conditional instructions and the contact for assistance.",
        bullets: [
          "Tab through the controls. Listen for the question, available choices and whether a response is required.",
          "Leave submission, collection and storage to the clinic’s approved intake system. A downloadable form does not provide that infrastructure."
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
        q: "Which clinics should check HHS coverage?",
        a: "Confirm whether the organization receives applicable HHS financial assistance and review the current HHS guidance."
      },
      {
        q: "Is a file named blank-intake.pdf safe to upload?",
        a: "The filename proves nothing. Inspect the document for saved responses and hidden data and obtain approval first."
      },
      {
        q: "Can the exported clinic form collect patient information?",
        a: "PDFtoUA provides document outputs. Use an approved secure intake workflow for any collection of patient information."
      },
      {
        q: "How should a clinic review medication instructions?",
        a: "Have the responsible clinical reviewer compare every instruction with the approved original before publication."
      },
      {
        q: "Does a clinic need a separate check for translated packets?",
        a: "Yes. Ask a qualified reviewer to check terminology, reading order and the instructions for getting assistance."
      },
      {
        q: "What if a clinic form has mandatory box positions?",
        a: "Keep the official layout and obtain an approved accessible version or specialist repair rather than reflowing it."
      }
    ],
    relatedLinks: [
      {
        href: "/accessible-pdf-forms",
        label: "Accessible PDF & HTML web forms"
      },
      {
        href: "/pdf-remediation-cost-calculator",
        label: "HHS 504 backlog cost calculator"
      },
      {
        href: "/trust",
        label: "Trust, privacy & HIPAA boundary"
      },
      {
        href: "/alternatives/docaccessible",
        label: "PDFtoUA vs. DocAccessible vs. Acrobat"
      }
    ]
  },
};
