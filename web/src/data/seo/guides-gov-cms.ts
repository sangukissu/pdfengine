import { SEO_LAST_UPDATED, type GuidePageSpec } from "./types";

export const GOV_CMS_FORMAT_GUIDES: Record<string, GuidePageSpec> = {
  "municipal-board-agendas": {
    slug: "municipal-board-agendas",
    path: "/guides/municipal-board-agendas",
    category: "Local Government & CMS",
    readingTime: "6 min read",
    standards: ["ADA Title II", "WCAG 2.1 AA", "PDF/UA-1 (ISO 14289-1)"],
    title: "Accessible City Council & School Board Agendas Without Delays",
    metaTitle: "Accessible City Council & School Board Agendas (Weekly Workflow)",
    metaDescription:
      "How city clerks, county staff, and school boards publish ADA Title II accessible meeting agendas, packets, and minutes every week in minutes—even 100+ page packets.",
    keywords: [
      "accessible city council agenda pdf",
      "school board agenda ada compliance",
      "municipal board packet accessibility",
      "accessible meeting minutes pdf",
      "city clerk ada title ii pdf workflow",
    ],
    eyebrow: "Local government · Agendas & minutes",
    h1: "City council and school board agendas.",
    h1Aside: "Accessible weekly packets in minutes, not days.",
    intro:
      "Weekly council packets, school board agendas, and approved minutes represent 60% or more of the PDFs published by local governments—and statutory open-meeting laws (like 72-hour notice windows) leave zero time to wait five days for a manual remediation agency. Here is how clerks turn 20- to 150-page merged packets into verified PDF/UA-1 files and WCAG 2.1 AA web pages the same afternoon.",
    updatedAt: SEO_LAST_UPDATED,
    takeaways: [
      "Meeting agendas and minutes posted on or after your ADA Title II deadline (April 26, 2027 for 50,000+; April 26, 2028 for <50,000 & special districts) must meet WCAG 2.1 Level AA on day one.",
      "Merged board packets fail accessibility primarily because they combine Word memos, scanned vendor quotes, emailed letters, and PDF invoices into one untagged file.",
      "PDFtoUA handles single packets up to 150 pages (automatically splitting 51–150 page packets into 50-page ranges) in minutes—proven on real 20-page and 102-page municipal packets.",
      "Publishing a 40-page weekly packet costs $8–$20 in PDFtoUA (vs. $200–$600 with a manual vendor) and never misses a public-notice posting window.",
    ],
    sections: [
      {
        id: "why-board-packets-fail",
        heading: "Why merged municipal packets are uniquely hard to fix in Word or Acrobat",
        summary:
          "Even when a clerk builds the cover agenda neatly in Microsoft Word, attaching ten scanned contractor bids, resolutions, and financial tables breaks tags, reading order, and bookmarks across the combined PDF.",
        bullets: [
          "Mixed digital and scanned pages: pages 1–5 are digital text, pages 6–18 are scanned attachments with zero selectable text, and pages 19–25 are wide landscape budget spreadsheets.",
          "Repeated headers, stamps, and Bates numbers: 'AGENDA ITEM 4B — PAGE 12 OF 84' repeats on every page and interrupts screen readers mid-sentence unless marked /Artifact.",
          "Broken bookmarks and headings: residents using assistive technology cannot jump directly to Public Comment, Consent Calendar, or Ordinance 2026-14 without structured headings and PDF bookmarks.",
        ],
      },
      {
        id: "weekly-clerk-workflow",
        heading: "The 10-minute weekly agenda publishing workflow",
        summary:
          "Separate oversized architectural plans from the text packet, rebuild the packet in PDFtoUA, spot-check scanned attachments, and post both the PDF/UA-1 and web page before your notice deadline.",
        steps: [
          {
            title: "Keep oversized zoning maps or CAD drawings as separate attachments",
            detail: "Oversized 24×36\" engineering drawings and parcel maps cannot be meaningfully reflowed—link them separately with a plain-English summary note so the main agenda packet processes cleanly.",
          },
          {
            title: "Run the agenda packet through PDFtoUA (up to 150 pages)",
            detail: "On real municipal benchmarks, a 20-page Discovery Bay agenda packet went from 148 failed ISO 14289-1 checks to 0 failed checks in under a minute, and a 102-page Sonoma packet went from 434 failures to 0 failures.",
          },
          {
            title: "Spot-check budget tables and scanned memos in Review Studio",
            detail: "Confirm exact word and number match counts on digital pages, skim any scanned contractor letters, and approve chart alt text.",
          },
          {
            title: "Upload accessible.pdf (and optional HTML agenda) to your portal",
            detail: "Upload directly into CivicPlus Agenda Center, Granicus, BoardDocs, WordPress, or Drupal—with bookmarks automatically generated from headings.",
          },
        ],
      },
      {
        id: "annual-clerk-budget",
        heading: "Annual budget comparison for 50 meetings a year",
        summary:
          "One non-expiring Office ($349 / 1,500p) or Department ($899 / 5,000p, safely under $1,000 P-card limits) pack typically covers an entire year of weekly council agendas, minutes, and ordinances on a single clerk P-card.",
        table: {
          caption: "Estimated annual cost for weekly council/board packets (50 meetings/year)",
          headers: ["Average packet size", "Annual pages", "PDFtoUA pack cost", "Manual vendor ($6–$12/p)"],
          rows: [
            ["15 pages / meeting", "750 pages / yr", "$267–$349 (Pro packs or 1,500p Office)", "$4,500 – $9,000 / yr"],
            ["30 pages / meeting", "1,500 pages / yr", "$349 (1,500-page Office pack)", "$9,000 – $18,000 / yr"],
            ["80 pages / meeting", "4,000 pages / yr", "$899 (5,000p Dept pack, 1k left over)", "$24,000 – $48,000 / yr"],
          ],
        },
      },
    ],
    conversion: {
      eyebrow: "Built for city clerks & board secretaries",
      heading: "Never miss a 72-hour public notice deadline.",
      headingAside: "Packs fit on a clerk P-card.",
      body: "Fix 20- to 150-page weekly packets into zero-error PDF/UA-1 and WCAG 2.1 AA web pages in minutes—no annual contract or rush fees.",
      primaryLabel: "Get started",
      secondaryHref: "/procurement",
      secondaryLabel: "Invoices, POs & data retention",
    },
    faqs: [
      {
        q: "Are past years of archived city council minutes exempt under ADA Title II?",
        a: "Historical meeting minutes posted before your compliance date (April 26, 2027 or April 26, 2028) that are kept untouched strictly for historical reference may qualify under the DOJ's preexisting document exception—though you must still provide an accessible copy if a resident requests one. New agendas and minutes posted on or after your deadline must be accessible from day one.",
      },
      {
        q: "How does PDFtoUA handle 100-page or 150-page council agenda packets?",
        a: "PDFtoUA accepts files up to 150 pages and automatically splits documents between 51 and 150 pages into clean 50-page ranges during processing so speed and reliability stay high. For packets over 150 pages, split by agenda section (e.g., Consent Calendar, Public Hearings, Staff Reports) before uploading.",
      },
      {
        q: "What if a council packet contains a signed resolution with a wet ink or cryptographic signature?",
        a: "Wet-ink scans are read via OCR with the signature block preserved visually or noted cleanly. If a PDF carries an electronic cryptographic digital signature (/Sig), PDFtoUA displays a pre-payment note explaining that rebuilding creates a new file without the original cryptographic seal—re-sign after remediation if a PKI certificate is required.",
      },
      {
        q: "Does PDFtoUA work with Granicus, BoardDocs, CivicPlus, and Municode?",
        a: "Yes. Because PDFtoUA exports standard, verified ISO 14289-1 PDF files and standalone WCAG 2.1 AA HTML pages, you upload the fixed PDF directly into any agenda-management platform without plugins or integrations.",
      },
      {
        q: "Will budget tables and dollar figures in staff reports stay accurate?",
        a: "Yes. On every digital page, PDFtoUA automatically verifies rebuilt numbers against the original text layer and reports exact word and number match counts in Review Studio so a transposed dollar amount never slips through silently.",
      },
      {
        q: "Can a small town or special district buy just one 300-page pack for the year?",
        a: "Yes—300 pages cost $89 ($0.30/page) and never expire, with no subscription to cancel or renew.",
      },
    ],
    relatedLinks: [
      { href: "/guides/civicplus", label: "CivicPlus municipal PDF workflow", note: "Avoid recurring hosted-viewer add-ons" },
      { href: "/guides/ada-title-ii-april-2027-checklist", label: "ADA Title II 2027 & 2028 checklist", note: "Small-town & special district timelines" },
      { href: "/accessible-pdf-forms", label: "Accessible permit & public forms", note: "Fillable PDF/UA-1 + HTML web forms" },
      { href: "/alternatives/docaccess", label: "PDFtoUA vs. DocAccess", note: "Owned PDFs & HTML vs. hosted viewer" },
      { href: "/pdf-remediation-cost-calculator", label: "Municipal cost calculator", note: "Estimate annual clerk remediation savings" },
    ],
  },

  civicplus: {
    slug: "civicplus",
    path: "/guides/civicplus",
    category: "Local Government & CMS",
    readingTime: "6 min read",
    standards: ["ADA Title II", "WCAG 2.1 AA", "PDF/UA-1 (ISO 14289-1)"],
    title: "CivicPlus Municipal PDF Accessibility Without Enterprise Add-On Lock-In",
    metaTitle: "CivicPlus PDF Accessibility Guide: Owned Files Without Add-On Lock-In",
    metaDescription:
      "How cities, counties, and special districts running CivicPlus Document Center & Agenda Center make PDFs ADA Title II compliant with transparent P-card pricing.",
    keywords: [
      "civicplus pdf accessibility",
      "civicplus ada title ii pdf",
      "civicplus document center accessible pdf",
      "civicplus audioeye docaccess alternative",
      "local government pdf remediation",
    ],
    eyebrow: "Local government · CivicPlus",
    h1: "CivicPlus municipal PDF accessibility.",
    h1Aside: "Owned files without recurring add-on quotes.",
    intro:
      "Hundreds of small towns and special districts signed up for DocAccess at $50/month only to be hit with $3,000/year + $500 setup renewals under CivicPlus — while their original broken PDFs remain live behind an overlay script. Instead of paying $3,000+ every year to rent a viewer, clerks can test 1 document free (up to 5 pages), buy non-expiring packs from $24 to $899 (under $1,000 P-card limits), and replace broken files with permanent WCAG 2.1 AA HTML pages and rebuilt PDF/UA-1 files.",
    updatedAt: SEO_LAST_UPDATED,
    takeaways: [
      "Under DOJ ADA Title II (28 CFR § 35.202), overlay-style HTML viewers that leave the original broken PDF live sit on shaky legal ground — replacing broken files with clean HTML + rebuilt PDF/UA-1 lets towns delete the broken original altogether.",
      "CivicPlus Document Center and Agenda Center host whatever PDF you upload — overwriting a failing file with a rebuilt PDF/UA-1 fixes web, email, offline, and direct-link access permanently.",
      "Every PDFtoUA one-time pack — from Starter ($24 / 60p) up to Department ($899 / 5,000p) — stays under standard $1,000 municipal P-card limits with zero annual renewal.",
      "Zero third-party overlay scripts need to be installed on your CivicPlus portal.",
    ],
    sections: [
      {
        id: "civicplus-publishing-options",
        heading: "Two ways to publish PDFtoUA outputs inside CivicPlus",
        summary:
          "Use CivicPlus's built-in Document Center overwrite for required downloadable records, and paste clean semantic HTML into CivicPlus Editor widgets for policies and resident guides.",
        table: {
          caption: "CivicPlus module workflows with PDFtoUA outputs",
          headers: ["CivicPlus module", "PDFtoUA file to use", "Publishing steps"],
          rows: [
            ["Document Center", "accessible.pdf (PDF/UA-1)", "Open the existing document item → Replace File → upload accessible.pdf to preserve existing municipal URLs."],
            ["Agenda Center", "accessible.pdf (PDF/UA-1)", "Upload rebuilt meeting agendas & minutes directly; heading bookmarks stay intact for residents."],
            ["Page Editor / HTML Widget", "Clean HTML snippet", "Switch Editor to Code View, paste clean semantic HTML so it inherits your city's CivicPlus typography & styles."],
            ["Forms / Resident Requests", "accessible.pdf + web-form.html", "Offer a keyboard-fillable PDF/UA-1 download or build a native CivicPlus/HTML web form from web-form.html."],
          ],
        },
      },
      {
        id: "pcard-budget-math",
        heading: "Owned compliance vs. recurring portal add-on fees",
        summary:
          "When you fix a town ordinance, fee schedule, or handbook once in PDFtoUA, your cost is finished—it never generates another annual subscription invoice next fiscal year.",
        paragraphs: [
          "Small towns (<50,000 population) and special districts (water, fire, library, park districts) have until April 26, 2028 under ADA Title II (while Colorado local governments already face active HB 21-1110 enforcement), and larger CivicPlus municipalities (50,000+) face April 26, 2027. Starting with 1 free document (<=5p) and a $349 (1,500-page) or $899 (5,000-page, under $1,000 P-card limits) non-expiring pack replaces $3,000/yr + $500 setup renewals with permanent owned compliance.",
        ],
      },
    ],
    conversion: {
      eyebrow: "Built for CivicPlus towns & special districts",
      heading: "Fix Document Center PDFs under a $1,000 P-card cap.",
      headingAside: "No $3,000/yr renewal.",
      body: "Test 1 complete document free (up to 5 pages), then buy non-expiring packs from $24 (60p) up to $899 (5,000p). Custom quotes and tax-exempt invoices available on request.",
      primaryLabel: "Get started",
      secondaryHref: "/alternatives/docaccess",
      secondaryLabel: "Compare owned files vs. hosted viewers",
    },
    faqs: [
      {
        q: "Does PDFtoUA require IT access or a custom integration inside CivicPlus?",
        a: "No. You never install a script or grant admin API tokens to your CivicPlus site. Download your verified PDF/UA-1 or clean HTML snippet from PDFtoUA and upload/paste straight through the normal CivicPlus Document Center or Page Editor.",
      },
      {
        q: "Will replacing a PDF in CivicPlus Document Center break links from Google or other city pages?",
        a: "No—use CivicPlus Document Center's Modify / Replace File option on the existing document record so the public `/DocumentCenter/View/...` URL stays identical while serving the newly accessible PDF.",
      },
      {
        q: "How does PDFtoUA compare to CivicPlus's DocAccess / AudioEye PDF add-ons?",
        a: "Hosted viewer add-ons keep your original PDF unfixed behind a recurring annual JavaScript subscription. PDFtoUA permanently fixes the PDF itself (passing ISO 14289-1 with zero errors) AND gives you clean WCAG 2.1 AA HTML you own forever with zero recurring cost.",
      },
      {
        q: "Can multiple departments in our city share one PDFtoUA pack?",
        a: "Yes. Communications, City Clerk, Parks, and Planning staff can work from a shared account pack (Office 1,500p at $349 or Department 5,000p at $899 — under $1,000 P-card limits — or a custom institutional quote), and pages never expire across fiscal years.",
      },
      {
        q: "Does PDFtoUA provide W-9 forms and accept municipal Purchase Orders?",
        a: "Yes. Submit a PO or invoice request on our procurement page—we reply with an invoice payable by card or bank transfer and supply vendor registration / W-9 paperwork on request.",
      },
      {
        q: "What about CivicPlus zoning maps and 24×36 architectural blueprints?",
        a: "PDFtoUA detects and blocks oversized CAD blueprints and dense GIS maps upfront at $0. For those files, publish a plain-English written summary or contact number alongside the map in CivicPlus.",
      },
    ],
    relatedLinks: [
      { href: "/alternatives/docaccess", label: "PDFtoUA vs. DocAccess", note: "Hosted viewer lock-in vs. owned files" },
      { href: "/guides/municipal-board-agendas", label: "Council & board agendas guide", note: "Weekly packet workflow for clerks" },
      { href: "/guides/ada-title-ii-april-2027-checklist", label: "ADA Title II 2027 & 2028 checklist", note: "Deadlines & active-use triage" },
      { href: "/accessible-pdf-forms", label: "Accessible municipal forms", note: "Permit, records & intake forms" },
      { href: "/procurement", label: "Procurement, invoices & W-9", note: "Everything municipal finance asks for" },
    ],
  },

  "public-library-pdfs": {
    slug: "public-library-pdfs",
    path: "/guides/public-library-pdfs",
    category: "Local Government & CMS",
    readingTime: "5 min read",
    standards: ["ADA Title II", "WCAG 2.1 AA", "PDF/UA-1 (ISO 14289-1)"],
    title: "Accessible PDFs for Public Libraries on Tight Budgets",
    metaTitle: "Public Library PDF Accessibility Guide: ADA Title II on a Library Budget",
    metaDescription:
      "Practical ADA Title II PDF accessibility guide for public libraries and library districts. Fix patron guides, board packets, and event calendars starting at $24 for 60 pages.",
    keywords: [
      "public library pdf accessibility",
      "library ada title ii compliance",
      "accessible library flyers pdf",
      "special library district ada 2028",
      "affordable pdf remediation libraries",
    ],
    eyebrow: "Local government · Public libraries",
    h1: "Accessible guides for public libraries.",
    h1Aside: "Priced for real library budgets.",
    intro:
      "Public libraries are built around equal access for every patron, yet library directors rarely have $10,000 to spend on enterprise PDF software or $15-a-page agencies. Whether your library is a municipal department (April 26, 2027 for 50,000+ cities) or an independent special library district (April 26, 2028), PDFtoUA lets you test 1 document free (up to 5 pages) and fix patron policies, reading lists, forms, and board packets starting at $24 for 60 pages that never expire.",
    updatedAt: SEO_LAST_UPDATED,
    takeaways: [
      "Municipal libraries follow their city/county ADA Title II deadline (April 26, 2027 for 50,000+ population; April 26, 2028 under 50,000); independent special library districts have until April 26, 2028.",
      "Library card applications, meeting-room booking forms, borrowing policies, and summer reading guides are active public services and must meet WCAG 2.1 Level AA.",
      "Canva event flyers are the #1 hidden accessibility failure on library websites—publish event details as native website HTML and rebuild required handouts cleanly.",
      "A single $24 (60-page) or $89 (300-page) pack covers months of library policies, board packets, and multilingual patron guides without any monthly subscription.",
    ],
    sections: [
      {
        id: "library-priority-audit",
        heading: "What public libraries should prioritize first",
        summary:
          "Start with the everyday documents patrons rely on to get a library card, attend programs, and read board minutes—not historical local-history scans.",
        table: {
          caption: "Public library PDF priority list under ADA Title II",
          headers: ["Library document", "Priority", "Recommended approach"],
          rows: [
            ["Library card, volunteer & room-reservation forms", "Highest (Active service)", "Rebuild into WCAG 2.1 AA HTML web form + fillable PDF/UA-1"],
            ["Borrowing policies, hours, Wi-Fi & accessibility guides", "High", "Publish as native WCAG HTML page + accessible PDF download"],
            ["Board of Trustees agendas, budgets & minutes", "High (Ongoing)", "Rebuild monthly packets into zero-error PDF/UA-1 with bookmarks"],
            ["Summer reading logs, booklists & event calendars", "Medium-High", "Move event text to HTML; rebuild printable logs cleanly"],
            ["Local history digitized newspaper & photo archives", "Lower (Preexisting archive*)", "Keep labeled as Archive; remediate on demand if a patron requests access"],
          ],
        },
      },
      {
        id: "multilingual-patron-guides",
        heading: "Serving multilingual library communities cleanly",
        summary:
          "Many public libraries publish welcome guides and library-card instructions in Spanish, Arabic, Chinese, Vietnamese, Russian, or Hindi—PDFtoUA preserves UTF-8 scripts, right-to-left directionality, and proper BCP-47 language tags automatically.",
        paragraphs: [
          "Because every job delivers both a zero-error PDF/UA-1 and a mobile-friendly WCAG 2.1 AA HTML page, patrons reading on smartphones never have to zoom around tiny multi-column library brochures.",
        ],
      },
    ],
    conversion: {
      eyebrow: "Sized for public library budgets",
      heading: "Start with 60 pages for $24—never expires.",
      headingAside: "No subscription.",
      body: "Fix patron guides, Canva handouts, board packets, and library forms in minutes on your library's purchasing card or via invoice.",
      primaryLabel: "Get started",
      secondaryHref: "/pricing",
      secondaryLabel: "See all page packs",
    },
    faqs: [
      {
        q: "Is an independent public library district on the 2027 or 2028 ADA Title II deadline?",
        a: "Independent special district governments—including independent public library districts—fall under the April 26, 2028 ADA Title II compliance deadline regardless of population size. Libraries operated as departments of a city or county serving 50,000+ residents fall under April 26, 2027.",
      },
      {
        q: "Our librarians design flyers in Canva—why do they fail accessibility checks?",
        a: "Canva exports often outline text as untagged vector graphics, omit reading order, miss heading tags, and place text over low-contrast backgrounds. For public events, put all text directly in your website calendar HTML, and use PDFtoUA to rebuild printable multi-page program guides into high-contrast PDF/UA-1 + HTML.",
      },
      {
        q: "Are digitized local-history genealogy PDFs exempt under ADA Title II?",
        a: "Historical archives posted before your deadline strictly for research/reference—and not used for active library services—may qualify under the preexisting archive exception, though libraries must still provide accessible alternatives when requested by a patron.",
      },
      {
        q: "Does PDFtoUA require a library IT administrator or Windows software?",
        a: "No. Librarians can use PDFtoUA in any web browser on circulation or staff computers without installing desktop software or plugins.",
      },
      {
        q: "Can a library pay by purchase order or check/bank transfer instead of a credit card?",
        a: "Yes. Request an invoice or PO on our procurement page, or pay directly with a library purchasing card starting at $24 for 60 pages (after testing your first document up to 5 pages free).",
      },
      {
        q: "Can we test our library's main policy PDF before spending budget?",
        a: "Yes. Check common issues on your device, then fix one complete PDF of up to 5 pages free per account. The fix includes all 87 automated PDF/UA-1 checks, Review Studio and the rebuilt PDF and web page. Longer files require page credits.",
      },
    ],
    relatedLinks: [
      { href: "/guides/canva-pdf-accessibility", label: "Canva PDF accessibility guide", note: "Fixing library flyers & program brochures" },
      { href: "/guides/ada-title-ii-april-2027-checklist", label: "ADA Title II 2027 & 2028 checklist", note: "Special district & municipal timelines" },
      { href: "/accessible-pdf-forms", label: "Accessible library forms", note: "Card applications & meeting-room forms" },
      { href: "/guides/municipal-board-agendas", label: "Board agendas & minutes guide", note: "Monthly trustee packets in minutes" },
      { href: "/pricing", label: "Library-friendly page packs", note: "$24 for 60 pages, never expire" },
    ],
  },

  wordpress: {
    slug: "wordpress",
    path: "/guides/wordpress",
    category: "Local Government & CMS",
    readingTime: "6 min read",
    standards: ["WCAG 2.1 AA", "PDF/UA-1 (ISO 14289-1)", "ADA Title II & HHS 504"],
    title: "Accessible PDFs for WordPress Sites & Digital Agencies",
    metaTitle: "WordPress PDF Accessibility Guide for Site Admins & Agencies",
    metaDescription:
      "How WordPress site owners and agencies audit Media Library PDFs, replace broken files without changing URLs, and publish WCAG 2.1 AA HTML pages.",
    keywords: [
      "wordpress pdf accessibility",
      "make wordpress media library pdfs accessible",
      "wordpress ada pdf compliance",
      "replace pdf with html wordpress",
      "agency pdf remediation wordpress",
    ],
    eyebrow: "CMS guide · WordPress",
    h1: "Accessible PDFs for WordPress sites.",
    h1Aside: "Built for site admins and agencies.",
    intro:
      "WordPress powers a huge share of small-town, school, nonprofit, and healthcare clinic websites—and almost every accessibility audit flags the same blind spot: dozens of untagged PDFs buried in `/wp-content/uploads/`. Here is how WordPress teams clean up Media Library PDFs without breaking inbound links or adding bloated overlay plugins.",
    updatedAt: SEO_LAST_UPDATED,
    takeaways: [
      "WordPress accessibility plugins only scan HTML pages—they cannot remediate uploaded `.pdf` files in your Media Library.",
      "Never install a third-party accessibility overlay widget to 'fix' PDFs; replace the actual PDF file (keeping the exact URL) or convert text PDFs into native WordPress pages.",
      "Every PDFtoUA fix gives you both a zero-error PDF/UA-1 file for your Media Library and clean semantic HTML ready for a Gutenberg Custom HTML block.",
      "Agencies serving multiple clients can use the Agency / Team plan ($49/month for 200 rolling pages, $0.245/p) or buy a non-expiring Office ($349 / 1,500p, $0.23/p) or Department ($899 / 5,000p, $0.18/p) pack and bill remediation transparently.",
    ],
    sections: [
      {
        id: "audit-wp-media-library",
        heading: "Step 1: Find every active PDF in your WordPress Media Library",
        summary:
          "Filter your WordPress Media Library by Documents (or search `.pdf`), cross-reference Google Search Console or analytics for PDF clicks, and delete unlinked legacy drafts first.",
        paragraphs: [
          "Many long-running WordPress sites accumulate hundreds of unused PDFs uploaded over five to ten years. Deleting orphaned files immediately shrinks compliance surface area before you touch a single active download.",
        ],
      },
      {
        id: "replace-without-breaking-urls",
        heading: "Step 2: Replace failing PDFs cleanly without breaking WordPress URLs",
        summary:
          "Use WordPress's standard file-replacement workflow (such as Enable Media Replace) to overwrite the exact `/wp-content/uploads/YYYY/MM/file.pdf` path with your verified PDF/UA-1—preserving SEO equity and every internal link.",
        steps: [
          {
            title: "Rebuild the failing PDF in PDFtoUA",
            detail: "Upload the original Media Library PDF into /fix. Review headings, alt text, and tables in Review Studio and download accessible.pdf plus the clean HTML snippet.",
          },
          {
            title: "Overwrite the file in WordPress Media Library",
            detail: "Upload accessible.pdf using the same filename/path via Media Replace (and clear your page cache / Cloudflare cache so visitors immediately receive the accessible version).",
          },
          {
            title: "Convert high-traffic guides into native WordPress Pages",
            detail: "For policies, service guides, and menus, create a native WordPress page using PDFtoUA's clean semantic HTML snippet so the content ranks directly in Google Search and reflows effortlessly on mobile—then offer the fixed PDF as a secondary download link.",
          },
        ],
      },
      {
        id: "agency-economics",
        heading: "Profitable PDF remediation economics for WordPress agencies",
        summary:
          "Instead of turning away ADA Title II or EAA PDF remediation requests — or losing margin to $10/page subcontractors — WordPress agencies can fulfill client PDF cleanups in hours at $0.18–$0.25/page (packs or $49/mo Agency plan).",
        paragraphs: [
          "Because PDFtoUA outputs owned, script-free files with zero vendor branding and zero recurring subscription per client site, agencies keep complete control over client deliverables and maintenance retainers.",
        ],
      },
    ],
    conversion: {
      eyebrow: "Built for WordPress teams & agencies",
      heading: "Clean up client Media Libraries for $49/month.",
      headingAside: "200 rolling pages/mo · or packs from $24.",
      body: "Export rebuilt PDF/UA-1 files (passing all 87 automated checks), clean Gutenberg-ready HTML with zero CSS bloat, and script-free HTML5 web forms — test 1 client PDF (≤5p) free.",
      primaryLabel: "Try 1 client PDF free",
      secondaryHref: "/guides/web-agency-pdf-remediation",
      secondaryLabel: "See the full agency margin playbook",
    },
    faqs: [
      {
        q: "Do WordPress accessibility plugins like WP Accessibility or Equalize Digital fix PDFs?",
        a: "No. WordPress plugins can flag links pointing to PDFs and audit HTML pages inside WordPress, but they cannot rewrite the internal binary tag tree, font CMaps, or OCR layer of a PDF file. You must remediate the PDF itself or convert it to a native WordPress HTML page.",
      },
      {
        q: "Will pasting PDFtoUA's HTML snippet into Gutenberg clash with Elementor, Bricks, or our theme CSS?",
        a: "No. The paste snippet outputs pure semantic HTML tags (<h2>, <p>, <ul>, <table>, <figure>) without rigid pixel widths or inline font hacks, so it inherits your active WordPress theme typography cleanly.",
      },
      {
        q: "How do I avoid duplicate SEO content if I publish both a WordPress HTML page and a downloadable PDF?",
        a: "Make the WordPress HTML page the primary indexable page and, if appropriate, send an `X-Robots-Tag: noindex` HTTP header on the companion downloadable PDF—or link the PDF clearly as 'Download printable accessible PDF (PDF/UA-1)' so Google indexes your fast HTML page.",
      },
      {
        q: "Can a WordPress agency use one PDFtoUA credit pack across multiple client websites?",
        a: "Yes. Packs are tied to your account—not locked to a single domain—and unused pages never expire.",
      },
      {
        q: "How should WordPress sites handle embedded PDF viewers (iframe / PDF Embedder)?",
        a: "Embedded PDF iframes create keyboard traps and tiny scrollboxes on mobile devices. Either publish PDFtoUA's clean HTML directly as a native WordPress page or provide a descriptive link to the verified PDF/UA-1 file with file type and size noted.",
      },
      {
        q: "Does PDFtoUA work for WordPress healthcare clinic websites facing HHS Section 504?",
        a: "Yes. WordPress agencies can convert blank patient intake PDFs, consent packets, and care guides into mobile-friendly WCAG 2.1 AA HTML pages, script-free HTML5 web forms, and rebuilt PDF/UA-1 files — strictly for blank public templates with zero patient PHI.",
      },
    ],
    relatedLinks: [
      { href: "/guides/web-agency-pdf-remediation", label: "Web agency PDF remediation playbook", note: "Retainer margins, HTML cleanup & $49/mo plan" },
      { href: "/pdf-to-accessible-html", label: "PDF to accessible HTML", note: "See our clean semantic HTML5 output" },
      { href: "/guides/drupal", label: "Drupal agency PDF workflow", note: "Comparable CMS workflow for Drupal agencies" },
      { href: "/guides/hhs-section-504-healthcare-clinic-pdfs", label: "HHS Section 504 clinic PDFs", note: "May 2027/2028 rules for blank clinic forms" },
      { href: "/alternatives/docaccess", label: "Owned HTML vs. hosted viewers", note: "Why agencies avoid third-party PDF scripts" },
    ],
  },

  drupal: {
    slug: "drupal",
    path: "/guides/drupal",
    category: "Local Government & CMS",
    readingTime: "6 min read",
    standards: ["ADA Title II", "HHS Section 504", "WCAG 2.1 AA", "PDF/UA-1"],
    title: "Drupal PDF Accessibility Workflow for Small Agencies & Local Gov Sites",
    metaTitle: "Drupal PDF Accessibility for Agencies: Media Replace & CKEditor HTML",
    metaDescription:
      "How small Drupal web agencies and local site admins migrate client PDFs into clean CKEditor 5 nodes, swap Document Media entities cleanly, and bill on a $49/mo plan.",
    keywords: [
      "drupal pdf accessibility",
      "drupal agency pdf remediation",
      "drupal media library accessible pdf",
      "drupal ada title ii pdf",
      "convert drupal pdf to html node",
    ],
    eyebrow: "CMS guide · Drupal agencies",
    h1: "Drupal PDF accessibility for agencies & local sites.",
    h1Aside: "Clean CKEditor 5 HTML and Media Library swaps without custom modules.",
    intro:
      "Small Drupal shops and freelance site builders maintain thousands of municipal, special-district, library, college-department, and clinic websites where editors keep uploading untagged Document media files. Instead of installing brittle overlay scripts or turning away ADA Title II and HHS 504 cleanup projects, Drupal agencies can convert client PDFs into clean CKEditor 5 nodes and verified PDF/UA-1 downloads on a $49/month rolling plan.",
    updatedAt: SEO_LAST_UPDATED,
    takeaways: [
      "Export a quick Drupal View of Media entities of bundle 'Document' (`application/pdf`) sorted by analytics or usage so clients only pay to fix active public files.",
      "Migrate text-heavy policies, notices, and clinic care guides into native Drupal Basic Page / Article nodes using PDFtoUA's clean semantic HTML snippet — zero inline style bloat to strip out of your theme.",
      "When a downloadable PDF must stay (board packets, schedules, blank printable forms), replace the file inside the existing Drupal Media entity with accessible.pdf so every Entity Reference and `/sites/default/files/` URL stays unbroken.",
      "Swipe one agency card ($49/month for 200 rolling pages, $0.245/p, or non-expiring packs from $24 to $899) across unlimited client Drupal domains with zero third-party modules or per-site fees.",
    ],
    sections: [
      {
        id: "drupal-media-triage",
        heading: "Triage client Drupal Document entities in 15 minutes",
        summary:
          "Use Drupal's Media overview or Entity Usage module to separate active, linked client PDFs from unreferenced legacy uploads sitting in `sites/default/files/` before quoting a cleanup sprint.",
        bullets: [
          "Prune unreferenced files first: unpublish old event flyers and zero-reference PDFs to cut client remediation volume by 30–50% immediately.",
          "Prioritize active forms, policies, and agendas: under ADA Title II and HHS Section 504, any PDF residents or patients use to access current services is never exempt.",
          "Split deliverables cleanly: turn narrative policies into responsive Drupal HTML nodes and swap downloadable packets with rebuilt PDF/UA-1 files passing all 87 automated checks.",
        ],
      },
      {
        id: "ckeditor-and-media-replace",
        heading: "Publishing PDFtoUA files in Drupal 10 / 11 cleanly",
        summary:
          "Drupal's CKEditor 5 Source Editing view accepts PDFtoUA's semantic markup cleanly — keeping headings, `<th scope>` tables, and lists intact so content inherits your client's Twig theme automatically.",
        steps: [
          {
            title: "Rebuild the client PDF in PDFtoUA (1st doc ≤5p free)",
            detail: "Process files up to 150 pages in minutes, inspect word/number fidelity counts and cropped figure alt text in Review Studio (~2 minutes), and download the clean bundle.",
          },
          {
            title: "Swap the file inside the existing Document Media entity",
            detail: "Use the Media Entity File Replace module (or Drupal's Media edit screen) to upload accessible.pdf while preserving the Media ID and canonical URL across every node reference.",
          },
          {
            title: "Or migrate directly into a native Drupal Node",
            detail: "Open CKEditor 5 Source Editing, paste the clean semantic HTML snippet, upload any cropped figure PNGs as Drupal Image media entities with reviewed alt text, and set a 301 redirect from the retired PDF URL.",
          },
        ],
      },
    ],
    conversion: {
      eyebrow: "Built for Drupal agencies & site builders",
      heading: "Fix client Drupal PDFs on a $49/month Agency plan.",
      headingAside: "200 rolling pages/mo · test 1 file free.",
      body: "Export rebuilt PDF/UA-1 files, clean CKEditor-ready HTML, and script-free web forms across unlimited client sites — zero Drupal module lock-in.",
      primaryLabel: "Try 1 client PDF free",
      secondaryHref: "/guides/web-agency-pdf-remediation",
      secondaryLabel: "See agency retainer economics",
    },
    faqs: [
      {
        q: "Does PDFtoUA require installing a contributed Drupal module or external JavaScript?",
        a: "No. PDFtoUA outputs pure, self-contained ISO 14289-1 PDF files and clean semantic HTML5 that upload directly into Drupal's native Media Library and CKEditor 5 with zero external scripts, client-site lock-in, or security maintenance.",
      },
      {
        q: "Will CKEditor 5 strip tags from PDFtoUA's HTML snippet?",
        a: "Standard semantic tags (<h2>–<h6>, <p>, <ul>, <ol>, <table>, <thead>, <th>, <td>, <blockquote>, <a>) work cleanly inside Drupal's Basic HTML and Full HTML text formats without cluttered inline styles.",
      },
      {
        q: "Can a small Drupal agency use one subscription or pack across multiple town and clinic clients?",
        a: "Yes. Both our $49/month Agency / Team plan (200 pages/month with forever rollover, cancel anytime) and our one-time non-expiring packs ($24 to $899) are account-wide — use them across as many client Drupal sites as you maintain.",
      },
      {
        q: "Can Drupal Webform replace PDF intake forms using PDFtoUA?",
        a: "Yes. Uploading a blank intake or permit PDF to PDFtoUA extracts every prompt, field type, required flag, and option list into a clean script-free web-form.html blueprint plus a fillable PDF/UA-1 — dramatically speeding up Drupal Webform migrations.",
      },
      {
        q: "Does PDFtoUA resolve Editoria11y PDF warnings inside Drupal?",
        a: "Editoria11y flags links to PDFs inside Drupal nodes so editors check document accessibility. Replacing linked PDFs with PDFtoUA's rebuilt PDF/UA-1 or migrating them into native Drupal HTML nodes fixes the root barrier permanently.",
      },
      {
        q: "Are client Drupal documents deleted promptly after we finish a sprint?",
        a: "Yes. Pre-checks stay local in your browser; uploaded files process through Google's paid Gemini API (zero AI training) and auto-delete after 14 days — or immediately when you click 'Delete my files now' right after downloading. Public/blank client files only (no FERPA or HIPAA/PHI).",
      },
    ],
    relatedLinks: [
      { href: "/guides/web-agency-pdf-remediation", label: "Web agency PDF remediation playbook", note: "Pricing retainers & multi-client workflows" },
      { href: "/guides/wordpress", label: "WordPress PDF accessibility", note: "Workflow for mixed WP/Drupal agencies" },
      { href: "/pdf-to-accessible-html", label: "PDF to accessible HTML", note: "Inspect our clean WCAG 2.1 AA HTML5 markup" },
      { href: "/accessible-pdf-forms", label: "Accessible PDF & web forms", note: "Turn blank intake PDFs into web forms + PDF/UA-1" },
      { href: "/trust", label: "Trust, privacy & VPAT 2.5Rev", note: "14-day purge, zero AI training & subprocessors" },
    ],
  },

  "web-agency-pdf-remediation": {
    slug: "web-agency-pdf-remediation",
    path: "/guides/web-agency-pdf-remediation",
    category: "Local Government & CMS",
    readingTime: "6 min read",
    standards: ["WCAG 2.1 AA", "PDF/UA-1 (ISO 14289-1)", "ADA Title II & HHS 504"],
    title: "PDF Remediation for Small Web Agencies: Clean CMS HTML, Forms & Retainer Margins",
    metaTitle: "PDF Remediation for Small WordPress & Drupal Agencies ($49/mo)",
    metaDescription:
      "Turn client PDF backlogs on town, school, nonprofit, and clinic websites into profitable retainers with clean zero-bloat CMS HTML, web forms, and $49/mo rolling pages.",
    keywords: [
      "pdf remediation for web agencies",
      "wordpress drupal agency pdf accessibility",
      "convert client pdfs to accessible html",
      "replace client pdfs with html ada title ii",
      "white label pdf accessibility workflow",
    ],
    eyebrow: "Agency playbook · WordPress & Drupal",
    h1: "PDF accessibility for small web agencies.",
    h1Aside: "Clean CMS HTML you own, plus healthy retainer margins.",
    intro:
      "Small WordPress and Drupal agencies maintaining local-town, school, nonprofit, and healthcare clinic websites keep hitting the exact same scope creep: you deliver a spotless WCAG 2.1 AA site, and the client uploads 40 broken PDFs into the Media Library. Instead of losing hours hand-retyping PDFs or handing away margin to $10/page vendors, PDFtoUA turns client PDFs into clean CMS HTML, script-free HTML5 web forms, and rebuilt PDF/UA-1 files at $0.18–$0.245/page.",
    updatedAt: SEO_LAST_UPDATED,
    takeaways: [
      "Zero CSS cleanup headaches: PDFtoUA exports pure semantic HTML (`<h2>`, `<p>`, `<ul>`, `<th scope>`, `<figure>`) without absolute-positioned div soup or bloated inline font overrides, so it drops cleanly into client WordPress, Drupal, or CivicPlus themes.",
      "High-margin agency unit economics: run client PDFs at $0.245/page on the $49/month Agency / Team plan (200 rolling pages/mo, unused pages never expire) or $0.18–$0.23/page on one-time packs — versus $5–$15/page outsourced remediation.",
      "Zero vendor lock-in or third-party overlay scripts: every HTML page, web form, and PDF/UA-1 file belongs 100% to your client permanently with zero PDFtoUA badges or ongoing per-domain widget fees.",
      "Own the scope boundary with clients upfront: ideal for policies, agendas, syllabi, care guides, and blank intake forms; quote manual Acrobat/InDesign tagging strictly for glossy print brochures or locked statutory tax/court filings.",
    ],
    sections: [
      {
        id: "agency-retainer-economics",
        heading: "How small agencies package and price client PDF cleanups",
        summary:
          "Most small towns, clinics, and nonprofits have 50 to 400 active public PDF pages sitting on their WordPress or Drupal sites — big enough to justify a $500–$2,500 cleanup sprint or monthly care-plan add-on while costing your studio under $90 in tool credits.",
        table: {
          caption: "Illustrative agency project economics vs. manual outsourcing",
          headers: ["Client website profile", "Typical active pages", "Your PDFtoUA cost", "Manual subcontractor ($8–$15/p)"],
          rows: [
            ["Local clinic (blank intake forms + care guides)", "60 pages", "$24 Starter or ~1/3 of $49/mo Agency", "$480 – $900"],
            ["Small nonprofit or private school site", "180 pages", "$49/mo Agency (200 rolling pages)", "$1,440 – $2,700"],
            ["Small town / special district website refresh", "400 pages", "$89 Pro + $24 Starter (or 2 mo Agency)", "$3,200 – $6,000"],
            ["Agency handling 5–10 retainer clients/year", "1,500 pages", "$349 Office pack ($0.23/p) or Agency plan", "$12,000 – $22,500"],
          ],
        },
      },
      {
        id: "what-agencies-deliver-to-clients",
        heading: "What your studio hands off — and why clients love replacing PDFs",
        summary:
          "Over 91% of screen-reader users browse on smartphones, and DOJ Title II (`28 CFR § 35.202`) favors replacing broken PDFs over bolting on JavaScript overlay transcripts — giving agencies a clear, modern deliverable.",
        bullets: [
          "Clean CMS HTML paste snippet: drops directly into Gutenberg Custom HTML, Elementor/Bricks text widgets, or Drupal CKEditor 5 Source view and inherits your client's stylesheet automatically.",
          "Script-free WCAG 2.1 AA HTML5 web form (`web-form.html`): gives your developers labeled `<input>`, `<select>`, `<fieldset>`, and `required` markup ready to wire into Gravity Forms, WPForms, CF7, or Drupal Webform.",
          "Rebuilt PDF/UA-1 download (`accessible.pdf`): passes all 87 automated ISO 14289-1 checks with keyboard-fillable widgets on forms so clients can overwrite broken Media Library files and delete the inaccessible originals.",
          "2-minute client/editor sign-off in Review Studio: check cropped figure alt text, headings, and reading order side-by-side and rebuild free as many times as needed before publishing.",
        ],
      },
      {
        id: "agency-scope-guardrails",
        heading: "3 client guardrails that prevent scope creep and compliance risk",
        summary:
          "Set three plain-English boundaries in your agency proposal before touching a client's PDF folder so projects stay fast, profitable, and legally safe.",
        steps: [
          {
            title: "1. Screen out FERPA, HIPAA/PHI, and locked statutory forms first",
            detail: "Accept only public website PDFs, blank intake templates, and published care guides — never filled patient paperwork, student records, or court/IRS filings whose exact visual box geometry is legally locked.",
          },
          {
            title: "2. Disclose semantic reflow vs. glossy print layout",
            detail: "Show clients one real 5-page sample (free on your account) before quoting: policies, agendas, and guides look crisp and mobile-friendly when reflowed, whereas glossy InDesign print viewbooks should stay in InDesign or be converted strictly as companion web pages.",
          },
          {
            title: "3. Never promise '100% automated ADA compliance' in client SOWs",
            detail: "State accurately that every rebuilt PDF passes all 87 automated ISO 14289-1 checks and undergoes a human spot-check of reading order, tables, and image alt text in Review Studio before launch.",
          },
        ],
      },
    ],
    conversion: {
      eyebrow: "Built for WordPress, Drupal & freelance web studios",
      heading: "Add profitable PDF accessibility to your care plans.",
      headingAside: "$49/mo (200 rolling pages) · 1st doc free.",
      body: "Test 1 real client PDF (up to 5 pages) free — inspect clean zero-bloat CMS HTML, script-free web forms, and Review Studio before swiping an agency card.",
      primaryLabel: "Try 1 client PDF free",
      secondaryHref: "/pricing",
      secondaryLabel: "Compare Agency plan & one-time packs",
    },
    faqs: [
      {
        q: "Do unused pages on the $49/month Agency / Team plan expire if a client delays sending files?",
        a: "No. Every monthly allocation of 200 pages ($0.245/page) rolls over forever in your account — even if you have a quiet month or cancel your subscription later via the self-serve billing portal.",
      },
      {
        q: "Can our web agency use one PDFtoUA account across all our client WordPress and Drupal sites?",
        a: "Yes. Credits belong to your agency account with zero per-domain licensing, zero embedded vendor scripts, and zero PDFtoUA branding inside exported HTML or PDF/UA-1 files.",
      },
      {
        q: "Will PDFtoUA's exported HTML force ugly inline fonts or break our client's custom theme?",
        a: "No. Unlike generic PDF-to-HTML converters that emit absolute-positioned divs and inline font tags, PDFtoUA's CMS snippet outputs clean semantic elements (<h2>–<h6>, <p>, <ul>, <table>, <figure>) that inherit your client's existing CSS.",
      },
      {
        q: "How should our agency handle a client's blank patient intake PDF under HHS Section 504?",
        a: "Confirm first that the PDF is an unfilled blank template posted publicly (zero patient names or PHI). Convert it in PDFtoUA to get both a keyboard-fillable PDF/UA-1 and a clean HTML5 web-form blueprint, publish it on their site, and click 'Delete my files now' immediately after download.",
      },
      {
        q: "What if a client insists on keeping their exact glossy brochure graphic layout untouched?",
        a: "Be upfront before quoting: PDFtoUA rebuilds documents cleanly via semantic reflow rather than tagging pixel-locked print artboards in place. Either sell a companion accessible HTML web edition alongside their print PDF, or quote manual Adobe Acrobat / InDesign remediation separately.",
      },
      {
        q: "How does PDFtoUA compare to DocAccessible for small web agencies?",
        a: "Both tools reflow broken PDFs into accessible HTML and PDF/UA. DocAccessible uses per-document monthly plans with hosted HTML, whereas PDFtoUA gives agencies self-hosted zero-bloat CMS HTML snippets, script-free HTML5 web forms, side-by-side Review Studio editing, forever page rollover on the $49/mo plan, and non-expiring one-time packs.",
      },
    ],
    relatedLinks: [
      { href: "/guides/wordpress", label: "WordPress Media Library workflow", note: "Replace failing PDFs without breaking URLs" },
      { href: "/guides/drupal", label: "Drupal CKEditor & Media workflow", note: "Clean HTML nodes & Media Replace steps" },
      { href: "/alternatives/docaccessible", label: "PDFtoUA vs. DocAccessible & Acrobat", note: "Honest agency pricing & output comparison" },
      { href: "/guides/hhs-section-504-healthcare-clinic-pdfs", label: "HHS Section 504 clinic playbook", note: "Pitching blank-form cleanups to medical clients" },
      { href: "/guides/special-district-ada-title-ii-pdf-compliance", label: "Small towns & special districts", note: "Winning April 2028 local-gov web clients" },
    ],
  },

  "powerpoint-to-pdf": {
    slug: "powerpoint-to-pdf",
    path: "/guides/powerpoint-to-pdf",
    category: "Authoring Tools & Formats",
    readingTime: "6 min read",
    standards: ["PDF/UA-1 (ISO 14289-1)", "WCAG 2.1 AA"],
    title: "How to Make Exported PowerPoint PDFs Accessible (and Why Print-to-PDF Fails)",
    metaTitle: "Make PowerPoint PDFs Accessible: Fix Print-to-PDF Slide Decks",
    metaDescription:
      "Learn why 'Print to PDF' destroys screen-reader order on PowerPoint slide decks, how to export properly from Windows/Mac PowerPoint, and how to fix existing exported decks.",
    keywords: [
      "powerpoint to accessible pdf",
      "make powerpoint pdf accessible",
      "print to pdf accessibility broken",
      "accessible lecture slides pdf",
      "fix untagged powerpoint pdf",
    ],
    eyebrow: "Document guide · PowerPoint slides",
    h1: "Make exported PowerPoint PDFs accessible.",
    h1Aside: "Keep slide order, headings, and descriptions intact.",
    intro:
      "Faculty, city planners, and consultants routinely share lecture and board presentations as PDFs—and accidentally destroy accessibility by choosing 'Print → Save as PDF'. Printing to PDF strips every slide title, reading order, list tag, hyperlink, and alt-text description into flat visual shapes. Here is how to export cleanly when you have the `.pptx` source—and how to rescue decks when you only have the exported PDF.",
    updatedAt: SEO_LAST_UPDATED,
    takeaways: [
      "Never use 'Print to PDF' (Windows or macOS) for slides: it strips 100% of structure tags, alt text, and reading order.",
      "If you still have the `.pptx` file, use built-in Slide Layouts, check Reading Order Pane, add alt text to every figure, and export via Save As → PDF with 'Document structure tags for accessibility' checked (on macOS, choose 'Best for electronic distribution and accessibility').",
      "When you only have the exported PDF (or a multi-slide handout PDF printed 2–6 slides per page), PDFtoUA rebuilds clean slide headings, bullet lists, tables, and cropped diagram alt text into a verified PDF/UA-1 and web page.",
    ],
    sections: [
      {
        id: "export-right-from-powerpoint",
        heading: "How to export an accessible PDF directly from PowerPoint (when you have the .pptx)",
        summary:
          "Fixing accessibility inside the source PowerPoint file is always fastest when you own the editable `.pptx`—follow these five checks before exporting.",
        steps: [
          {
            title: "Give every slide a unique Slide Title",
            detail: "Screen-reader users navigate slide decks by Slide Title just like headings. Avoid blank text boxes styled to look like titles—use the built-in Title placeholder.",
          },
          {
            title: "Check the Reading Order Pane (not just visual position)",
            detail: "Open Review → Check Accessibility → Reading Order Pane (Windows) or Selection Pane (macOS). Note that the Selection Pane reads bottom-to-top while the Reading Order Pane reads top-to-bottom.",
          },
          {
            title: "Add alt text to informative visuals & mark decorative shapes",
            detail: "Right-click every chart, photo, or diagram → Edit Alt Text. Check 'Mark as decorative' on background bars, swooshes, and accent icons.",
          },
          {
            title: "Export properly—never Print to PDF",
            detail: "On Windows: File → Save As → PDF → Options → check 'Document structure tags for accessibility' and 'Document properties'. On macOS: File → Save As → PDF → select 'Best for electronic distribution and accessibility'.",
          },
        ],
      },
      {
        id: "rescue-exported-slide-pdfs",
        heading: "How to fix a PowerPoint PDF when the original .pptx is missing or still fails",
        summary:
          "Guest speaker decks, historical training handouts, and multi-slide-per-page lecture PDFs rarely come with an editable `.pptx`—and even native PowerPoint exports often fail strict ISO 14289-1 checks on grouped SmartArt, vector borders, and embedded charts.",
        table: {
          caption: "Common exported PowerPoint PDF failures vs. PDFtoUA remediation",
          headers: ["Exported slide PDF failure", "What breaks for screen readers", "How PDFtoUA fixes it"],
          rows: [
            ["Printed via Print-to-PDF", "Completely untagged; zero slide titles or lists", "Reconstructs slide headings, nested bullet lists & logical flow"],
            ["SmartArt / grouped vector diagrams", "Read as 40 scrambled shapes or skipped completely", "Crops meaningful diagrams cleanly with editable alt text in Review Studio"],
            ["Repeated slide footer & slide numbers", "Announces 'Acme Corp Confidential 14' on every slide", "Strips or artifacts repeated slide headers/footers cleanly"],
            ["Low-contrast pastel text over photos", "Fails WCAG 1.4.3 (4.5:1) for low-vision students", "Rebuilds into clean, high-contrast >= 17.7:1 accessible text & HTML"],
            ["Missing PDF/UA-1 metadata & heading skips", "Fails PAC 2026 and Canvas Ally", "Passes all 87 automated ISO 14289-1 checks before download"],
          ],
        },
      },
    ],
    conversion: {
      eyebrow: "Rescue exported lecture & board decks",
      heading: "Fix untagged slide PDFs in about a minute.",
      headingAside: "1st doc free (≤5p) · packs from $24.",
      body: "Upload any Print-to-PDF deck or guest presentation and get a verified PDF/UA-1 plus a clean web page and Canvas copy.",
      primaryLabel: "Get started",
      secondaryHref: "/canvas-ally-pdf-fixer",
      secondaryLabel: "Fix course decks in Canvas",
    },
    faqs: [
      {
        q: "Why does 'Print to PDF' in PowerPoint fail accessibility checks even when PowerPoint's own Accessibility Checker passed?",
        a: "Virtual PDF printers flatten every slide into raw print graphics—discarding the entire tag tree, slide titles, reading order, hyperlinks, and alt text that you carefully added inside PowerPoint. Always use Save As / Export to PDF instead.",
      },
      {
        q: "Why does PowerPoint on macOS sometimes export untagged PDFs?",
        a: "On macOS, choosing File → Print → Save as PDF (or 'Best for printing' in Save As) generates an untagged print PDF. You must select 'Best for electronic distribution and accessibility' in the Save As dialog, which uses Microsoft's cloud accessibility converter.",
      },
      {
        q: "Can PDFtoUA fix a PDF that has 2, 4, or 6 PowerPoint slides printed per page?",
        a: "Yes. Multi-slide handout PDFs are extracted in logical reading order into clean headings, lists, and cropped visuals—though if you have the full-slide PDF, uploading full slides yields sharper diagram crops.",
      },
      {
        q: "Does PDFtoUA preserve exact slide background graphics and animations?",
        a: "No—PDFs do not carry PowerPoint animations, and PDFtoUA rebuilds slide content into a clean, high-contrast reflowable PDF/UA-1 and WCAG 2.1 AA HTML reading document so low-vision and screen-reader users get maximum legibility.",
      },
      {
        q: "Should faculty upload accessible .pptx files or accessible PDFs into Canvas?",
        a: "If your `.pptx` passes PowerPoint's Accessibility Checker cleanly, uploading the native `.pptx` or properly exported PDF works well. When you only have a broken/legacy PDF or want a consistent zero-error PDF/UA-1 + Canvas Page, rebuild the PDF in PDFtoUA.",
      },
      {
        q: "How are charts copied from Excel into PowerPoint slides handled?",
        a: "Embedded charts are cropped sharply from the slide and queued in Review Studio's Images tab with an AI-drafted summary so you can confirm exact data takeaways in seconds.",
      },
    ],
    relatedLinks: [
      { href: "/canvas-ally-pdf-fixer", label: "Canvas Ally PDF Fixer", note: "Turn red lecture deck dials green" },
      { href: "/guides/canva-pdf-accessibility", label: "Canva PDF accessibility guide", note: "Fixing Canva presentations & flyers" },
      { href: "/pdf-accessibility-errors/tagged-pdf-failed", label: "Fix 'Tagged PDF — Failed'", note: "What Print-to-PDF breaks inside the file" },
      { href: "/pdf-accessibility-errors/path-or-text-object-not-tagged", label: "Fix untagged path objects", note: "Why PowerPoint borders & SmartArt fail PAC" },
      { href: "/pdf-to-accessible-html", label: "PDF to accessible HTML", note: "Turn slide decks into readable web notes" },
    ],
  },

  "canva-pdf-accessibility": {
    slug: "canva-pdf-accessibility",
    path: "/guides/canva-pdf-accessibility",
    category: "Authoring Tools & Formats",
    readingTime: "6 min read",
    standards: ["WCAG 2.1 AA", "PDF/UA-1 (ISO 14289-1)", "ADA Title II & EAA"],
    title: "How to Make a Canva PDF Accessible (Honest Limits & Real Fixes)",
    metaTitle: "How to Make a Canva PDF Accessible (2026): Fixes & Honest Limits",
    metaDescription:
      "Why Canva PDF exports fail ADA Title II, Canvas Ally, and PAC 2026—what you can fix inside Canva, and how to turn Canva brochures and handouts into WCAG HTML and PDF/UA-1.",
    keywords: [
      "canva pdf accessibility",
      "how to make a canva pdf accessible",
      "canva ada compliant pdf",
      "canva pdf screen reader",
      "fix untagged canva pdf",
    ],
    eyebrow: "Document guide · Canva PDFs",
    h1: "How to make a Canva PDF accessible.",
    h1Aside: "What Canva can't export—and how to fix it.",
    intro:
      "Canva makes designing flyers, syllabi, newsletters, and program brochures effortless—but Canva's PDF exports are notoriously inaccessible. Even when you avoid 'Flatten PDF', Canva routinely exports untagged or vector-outlined text, scrambled reading order, missing heading levels, decorative vector shapes left untagged, and low-contrast overlays. Here is what you can fix upstream in Canva and how to convert Canva PDFs into real accessible files.",
    updatedAt: SEO_LAST_UPDATED,
    takeaways: [
      "Canva's 'PDF Print' and 'Flatten PDF' exports turn text into vector outlines or flat images—completely invisible to screen readers.",
      "Even 'PDF Standard' exports from Canva lack strict ISO 14289-1 structure: no PDF/UA identifier, frequent reading-order jumps across text boxes, untagged decorative paths, and missing table headers.",
      "Honest trade-off: PDFtoUA extracts all text, headings, lists, and visuals from Canva PDFs into a clean, high-contrast reflowable PDF/UA-1 and WCAG 2.1 AA HTML page—it does NOT keep decorative poster backgrounds intact.",
      "For single-page event flyers, the best ADA Title II practice is publishing all event details directly as native HTML text on your webpage rather than uploading a flyer PDF at all.",
    ],
    sections: [
      {
        id: "why-canva-pdfs-fail",
        heading: "5 reasons Canva PDFs fail PAC 2026, Adobe Acrobat, and Canvas Ally",
        summary:
          "Canva is a visual canvas tool, not a structured document compiler—its PDF engine prioritizes pixel appearance over logical screen-reader structure.",
        bullets: [
          "Outlined vector text & flattened exports: Selecting 'PDF Print' or 'Flatten PDF' converts characters into raw vector curves or raster images with zero selectable Unicode text.",
          "Scrambled reading order: Visual text boxes dragged onto a Canva artboard often serialize in the order they were created rather than top-to-bottom reading order.",
          "Untagged decorative artwork: Every Canva swoosh, dot pattern, background shape, and icon exports as an untagged PDF path object that throws hundreds of ISO 14289-1 errors.",
          "Missing document metadata & headings: No structured H1–H6 hierarchy, no proper <Table> header scope, and missing catalog language or PDF/UA identifier.",
          "Contrast failures: White or pastel text placed over photos and gradients routinely falls below WCAG 1.4.3's 4.5:1 contrast minimum.",
        ],
      },
      {
        id: "best-practices-inside-canva",
        heading: "What to do inside Canva before exporting",
        summary:
          "If your team designs in Canva, follow these four habits first to reduce accessibility failures before remediation.",
        steps: [
          {
            title: "Use Canva's Design Accessibility checker",
            detail: "Open File → Accessibility → Check design accessibility inside Canva to catch obvious color contrast and tiny font size (<12pt) issues early.",
          },
          {
            title: "Add Alt Text to informative graphics in Canva",
            detail: "Right-click meaningful photos and charts → Alternative text—note that Canva's alt-text export support into strict PDF/UA-1 remains limited, so always verify after export.",
          },
          {
            title: "Export as 'PDF Standard'—never 'Flatten PDF'",
            detail: "Keep 'Flatten PDF' unchecked so real text stays selectable wherever possible.",
          },
          {
            title: "Publish a clean accessible alternative",
            detail: "For multi-page Canva newsletters, guides, and syllabi, run the exported PDF through PDFtoUA to produce both a clean high-contrast PDF/UA-1 and a mobile-ready WCAG 2.1 AA HTML web page.",
          },
        ],
      },
      {
        id: "honest-reflow-disclosure",
        heading: "Honest expectation check: graphic poster layout vs. clean accessible reflow",
        summary:
          "PDFtoUA detects Canva vector-outlined flyers upfront and warns you before payment that decorative poster backgrounds will be replaced with a clean, high-contrast reading layout.",
        callout: {
          tone: "warn",
          title: "Keep print posters for print; publish clean HTML + PDF/UA-1 online",
          body: "If your organization insists that a glossy visual Canva poster stay pixel-identical online, you must tag it manually in Adobe Acrobat Pro or InDesign/CommonLook. For websites and courses, publishing PDFtoUA's clean WCAG 2.1 AA HTML page alongside the high-contrast reflowed PDF/UA-1 is faster, cheaper ($0.18–$0.40/page with packs, first file ≤5p free), and far easier to read on phones.",
        },
      },
    ],
    conversion: {
      eyebrow: "Turn Canva PDFs into accessible pages",
      heading: "Fix Canva newsletters, syllabi, and guides in minutes.",
      headingAside: "1st doc free (≤5p) · packs from $24.",
      body: "Extract outlined Canva text into a verified PDF/UA-1 and responsive WCAG 2.1 AA web page—with upfront preview and honest scope boundaries.",
      primaryLabel: "Get started",
      secondaryHref: "/pdf-to-accessible-html",
      secondaryLabel: "See our HTML web page output",
    },
    faqs: [
      {
        q: "Can Canva export a truly PDF/UA-1 (ISO 14289-1) compliant PDF natively?",
        a: "No. While Canva has added basic alt-text and contrast checking tools, Canva PDF exports still lack full ISO 14289-1 compliance—commonly failing PAC 2026 on PDF/UA metadata, untagged decorative vector paths, skipped headings, table headers, and reading order.",
      },
      {
        q: "Can PDFtoUA read text from a Canva PDF where the text was outlined or flattened into an image?",
        a: "Yes. PDFtoUA detects outlined vector artwork and flattened pages automatically, extracts every heading, paragraph, date, URL, and table via Vision OCR, and rebuilds clean high-contrast Unicode text—then lets you review side by side in Review Studio.",
      },
      {
        q: "Will PDFtoUA keep my Canva background gradients, fonts, and decorative stickers?",
        a: "No—and we disclose that upfront before you pay. Decorative poster backgrounds and low-contrast overlays are replaced with a clean, high-contrast (>= 17.7:1) accessible layout while informative images are cropped cleanly with editable alt text.",
      },
      {
        q: "What is the best way for a city, school, or library to share a Canva event flyer online?",
        a: "Put the event title, date, time, location, registration link, and description directly as native HTML text on your webpage or social post—do not hide key event details inside a flyer PDF. If you must post a multi-page Canva program booklet, convert it to WCAG 2.1 AA HTML + PDF/UA-1.",
      },
      {
        q: "Should I switch from Canva to Microsoft Word or Adobe InDesign for long accessible reports?",
        a: "Yes, whenever possible. For long public reports, handbooks, and syllabi, authoring in Microsoft Word (with built-in Heading styles and Table Headers) or InDesign yields much cleaner source structure than Canva. Use PDFtoUA to remediate Canva files you already have.",
      },
      {
        q: "How much does it cost to fix a 5-page or 6-page Canva newsletter or guide?",
        a: "A Canva handout up to 5 pages is free as your first document conversion (once signed in). For 6+ pages or multiple newsletters, our $24 Starter pack includes 60 non-expiring pages ($0.40/page) — with both the rebuilt PDF/UA-1 and WCAG 2.1 AA web page included.",
      },
    ],
    relatedLinks: [
      { href: "/pdf-to-accessible-html", label: "PDF to accessible HTML", note: "Turn Canva handouts into mobile web pages" },
      { href: "/guides/public-library-pdfs", label: "Public library PDF guide", note: "Library flyers & program calendars" },
      { href: "/guides/powerpoint-to-pdf", label: "PowerPoint to accessible PDF", note: "Fixing exported presentations" },
      { href: "/pdf-accessibility-errors/path-or-text-object-not-tagged", label: "Fix 'Path object not tagged'", note: "Why Canva shapes trigger hundreds of PAC errors" },
      { href: "/alternatives/grackledocs", label: "PDFtoUA vs. GrackleDocs", note: "Fixing files outside Google Workspace" },
    ],
  },
};
