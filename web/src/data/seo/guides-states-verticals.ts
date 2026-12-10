import { SEO_LAST_UPDATED, type GuidePageSpec } from "./types";

export const STATE_VERTICAL_GUIDES: Record<string, GuidePageSpec> = {
  "colorado-hb21-1110-pdf-compliance": {
    slug: "colorado-hb21-1110-pdf-compliance",
    path: "/guides/colorado-hb21-1110-pdf-compliance",
    category: "State Laws & Verticals",
    readingTime: "7 min read",
    standards: ["Colorado HB21-1110", "HB24-1454", "8 CCR 1501-11", "WCAG 2.1 AA"],
    title: "Colorado HB21-1110 PDF Accessibility Guide (Penalties, Rules & Workflows)",
    metaTitle: "Colorado HB21-1110 PDF Compliance Guide ($3,500 Penalties & Fixes)",
    metaDescription:
      "Colorado HB21-1110 is ALREADY enforced—years ahead of federal ADA Title II. Learn OIT 8 CCR 1501-11 PDF rules, $3,500 statutory fines, and how CO agencies fix PDFs fast.",
    keywords: [
      "colorado hb21-1110 pdf accessibility",
      "hb 21 1110 pdf compliance",
      "colorado oit 8 ccr 1501-11 pdf",
      "hb24-1454 accessibility extension colorado",
      "colorado $3500 accessibility penalty",
    ],
    eyebrow: "State law · Colorado HB21-1110",
    h1: "Colorado HB21-1110 PDF accessibility.",
    h1Aside: "Already enforced—with $3,500 statutory penalties per violation.",
    intro:
      "Unlike most states waiting for the federal ADA Title II deadlines in April 2027 and April 2028, Colorado public entities have been legally bound by House Bill 21-1110 since July 2024 (with HB24-1454's one-year good-faith safe harbor expiring July 1, 2025). Every Colorado state agency, city, county, school district, library district, special district, and public university must keep active public PDFs compliant with WCAG 2.1 Level AA under OIT's 8 CCR 1501-11 rules—or face a $3,500 statutory fine per violation.",
    updatedAt: SEO_LAST_UPDATED,
    takeaways: [
      "HB21-1110 applies to ALL Colorado government entities regardless of size—including small towns, water & sanitation special districts, library boards, and K-12 school districts.",
      "Under C.R.S. § 24-34-802, a covered entity that violates HB21-1110 faces either actual monetary damages or a statutory fine of $3,500 per violation payable to each affected resident.",
      "Colorado OIT rules (8 CCR 1501-11) mandate WCAG 2.1 Level AA for digital documents—and our 2026 audit of Colorado HCPF's 103-page Compliance Review Report proved state agencies are pushing hard (92/100 score, 100% tagged), yet 7 technical ISO 14289-1 checks still failed.",
      "Converting active forms, notices, and board packets to WCAG 2.1 AA HTML + verified PDF/UA-1 lets small Colorado districts stay compliant on a $89–$349 P-card budget without hiring full-time remediation staff.",
    ],
    sections: [
      {
        id: "hb21-1110-vs-federal",
        heading: "How Colorado HB21-1110 goes further than federal ADA Title II",
        summary:
          "Colorado's law kicked in years earlier than the DOJ rule, adds explicit state statutory monetary penalties, and covers special districts of every size.",
        table: {
          caption: "Colorado HB21-1110 vs. Federal ADA Title II (DOJ Rule)",
          headers: ["Requirement", "Colorado HB21-1110 / 8 CCR 1501-11", "Federal ADA Title II (28 CFR Part 35)"],
          rows: [
            ["Enforcement start", "July 1, 2024 (HB24-1454 good-faith immunity ended July 1, 2025)", "April 26, 2027 (50,000+) / April 26, 2028 (<50,000 & special districts)"],
            ["Technical standard", "WCAG 2.1 Level AA (OIT 8 CCR 1501-11)", "WCAG 2.1 Level AA"],
            ["Small towns & special districts", "Covered right now (metro, fire, water, library, school districts)", "Covered April 26, 2028"],
            ["Monetary penalty", "Actual damages OR $3,500 statutory penalty per violation per plaintiff", "DOJ enforcement, injunctive relief, federal funding risk"],
            ["Accessibility statement", "Public accessibility statement + clear accommodation request process required", "Recommended alongside compliance workflow"],
          ],
        },
      },
      {
        id: "colorado-real-audit",
        heading: "What we saw auditing real Colorado public documents",
        summary:
          "Statewide enforcement visibly raises quality—Colorado state agency PDFs are vastly cleaner than the national average—yet minor technical errors still slip past standard office exports.",
        paragraphs: [
          "Across our 2026 audit of 100 real public PDFs, State Agencies in Colorado, California, and Texas achieved 100% tagging and an 84.5/100 average score (compared to 48.1/100 overall). Colorado's Department of Health Care Policy & Financing (HCPF) 103-page Compliance Review Report was tagged end-to-end and scored 92/100—yet still failed 7 strict ISO 14289-1 checks because standard Microsoft Word exports omit PDF/UA metadata and minor structure rules.",
          "Meanwhile, small Colorado towns, fire protection districts, and school boards typically don't have dedicated accessibility officers—their risk concentrates in three places: active fillable permit/application PDFs, monthly board packets with scanned attachments, and older Word/Canva flyers still linked from navigation menus.",
        ],
      },
      {
        id: "colorado-triage-plan",
        heading: "Practical HB21-1110 PDF triage for Colorado cities & special districts",
        summary:
          "Delete obsolete PDFs, replace simple notices with HTML web pages, remediate active public PDFs to zero errors, and clearly label true archives.",
        steps: [
          {
            title: "1. Audit every PDF linked on your website (and unpublish dead files)",
            detail: "Every 2019 holiday flyer or expired RFP still sitting live on your site expands legal surface area. Unpublish expired documents and move true historical records into a clearly labeled Archive section.",
          },
          {
            title: "2. Fix active forms, permits, budgets, and weekly board packets first",
            detail: "Any PDF a resident currently uses to apply for services, attend a board meeting, pay a utility bill, or follow school policies is 'active use' and cannot hide behind archive exceptions.",
          },
          {
            title: "3. Publish WCAG 2.1 AA HTML alongside verified PDF/UA-1",
            detail: "Colorado OIT strongly favors accessible HTML web content over PDFs whenever feasible. PDFtoUA gives you BOTH a verified zero-error PDF/UA-1 download and a clean WCAG 2.1 AA web page from the exact same upload.",
          },
          {
            title: "4. Document your progress & rapid-accommodation workflow",
            detail: "Keep a clear Accessibility Statement on your homepage with an email/phone contact that delivers accessible alternative formats promptly upon request—and keep a non-expiring PDFtoUA page pack ready so staff can turn around any resident request in 5 minutes.",
          },
        ],
      },
    ],
    conversion: {
      eyebrow: "Built for Colorado towns, districts & agencies",
      heading: "Stay HB21-1110 compliant without $15,000 agency retainers.",
      headingAside: "Packs start at $24.",
      body: "Turn weekly board packets, active forms, and resident notices into zero-error PDF/UA-1 and WCAG 2.1 AA web pages in minutes—no annual contract.",
      primaryLabel: "Get started",
      secondaryHref: "/pdf-remediation-cost-calculator",
      secondaryLabel: "Estimate your district's budget",
    },
    faqs: [
      {
        q: "Did Colorado HB24-1454 permanently delay HB21-1110 enforcement?",
        a: "No. HB24-1454 only granted a one-year good-faith safe harbor from liability through July 1, 2025 for entities actively publishing progress reports and accommodation processes. That grace period has already ended—full HB21-1110 compliance is active right now.",
      },
      {
        q: "Do small Colorado metro, water, fire, and library special districts have to comply with HB21-1110?",
        a: "Yes. Unlike federal ADA Title II (which gave populations under 50,000 and special districts until April 26, 2028), Colorado HB21-1110 covers every Colorado local government and special district today.",
      },
      {
        q: "Can a Colorado agency rely on an AI accessibility widget overlay to satisfy HB21-1110?",
        a: "No. Colorado OIT and disability advocates explicitly warn that JavaScript overlay widgets do not fix underlying inaccessible PDFs, untagged board packets, or broken forms—and do not shield agencies from HB21-1110 claims.",
      },
      {
        q: "Are historical Colorado meeting minutes from 2018 exempt under OIT rules?",
        a: "True archived content kept strictly for reference and not actively updated may qualify for archival treatment under Colorado OIT and DOJ rules, provided it is clearly identified as archived and you still supply an accessible copy promptly if a resident requests it.",
      },
      {
        q: "How does a small Colorado district pay for PDFtoUA without an RFP?",
        a: "Our prepaid page packs (Starter $24 / 60p, Pro $89 / 300p, Office $349 / 1,500p, and Department $899 / 5,000p) never expire and every single pack stays safely under standard $1,000 municipal P-card limits — with custom quotes for 5,000+ pages.",
      },
      {
        q: "Does PDFtoUA provide both PDF/UA-1 and HTML to match Colorado OIT best practices?",
        a: "Yes—every document run includes both a verified zero-error PDF/UA-1 download and a clean, standalone WCAG 2.1 AA HTML page (plus an HTML web form on fillable forms).",
      },
    ],
    relatedLinks: [
      { href: "/guides/ada-title-ii-april-2027-checklist", label: "Federal ADA Title II checklist", note: "How HB21-1110 aligns with 28 CFR Part 35" },
      { href: "/guides/municipal-board-agendas", label: "Weekly board agenda packets", note: "10-minute clerk publishing workflow" },
      { href: "/guides/k12-school-district-pdfs", label: "K-12 school district PDFs", note: "Handbooks, calendars & family forms" },
      { href: "/research/2026-public-pdf-accessibility-study", label: "2026 Public PDF Study", note: "Real CO/CA/TX state agency audit results" },
    ],
  },

  "california-ab-434-pdf-compliance": {
    slug: "california-ab-434-pdf-compliance",
    path: "/guides/california-ab-434-pdf-compliance",
    category: "State Laws & Verticals",
    readingTime: "7 min read",
    standards: ["California AB 434", "Gov. Code § 7405 & § 11135", "WCAG 2.1 AA"],
    title: "California AB 434 & Gov. Code § 7405 PDF Accessibility Guide",
    metaTitle: "California AB 434 PDF Accessibility Guide (Biennial Certification)",
    metaDescription:
      "Plain-English guide to California AB 434 biennial Director/CIO website accessibility certifications, Gov. Code § 7405 & § 11135 PDF rules, and real CA agency audit findings.",
    keywords: [
      "california ab 434 pdf accessibility",
      "california website accessibility certification pdf",
      "california gov code 7405 pdf",
      "california gov code 11135 accessibility",
      "california state agency pdf compliance",
    ],
    eyebrow: "State law · California AB 434",
    h1: "California AB 434 & Gov. Code § 7405 PDFs.",
    h1Aside: "What your Director and CIO actually sign every two years.",
    intro:
      "California Assembly Bill 434 (Gov. Code § 11546.7) is unique in the nation: every two years, the Director AND Chief Information Officer of every California state agency and state entity must physically sign a public Website Accessibility Certification and post it directly on the agency's homepage—attesting that the site and its downloadable PDFs meet WCAG 2.0/2.1 Level AA and Gov. Code § 7405 (Section 508). Meanwhile, Gov. Code § 11135 extends accessibility obligations to local agencies and nonprofits receiving California state funds.",
    updatedAt: SEO_LAST_UPDATED,
    takeaways: [
      "AB 434 requires a signed biennial Website Accessibility Certification posted on every California state agency homepage—turning broken PDFs into a direct executive sign-off risk.",
      "In our 2026 audit of live California public PDFs, state agencies tagged 100% of sampled files (CA FTB Form 3519 hit 98/100 with just 1 failed check!), while larger handbooks (CA DMV Driver Handbook: 374 failed checks; CA SOS Form LLC-12: 340 failed checks) and municipal packets still failed strict ISO 14289-1.",
      "California Gov. Code § 11135 covers cities, counties, community colleges, CSU campuses, and state-funded nonprofits—aligning with federal ADA Title II (April 26, 2027 for 50,000+ populations; April 26, 2028 for smaller cities and districts).",
      "Publishing clean WCAG 2.1 AA web pages alongside verified zero-error PDF/UA-1 downloads eliminates the #1 blocker during biennial AB 434 audits.",
    ],
    sections: [
      {
        id: "ca-legal-framework",
        heading: "How California's four accessibility laws fit together for PDFs",
        summary:
          "California agencies, campuses, cities, and contractors navigate an overlapping stack of state statutes that all converge on WCAG 2.1 Level AA and ISO 14289-1.",
        table: {
          caption: "California PDF accessibility mandates by organization type",
          headers: ["Law / Policy", "Who it covers", "Core PDF requirement"],
          rows: [
            ["AB 434 (Gov. Code § 11546.7)", "California state agencies & departments", "Biennial Director + CIO signed Website Accessibility Certification on homepage"],
            ["Gov. Code § 7405", "California state government entities", "Incorporates Federal Section 508 (WCAG 2.0/2.1 AA + PDF/UA)"],
            ["Gov. Code § 11135", "Local agencies, school districts, and nonprofits receiving CA state funding", "Prohibits disability discrimination in state-funded programs and digital documents"],
            ["Federal ADA Title II (28 CFR Part 35)", "All CA cities, counties, special districts, K-12, CCC, CSU, UC", "Binding WCAG 2.1 AA by April 26, 2027 (50,000+) or April 26, 2028 (<50,000)"],
          ],
        },
      },
      {
        id: "ca-real-audit-data",
        heading: "What we found auditing real California state & local PDFs in 2026",
        summary:
          "California's AB 434 certification pressure clearly forces agencies to tag PDFs—yet even well-resourced state departments and libraries still trip on complex layouts, forms, and long handbooks.",
        table: {
          caption: "Live California public PDFs audited in our 2026 empirical study",
          headers: ["California public document", "Pages", "Tagged?", "ISO 14289-1 failed checks", "Ally-style score"],
          rows: [
            ["CA FTB Form 3519 (Payment Extension)", "2", "Yes", "1", "98 / 100"],
            ["CA FTB Form 540-ES (Estimated Tax)", "2", "Yes", "10", "92 / 100"],
            ["CA SOS Form LLC-1 (Articles of Org.)", "2", "Yes", "13", "92 / 100"],
            ["Town of Discovery Bay Board Agenda", "20", "Yes", "148 (→ 0 after rebuild)", "62 / 100"],
            ["CA SOS Form LLC-12 (Statement of Info)", "8", "Yes", "340", "62 / 100"],
            ["CA DMV Driver Handbook", "92", "Yes", "374", "77 / 100"],
            ["Zero Waste Sonoma Agenda Packet", "102", "Yes", "434 (→ 0 after rebuild)", "62 / 100"],
            ["Elk Grove USD Student Handbook", "77", "Yes", "1,478", "55 / 100"],
            ["City of Long Beach FY27 Budget Summary", "22", "No", "5,230", "12 / 100"],
          ],
        },
      },
      {
        id: "ca-certification-workflow",
        heading: "How small California towns, special districts, and faculty clear PDFs fast",
        summary:
          "While state agency CIOs navigate formal AB 434 reviews, small California cities, Brown Act clerks, special districts, and individual college faculty need a fast self-serve workflow under $1,000 P-card caps.",
        bullets: [
          "Brown Act meeting agendas (72-hour posting rule): Cities and special districts (like Discovery Bay and Zero Waste Sonoma) cannot wait 5 days for manual vendors before posting a Brown Act packet. Automated zero-error rebuilds finish 20- to 102-page packets in minutes.",
          "Small California towns, water/fire districts & K-12 schools: Elk Grove USD's 77-page Google Docs handbook (1,478 failures) shows how ordinary local PDFs silently fail even when tagged — prepaid non-expiring packs ($24–$899, all under $1,000 P-card caps) clear active handbooks, fee schedules, and public notices without an RFP.",
          "California community college & CSU instructors: Convert scanned syllabi and course handouts into paste-ready Canvas HTML pages plus rebuilt PDF/UA-1 downloads on a single $89 Pro pack (300 pages).",
        ],
      },
    ],
    conversion: {
      eyebrow: "For California towns, special districts & educators",
      heading: "Clear Brown Act packets, notices & syllabi to zero errors.",
      headingAside: "1st doc free (≤5p) · packs under $1,000 P-card.",
      body: "Rebuild failing local agendas, blank permit forms, and course handouts into verified PDF/UA-1 and WCAG 2.1 AA HTML in minutes — zero annual contract.",
      primaryLabel: "Try 1 California PDF free",
      secondaryHref: "/research/2026-public-pdf-accessibility-study",
      secondaryLabel: "Inspect the full California audit rows",
    },
    faqs: [
      {
        q: "Does California AB 434 require PDFs to meet WCAG 2.0 AA or WCAG 2.1 AA?",
        a: "AB 434 originally referenced WCAG 2.0 AA via Gov. Code § 7405, and California Department of Technology (CDT) guidance alongside the binding federal ADA Title II rule now aligns public entities to WCAG 2.1 Level AA (and ISO 14289-1 for PDFs).",
      },
      {
        q: "Does AB 434 apply to California cities, counties, and K-12 school districts?",
        a: "AB 434's biennial homepage certification applies specifically to California state agencies and state entities. Cities, counties, special districts, K-12 schools, and public colleges are instead bound by California Gov. Code § 11135 (if state-funded) and federal ADA Title II.",
      },
      {
        q: "How do California cities handle 72-hour Brown Act agenda posting windows with accessible PDFs?",
        a: "Instead of outsourcing agenda packets to 5-day manual remediation shops, clerks run their assembled PDF (up to 150 pages) through PDFtoUA the afternoon before posting—remediating a 20- to 102-page packet in minutes with zero missed Brown Act deadlines.",
      },
      {
        q: "Why did California Franchise Tax Board forms score 92–98/100 yet still fail strict ISO 14289-1?",
        a: "In our 2026 audit, CA FTB's InDesign forms were carefully tagged and almost completely clean, missing just 1 to 10 granular ISO 14289-1 font/metadata rules—showing how strict PDF/UA-1 catches tiny details even strong internal teams overlook.",
      },
      {
        q: "Does PDFtoUA issue a compliance certificate for AB 434 audits?",
        a: "No—we never sell fake compliance badges or legal guarantees. Instead, PDFtoUA validates every rebuilt PDF to 0 failed ISO 14289-1 machine checks and gives your team Review Studio to complete the human alt-text and reading-order sign-off AB 434 expects.",
      },
      {
        q: "Can California departments buy PDFtoUA on a Cal-Card / P-card without a formal RFP?",
        a: "Yes. Prepaid non-expiring packs range from Starter ($24 / 60p) to Department ($899 / 5,000p) — every single pack fits safely under $1,000 state and municipal P-card limits with instant downloadable receipts, plus custom invoices/POs for 5,000+ pages.",
      },
    ],
    relatedLinks: [
      { href: "/guides/municipal-board-agendas", label: "Municipal board agendas", note: "Meeting 72-hour Brown Act posting windows" },
      { href: "/guides/ada-title-ii-april-2027-checklist", label: "ADA Title II 2027 checklist", note: "Federal rules for CA cities & districts" },
      { href: "/procurement", label: "Procurement & P-card guide", note: "Receipts, data retention & security" },
      { href: "/research/2026-public-pdf-accessibility-study", label: "2026 Public PDF Study", note: "Full audit of CA, CO & TX public PDFs" },
    ],
  },

  "texas-1-tac-206-213-pdf-compliance": {
    slug: "texas-1-tac-206-213-pdf-compliance",
    path: "/guides/texas-1-tac-206-213-pdf-compliance",
    category: "State Laws & Verticals",
    readingTime: "7 min read",
    standards: ["Texas 1 TAC 206", "Texas 1 TAC 213", "Texas HB 5195", "WCAG 2.1 AA"],
    title: "Texas 1 TAC Chapters 206 & 213 PDF Accessibility Guide (DIR & HB 5195)",
    metaTitle: "Texas 1 TAC 206 & 213 PDF Compliance Guide (DIR, EIRAC & HB 5195)",
    metaDescription:
      "Plain-English guide to Texas DIR accessibility rules (1 TAC 206 & 213), HB 5195 digital form modernization, EIRAC audits, and real Texas agency & ISD PDF audit results.",
    keywords: [
      "texas 1 tac 206 pdf accessibility",
      "texas 1 tac 213 pdf compliance",
      "texas dir accessibility pdf",
      "texas hb 5195 digital forms accessibility",
      "texas eirac pdf remediation",
    ],
    eyebrow: "State law · Texas 1 TAC 206 & 213",
    h1: "Texas 1 TAC 206 & 213 PDF compliance.",
    h1Aside: "DIR website rules, HB 5195 forms, and real Texas audit data.",
    intro:
      "Texas state agencies and public institutions of higher education operate under two binding Texas Department of Information Resources (DIR) rules: 1 TAC Chapter 206 (State Web Sites) and 1 TAC Chapter 213 (Electronic and Information Resources / EIR), overseen by each organization's designated EIR Accessibility Coordinator (EIRAC). Together with Texas HB 5195 (pushing agencies to modernize paper/PDF public forms into accessible digital formats) and federal ADA Title II, Texas agencies, universities, and ISDs face growing pressure to fix public PDFs and forms.",
    updatedAt: SEO_LAST_UPDATED,
    takeaways: [
      "1 TAC 206 and 1 TAC 213 incorporate federal Section 508 technical standards (WCAG 2.0/2.1 Level AA and PDF/UA) for all Texas state agencies and public universities.",
      "Texas HB 5195 accelerates the shift away from broken legacy PDF forms toward modern, mobile-friendly accessible digital forms—making dual PDF/UA-1 + HTML web-form output especially valuable.",
      "In our 2026 study of live Texas public PDFs, Texas Comptroller tax permits were 100% tagged (AP-201 hit 92/100 with 15 failed checks), whereas longer handbooks (Texas Property Tax Basics: 903 failures) and Texas ISD calendars (Austin ISD, NEISD, Northwest ISD: up to 10,031 failures!) failed heavily.",
      "Texas local cities and ISDs (Austin ISD, Dallas ISD, Houston ISD, etc.) with 50,000+ residents face the federal ADA Title II deadline on April 26, 2027 (smaller Texas ISDs and towns: April 26, 2028).",
    ],
    sections: [
      {
        id: "texas-rules-breakdown",
        heading: "Breaking down Texas 1 TAC 206, 1 TAC 213, and HB 5195",
        summary:
          "Texas combines website/document rules, procurement VPAT requirements, and form modernization into one statewide accessibility framework.",
        table: {
          caption: "Key Texas digital document & form accessibility mandates",
          headers: ["Texas rule / law", "Who it applies to", "What it requires for PDFs & forms"],
          rows: [
            ["1 TAC Chapter 206", "Texas state agencies & public universities", "Public web pages and linked PDFs must conform to Section 508 / WCAG AA; requires an agency Accessibility Policy link"],
            ["1 TAC Chapter 213", "Texas state agencies & public higher ed", "Requires a designated EIRAC, accessibility procurement checks (VPAT/ACR), and exception governance"],
            ["Texas HB 5195", "Texas state agencies", "Pushes agencies to inventory public PDF forms and modernize active public forms into accessible digital/web formats"],
            ["Federal ADA Title II", "All Texas cities, counties, ISDs, MUDs, and public colleges", "WCAG 2.1 AA by April 26, 2027 (50,000+) or April 26, 2028 (<50,000 & special districts)"],
          ],
        },
      },
      {
        id: "texas-real-audit-data",
        heading: "What we saw auditing live Texas agency, university, and ISD PDFs",
        summary:
          "Our 2026 public PDF study included over a dozen live Texas documents—revealing a massive gap between state tax agencies and local school district or university exports.",
        table: {
          caption: "Live Texas PDFs audited in our 2026 empirical study",
          headers: ["Texas public document", "Pages", "Tagged?", "ISO 14289-1 failed checks", "Ally-style score"],
          rows: [
            ["TX Comptroller Sales Tax Permit (AP-201)", "5", "Yes", "15", "92 / 100"],
            ["TX Comptroller Exemption Cert. (01-339)", "2", "Yes", "38", "85 / 100"],
            ["Stephen F. Austin State Univ. Syllabus", "5", "No", "524", "35 / 100"],
            ["TX Comptroller Property Tax Basics", "49", "Yes", "903", "70 / 100"],
            ["Northwest ISD Academic Calendar", "1", "Yes", "3,750", "76 / 100"],
            ["North East ISD Instructional Calendar", "2", "No", "4,043", "35 / 100"],
            ["Austin ISD ADSY Calendar", "2", "No", "10,031", "20 / 100"],
          ],
        },
        paragraphs: [
          "Notice the eye-opening pattern across Texas ISDs and higher education: a single 2-page visual school calendar exported from Google Docs or InDesign generated over 10,000 untagged border/path failures! Publishing clean accessible web calendars + zero-error PDFs eliminates thousands of violations in minutes.",
        ],
      },
      {
        id: "texas-eirac-workflow",
        heading: "Practical self-serve workflow for Texas towns, MUDs, ISDs, and faculty",
        summary:
          "Instead of stalling in slow DIR contract negotiations for everyday public files, Texas small towns, municipal utility districts (MUDs), local ISDs, and college instructors can replace broken PDFs on a P-card under $1,000.",
        bullets: [
          "Modernize active blank public forms in one pass: Uploading a blank municipal permit or registration PDF to PDFtoUA produces BOTH a zero-error fillable AcroForm PDF/UA-1 AND a responsive WCAG 2.1 AA HTML web form (`web-form.html`) — directly aligned with HB 5195 form modernization.",
          "Clear Texas ISD calendars, MUD packets & course syllabi fast: A single Pro ($89 / 300p), Office ($349 / 1,500p), or Department ($899 / 5,000p — safely under $1,000 P-card caps) pack covers an entire year of ISD calendars, MUD agendas, or faculty syllabi with zero subscription.",
          "Flag legacy LiveCycle XFA forms upfront at $0: PDFtoUA detects deprecated Dynamic XFA forms locally on your device so your team immediately knows which legacy forms must be rebuilt as native HTML web forms.",
        ],
      },
    ],
    conversion: {
      eyebrow: "Built for Texas towns, MUDs, ISDs & faculty",
      heading: "Replace broken Texas PDFs with PDF/UA-1 + WCAG HTML.",
      headingAside: "1st doc free (≤5p) · packs under $1,000 P-card.",
      body: "Get rebuilt PDF/UA-1 files (passing all 87 automated checks), responsive HTML web pages, and script-free HTML5 web forms from one upload — no DIR contract required.",
      primaryLabel: "Try 1 Texas PDF free",
      secondaryHref: "/guides/special-district-ada-title-ii-pdf-compliance",
      secondaryLabel: "See the special district (MUD) 2028 playbook",
    },
    faqs: [
      {
        q: "Does Texas 1 TAC 206 apply to Texas cities and K-12 Independent School Districts (ISDs)?",
        a: "1 TAC Chapters 206 and 213 govern Texas state agencies and public institutions of higher education under DIR oversight. Texas cities, counties, MUDs, and K-12 ISDs are governed by federal ADA Title II (WCAG 2.1 AA by April 26, 2027 or April 26, 2028) and Section 504.",
      },
      {
        q: "How does PDFtoUA help Texas agencies respond to HB 5195 form modernization?",
        a: "When you upload a standard flat or fillable application PDF, PDFtoUA generates BOTH a verified fillable PDF/UA-1 file AND a standalone responsive WCAG 2.1 AA HTML5 web form (`web-form.html`) you can publish directly to your agency site.",
      },
      {
        q: "Why did 1-page and 2-page Texas ISD school calendars trigger 3,750 to 10,031 failed checks?",
        a: "Color-coded school calendars built with dozens of mini-tables, colored day boxes, and shape legends export thousands of untagged vector paths and broken table cells. Publishing a clean WCAG 2.1 AA HTML schedule alongside a rebuilt PDF/UA-1 fixes it completely.",
      },
      {
        q: "Can a Texas university or agency buy PDFtoUA without a lengthy DIR contract?",
        a: "Yes. Prepaid page packs ($24 to $899, all under $1,000) fit cleanly under Texas micro-purchase and departmental P-card limits, require zero software installation on agency servers, and include instant receipts.",
      },
      {
        q: "Does PDFtoUA store confidential constituent or student data?",
        a: "No — PDFtoUA is strictly for public, blank, and instructional files (never upload private student FERPA records, HIPAA/PHI patient data, or SSNs). Uploaded files process via Google's paid Gemini API (zero AI model training) and auto-delete after 14 days — or immediately when you click 'Delete my files now'. Full details live on /trust and /privacy.",
      },
      {
        q: "Do Texas higher-ed Canvas and Blackboard courses fall under both 1 TAC 206 and ADA Title II?",
        a: "Yes—Texas public universities and community colleges must meet both DIR 1 TAC 206/213 standards and the April 26, 2027 federal ADA Title II deadline for active course PDFs, syllabi, and readings.",
      },
    ],
    relatedLinks: [
      { href: "/guides/k12-school-district-pdfs", label: "K-12 school district PDFs", note: "Fixing ISD calendars, handbooks & forms" },
      { href: "/accessible-pdf-forms", label: "Accessible PDF Forms", note: "Fillable PDF/UA-1 + HTML5 web forms" },
      { href: "/guides/ada-title-ii-april-2027-checklist", label: "ADA Title II 2027 checklist", note: "Federal timeline for Texas cities & ISDs" },
      { href: "/research/2026-public-pdf-accessibility-study", label: "2026 Public PDF Study", note: "Inspect all live Texas audit rows" },
    ],
  },

  "k12-school-district-pdfs": {
    slug: "k12-school-district-pdfs",
    path: "/guides/k12-school-district-pdfs",
    category: "State Laws & Verticals",
    readingTime: "7 min read",
    standards: ["ADA Title II (2027/2028)", "Section 504 / OCR", "WCAG 2.1 AA"],
    title: "K-12 School District PDF Accessibility Guide (Handbooks, Calendars & Flyers)",
    metaTitle: "K-12 School District PDF Accessibility Guide (ADA Title II & OCR)",
    metaDescription:
      "Plain-English ADA Title II & OCR playbook for K-12 communications and IT teams: fixing student handbooks, calendars, school board packets, and Spanish parent forms.",
    keywords: [
      "k12 school district pdf accessibility",
      "school website ada compliance pdf",
      "accessible student handbook pdf",
      "school district calendar pdf accessibility",
      "ocr section 504 school pdf compliance",
    ],
    eyebrow: "Education · K-12 School Districts",
    h1: "K-12 school district PDF accessibility.",
    h1Aside: "Handbooks, calendars, board packets, and parent forms—without a big agency budget.",
    intro:
      "K-12 school districts publish hundreds of family-facing PDFs every year—student handbooks, academic calendars, bus routes, lunch menus, Title I notices, athletic flyers, board packets, and translated enrollment forms—usually on tiny communications budgets. In our 2026 audit of 10 real public K-12 district PDFs (392 pages), 9 of 10 failed strict ISO 14289-1 with a median of 652 failed checks—yet one district (Virginia Beach City Public Schools) proved perfection IS possible by scoring 100/100 with zero errors!",
    updatedAt: SEO_LAST_UPDATED,
    takeaways: [
      "School districts serving 50,000+ residents must meet WCAG 2.1 Level AA under ADA Title II by April 26, 2027; districts under 50,000 residents have until April 26, 2028—and U.S. Dept. of Education OCR investigates Section 504 complaints right now.",
      "Our 2026 K-12 audit proved a dramatic gap: Virginia Beach City Public Schools' 16-page Word handbook passed 67,160 of 67,160 checks (0 failures!), while Google Docs/InDesign calendars at Austin ISD, NEISD, and Northwest ISD racked up 3,750 to 10,031 failures each.",
      "Do NOT try to remediate 220-page mega-handbooks in one giant PDF (like Ohio Virtual Academy's 220-page file)—split long handbooks into clean web chapters or <=150-page sections.",
      "One Office ($349 / 1,500p) or Department ($899 / 5,000p, safely under $1,000 P-card limits) non-expiring PDFtoUA pack typically covers an entire small-to-midsize school district for a full school year.",
    ],
    sections: [
      {
        id: "k12-audit-findings",
        heading: "What we found auditing 10 real K-12 school district PDFs",
        summary:
          "Almost every K-12 accessibility failure comes from four everyday document types—and every single one has a straightforward fix.",
        table: {
          caption: "Real K-12 public school district PDFs audited in our 2026 study",
          headers: ["School district document", "Pages", "Authoring tool", "Failed ISO checks", "Result"],
          rows: [
            ["Virginia Beach CPS Middle School Handbook (VA)", "16", "Microsoft Word 365", "0", "PASS (100/100)"],
            ["Austin ISD 2026-27 Calendar (TX)", "2", "Google Docs / Chrome", "16", "FAIL (77/100)"],
            ["Wake County Excused Absence Form — Spanish (NC)", "1", "Microsoft Word", "549", "FAIL (35/100)"],
            ["Chardon Local Schools Parent Handbook (OH)", "70", "Google Docs / Chrome", "755", "FAIL (47/100)"],
            ["Elk Grove USD Student Handbook (CA)", "77", "Google Docs / Chrome", "1,478", "FAIL (55/100)"],
            ["North East ISD Instructional Calendar (TX)", "2", "Adobe InDesign", "4,043", "FAIL (35/100)"],
            ["Austin ISD ADSY Calendar (TX)", "2", "Google Docs / Chrome", "10,031", "FAIL (20/100)"],
            ["Ohio Virtual Academy Handbook & Calendar (OH)", "220", "Microsoft Word", "Blocked >150p", "Split first ($0 block)"],
          ],
        },
      },
      {
        id: "k12-priority-order",
        heading: "The 4 K-12 document types to fix first (and what to turn into HTML)",
        summary:
          "Prioritize high-impact family documents that parents open on smartphones every week—don't waste budget fixing five-year-old PTA flyers.",
        bullets: [
          "1. Academic calendars & bell schedules: Visual color-coded calendar grids are the #1 failure trap for school districts (and unreadable on phones!). Publish dates as a clean WCAG 2.1 AA HTML page plus a verified PDF/UA-1 printable calendar.",
          "2. Parent-Student Handbooks & Codes of Conduct: Follow Virginia Beach's model—author cleanly in Microsoft Word with Headings 1–3, keep chapters readable, and run a zero-error PDF/UA-1 + HTML build before back-to-school.",
          "3. Multilingual family forms (Spanish, Vietnamese, Arabic, Chinese): Translated absence notes, free-lunch forms, and field-trip slips are frequently saved via Print-to-PDF or scanned—remember to set the correct document language (`es`, `zh`, `ar`) so screen readers pronounce words properly!",
          "4. School Board agendas & monthly packets: Clerks can remediate 20- to 150-page board packets in minutes before posting to BoardDocs, Finalsite, Apptegy, or CivicPlus.",
        ],
      },
      {
        id: "k12-cms-tips",
        heading: "Working with Finalsite, Apptegy, ParentSquare, and BoardDocs",
        summary:
          "Your school CMS doesn't automatically make uploaded PDFs accessible—even if the website theme itself passes WCAG 2.1 AA.",
        paragraphs: [
          "Most K-12 website vendors (Finalsite, Apptegy, Thrillshare, SchoolMessenger, Blackboard Web Community Manager) certify their web templates, yet the moment a principal uploads an untagged Canva flyer or scanned permission slip, the school website fails an OCR complaint.",
          "Give school secretaries and communications staff a simple two-rule habit: (1) if it's a short announcement or school supply list, paste it straight into the CMS page instead of uploading a PDF; (2) if families need a downloadable PDF (handbook, form, calendar, board packet), run it through PDFtoUA first and upload both the verified PDF/UA-1 and HTML companion.",
        ],
      },
    ],
    conversion: {
      eyebrow: "Built for K-12 communications & IT teams",
      heading: "Fix back-to-school handbooks, calendars & board packets.",
      headingAside: "$89 for 300 pages · $349 for 1,500.",
      body: "No per-seat contracts or multi-week vendor queues. Get zero-error PDF/UA-1 files, responsive HTML web pages, and accessible parent web forms from one upload.",
      primaryLabel: "Get started",
      secondaryHref: "/pdf-remediation-cost-calculator",
      secondaryLabel: "Calculate your district's cost",
    },
    faqs: [
      {
        q: "Does ADA Title II apply to public K-12 school districts and charter schools?",
        a: "Yes. Public school districts and public charter schools are Title II local government entities and must meet WCAG 2.1 Level AA for public websites, parent portals, and active PDFs by April 26, 2027 (50,000+ district population) or April 26, 2028 (<50,000).",
      },
      {
        q: "Are PDFs inside password-protected parent portals (like PowerSchool, Infinite Campus, or Google Classroom) covered?",
        a: "Yes! Active digital materials shared with parents and students inside school portals—not just the public homepage—must be accessible to blind and low-vision parents and students under ADA Title II and Section 504.",
      },
      {
        q: "How did Virginia Beach City Public Schools get a 0-error passing handbook in your study?",
        a: "Their 16-page Middle School Student Handbook was authored cleanly in Microsoft 365 Word with proper headings, document title, language, clean tables, and exported natively as a tagged PDF—proving that clean authoring works when enforced consistently.",
      },
      {
        q: "What should we do with our 200-page district handbook that exceeds PDFtoUA's 150-page single-file cap?",
        a: "Split it cleanly into logical sections (e.g., Part 1: Student Rights & Attendance, Part 2: Code of Conduct & Discipline) before uploading—or better yet, publish each section as a fast, searchable HTML web page on your district site.",
      },
      {
        q: "What about translated Spanish or Arabic parent permission forms?",
        a: "PDFtoUA handles multilingual documents (including Spanish, Arabic, Chinese, and Cyrillic) and sets the proper language code so screen readers use the right accent and voice instead of trying to read Spanish with an English voice.",
      },
      {
        q: "Do school cafeteria lunch menus uploaded as Canva PDFs need to be accessible?",
        a: "Yes—active monthly lunch menus are frequently cited in K-12 OCR complaints because they use tiny pastel text inside decorative Canva shapes. Publish lunch menus as plain web text/HTML or rebuild the PDF cleanly.",
      },
    ],
    relatedLinks: [
      { href: "/guides/canva-pdf-accessibility", label: "Canva PDF accessibility guide", note: "Fixing school flyers & lunch menus" },
      { href: "/guides/google-docs-to-accessible-pdf", label: "Google Docs to accessible PDF", note: "Fixing Google Docs handbooks & calendars" },
      { href: "/guides/municipal-board-agendas", label: "School board agenda packets", note: "Weekly BoardDocs & agenda PDFs" },
      { href: "/research/2026-public-pdf-accessibility-study", label: "2026 Public PDF Study", note: "Inspect all 10 K-12 district audit rows" },
    ],
  },

  "nonprofit-grant-pdf-accessibility": {
    slug: "nonprofit-grant-pdf-accessibility",
    path: "/guides/nonprofit-grant-pdf-accessibility",
    category: "State Laws & Verticals",
    readingTime: "6 min read",
    standards: ["Section 504", "ADA Title III", "WCAG 2.1 AA", "PDF/UA-1 (ISO 14289-1)"],
    title: "Nonprofit & Grant-Funded PDF Accessibility Guide (Annual Reports & Forms)",
    metaTitle: "Nonprofit PDF Accessibility Guide: Grants, Section 504 & Reports",
    metaDescription:
      "Plain-English accessibility guide for nonprofits, foundations, and Section 504 grant recipients fixing annual impact reports, donor packets, and grant PDFs on a lean budget.",
    keywords: [
      "nonprofit pdf accessibility",
      "section 504 nonprofit pdf compliance",
      "accessible annual report pdf nonprofit",
      "grant funded organization pdf accessibility",
      "ada title iii pdf compliance nonprofit",
    ],
    eyebrow: "Nonprofits · Grants & Reports",
    h1: "Nonprofit & grant-funded PDF accessibility.",
    h1Aside: "Annual reports, grant packets, and client forms—on a nonprofit budget.",
    intro:
      "Nonprofits rarely have $10,000 a year for enterprise accessibility platforms or manual agencies charging $12 a page—yet federal grants (HHS, HUD, NEA, NSF, DOJ under Section 504), state contracts (like California Gov. Code § 11135), foundation RFPs, and ADA Title III lawsuits increasingly require public annual reports, resource toolkits, and intake forms to meet WCAG 2.1 Level AA. Here is how lean nonprofit teams make their PDFs accessible for pennies per page.",
    updatedAt: SEO_LAST_UPDATED,
    takeaways: [
      "Any 501(c)(3) receiving federal grant funding or sub-awards is legally bound by Section 504 of the Rehabilitation Act to provide accessible public program documents and forms.",
      "Photo-heavy annual impact reports designed in Adobe InDesign or Canva fail screen readers at a 100% rate in our 2026 public audit—mostly due to untagged decorative graphics, missing chart alt text, and scrambled multi-column reading order.",
      "Test your first document (up to 5 pages) free, then cover an entire year of reports and forms with a non-expiring Starter ($24 / 60p) or Pro ($89 / 300p) pack — zero subscription required.",
      "Publishing the included WCAG 2.1 AA web page alongside your downloadable PDF also makes your impact report searchable in Google and easy for donors to read on smartphones.",
    ],
    sections: [
      {
        id: "when-nonprofits-must-comply",
        heading: "When PDF accessibility becomes mandatory for a nonprofit",
        summary:
          "Beyond mission alignment—making services usable by the disabled community you serve—four concrete triggers put PDF accessibility on a nonprofit's desk.",
        bullets: [
          "Federal grants & sub-awards (Section 504): Receiving HHS, HUD, USDA, NEA, or DOJ funding requires program handbooks, client intake forms, and public reports to be accessible.",
          "State & municipal contracts: Contracting with states like Colorado (HB21-1110), California (Gov. Code § 11135), or Texas requires deliverable PDFs and partner portals to meet WCAG 2.1 AA.",
          "Private foundation expectations: Major philanthropic foundations now ask grantees to publish accessible research toolkits, white papers, and evaluation reports.",
          "ADA Title III & state demand letters: Public-facing healthcare clinics, housing counselors, museums, legal aid orgs, and community centers increasingly face website and PDF accessibility demand letters.",
        ],
      },
      {
        id: "nonprofit-doc-types",
        heading: "The 4 nonprofit PDFs that fit semantic reflow best — and honest layout limits",
        summary:
          "Focus first on blank client intake forms, grant resource toolkits, board packets, and turning impact reports into searchable mobile HTML pages rather than five-year-old event flyers.",
        table: {
          caption: "Typical nonprofit PDF remediation costs: PDFtoUA vs. manual agencies",
          headers: ["Nonprofit document", "Typical length", "PDFtoUA cost", "Manual agency ($8–$15/p)"],
          rows: [
            ["Blank client intake / scholarship form", "3 pages", "Free (1st doc ≤5p) or $1.20 in credits", "$45 – $90 (plus form fees)"],
            ["Impact Report → mobile WCAG HTML + PDF/UA-1", "24 pages", "$9.60 in Starter credits ($24 / 60p)", "$192 – $360"],
            ["Grant toolkit or community resource guide", "40 pages", "$16.00 in Starter credits ($24 / 60p)", "$320 – $600"],
            ["Full year of guides, board packets & blank forms", "250 pages / yr", "$89 (300p Pro pack, never expires)", "$2,000 – $3,750 / yr"],
          ],
        },
        callout: {
          tone: "warn",
          title: "Honest reflow note for glossy print annual reports & IRS Form 990",
          body: "PDFtoUA rebuilds documents into a clean, high-contrast reflowable PDF/UA-1 and responsive WCAG 2.1 AA web page — it does NOT keep glossy magazine/InDesign print layouts pixel-identical or preserve IRS Form 990 filing box geometry. Use it to publish a fast mobile HTML edition alongside your print report, and hire an in-place designer/specialist only when exact print branding cannot move.",
        },
      },
      {
        id: "nonprofit-workflow",
        heading: "Simple 3-step workflow for a 1-person communications team",
        summary:
          "You don't need an Adobe Acrobat Pro certification or a monthly SaaS subscription to ship spotless public reports.",
        steps: [
          {
            title: "1. Design freely in Canva, InDesign, or Word—just watch color contrast",
            detail: "Use legible 4.5:1 text contrast on colored banners and avoid embedding essential paragraphs inside flat photos. Export a clean PDF.",
          },
          {
            title: "2. Run through PDFtoUA and polish chart alt text in Review Studio",
            detail: "PDFtoUA rebuilds the reading order, headings, tables, and links to 0 failed ISO 14289-1 checks and drafts alt text for every chart and photo—then Review Studio lets your program lead approve every image description side by side with free rebuilds.",
          },
          {
            title: "3. Post both the accessible PDF and the responsive HTML impact report",
            detail: "Upload the verified PDF/UA-1 file for printing/board sharing AND publish the included WCAG 2.1 AA web page so donors, journalists, and screen-reader users get an instant mobile experience.",
          },
        ],
      },
    ],
    conversion: {
      eyebrow: "Zero monthly subscriptions. Zero contracts.",
      heading: "Fix your annual report or grant packet today.",
      headingAside: "1st doc free (≤5p) · $24 for 60 pages.",
      body: "Get a verified PDF/UA-1 document and a mobile-ready WCAG 2.1 AA web page in minutes — test your first file (up to 5 pages) free.",
      primaryLabel: "Get started",
      secondaryHref: "/pdf-to-accessible-html",
      secondaryLabel: "See the HTML report output",
    },
    faqs: [
      {
        q: "Does a small nonprofit need a monthly subscription to use PDFtoUA?",
        a: "No! Convert your first document (up to 5 pages) free, then grab a non-expiring Starter ($24 / 60 pages) or Pro ($89 / 300 pages) pack whenever you need it — zero recurring charges.",
      },
      {
        q: "Can we include PDF remediation costs directly inside a federal or foundation grant budget?",
        a: "Yes. Communications and accessibility compliance costs (document remediation, translation, accessible web publishing) are routinely allowable direct program expenses under federal Section 504 and foundation grants—and PDFtoUA provides clean itemized receipts.",
      },
      {
        q: "Our annual report was designed in Canva by a volunteer—can PDFtoUA really fix it?",
        a: "Yes. Canva PDFs are infamous for untagged shapes, scrambled text boxes, and missing headings. PDFtoUA extracts the content cleanly, rebuilds proper headings, lists, and alt text, and validates to 0 failed ISO 14289-1 checks.",
      },
      {
        q: "What about our Form 990 PDF posted on our website?",
        a: "IRS Form 990 is a statutory federal tax layout with dense financial tables. While many nonprofits link to GuideStar/Candid or provide an accessible HTML financial summary alongside the Form 990, note that PDFtoUA discloses statutory tax-form layout rules upfront before payment.",
      },
      {
        q: "Why does publishing the HTML version of our annual report help fundraising too?",
        a: "Donors opening your newsletter link on an iPhone rarely pinch-and-zoom through a 24-page multi-column PDF. The WCAG 2.1 AA HTML page included with every PDFtoUA run reads effortlessly on phones and ranks far better in Google search.",
      },
      {
        q: "Are churches and religious organizations required to make PDFs accessible?",
        a: "Religious entities have specific exemptions under federal ADA Title III, though any nonprofit operating secular public programs or accepting federal/state grant funds may still carry Section 504 or state accessibility obligations—and accessible bulletins welcome older and low-vision congregation members regardless.",
      },
    ],
    relatedLinks: [
      { href: "/guides/canva-pdf-accessibility", label: "Canva PDF accessibility guide", note: "Fixing volunteer-designed Canva reports" },
      { href: "/guides/indesign-to-accessible-pdf", label: "InDesign to accessible PDF", note: "When to keep InDesign vs. rebuild HTML" },
      { href: "/guides/wordpress", label: "WordPress PDF workflow", note: "Publishing PDFs + HTML on nonprofit sites" },
      { href: "/pdf-remediation-cost-calculator", label: "PDF Remediation Cost Calculator", note: "Estimate grant budget line items" },
    ],
  },

  "special-district-ada-title-ii-pdf-compliance": {
    slug: "special-district-ada-title-ii-pdf-compliance",
    path: "/guides/special-district-ada-title-ii-pdf-compliance",
    category: "State Laws & Verticals",
    readingTime: "7 min read",
    standards: ["ADA Title II (April 26, 2028)", "Colorado HB21-1110", "WCAG 2.1 AA", "PDF/UA-1 (ISO 14289-1)"],
    title: "Special District & Small-Town ADA Title II PDF Compliance Guide (2028)",
    metaTitle: "Special District & Small-Town ADA Title II PDF Cost & Playbook (2028)",
    metaDescription:
      "Plain-English ADA Title II guide for water, fire, metro, park, library & sanitation special districts and towns under 50,000 facing April 26, 2028 — packs under $1,000.",
    keywords: [
      "special district ada title ii pdf cost",
      "affordable pdf accessibility for small towns",
      "water district fire district ada title ii pdf",
      "april 26 2028 ada title ii special district",
      "small town pdf accessibility without docaccess",
    ],
    eyebrow: "Local government · Special districts & towns <50k",
    h1: "Special district & small-town PDF compliance.",
    h1Aside: "Meet April 26, 2028 without $3,000/yr overlays or IT consultants.",
    intro:
      "Water districts, fire protection districts, metro districts, sanitation boards, park districts, library districts, and small towns under 50,000 residents share the exact same bind: one part-time clerk or district manager runs the website, CivicPlus DocAccess renewals jumped from $50/month to $3,000/year, and manual agencies charge $5–$15 a page. Here is the lean, self-serve playbook to replace broken district PDFs with owned WCAG 2.1 AA web pages and rebuilt PDF/UA-1 files for $24 to $899 once.",
    updatedAt: SEO_LAST_UPDATED,
    takeaways: [
      "Federal deadline: ALL independent special district governments (regardless of population size) and cities/towns under 50,000 population must meet WCAG 2.1 Level AA under ADA Title II by April 26, 2028 — while Colorado special districts already face active HB 21-1110 enforcement ($3,500 per violation).",
      "Under 28 CFR § 35.202, leaving a broken PDF live behind a JavaScript overlay transcript (like CivicPlus DocAccess) sits on shaky legal ground because lack of staff skill does not justify a conforming alternate version — replacing the broken PDF with clean WCAG HTML + a rebuilt PDF/UA-1 lets you delete the broken original altogether.",
      "Active service documents (current utility rate schedules, water quality CCRs, permit applications, monthly board agendas, and public notices) are NEVER exempt under the pre-existing archive exception.",
      "Every PDFtoUA one-time pack — Starter ($24 / 60p), Pro ($89 / 300p), Office ($349 / 1,500p), and Department ($899 / 5,000p) — stays safely under standard $1,000 P-card limits, never expires, and requires zero sales call.",
    ],
    sections: [
      {
        id: "who-is-a-special-district",
        heading: "Which special districts and small towns fall under the April 26, 2028 tier?",
        summary:
          "Under DOJ's ADA Title II web rule (28 CFR Part 35), every independent special-purpose government unit — even one serving more than 50,000 ratepayers — qualifies for the April 26, 2028 federal compliance date, alongside towns and counties under 50,000.",
        table: {
          caption: "Typical special-district PDFs and fastest self-serve compliance output",
          headers: ["District / town type", "Most common active PDFs", "Recommended PDFtoUA output"],
          rows: [
            ["Water, sewer & sanitation districts", "Rate schedules, Consumer Confidence Reports (CCRs), tap permits, board agendas", "WCAG 2.1 AA HTML page + rebuilt PDF/UA-1"],
            ["Fire protection & ambulance districts", "Burn permit forms, public safety notices, district budgets, board minutes", "Script-free HTML5 web form + fillable PDF/UA-1"],
            ["Metro, park, rec & cemetery districts", "Fee tables, shelter reservation forms, seasonal schedules, annual notices", "Clean CMS HTML snippet + PDF/UA-1 download"],
            ["Small towns & villages (<50,000)", "Council packets, zoning ordinances, FOIA/records requests, utility billing policies", "Verified PDF/UA-1 (up to 150p) + web page"],
          ],
        },
        paragraphs: [
          "Important state-law exception: if your special district is in Colorado, Colorado HB 21-1110 is already active today ($3,500 statutory damages per violation) — do not wait for the federal 2028 date.",
        ],
      },
      {
        id: "real-cost-small-district",
        heading: "Real 3-year cost comparison: owned files vs. $3,000/yr overlay subscriptions",
        summary:
          "A typical special district publishes 150 to 1,200 active PDF pages across a 3-year cycle — costing $89 to $349 total in PDFtoUA versus $9,500+ in recurring overlay renewals or $4,000+ with manual agencies.",
        table: {
          caption: "3-year district compliance budget (500 active pages total)",
          headers: ["Option", "3-year out-of-pocket cost", "Fixes original PDF?", "Works when you stop paying?"],
          rows: [
            ["PDFtoUA (2× Pro packs or 1× Office pack)", "$178 – $349 total (once)", "Yes — rebuilt PDF/UA-1 + WCAG HTML", "Yes — 100% owned files forever"],
            ["CivicPlus DocAccess ($3,000/yr + $500 setup)", "$9,500 over 3 years", "No — broken PDF stays live behind JS overlay", "No — viewer vanishes if you cancel"],
            ["Outsourced manual vendor ($6–$12/page)", "$3,000 – $6,000", "Yes (3–10 day wait per packet)", "Yes"],
            ["Part-time clerk in Adobe Acrobat Pro", "~75–150 hrs labor + Acrobat seats", "Partial (Acrobat skips strict ISO rules)", "Yes — huge clerk burnout risk"],
          ],
        },
      },
      {
        id: "four-afternoon-cleanup-plan",
        heading: "The 4-step cleanup plan for a part-time clerk or district manager",
        summary:
          "You do not need an IT consultant, Windows PAC installation, or an RFP — clear your active public PDFs in four focused afternoons.",
        steps: [
          {
            title: "1. Delete expired notices & move old minutes into an Archive page",
            detail: "Unpublish old holiday closures, expired bids, and superseded budgets. Move pre-2028 historical minutes kept strictly for reference into a clearly labeled Archive section (supplying accessible copies on request).",
          },
          {
            title: "2. Test 1 real district document (up to 5 pages) free",
            detail: "Sign in at /fix on any Mac, Linux, Chromebook, or Windows browser and convert a current fee schedule or blank permit form free — verify Review Studio, the rebuilt PDF/UA-1, and the clean HTML page before spending a dollar.",
          },
          {
            title: "3. Buy one pack under your $1,000 P-card cap (tax-exempt ready)",
            detail: "Pick Starter ($24 / 60p), Pro ($89 / 300p), Office ($349 / 1,500p), or Department ($899 / 5,000p). Checkout runs through Dodo Payments (Merchant of Record) with instant itemized receipts; email support@pdftoua.com with your state tax-exemption certificate for tax removal or refund.",
          },
          {
            title: "4. Spot-check in Review Studio (~2 minutes) & delete the broken originals",
            detail: "Confirm table headers, dollar amounts, and cropped image alt text in Review Studio, publish the WCAG HTML page + rebuilt PDF/UA-1, and delete the broken legacy PDF from your website so residents only ever reach accessible files.",
          },
        ],
      },
    ],
    conversion: {
      eyebrow: "Built for small towns & special districts",
      heading: "Replace broken district PDFs for $24–$899 once.",
      headingAside: "1st doc free (≤5p) · fits under $1,000 P-card.",
      body: "No $3,000/yr overlay renewals, no sales calls, and no Windows software required. Passes all 87 automated PDF/UA-1 checks + side-by-side Review Studio.",
      primaryLabel: "Try 1 district PDF free",
      secondaryHref: "/pdf-remediation-cost-calculator",
      secondaryLabel: "Calculate your district's 2028 budget",
    },
    faqs: [
      {
        q: "Does an independent water, fire, or metro district serving over 50,000 people get the April 26, 2028 deadline?",
        a: "Yes. Under DOJ's ADA Title II web rule (28 CFR Part 35), ALL special district governments qualify for the April 26, 2028 federal compliance date regardless of service population size. However, state laws such as Colorado HB 21-1110 are already active right now.",
      },
      {
        q: "How do tax-exempt special districts avoid paying sales tax on a P-card purchase?",
        a: "Card checkout runs through Dodo Payments (our Merchant of Record), which issues itemized receipts immediately. Tax-exempt U.S. districts and towns can email support@pdftoua.com with their state sales-tax exemption certificate for prompt tax removal or refund, or request a direct tax-exempt invoice/PO on /procurement.",
      },
      {
        q: "Are annual Water Quality / Consumer Confidence Reports (CCRs) covered by ADA Title II?",
        a: "Yes. Active annual water quality reports, rate sheets, boil-water notices, and tap applications published on a water district website are active public information and must meet WCAG 2.1 Level AA — publishing clean HTML + rebuilt PDF/UA-1 makes CCR data tables readable on smartphones.",
      },
      {
        q: "What if our town or district has a 24x36 zoning map or engineering parcel drawing?",
        a: "PDFtoUA detects and blocks oversized CAD blueprints and dense GIS maps upfront on your device at $0. Keep the map downloadable and publish a concise plain-English HTML summary plus clerk contact info beside it.",
      },
      {
        q: "Do district staff need Adobe Acrobat Pro or a Windows computer to check and fix PDFs?",
        a: "No. Everything runs in Chrome, Safari, Firefox, or Edge on Mac, Linux, Chromebook, or Windows — including our free browser pre-check, all 87 automated ISO 14289-1 checks, and Review Studio.",
      },
      {
        q: "Are public board packets or district notices stored permanently on PDFtoUA's servers?",
        a: "No. Uploaded files are encrypted in transit and at rest, processed via Google's paid Gemini API (zero AI model training), auto-deleted after 14 days, and can be wiped immediately right after download with one click on 'Delete my files now'.",
      },
    ],
    relatedLinks: [
      { href: "/alternatives/docaccess", label: "CivicPlus DocAccess alternatives", note: "Avoid $3,000/yr overlay renewal hikes" },
      { href: "/guides/colorado-hb21-1110-pdf-compliance", label: "Colorado HB 21-1110 guide", note: "Active $3,500 penalties for CO special districts" },
      { href: "/guides/municipal-board-agendas", label: "Board agendas & minutes workflow", note: "10-minute weekly packet turnaround" },
      { href: "/pdf-remediation-cost-calculator", label: "ADA Title II backlog calculator", note: "Model April 2028 district budget savings" },
      { href: "/trust", label: "Trust, privacy & VPAT 2.5Rev", note: "Zero AI training, 14-day deletion & subprocessors" },
    ],
  },

  "hhs-section-504-healthcare-clinic-pdfs": {
    slug: "hhs-section-504-healthcare-clinic-pdfs",
    path: "/guides/hhs-section-504-healthcare-clinic-pdfs",
    category: "Compliance & Regulations",
    readingTime: "7 min read",
    standards: ["HHS Section 504", "WCAG 2.1 AA", "PDF/UA-1 (ISO 14289-1)"],
    title: "HHS Section 504 Guide: Making Blank Patient Intake PDFs & Care Guides Accessible",
    metaTitle: "HHS Section 504 Clinic PDF Guide: Blank Intake Forms & Care Guides",
    metaDescription:
      "Plain-English HHS Section 504 guide for Medicare/Medicaid clinics facing May 11, 2027 & May 10, 2028 deadlines. Fix blank intake PDFs & care guides safely without touching PHI.",
    keywords: [
      "hhs section 504 accessible patient intake form pdf",
      "hhs section 504 web accessibility healthcare clinics",
      "may 11 2027 hhs 504 pdf deadline",
      "convert blank clinic pdf form to accessible html",
      "accessible patient care guide pdf",
    ],
    eyebrow: "Healthcare clinics · HHS Section 504",
    h1: "HHS Section 504 guide for blank clinic PDFs.",
    h1Aside: "Fix public intake packets & care guides — never touch patient PHI.",
    intro:
      "Under HHS's revised Section 504 digital accessibility rule, any medical practice, dental group, therapy clinic, or outpatient provider receiving Medicare, Medicaid, or HHS funding must meet WCAG 2.1 Level AA for public web content and active PDFs by May 11, 2027 (15+ employees) or May 10, 2028 (under 15 employees). Here is how small and midsize clinics fix blank intake packets and patient education PDFs safely on a standard card — without HIPAA risk.",
    updatedAt: SEO_LAST_UPDATED,
    takeaways: [
      "May 11, 2027 deadline: Medicare/Medicaid healthcare providers with 15 or more employees (May 10, 2028 for clinics under 15 employees).",
      "Blank public PDFs (unfilled intake forms, consent templates, post-op instructions, clinic notices) contain zero Protected Health Information (PHI) and require no HIPAA BAA.",
      "Never upload completed patient forms, lab results, or identifiable medical records to a non-BAA web remediation tool.",
      "Publishing both a mobile-friendly WCAG 2.1 AA HTML web form AND a keyboard-fillable PDF/UA-1 file removes the biggest phone barrier for low-vision and screen-reader patients.",
    ],
    sections: [
      {
        id: "hhs-504-deadlines",
        heading: "Which clinics are covered by HHS Section 504 — and when?",
        summary:
          "Any private clinic, hospital, dental office, behavioral health practice, or pharmacy accepting Medicare, Medicaid, CHIP, or federal health grants is a recipient of HHS financial assistance covered by 45 CFR Part 84, Subpart I.",
        table: {
          caption: "HHS Section 504 digital & public PDF accessibility deadlines",
          headers: ["Clinic / provider size", "Compliance deadline", "Technical standard", "Covered public PDFs"],
          rows: [
            ["15 or more employees", "May 11, 2027", "WCAG 2.1 Level AA", "Blank intake forms, consent packets, financial policies, care guides"],
            ["Under 15 employees", "May 10, 2028", "WCAG 2.1 Level AA", "Blank intake forms, patient instructions, notice of privacy practices"],
          ],
        },
        paragraphs: [
          "Even though HHS extended the formal compliance dates by one year in May 2026, HHS explicitly reiterated that underlying Section 504 effective-communication obligations never paused — and patient-facing web barriers remain a leading driver of federal accessibility complaints.",
        ],
      },
      {
        id: "hipaa-phi-boundary",
        heading: "The strict HIPAA rule: blank public templates ONLY, zero patient data",
        summary:
          "A blank 'New Patient Intake Form' posted publicly on your clinic website contains zero Protected Health Information (PHI) and does not require a HIPAA Business Associate Agreement (BAA) to convert into accessible HTML and PDF/UA-1.",
        callout: {
          tone: "warn",
          title: "Hard clinic boundary: never upload patient records (HIPAA / PHI)",
          body: "PDFtoUA does not execute HIPAA BAAs. Use PDFtoUA exclusively for blank public forms, pre-op/post-op care guides, clinic policies, insurance lists, and patient brochures that contain zero patient names, birthdates, MRNs, or diagnoses. Never upload completed patient paperwork.",
        },
        paragraphs: [
          "Before remediating your clinic website's Downloads folder, run a quick 5-minute check to confirm every file is an empty template or public brochure. Once rebuilt, you can download your files and click 'Delete my files now' inside Review Studio to purge them from storage immediately.",
        ],
      },
      {
        id: "why-mobile-html-beats-scanned-intake-pdfs",
        heading: "Why replacing scanned clinic PDFs with WCAG HTML + fillable PDF/UA-1 saves front-desk time",
        summary:
          "Over 91% of screen-reader users access web content on mobile phones — where scanned clinic intake sheets and unlabelled checkbox tables are unusable without pinch-zooming and sighted assistance.",
        table: {
          caption: "Best output format for common public clinic PDFs",
          headers: ["Clinic document", "Recommended output", "Patient benefit"],
          rows: [
            ["Blank new-patient intake & history form", "WCAG HTML web form + fillable PDF/UA-1", "Patients read instructions cleanly on phones or complete via keyboard before arrival."],
            ["Pre-op / post-op care guides & prep sheets", "Standalone WCAG 2.1 AA HTML page + PDF/UA-1", "Reflows cleanly at 200% zoom with clear headings and bulleted medication steps."],
            ["Notice of Privacy Practices & Good Faith Estimate", "Native WordPress/CMS HTML page + PDF/UA-1", "Searchable, high-contrast, passes all 87 automated PDF/UA-1 checks."],
            ["Insurance plans accepted & clinic fee schedule", "Accessible HTML table + PDF/UA-1", "Proper column/row headers read accurately in VoiceOver, NVDA, and JAWS."],
          ],
        },
      },
      {
        id: "clinic-triage-workflow",
        heading: "3-step afternoon workflow for clinic office managers & web agencies",
        summary:
          "Most 15–50 employee clinics have 10 to 40 active public PDFs (~40–180 pages) on their website — small enough to test free and fix in one afternoon on an office card for $24 to $89.",
        steps: [
          {
            title: "1. Inventory active public PDFs (and delete expired COVID/event flyers)",
            detail: "List every PDF linked under Patient Forms, Preparing for Your Visit, and Billing Policies. Delete outdated notices and keep only active blank templates and care guides.",
          },
          {
            title: "2. Test 1 blank form or care guide free (up to 5 pages)",
            detail: "Drop a blank intake form or 4-page care guide into /fix to verify Review Studio, the rebuilt fillable PDF/UA-1, and the standalone WCAG 2.1 AA HTML web form at $0.",
          },
          {
            title: "3. Spot-check in Review Studio & replace the broken files on your site",
            detail: "Verify medical terms, checkbox labels, and diagram alt text in Review Studio (~2 minutes), publish the clean HTML page + rebuilt PDF/UA-1, and click 'Delete my files now' once downloaded.",
          },
        ],
      },
    ],
    conversion: {
      eyebrow: "For clinics & healthcare web agencies",
      heading: "Fix blank patient forms & care guides before May 2027.",
      headingAside: "1st doc free (<=5 pages) · packs from $24.",
      body: "Get a rebuilt PDF/UA-1 (passing all 87 automated checks), a mobile-friendly WCAG 2.1 AA web page, and a script-free HTML web form — built for public blank templates only.",
      primaryLabel: "Try 1 blank clinic PDF free",
      secondaryHref: "/trust",
      secondaryLabel: "Read our privacy & HIPAA boundary",
    },
    faqs: [
      {
        q: "Does HHS Section 504 require small private clinics to make website PDFs accessible?",
        a: "Yes, if the clinic receives Medicare, Medicaid, CHIP, or other HHS federal financial assistance. Clinics with 15+ employees face a May 11, 2027 deadline, and clinics under 15 employees face a May 10, 2028 deadline to bring active public web content and PDFs to WCAG 2.1 Level AA.",
      },
      {
        q: "Do we violate HIPAA if we convert a blank patient intake PDF using PDFtoUA?",
        a: "No — a blank template posted publicly on your website contains zero Protected Health Information (PHI). You must never upload filled-out patient forms, medical records, or patient-identifiable data, because PDFtoUA does not sign HIPAA BAAs and is built strictly for public/blank files.",
      },
      {
        q: "What outputs do we get when converting a blank clinic intake PDF?",
        a: "Every form conversion generates both a rebuilt, keyboard-fillable PDF/UA-1 file (with tagged form widgets and screen-reader tooltips passing all 87 automated checks) and a standalone, script-free WCAG 2.1 AA HTML5 web form you can embed or host on your clinic site.",
      },
      {
        q: "Can our clinic's WordPress web agency fix all our patient PDFs without a sales contract?",
        a: "Yes. Clinics can buy a one-time Starter pack ($24 for 60 pages) or Pro pack ($89 for 300 pages) on an office card with pages that never expire, while web agencies managing multiple clinic websites can use our $49/month Agency / Team plan (200 rolling pages/month).",
      },
      {
        q: "Are our clinic brochures or blank forms used to train AI models?",
        a: "No. Pages are processed through Google's paid Gemini API under zero-training terms, auto-delete after 14 days, and can be purged immediately right after download with one click on 'Delete my files now'.",
      },
      {
        q: "What if our clinic has a state-mandated Medicaid form whose exact box positions cannot change?",
        a: "PDFtoUA uses clean semantic reflow rather than fixed millimeter box coordinates. If a state agency legally mandates an unchanged official layout for filing, keep the official PDF for agency submission and publish PDFtoUA's accessible WCAG HTML web form alongside it (or use manual in-place tagging).",
      },
    ],
    relatedLinks: [
      { href: "/accessible-pdf-forms", label: "Accessible PDF & HTML web forms", note: "How blank intake forms rebuild into fillable PDF + HTML" },
      { href: "/pdf-remediation-cost-calculator", label: "HHS 504 backlog cost calculator", note: "Estimate clinic cost & May 2027/2028 deadline" },
      { href: "/trust", label: "Trust, privacy & HIPAA boundary", note: "Encryption, 14-day deletion, zero AI training & subprocessors" },
      { href: "/alternatives/docaccessible", label: "PDFtoUA vs. DocAccessible vs. Acrobat", note: "Compare self-serve tools for clinics & agencies" },
    ],
  },
};
