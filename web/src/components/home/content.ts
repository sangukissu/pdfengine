/*
 * Every word, number and link on the home page. Prices come from data/plans.ts, so they never drift from checkout.
 * The water notice shown throughout is a made-up sample; the before-and-after files are real (data/examples.json), and
 * the comparison's prices come from data/seo/alternatives.ts.
 */
import { GET_STARTED_HREF, SITE_NAME, SUPPORT_EMAIL } from "@/data/site";

export type Link = { label: string; href: string };
export type MenuItem = { title: string; text: string; href: string };
/** A menu's card: "sample" shows two sheets on a patch of the courtyard wall, "stat" one big number. */
export type MenuCard = { kind: "sample" | "stat"; title: string; text: string; cta: string; href: string };
export type Menu = { id: string; label: string; items: MenuItem[]; card?: MenuCard };
export type Faq = { q: string; lead: string; a: string };

const FAQS = [
  {
    q: "What do I get back?",
    lead: "A fixed PDF and a web page, plus more for forms and courses.",
    a: "The PDF/UA-1 file passes all 87 automated checks, and the web page reads well on a phone and meets WCAG 2.1 AA. Course files also get a snippet you paste into Canvas, and form PDFs get a web form people can fill in anywhere.",
  },
  {
    q: "Is that enough for ADA Title II?",
    lead: "It passes every check a machine can run. You check the rest in a couple of minutes.",
    a: "PDF/UA has 87 automated checks and 47 that need a person, such as whether an image description is right. Every file passes the 87, then opens next to your original so you can check reading order, tables and image descriptions before you publish. Be wary of any tool that promises 100% automated compliance.",
  },
  {
    q: "Can I try it on my own PDF first?",
    lead: "Yes. One document, up to 5 pages, free.",
    a: "Create an account, no card needed, and you get every file a paid document gets.",
  },
  {
    q: "Does it work on scanned PDFs?",
    lead: "Yes, scans come back as real, searchable text.",
    a: "Headings and tables are rebuilt, stamps and letterheads are left out, and you see the text next to the scan so you can check names and numbers.",
  },
  {
    q: "Will my PDF look exactly the same?",
    lead: "No. It's rebuilt to read well, not to look identical.",
    a: "Text, headings and tables come back clean and high-contrast, but a brochure's exact design changes. Don't use it for court or tax forms, signed contracts or print pieces whose layout must stay. The Examples page shows real before and after files.",
  },
  {
    q: "What if a PDF can't be fixed, or already passes?",
    lead: "You don't pay for it.",
    a: "Password-locked files, dynamic XFA forms, portfolios and drawings are flagged when you add them, before you spend a page. If a file already passes, or can't pass the automated checks, its pages come back to you.",
  },
  {
    q: "Do I need a contract or a sales call?",
    lead: "No. Buy pages by card, or ask for an invoice.",
    a: "Packs are one-time, from $24 for 60 pages to $899 for 5,000. They never expire and stay under $1,000 P-card limits. Agencies can pay $49 a month for 200 pages that roll over.",
  },
  {
    q: "What happens to my files?",
    lead: "Public and teaching documents only, deleted after 14 days.",
    a: "The first check runs in your browser, and nothing uploads until you start. Uploads are encrypted, read through Google's paid Gemini API, which doesn't train on them, and deleted after 14 days, or right away with Delete my files now. Never upload student records or patient data.",
  },
  {
    q: "Can I edit the result?",
    lead: "Yes, as often as you need, at no extra cost.",
    a: "Change text, headings, table headers, image descriptions or reading order, then rebuild the PDF, web page and Canvas files.",
  },
];

const STUDY = "/research/2026-public-pdf-accessibility-study";

