import type { GuidePageSpec } from "../types";

export const standardsGuide: GuidePageSpec = {
  slug: "pdf-ua-vs-wcag",
  path: "/guides/pdf-ua-vs-wcag",
  category: "Compliance & Regulations",
  readingTime: "3 min read",
  standards: ["ISO 14289-1", "WCAG 2.1 AA", "Matterhorn Protocol 1.1"],
  title: "PDF/UA vs WCAG for PDF documents",
  metaTitle: "PDF/UA vs WCAG – What a PDF Checker Can Miss",
  metaDescription: "Compare PDF/UA-1 and WCAG 2.1 AA with a sample application form, a checklist for manual testing and examples of errors a validator can miss.",
  keywords: ["PDF/UA vs WCAG", "ISO 14289-1", "WCAG 2.1 AA PDF", "Matterhorn Protocol"],
  eyebrow: "Standards · PDF review",
  h1: "What’s the difference between PDF/UA and WCAG?",
  intro: "PDF/UA defines how a PDF represents accessible content and structure. WCAG describes accessibility outcomes people need, including contrast, keyboard access and meaningful labels. A document can pass automated PDF/UA checks while a reader still cannot complete the form.",
  updatedAt: "2026-12-31",
  takeaways: [
    "Identify the exact standard and version your contract or policy requires. This comparison covers PDF/UA-1 and WCAG 2.1 AA.",
    "Use a PDF validator for machine-testable rules. Both standards also require human judgment.",
    "Retest the actual download and keep a record of the user tasks you checked.",
  ],
  sections: [
    {
      id: "side-by-side-matrix",
      heading: "How the same PDF looks under each standard",
      summary: "Consider an application with a fee chart, two date fields and a link to the payment page. Each check below starts with the same document.",
      table: {
        headers: ["Feature", "PDF structure to inspect", "Task to verify"],
        rows: [
          ["Fee chart", "Figure tag and text alternative", "Can someone find the fee without seeing the bars? WCAG 1.1.1"],
          ["Two date fields", "Form tags, accessible names and associated widgets", "Can someone distinguish birth date from filing date? WCAG 3.3.2 and 4.1.2"],
          ["Payment link", "Link tag and its clickable annotation", "Can a keyboard user reach it and understand the destination? WCAG 2.1.1 and 2.4.4"],
          ["Deadline in pale gray", "Text can be tagged correctly even when hard to see", "Measure contrast against the background. WCAG 1.4.3"],
        ],
      },
    },
    {
      id: "blind-spots-of-only-one",
      heading: "Why a green report can miss a real barrier",
      summary: "Imagine that both date fields have the accessible name “Date”. Each has a name, yet somebody navigating by field hears the same word twice. A presence check cannot tell the two questions apart.",
      paragraphs: [
        "Give the fields distinct names that match their visible labels. Include the expected format in the instructions. Focus each field again, enter sample values and check how a validation error identifies the affected date.",
        "The reverse can also happen. A reader may complete the task while a validator reports a missing PDF/UA identifier. Inspect the conformance metadata separately and verify the full file before declaring a standard.",
      ],
    },
    {
      id: "how-pdftoua-satisfies-both",
      heading: "What belongs in a review record?",
      summary: "A report is most useful when another reviewer can repeat the test. Record the document version, tool and profile, the manual task and the outcome.",
      bullets: [
        "Machine check — record the exact rule, affected page or object and result after repair.",
        "Manual task — record the viewer, assistive technology, expected behavior and actual behavior.",
        "Publication — reopen the public download, check that it is the reviewed version and assign unresolved issues.",
      ],
    },
  ],
  conversion: {
    eyebrow: "Start a document review",
    heading: "Find common barriers in your PDFs.",
    body: "Run nine browser checks, then use the examples above to plan a manual review.",
    secondaryHref: "/free-pdf-accessibility-checker", secondaryLabel: "Run a free check",
  },
  faqs: [
    { q: "Does passing a PDF/UA validator prove WCAG 2.1 AA conformance?", a: "An automated pass covers the machine checks that ran. You still need to evaluate meaning, interaction, visual presentation and other applicable criteria." },
    { q: "Does the federal Title II web rule specify PDF/UA-1?", a: "The rule names WCAG 2.1 Level AA as its technical standard. PDF/UA can inform PDF production. Check the rule’s scope, exceptions and your contract separately." },
    { q: "Can a PDF with no tags pass a manual reading test?", a: "A viewer may infer a plausible order for plain text. Try navigating by heading, reading a table or locating form controls to reveal what that single test missed." },
    { q: "What does the Matterhorn Protocol add?", a: "It lists PDF/UA-1 failure conditions and indicates which require human review. Use it to plan checks that your automated report cannot settle." },
    { q: "Do WCAG techniques prescribe one way to tag a PDF?", a: "W3C documents techniques as examples for meeting success criteria. Evaluate the result against the applicable criteria and check the PDF-specific requirements too." },
    { q: "Which PDF should I send to a reviewer?", a: "Send the exact public version, the intended task, your target standard and the results already collected. Include any separate form instructions a reader depends on." },
  ],
  relatedLinks: [
    { href: "/guides/california-ab-434-pdf-compliance", label: "California certification", note: "Document the scope of a website review" },
    { href: "/pdf-accessibility-errors", label: "PDF error lookup", note: "Match a rule to a repair" },
    { href: "/pdf-accessibility-errors/form-field-missing-required-or-instructions", label: "Field names and instructions", note: "Repair a form label" },
    { href: "/guides/ada-title-ii-april-2027-checklist", label: "Title II checklist", note: "Review public documents" },
  ],
};
