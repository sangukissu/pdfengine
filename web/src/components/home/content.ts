/*
 * Every word, number and link on the home page. Prices come from data/plans.ts, so they never drift from checkout.
 * The water notice shown throughout is a made-up sample; the before-and-after files are real (data/examples.json), and
 * the comparison's prices come from data/seo/alternatives.ts.
 */
import { GET_STARTED_HREF, SITE_NAME, SUPPORT_EMAIL } from "@/data/site";

export type Link = { label: string; href: string };
export type MenuItem = { title: string; text: string; href: string };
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
    lead: "Automated checks are only part of the review.",
    a: "PDF/UA has 87 automated checks and 47 that need a person, such as whether an image description is right. Review the rebuilt file beside your original. Check reading order, tables and image descriptions before you publish. Be wary of any tool that promises 100% automated compliance.",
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
  },

  hero: {
    title: "Make your PDFs",
    outcome: "accessible.",
    benefit: "Skip the manual tagging.",
    lead: "Get a tagged PDF/UA‑1 file and a mobile‑friendly web page. Compare the result with your original before publishing.",
    cta: "Fix my PDF for free",
    more: { label: "See real results", href: "/examples" },
    free: "First PDF free, up to 5 pages. No card required.",
    proof: {
      lead: "Made for the people who post PDFs",
      names: ["Web agencies", "Towns and special districts", "College instructors", "Clinics"],
    },
  },

  /** Sample document shared by the product tour. */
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

  /** The walkthrough uses the same water notice at each step. */
  tour: {
    chip: "How it works",
    title: "One PDF in.",
    outcome: "Accessible files out.",
    steps: [
      { name: "Rebuild", detail: "the PDF", text: "PDFtoUA tags headings, lists, tables and images in reading order. Scanned pages become searchable text." },
      { name: "Review", detail: "the details", text: "Compare the rebuilt file with your original. Correct a heading, adjust the reading order or edit a chart description." },
      { name: "Check", detail: "the result", text: "All 87 automated PDF/UA-1 checks must pass before download. You still decide whether the content reads correctly." },
      { name: "Download", detail: "your files", text: "Get a tagged PDF and a mobile-friendly web page. Course files also include a Canvas snippet, and blank forms get a web form." },
    ],
    win: {
      alt: {
        title: "Chart description",
        label: "Alternative text",
        text: "Pipes and mains account for 38% of the average water bill, followed by treatment at 24%, wastewater at 16%, meters and billing at 9%, reserves at 7%, and other costs at 6%.",
        max: 250,
      },
      checks: {
        n: 87,
        label: "automated PDF/UA-1 checks passed",
        groups: ["Title and language", "Headings", "Reading order", "Tables", "Images and charts", "Fonts and text"],
      },
      files: [
        { name: "accessible.pdf", text: "Tagged PDF/UA-1" },
        { name: "accessible.html", text: "Mobile-friendly web page" },
      ],
    },
  },
  /** 3. Real public PDFs as posted, and what PDFtoUA made of them (data/examples.json): one ledger line each. */
  proof: {
    chip: "Before and after",
    title: "See exactly what changes.",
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
  compare: {
    chip: "Why switch",
    title: "Stop fixing PDFs by hand.",
    lead: "For a 20-page syllabus, compare the work you do, the time you wait and what you pay. These are estimates. Complex files take longer.",
    clock: "Hands-on time",
    lanes: [
      { name: "PDFtoUA", price: "$3.60–$8 in page credits", what: "to review, excluding processing", lo: 2, hi: 2, done: "About 2 minutes" },
      { name: "Acrobat Pro, by hand", price: "About $20 per seat per month, plus staff time", what: "for manual tagging", lo: 300, hi: 900, done: "5–15 hours" },
    ],
    ticks: [
      [1, "1 min"], [10, "10 min"], [60, "1 hour"], [300, "5 hours"], [900, "15 hours"],
    ] as [number, string][],
    vendor: { name: "Remediation vendor", price: "$60–$500+ for 20 pages", delivery: "3–10 business days", note: "Estimated turnaround from the vendor. Your review time is separate." },
  },

  pricing: {
    chip: "Pricing",
    title: "Pay once. Keep your files forever.",
    lead: "Download your PDF and HTML files and host them yourself. No subscription required. Page packs never expire. We delete our copies after 14 days.",
    free: "First PDF free, up to 5 pages. No card required.",
    custom: { text: "More than 5,000 pages?", label: "Ask for an invoice", href: "/procurement" },
  },

  faq: {
    chip: "Questions",
    title: "Questions before you upload?",
    items: FAQS as Faq[],
  },

  end: {
    title: "Fix your first PDF for free.",
    lead: "Start with a free check in your browser. Sign in when you’re ready to fix your PDF.",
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