export const site = {
  brand: SITE_NAME,

  links: {
    /** Every "Fix a PDF" button. /fix asks a signed-out visitor to sign in first and brings them back. */
    upload: GET_STARTED_HREF,
    signin: "/sign-in",
    examples: "/examples",
    study: STUDY,
  },

  nav: {
    menus: [
      {
        id: "product",
        label: "Product",
        items: [
          { title: "PDF/UA-1 files", text: "Rebuilt to pass all 87 automated checks", href: "/#product" },
          { title: "Web pages", text: "WCAG 2.1 AA pages that fit a phone", href: "/#product" },
          { title: "Review Studio", text: "Check your file beside the original", href: "/#product" },
          { title: "Before and after", text: "Real public PDFs, rebuilt", href: "/#examples" },
          { title: "Canvas & CMS snippets", text: "Paste into Canvas, WordPress or Drupal", href: "/canvas-ally-pdf-fixer" },
          { title: "Web forms", text: "Blank PDF forms people can fill in anywhere", href: "/accessible-pdf-forms" },
        ],
        card: { kind: "sample", title: "Before and after", text: "Real public PDFs, with the files PDFtoUA made from them", cta: "Open the examples", href: "/examples" },
      },
      {
        id: "who",
        label: "Who it’s for",
        items: [
          { title: "Web agencies", text: "Client PDFs on town, school and clinic sites", href: "/guides/web-agency-pdf-remediation" },
          { title: "Towns and districts", text: "Agendas, minutes, notices and fee schedules", href: "/guides/special-district-ada-title-ii-pdf-compliance" },
          { title: "College instructors", text: "Syllabi and scanned readings for Canvas", href: "/guides/scanned-course-syllabi" },
          { title: "Clinics", text: "Care guides and blank intake forms", href: "/guides/hhs-section-504-healthcare-clinic-pdfs" },
        ],
        card: { kind: "stat", title: "$0.18", text: "a page at 5,000 pages. No contract, no sales call.", cta: "See pricing", href: "/#pricing" },
      },
      {
        id: "res",
        label: "Resources",
        items: [
          { title: "Guides", text: "ADA Title II, Section 504, Canvas and more", href: "/guides" },
          { title: "PDF error fixes", text: "What PDF/UA and PAC errors mean", href: "/pdf-accessibility-errors" },
          { title: "Compare tools", text: "Against Acrobat, DocAccess and others", href: "/alternatives" },
          { title: "Cost calculator", text: "Price your backlog against the deadline", href: "/pdf-remediation-cost-calculator" },
          { title: "Trust and privacy", text: "No AI training, files deleted in 14 days", href: "/trust" },
          { title: "VPAT", text: "Our own accessibility report", href: "/vpat" },
        ],
      },
    ] as Menu[],
    links: [{ label: "Pricing", href: "/#pricing" }] as Link[],
    signin: "Sign in",
    upload: "Fix a PDF",
    menu: "Menu",
    close: "Close",
    /** The island while the page is read aloud. */
    stop: "Stop",
  },

  hero: {
    title: "Make your PDFs accessible.",
    /** Words in `keep` never break across lines. */
    lead: "Upload a PDF, get back a PDF/UA-1 file and a clean web page. Every file passes all 87 automated checks, and you review it side by side before you publish.",
    keep: ["PDF/UA-1"],
    cta: "Fix a PDF",
    more: { label: "See before and after", href: "/examples" },
    free: "Your first document, up to 5 pages, is free.",
    proof: {
      lead: "Made for the people who post PDFs",
      names: ["Web agencies", "Towns and special districts", "College instructors", "Clinics"],
    },
  },

  /** The one document shown everywhere: in the hero's review window, the two outputs, the reading order and the alt text. */
  report: {
    file: "Water rate notice 2027.pdf",
    pages: 6,
    page: 2,
    org: "Town of Alder Creek",
    crumb: "Utilities",
    url: "aldercreekco.gov/water-rates",
    title: "Water rates for 2027",
    section: "Where your water bill goes",
    body: "The average home pays $58.40 a month for water. Most of it pays for pipes, mains and treating the water you drink.",
    chartTitle: "Share of the average bill",
    chart: [
      ["Pipes and mains", 38],
      ["Treatment", 24],
      ["Wastewater", 16],
      ["Meters and billing", 9],
      ["Reserves", 7],
      ["Everything else", 6],
    ] as [string, number][],
    table: [
      ["Monthly charge", "2026", "2027"],
      ["Base charge", "$18.50", "$19.75"],
      ["Per 1,000 gallons", "$5.10", "$5.45"],
      ["Average home", "$55.30", "$58.40"],
    ],
    next: "Public hearing",
    nextBody: "Comment at the Town Council meeting on January 12, 2027, at 7 pm in Town Hall.",
    /** The running footer on every printed page. PDFtoUA leaves it out, so screen readers never read it. */
    footer: "Water rate notice 2027 · aldercreekco.gov",
    passed: "87 of 87 checks passed",
    download: "Copy HTML",
    publish: "Download",
  },

  /**
   * 1. How it works: four steps beside one Review Studio window, which shows each step's real screen as you reach it
   * (Tour.tsx). The window mirrors the app's own: the Fix / Check / Download steps, the Text, Images, Details and Read
   * aloud tabs, the downloads.
   */
  tour: {
    chip: "How it works",
    title: "One upload. Every file you need.",
    lead: "PDFtoUA doesn’t patch the old file. It builds a new one, puts it beside the original for you to check, and only lets you download it once it passes.",
    steps: [
      { name: "Rebuild", text: "Add a PDF. PDFtoUA builds a new file with every heading, list, table and image marked, in the order it should be read. Scans come back as real text." },
      { name: "Review", text: "See the new file beside the original. Fix a heading, edit a chart’s description, or hear the page read aloud." },
      { name: "Check", text: "All 87 automated PDF/UA-1 checks run on the new file. The download stays locked until every one passes." },
      { name: "Download", text: "Get the PDF/UA-1 file and a web page that reads on a phone. Course files get a Canvas snippet, form PDFs a web form." },
    ],
    win: {
      steps: ["Fix", "Check", "Download"],
      tabs: ["Text", "Images", "Details", "Read aloud"],
      download: "Download",
      order: [
        ["Heading 1", "Water rates for 2027"],
        ["Heading 2", "Where your water bill goes"],
        ["Paragraph", "The average home pays $58.40 a month…"],
        ["Chart", "Share of the average bill"],
        ["Table", "Monthly charge, 2026 and 2027"],
        ["Heading 2", "Public hearing"],
      ] as [string, string][],
      left: ["Page footer", "Left out, not read"],
      alt: {
        title: "Chart on page 2",
        label: "Description",
        text: "Bar chart of the average water bill in 2027: pipes and mains 38%, treatment 24%, wastewater 16%, meters and billing 9%, reserves 7%, everything else 6%.",
        max: 250,
        edit: "Edit",
        hear: "Hear it",
      },
      checks: {
        n: 87,
        label: "automated PDF/UA-1 checks passed",
        groups: ["Title and language", "Headings", "Reading order", "Tables", "Images and charts", "Fonts and text"],
        unlocked: "Download unlocked",
      },
      files: [
        { name: "accessible.pdf", text: "PDF/UA-1, tagged" },
        { name: "accessible.html", text: "WCAG 2.1 AA web page" },
        { name: "canvas-snippet.html", text: "For Canvas or a CMS" },
        { name: "web-form.html", text: "For form PDFs" },
      ],
    },
  },
  /** The two versions read aloud in the browser's own voice: what a screen reader says, piece by piece, and the parts of the page each piece belongs to. */
  listen: {
    original: { button: "Hear the original", label: "The original PDF" },
    level: { button: "Hear PDFtoUA’s version", label: "PDFtoUA’s version" },
    stop: "Stop",
    silent: "Your browser can’t speak, so the words appear in the bar at the top instead.",
    pieces: {
      original: [
        { say: "Town of Alder Creek. 2. Water rates for 2027 Where your water bill goes", el: ["mast", "title", "section"] },
        { say: "The average home pays dollar 58.40 a month for water. Most of it pays for pipes, mains and", el: ["body"] },
        { say: "Water rate notice 2027, aldercreekco dot gov, 2", el: ["foot"] },
        { say: "Pipes and mains Treatment Wastewater Meters and billing Reserves Everything else 38 24 16 9 7 6", el: ["chart"] },
        { say: "Monthly charge 2026 2027 Base charge dollar 18.50 dollar 19.75 Per 1,000 gallons", el: ["table"] },
        { say: "treating the water you drink.", el: ["body"] },
        { say: "Image. Image.", el: ["chart"] },
        { say: "Public hearing Comment at the Town Council meeting on January 12, 2027, at 7 pm in Town Hall.", el: ["next", "nextbody"] },
      ],
      level: [
        { say: "Water rates for 2027. Heading level 1.", el: ["title"] },
        { say: "Where your water bill goes. Heading level 2.", el: ["section"] },
        { say: "The average home pays 58 dollars 40 a month for water. Most of it pays for pipes, mains and treating the water you drink.", el: ["body"] },
        { say: "Figure. Share of the average bill. Pipes and mains 38 percent, treatment 24 percent, wastewater 16 percent, meters and billing 9 percent, reserves 7 percent, everything else 6 percent.", el: ["chart"] },
        { say: "Table, 4 rows, 3 columns. Base charge: 18 dollars 50 in 2026, 19 dollars 75 in 2027.", el: ["table"] },
        { say: "Public hearing. Heading level 2. Comment at the Town Council meeting on January 12, 2027, at 7 pm in Town Hall.", el: ["next", "nextbody"] },
      ],
    },
  },
  /** 3. Real public PDFs as posted, and what PDFtoUA made of them (data/examples.json): one ledger line each. */
  proof: {
    chip: "Before and after",
    title: "Real public PDFs, rebuilt.",
    lead: "Files from a federal court, the IRS, a university and NASA, run through PDFtoUA as they were posted.",
    cta: { label: "See every example", href: "/examples" },
    files: [
      { slug: "subpoena-form", name: "Subpoena to appear and testify" },
      { slug: "spanish-tax-rights", name: "Derechos del Contribuyente" },
      { slug: "university-syllabus", name: "Integrated Principles of Biology II" },
      { slug: "nasa-scan", name: "NASTRAN, a typed report from 1976" },
    ],
    original: "As posted",
    rebuilt: "PDFtoUA",
    failed: "failed checks",
    passed: "Checks passed after",
    words: "Words matched",
    scan: "Scanned page, read as text",
    pages: (n: number) => `${n} ${n === 1 ? "page" : "pages"}`,
    outputs: ["PDF/UA-1", "Web page"],
    form: "Web form",
  },
  /**
   * 4. One 20-page document, fixed three ways, on a clock (Compare.tsx). Every figure is from each option's public
   * pricing (data/seo/alternatives.ts) or PDFtoUA's own docs; PDFtoUA's processing time isn't claimed, only review.
   */
  compare: {
    chip: "Why switch",
    title: "Stop fixing PDFs by hand.",
    lead: "One 20-page syllabus, fixed three ways. Times and prices from each option’s public pricing.",
    clock: "Time passed",
    lanes: [
      { name: "PDFtoUA", price: "$3.60–$8 for 20 pages", what: "of your time, reviewing", lo: 2, hi: 2, done: "About 2 minutes" },
      { name: "Acrobat Pro, by hand", price: "~$20 a month a seat, plus staff time", what: "of staff time, tagging page by page", lo: 300, hi: 900, done: "5–15 hours" },
      { name: "Remediation vendor", price: "$60–$500+ for 20 pages", what: "of waiting for the file", lo: 4320, hi: 20160, done: "3–10 business days" },
    ],
    /** Minutes, on a log scale from one minute to two weeks. */
    ticks: [
      [1, "1 min"],
      [10, "10 min"],
      [60, "1 hour"],
      [480, "8 hours"],
      [1440, "1 day"],
      [20160, "2 weeks"],
    ] as [number, string][],
  },
  pricing: {
    chip: "Pricing",
    title: "Pay by the page.",
    lead: "One page is one credit, for digital text, scans, tables and forms alike. Packs never expire and stay under $1,000 P-card limits.",
    free: "Your first document, up to 5 pages, is free.",
    custom: { text: "More than 5,000 pages?", label: "Ask for an invoice", href: "/procurement" },
  },

  faq: {
    chip: "Questions",
    title: "Before you fix a PDF.",
    items: FAQS as Faq[],
  },

  end: {
    title: "Make the next PDF you post accessible.",
    lead: "Add a PDF, check it beside the original, and download a PDF/UA-1 file and a web page.",
    /** The last call as a screen reader reads it (End.tsx): what each part is, and what is said. */
    read: {
      title: "This page, read aloud",
      hear: "Hear it",
      label: "This page",
      lines: [
        { kind: "Heading", say: "Heading level 2. Make the next PDF you post accessible.", target: "h2" },
        { kind: "Text", say: "Add a PDF, check it beside the original, and download a PDF/UA-1 file and a web page.", target: ".end-lead" },
        { kind: "Link", say: "Link. Fix a PDF.", target: ".cta-go" },
      ],
    },
  },

  footer: {
    columns: [
      { title: "Product", links: [{ label: "Before and after files", href: "/examples" }, { label: "Pages and pricing", href: "/pricing" }, { label: "PDF to accessible HTML", href: "/pdf-to-accessible-html" }, { label: "Canvas Ally fixer", href: "/canvas-ally-pdf-fixer" }, { label: "Accessible PDF forms", href: "/accessible-pdf-forms" }, { label: "Free PDF/UA checker", href: "/free-pdf-accessibility-checker" }] },
      { title: "Who it’s for", links: [{ label: "Web agencies", href: "/guides/web-agency-pdf-remediation" }, { label: "Towns and special districts", href: "/guides/special-district-ada-title-ii-pdf-compliance" }, { label: "Scanned syllabi to Canvas", href: "/guides/scanned-course-syllabi" }, { label: "Clinic PDFs and Section 504", href: "/guides/hhs-section-504-healthcare-clinic-pdfs" }, { label: "ADA Title II checklist", href: "/guides/ada-title-ii-april-2027-checklist" }] },
      { title: "Resources", links: [{ label: "All guides", href: "/guides" }, { label: "PDF error fixes", href: "/pdf-accessibility-errors" }, { label: "Compare tools", href: "/alternatives" }, { label: "2026 public PDF study", href: STUDY }, { label: "Cost calculator", href: "/pdf-remediation-cost-calculator" }] },
      { title: "Company", links: [{ label: "Trust and privacy", href: "/trust" }, { label: "VPAT 2.5Rev", href: "/vpat" }, { label: "Procurement and invoices", href: "/procurement" }, { label: "Terms", href: "/terms" }, { label: "Privacy", href: "/privacy" }, { label: SUPPORT_EMAIL, href: `mailto:${SUPPORT_EMAIL}` }] },
    ] as { title: string; links: Link[] }[],
    line: "PDF/UA-1 files and WCAG 2.1 AA web pages from the PDFs you already have.",
    artifact: "Artifact",
    run: "A page footer like this one is left out of the reading order.",
    legal: `© 2026 ${SITE_NAME}`,
  },
};
