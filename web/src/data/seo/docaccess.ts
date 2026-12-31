import type { AlternativePageSpec } from "./types";
import { PACKS, formatUsd } from "../plans";

export const docAccessComparison: AlternativePageSpec = {
  slug: "docaccess",
  path: "/alternatives/docaccess",
  competitorName: "CivicPlus DocAccess",
  competitorCategory: "Website document accessibility",
  title: "CivicPlus DocAccess vs PDFtoUA for public documents",
  metaTitle: "CivicPlus DocAccess vs PDFtoUA – Which Files Do You Need?",
  metaDescription: "Compare DocAccess transcripts with PDFtoUA downloads. Test a meeting packet, check export rights and estimate the cost using your municipal quote.",
  keywords: ["CivicPlus DocAccess alternative", "accessible meeting packets", "municipal PDF remediation"],
  eyebrow: "Municipal document workflows",
  h1: "CivicPlus DocAccess vs PDFtoUA",
  intro: "Start with a file residents use. Do they read a packet on your website, save a copy to use offline, or complete a form and send it back? Test each path before comparing quotes.",
  updatedAt: "2026-12-31",
  verdictSummary: "DocAccess is worth evaluating for website-wide HTML transcripts, search and translation. PDFtoUA fits teams that want to review a rebuilt PDF and publish the resulting files themselves. For a signed or fixed-layout document, ask the records owner what changes are permitted.",
  comparisonRows: [
    { criterion: "Publishing model", competitor: "Integrate the service with a website and check which documents it covers.", pdftoua: "Process selected documents and publish the resulting PDF or HTML files." },
    { criterion: "Resident experience", competitor: "Hosted HTML transcripts with search and translation features.", pdftoua: "A reflowed PDF and standalone HTML for your team to host." },
    { criterion: "Downloaded copies", competitor: "Test the direct PDF link separately and confirm which transcript exports your plan permits.", pdftoua: "Download the reviewed files and replace or supplement the public copy." },
    { criterion: "Forms", competitor: "Ask the vendor to demonstrate field entry and submission on a sample form.", pdftoua: "Rebuild supported fields. Connect and test any web submission workflow separately." },
    { criterion: "Budget", competitor: "Request a written quote for coverage, implementation, renewals and exports.", pdftoua: "Use non-expiring page packs or an agency subscription. Allow staff time for review and publication." },
  ],
  costScenarios: PACKS.map(pack => ({
    scenario: pack.pages.toLocaleString("en-US") + " pages across supported documents",
    competitorCost: "Use your quoted service total",
    pdftouaCost: formatUsd(pack.priceUsd) + " for one " + pack.name + " pack",
    note: "Page credits only. Add staff time for checking and publishing.",
  })),
  chooseCompetitorWhen: [
    "Residents primarily use a website and need search or translation within a transcript.",
    "You want to evaluate ongoing coverage for a large collection and new documents.",
    "Your organization can integrate a website service and verify its coverage.",
  ],
  choosePdftouaWhen: [
    "Staff regularly email agenda packets or provide documents for offline use.",
    "Your team can update the public downloads and review changes to the layout.",
    "You can estimate page volume for a one-time backlog or occasional batches.",
  ],
  sections: [
    {
      id: "sample-packet",
      heading: "Run a side-by-side test with the same packet",
      summary: "Use a recent agenda containing a map, a fee table and a scanned appendix. Invite a clerk and a keyboard user to complete the same tasks in each version.",
      bullets: [
        "Find the hearing date from the meeting index and jump to the relevant section.",
        "Read the fee for a named service and confirm the table headers identify the correct amount.",
        "Download a copy, disconnect from the website and repeat the two tasks.",
        "Correct the date in a test copy and measure the time needed to publish and verify the revision.",
      ],
    },
    {
      id: "compare-quotes",
      heading: "Build a three-year comparison from your quote",
      summary: "Add setup, each year’s service charge, optional exports and staff time. For a file-based workflow, count replacements as well as new pages. Avoid comparing a single backlog with three years of new material.",
      paragraphs: ["For example, 300 existing pages plus 100 new pages each year means 600 pages over three years. At current pack prices, two 300-page packs cost $178 before labor. The calculator lets you enter the hosted service total for the same period."],
    },
  ],
  faqs: [
    { q: "How much does CivicPlus DocAccess cost for a small town?", a: "Use the offer issued to your organization. Ask which sites, documents, implementation services, export rights and renewal terms that figure covers." },
    { q: "Can we keep DocAccess transcripts if the contract ends?", a: "CivicPlus describes plan-specific download rights. Ask for those terms in writing and verify the format you would retain before assuming ongoing access." },
    { q: "Does a transcript change the PDF attached to a council email?", a: "Check the attachment separately. A person opening an emailed file may never visit the page that provides a transcript." },
    { q: "Should every PDF in Document Center be replaced?", a: "Review usage, records policies and retention needs with the content owner. Prioritize barriers affecting active services and verify each replacement." },
    { q: "How should a city compare form accessibility?", a: "Use a blank sample. Enter values, trigger an error, correct it and confirm the intended submission flow. A readable transcript alone cannot demonstrate those tasks." },
    { q: "Can a district combine a website service with file repair?", a: "Yes. Assign an owner to each version, record where the files are linked and repeat the download and website tests after every revision." },
  ],
  relatedLinks: [
    { href: "/guides/civicplus", label: "Replace a PDF in CivicPlus", note: "Verify the public link" },
    { href: "/guides/municipal-board-agendas", label: "Review agenda packets", note: "Test the files distributed to residents" },
    { href: "/pdf-remediation-cost-calculator", label: "Compare costs", note: "Use your own page volume and quote" },
    { href: "/guides/pdf-ua-vs-wcag", label: "PDF/UA and WCAG", note: "Choose manual tests" },
  ],
};
