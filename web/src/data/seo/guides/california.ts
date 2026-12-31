import type { GuidePageSpec } from "../types";

export const californiaGuide: GuidePageSpec = {
  slug: "california-ab-434-pdf-compliance",
  path: "/guides/california-ab-434-pdf-compliance",
  category: "State Laws & Verticals",
  readingTime: "3 min read",
  standards: ["California AB 434", "Gov. Code § 11546.7", "WCAG"],
  title: "California AB 434 website certification and PDF review",
  metaTitle: "California AB 434 – PDF Checklist for the 2027 Website Review",
  metaDescription: "Prepare PDF evidence for California’s biennial state website accessibility certification. See who signs, when to post and how to retest public forms.",
  keywords: ["California AB 434", "Gov Code 11546.7", "website accessibility certification", "PDF inventory"],
  eyebrow: "California · State agencies",
  h1: "California AB 434 and the 2027 website certification",
  intro: "California Government Code § 11546.7 calls for covered state entities to post a signed website accessibility certification on their homepage before July 1 every two years, starting in 2019. The next date in that cycle is July 1, 2027. A PDF review is one part of the evidence behind that decision.",
  updatedAt: "2026-12-31",
  takeaways: [
    "The director and chief information officer sign the website certification. Use the current state form and your agency’s approval process.",
    "Track the file people receive from each public link. A corrected desktop copy can differ from the one on the website.",
    "Keep federal Title II dates separate from California’s biennial posting schedule.",
  ],
  sections: [
    {
      id: "ca-legal-framework",
      heading: "Which requirement applies to this website?",
      summary: "Section 11546.7 identifies covered state agencies and entities through § 11546.1(e). It references §§ 7405 and 11135 and WCAG 2.0 or a later version at Level AA or higher. Verify the current standard and form with the agency’s accessibility lead.",
      paragraphs: [
        "A city, county or school district should check its own obligations before adopting the state certification schedule. The federal Title II web rule has its own scope, technical standard and compliance dates.",
        "This checklist helps a web team prepare evidence. The responsible officials decide how the requirements apply and whether the website is ready for certification.",
      ],
    },
    {
      id: "ca-real-audit-data",
      heading: "A sample evidence log for a public benefits form",
      summary: "Suppose a department links to one application in English and Spanish. Track each language and revision separately. These examples show how to document what a reviewer actually tested.",
      table: {
        headers: ["File or step", "Test", "Evidence to keep"],
        rows: [
          ["English application", "Reach and identify every required field by keyboard", "Field labels, focus order and remaining blockers"],
          ["Spanish application", "Listen to instructions and the first error message", "Language settings and pronunciation issues"],
          ["Eligibility table", "Read a cell with its row and column headings", "Page, cell and announced headers"],
          ["Public download", "Open the link while signed out and repeat the failed task", "URL, version, date, reviewer and outcome"],
        ],
      },
    },
    {
      id: "ca-certification-workflow",
      heading: "How to prepare the PDF portion of a review",
      summary: "Start with files people need to apply, pay, appeal or meet a deadline. Record the rest of the inventory too, including files owned by another team.",
      steps: [
        { title: "Assign an owner", detail: "Record the public URL, page linking to it, language, revision, editable source and department contact." },
        { title: "Document the barrier", detail: "Keep automated findings separate from manual observations. Describe the exact step a reader cannot complete." },
        { title: "Repair and retest", detail: "Correct the source where possible, replace the public copy and repeat the task on the downloaded version. Keep unresolved issues visible to the reviewer." },
        { title: "Prepare the handoff", detail: "Send the evidence through the agency’s review process. Include scope, untested files, exceptions under review and the owner of each open issue." },
      ],
    },
  ],
  conversion: {
    eyebrow: "PDF inventory",
    heading: "Start with a small batch of public files.",
    body: "Use the CSV report to plan manual review. Keep the state’s certification form and approval process separate.",
    secondaryHref: "/free-pdf-accessibility-checker", secondaryLabel: "Check files locally",
  },
  faqs: [
    { q: "When is the 2027 California website certification due?", a: "The statutory wording calls for posting before July 1. Plan enough time for the 2027 review, signatures and homepage publication ahead of that date." },
    { q: "Can a PDF report serve as the AB 434 certification?", a: "A PDF report covers the files tested. The signed state certification concerns the website as a whole and follows the state’s prescribed process." },
    { q: "Where can I find California’s website certification form?", a: "Use the Website Accessibility Certification link on California’s Web Standards accessibility page. Confirm that your team has the current version before sign-off." },
    { q: "Does AB 434 set a separate deadline for each PDF?", a: "Section 11546.7 describes the website certification cycle. Assess each document under the accessibility requirements applicable to your entity and service." },
    { q: "Should we remove old documents before the state review?", a: "Check retention requirements and active public use with the records owner first. An old application can still be the only route to a current service." },
    { q: "What should we record if a PDF cannot be fixed immediately?", a: "Document the blocked task, affected link, responsible team, interim access process and planned retest. Ask the agency’s accessibility lead to assess the open issue." },
  ],
  relatedLinks: [
    { href: "/guides/civicplus", label: "Update a file in CivicPlus", note: "Test the link after replacement" },
    { href: "/guides/ada-title-ii-april-2027-checklist", label: "Federal Title II checklist", note: "Compare timelines and inventory documents" },
    { href: "/guides/pdf-ua-vs-wcag", label: "PDF/UA and WCAG", note: "Separate validation from manual review" },
    { href: "/accessible-pdf-forms", label: "PDF forms", note: "Review field labels and submission paths" },
  ],
};
