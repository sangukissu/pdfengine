import type { GuidePageSpec } from "../types";

export const civicPlusGuide: GuidePageSpec = {
  slug: "civicplus",
  path: "/guides/civicplus",
  category: "Local Government & CMS",
  readingTime: "3 min read",
  standards: ["WCAG 2.1 AA", "PDF/UA-1"],
  title: "Replacing a PDF in CivicPlus Document Center",
  metaTitle: "How to Replace a PDF in CivicPlus and Test the Public Link",
  metaDescription: "Replace a PDF in CivicPlus Document Center, check old links and agenda attachments, and verify the file residents actually download.",
  keywords: ["CivicPlus Document Center", "replace a PDF", "municipal PDF accessibility"],
  eyebrow: "Municipal websites · Document Center",
  h1: "How to replace a PDF in CivicPlus Document Center",
  intro: "Open the existing document record, choose Modify, select the corrected file and save. Then follow the original public link while signed out. A successful save in the editor tells you little about the copy residents actually receive.",
  updatedAt: "2026-12-31",
  takeaways: [
    "Keep the original public URL and a copy of the previous version under your records policy.",
    "Use the existing record for an approved correction. Ask the clerk before replacing a historical meeting record.",
    "Check the document download, any agenda attachment and the link on the department page independently.",
  ],
  sections: [
    {
      id: "civicplus-publishing-options",
      heading: "Which copy is the public using?",
      summary: "Imagine a permit application linked from the planning page and attached to an agenda. A resident might also have bookmarked last year’s direct download. Trace all three paths before changing anything.",
      table: {
        headers: ["Starting point", "What to record", "What can go wrong"],
        rows: [
          ["Planning page", "Link text and final download URL", "A button still points to a retired form."],
          ["Document Center", "Folder, document ID and revision date", "A second upload creates a competing copy."],
          ["Agenda packet", "Meeting date, attachment and page range", "A merged packet contains an earlier form."],
          ["Resident bookmark", "Original address opened while signed out", "The replacement works only for editors."],
        ],
      },
    },
    {
      id: "pcard-budget-math",
      heading: "How to test the file after replacement",
      summary: "Choose one task a resident must complete. For a permit, find the fee, move through the fields with Tab and check the instructions for sending the application.",
      bullets: [
        "Download from the original URL in a private window. Check the revision date and contents against the approved copy.",
        "Run the downloaded file through your checker. Use a screen reader to locate a section heading and read a table with its headers.",
        "Record the public link, reviewer, date, unresolved issues and next owner. Repeat for separately hosted attachments.",
      ],
    },
  ],
  howToTitle: "Replace the approved file in Municipal Websites Central",
  howToSteps: [
    { title: "Locate the record", detail: "In Modules, open Content and go to Document Center. Find the original folder. Compare the selected record with your saved public URL." },
    { title: "Modify the existing entry", detail: "Use Actions, then Modify. Select Choose File or Browse and pick the reviewed PDF. If you cannot see the option, check the folder permissions with the site publisher." },
    { title: "Save and verify", detail: "Save the record. Follow the old link while signed out and download the file. If the public version differs, check publishing status and whether the page links to another record." },
  ],
  conversion: {
    eyebrow: "Before you publish",
    heading: "Screen the files residents download.",
    body: "Check up to 20 PDFs locally and save the findings as a CSV for your department owners.",
    secondaryHref: "/free-pdf-accessibility-checker", secondaryLabel: "Check PDFs free",
  },
  faqs: [
    { q: "Will the old CivicPlus document URL still work?", a: "Modify the existing record first, then test the address you saved. Different modules, aliases and separately uploaded copies can have different destinations." },
    { q: "What if Document Center refuses the replacement?", a: "CivicPlus identifies special characters in the original filename as one possible cause. Save the error, folder and original URL for support before creating another public copy." },
    { q: "Does modifying a document update a merged agenda packet?", a: "A packet can contain its own embedded copy. Open the public meeting page and check the attachment and combined packet separately with the clerk." },
    { q: "Can I just check the CivicPlus preview?", a: "Test the preview and the downloaded PDF. A resident who saves the file may open it in a different viewer without any website features." },
    { q: "Who can modify a Document Center file?", a: "The Central instructions list system administrators, owners and publishers. Check your assigned rights for the specific folder if Modify is unavailable." },
    { q: "How should I handle a signed municipal PDF?", a: "Keep the signed original and ask the records owner how to publish an accessible companion. Editing a signed PDF can affect signature validity." },
  ],
  relatedLinks: [
    { href: "/guides/pdf-ua-vs-wcag", label: "Check the final download", note: "Tasks a validator can miss" },
    { href: "/guides/municipal-board-agendas", label: "Review board packets", note: "Check recurring meeting materials" },
    { href: "/guides/ada-title-ii-april-2027-checklist", label: "Inventory public documents", note: "Download the inventory spreadsheet" },
    { href: "/pdf-accessibility-errors/dynamic-xfa-form-not-accessible", label: "Troubleshoot a LiveCycle form", note: "Identify XFA before replacing a permit" },
  ],
};
