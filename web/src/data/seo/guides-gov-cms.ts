import { civicPlusGuide } from "./guides/civicplus";
import { SEO_LAST_UPDATED, type GuidePageSpec } from "./types";

export const GOV_CMS_FORMAT_GUIDES: Record<string, GuidePageSpec> = {
  "municipal-board-agendas": {
    slug: "municipal-board-agendas",
    path: "/guides/municipal-board-agendas",
    category: "Local Government & CMS",
    readingTime: "3 min read",
    standards: [
      "ADA Title II",
      "WCAG 2.1 AA",
      "PDF/UA-1 (ISO 14289-1)"
    ],
    title: "Accessible Board Meeting Packets and Council Agendas",
    metaTitle: "Accessible Board Meeting Packets and Council Agendas",
    metaDescription: "Combine the agenda and attachments first. Test the finished packet from the meeting link a resident will actually use.",
    keywords: [
      "Accessible council agendas and school board packets"
    ],
    eyebrow: "Local government · Agendas & minutes",
    h1: "Accessible Board Meeting Packets and Council Agendas",
    intro: "Combine the agenda and attachments first. Test the finished packet from the meeting link a resident will actually use.",
    updatedAt: "2027-01-01",
    takeaways: [
      "Follow an agenda item to its staff report. Check a motion, a dollar amount and the date against the approved originals.",
      "Keep signed originals intact and identify any accessible reading copy. Confirm posting requirements with the clerk."
    ],
    sections: [
      {
        id: "review-steps",
        heading: "Check the packet after the last revision",
        summary: "Late inserts can shift page numbers and break links. Review the merged version after the clerk approves the final order.",
        bullets: [
          "Find the public comment instructions using headings alone. Verify the meeting time, venue and participation link.",
          "Read across a budget row and check the fund, period, amount and sign. Repeat this at a page break. Keep a record of corrections."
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
        q: "Can older council minutes be treated as archived automatically?",
        a: "Age alone is insufficient. Check the applicable archive criteria and whether the record supports a current service."
      },
      {
        q: "How should a clerk review a long agenda packet?",
        a: "Start with the contents and each attachment boundary. Check the order again after any split or merge."
      },
      {
        q: "What happens to the signature on a council resolution?",
        a: "Keep the signed original. A rebuilt reading copy does not preserve the original digital signature."
      },
      {
        q: "Will a board portal keep the same download link?",
        a: "That depends on the portal and the replacement method. Test the public link from a signed-out browser."
      },
      {
        q: "Can a clerk rely on automated checks for budget figures?",
        a: "Compare totals and individual cells against the approved spreadsheet. A valid table can still contain a wrong amount."
      },
      {
        q: "How should we budget for recurring council meetings?",
        a: "Count pages in recent packets, add time for late changes and review, then compare the volume with current packs."
      }
    ],
    relatedLinks: [
      {
        href: "/guides/civicplus",
        label: "CivicPlus municipal PDF workflow"
      },
      {
        href: "/guides/ada-title-ii-april-2027-checklist",
        label: "ADA Title II 2027 & 2028 checklist"
      },
      {
        href: "/accessible-pdf-forms",
        label: "Accessible permit & public forms"
      },
      {
        href: "/alternatives/docaccess",
        label: "PDFtoUA vs. DocAccess"
      },
      {
        href: "/pdf-remediation-cost-calculator",
        label: "Municipal cost calculator"
      }
    ]
  },

  "civicplus": civicPlusGuide,

  "public-library-pdfs": {
    slug: "public-library-pdfs",
    path: "/guides/public-library-pdfs",
    category: "Local Government & CMS",
    readingTime: "3 min read",
    standards: [
      "ADA Title II",
      "WCAG 2.1 AA",
      "PDF/UA-1 (ISO 14289-1)"
    ],
    title: "PDF Accessibility for Public Libraries and Event Flyers",
    metaTitle: "PDF Accessibility for Public Libraries and Event Flyers",
    metaDescription: "Choose a common patron task such as registering for story time. Put the date, branch, age range and registration link in accessible page text.",
    keywords: [
      "Review public library PDFs and event flyers"
    ],
    eyebrow: "Local government · Public libraries",
    h1: "PDF Accessibility for Public Libraries and Event Flyers",
    intro: "Choose a common patron task such as registering for story time. Put the date, branch, age range and registration link in accessible page text.",
    updatedAt: "2027-01-01",
    takeaways: [
      "Open the event on a phone.",
      "Check each translation independently, including language settings, opening hours and phone numbers."
    ],
    sections: [
      {
        id: "review-steps",
        heading: "Library calendar",
        summary: "Open the event on a phone. Verify the branch, date, time and registration action without zooming into a poster.",
        bullets: [
          "For a digitized collection, record gaps in transcription and explain how to request help with an item."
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
        q: "Is an independent public library district on the 2027 or 2028 ADA Title II deadline?",
        a: "Confirm whether the library qualifies as a special district government or is part of another public entity."
      },
      {
        q: "Our librarians design flyers in Canva—why do they fail accessibility checks?",
        a: "A flattened design may carry all the event details in a picture. Provide an equivalent event listing in text."
      },
      {
        q: "Are digitized local-history genealogy PDFs exempt under ADA Title II?",
        a: "A collection’s age alone does not establish an exception. Check its purpose and availability with the responsible official."
      },
      {
        q: "Does PDFtoUA require a library IT administrator or Windows software?",
        a: "The checker runs in a browser. Publishing a replacement may still require access to the library website."
      },
      {
        q: "Can a library pay by purchase order or check/bank transfer instead of a credit card?",
        a: "Confirm available billing arrangements with support and your purchasing office before placing an order."
      },
      {
        q: "Can we test our library's main policy PDF before spending budget?",
        a: "Use the local checker on a public copy. An eligible first fix covers one complete document up to five pages."
      }
    ],
    relatedLinks: [
      {
        href: "/guides/canva-pdf-accessibility",
        label: "Canva PDF accessibility guide"
      },
      {
        href: "/guides/ada-title-ii-april-2027-checklist",
        label: "ADA Title II 2027 & 2028 checklist"
      },
      {
        href: "/accessible-pdf-forms",
        label: "Accessible library forms"
      },
      {
        href: "/guides/municipal-board-agendas",
        label: "Board agendas & minutes guide"
      },
      {
        href: "/pricing",
        label: "Library-friendly page packs"
      }
    ]
  },

  wordpress: {
    slug: "wordpress",
    path: "/guides/wordpress",
    category: "Local Government & CMS",
    readingTime: "3 min read",
    standards: [
      "WCAG 2.1 AA",
      "PDF/UA-1 (ISO 14289-1)",
      "ADA Title II & HHS 504"
    ],
    title: "WordPress PDF Accessibility – Replace Files and Test Links",
    metaTitle: "WordPress PDF Accessibility – Replace Files and Test Links",
    metaDescription: "Record the public file URL and the pages that link to it. A replacement upload may create a new address even if the filename looks familiar.",
    keywords: [
      "Replace PDF downloads in WordPress"
    ],
    eyebrow: "CMS guide · WordPress",
    h1: "WordPress PDF Accessibility – Replace Files and Test Links",
    intro: "Record the public file URL and the pages that link to it. A replacement upload may create a new address even if the filename looks familiar.",
    updatedAt: "2027-01-01",
    takeaways: [
      "Follow the old URL from a saved bookmark.",
      "Check the attachment link, embedded viewer and direct download in a signed-out session."
    ],
    sections: [
      {
        id: "review-steps",
        heading: "WordPress media links",
        summary: "Follow the old URL from a saved bookmark. If the address changes, update links and arrange an appropriate redirect where you control the server.",
        bullets: [
          "If you publish an HTML version, verify heading levels in the theme and label the PDF download with its format."
        ]
      },
      {
        id: "audit-wp-media-library",
        heading: "Step 1: Find every active PDF in your WordPress Media Library",
        summary: "Filter your WordPress Media Library by Documents (or search `.pdf`), cross-reference Google Search Console or analytics for PDF clicks, and delete unlinked legacy drafts first.",
        paragraphs: [
          "Many long-running WordPress sites accumulate hundreds of unused PDFs uploaded over five to ten years. Check retention rules and inbound links with the owner before retiring a file."
        ]
      },
      {
        id: "replace-without-breaking-urls",
        heading: "Step 2: Replace failing PDFs cleanly without breaking WordPress URLs",
        summary: "Use WordPress's standard file-replacement workflow (such as Enable Media Replace) to overwrite the exact `/wp-content/uploads/YYYY/MM/file.pdf` path with your verified PDF/UA-1—preserving SEO equity and every internal link.",
        steps: [
          {
            title: "Overwrite the file in WordPress Media Library",
            detail: "Upload accessible.pdf using the same filename/path via Media Replace (and clear your page cache / Cloudflare cache so visitors immediately receive the accessible version)."
          }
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
        q: "Do WordPress accessibility plugins like WP Accessibility or Equalize Digital fix PDFs?",
        a: "Check the downloaded PDF separately. A plugin that changes the surrounding page may leave the stored file unchanged."
      },
      {
        q: "Will pasting PDFtoUA's HTML snippet into Gutenberg clash with Elementor, Bricks, or our theme CSS?",
        a: "Use the editor’s supported HTML mode and inspect the saved result. Site themes and filters can change the markup."
      },
      {
        q: "How do I avoid duplicate SEO content if I publish both a WordPress HTML page and a downloadable PDF?",
        a: "Give the reading page a clear title and link the download as a separate format. Keep both versions synchronized."
      },
      {
        q: "Can a WordPress agency use one PDFtoUA credit pack across multiple client websites?",
        a: "Confirm client permission and maintain separate access controls. Do not share credentials across clients."
      },
      {
        q: "How should WordPress sites handle embedded PDF viewers (iframe / PDF Embedder)?",
        a: "Provide a direct file link alongside the viewer and test keyboard access to the embedded controls."
      },
      {
        q: "Does PDFtoUA work for WordPress healthcare clinic websites facing HHS Section 504?",
        a: "Use public materials only. Do not upload completed intake forms, patient records or other confidential files."
      }
    ],
    relatedLinks: [
      {
        href: "/guides/web-agency-pdf-remediation",
        label: "Web agency PDF remediation playbook"
      },
      {
        href: "/pdf-to-accessible-html",
        label: "PDF to accessible HTML"
      },
      {
        href: "/guides/drupal",
        label: "Drupal agency PDF workflow"
      },
      {
        href: "/guides/hhs-section-504-healthcare-clinic-pdfs",
        label: "HHS Section 504 clinic PDFs"
      },
      {
        href: "/alternatives/docaccess",
        label: "Owned HTML vs. hosted viewers"
      }
    ]
  },

  drupal: {
    slug: "drupal",
    path: "/guides/drupal",
    category: "Local Government & CMS",
    readingTime: "3 min read",
    standards: [
      "ADA Title II",
      "HHS Section 504",
      "WCAG 2.1 AA",
      "PDF/UA-1"
    ],
    title: "Drupal PDF Accessibility in the Media Library",
    metaTitle: "Drupal PDF Accessibility in the Media Library",
    metaDescription: "Find the media item and list the pages that reference it. Check whether changing that item will replace a document on other published pages.",
    keywords: [
      "Review PDFs in Drupal Media Library"
    ],
    eyebrow: "CMS guide · Drupal agencies",
    h1: "Drupal PDF Accessibility in the Media Library",
    intro: "Find the media item and list the pages that reference it. Check whether changing that item will replace a document on other published pages.",
    updatedAt: "2027-01-01",
    takeaways: [
      "Compare the saved page with the draft as an anonymous visitor.",
      "Test the revised file in a draft revision before changing a shared resource."
    ],
    sections: [
      {
        id: "review-steps",
        heading: "Drupal text filters",
        summary: "Compare the saved page with the draft as an anonymous visitor. Check that a header cell is still marked as a header after saving.",
        bullets: [
          "Save pasted markup through the assigned text format. Recheck table headings and links after CKEditor and server filtering."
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
        q: "Does PDFtoUA require installing a contributed Drupal module or external JavaScript?",
        a: "No Drupal module is required for a standalone conversion. Publishing the result requires suitable editorial access."
      },
      {
        q: "Will CKEditor 5 strip tags from PDFtoUA's HTML snippet?",
        a: "Allowed tags depend on the configured text format. Reopen the saved page and inspect links, headings and tables."
      },
      {
        q: "Can a small Drupal agency use one subscription or pack across multiple town and clinic clients?",
        a: "Confirm the account arrangement with the client and agree how credits, files and access will be separated."
      },
      {
        q: "Can Drupal Webform replace PDF intake forms using PDFtoUA?",
        a: "A site form can replace a paper workflow only after the owner approves submission, privacy and retention controls."
      },
      {
        q: "Does PDFtoUA resolve Editoria11y PDF warnings inside Drupal?",
        a: "Recheck the linked document and rerun the site checker. A generic reminder to inspect PDF links may remain."
      },
      {
        q: "Are client Drupal documents deleted promptly after we finish a sprint?",
        a: "Use the dashboard deletion control when work ends. Confirm deletion and keep client records in approved storage."
      }
    ],
    relatedLinks: [
      {
        href: "/guides/web-agency-pdf-remediation",
        label: "Web agency PDF remediation playbook"
      },
      {
        href: "/guides/wordpress",
        label: "WordPress PDF accessibility"
      },
      {
        href: "/pdf-to-accessible-html",
        label: "PDF to accessible HTML"
      },
      {
        href: "/accessible-pdf-forms",
        label: "Accessible PDF & web forms"
      },
      {
        href: "/trust",
        label: "Trust, privacy & VPAT 2.5Rev"
      }
    ]
  },

  "web-agency-pdf-remediation": {
    slug: "web-agency-pdf-remediation",
    path: "/guides/web-agency-pdf-remediation",
    category: "Local Government & CMS",
    readingTime: "3 min read",
    standards: [
      "WCAG 2.1 AA",
      "PDF/UA-1 (ISO 14289-1)",
      "ADA Title II & HHS 504"
    ],
    title: "How Web Agencies Can Scope PDF Remediation",
    metaTitle: "How Web Agencies Can Scope PDF Remediation",
    metaDescription: "Define deliverables before quoting. A client asking for an editable accessible source needs a different workflow from one publishing a reading copy.",
    keywords: [
      "Scope PDF remediation for an agency client"
    ],
    eyebrow: "Agency playbook · WordPress & Drupal",
    h1: "How Web Agencies Can Scope PDF Remediation",
    intro: "Define deliverables before quoting. A client asking for an editable accessible source needs a different workflow from one publishing a reading copy.",
    updatedAt: "2027-01-01",
    takeaways: [
      "Price a pilot using one ordinary document and one complex file. Time the corrections and review separately from page credits.",
      "Record the versions delivered, the checks performed and any tasks that still require the client’s approval."
    ],
    sections: [
      {
        id: "review-steps",
        heading: "Define acceptance in the statement of work",
        summary: "Ask which outputs the client intends to publish and who can sign off on content changes. A rebuild can alter the design.",
        bullets: [
          "Specify how many revisions are included and who handles source edits, CMS publishing and keyboard tests.",
          "Hand over the final links and a short record of the reader, browser, file version and unresolved issues."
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
        q: "How can an agency estimate recurring PDF work?",
        a: "Sample several months of client files. Price page credits, review time and publishing separately."
      },
      {
        q: "Can multiple clients share a single login?",
        a: "Avoid sharing credentials. Agree on file access, account ownership and deletion with each client first."
      },
      {
        q: "Will exported markup match the client theme?",
        a: "The CMS can filter markup and apply its own styles. Inspect the saved public page at narrow and wide widths."
      },
      {
        q: "Should we accept a client’s patient records?",
        a: "No. Limit this workflow to approved public material. Reject completed forms and confidential documents."
      },
      {
        q: "What if the contract requires identical page layout?",
        a: "Use an in-place repair workflow or a specialist. A semantic rebuild can change line breaks and pagination."
      },
      {
        q: "What evidence should we supply with the client invoice?",
        a: "Include the reviewed file list, published URLs, automated results and a summary of the manual checks performed."
      }
    ],
    relatedLinks: [
      {
        href: "/guides/wordpress",
        label: "WordPress Media Library workflow"
      },
      {
        href: "/guides/drupal",
        label: "Drupal CKEditor & Media workflow"
      },
      {
        href: "/alternatives/docaccessible",
        label: "PDFtoUA vs. DocAccessible & Acrobat"
      },
      {
        href: "/guides/hhs-section-504-healthcare-clinic-pdfs",
        label: "HHS Section 504 clinic playbook"
      },
      {
        href: "/guides/special-district-ada-title-ii-pdf-compliance",
        label: "Small towns & special districts"
      }
    ]
  },

  "powerpoint-to-pdf": {
    slug: "powerpoint-to-pdf",
    path: "/guides/powerpoint-to-pdf",
    category: "Authoring Tools & Formats",
    readingTime: "3 min read",
    standards: [
      "PDF/UA-1 (ISO 14289-1)",
      "WCAG 2.1 AA"
    ],
    title: "PowerPoint to Accessible PDF – Check Reading Order",
    metaTitle: "PowerPoint to Accessible PDF – Check Reading Order",
    metaDescription: "Start with the slide title and object order. After exporting, check whether a listener hears the chart introduction before its data and conclusion.",
    keywords: [
      "Check reading order in a PowerPoint PDF"
    ],
    eyebrow: "Document guide · PowerPoint slides",
    h1: "PowerPoint to Accessible PDF – Check Reading Order",
    intro: "Start with the slide title and object order. After exporting, check whether a listener hears the chart introduction before its data and conclusion.",
    updatedAt: "2027-01-01",
    takeaways: [
      "Check the order of multiple slides on a printed handout.",
      "Give slides distinct titles and describe the intended takeaway of each chart in text."
    ],
    sections: [
      {
        id: "review-steps",
        heading: "Slide handouts",
        summary: "Check the order of multiple slides on a printed handout. Supply individual slides or a text outline if the handout is too dense to follow.",
        bullets: [
          "Compare slides with builds or animations against the final static page. Make hidden instructions available in the handout."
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
        q: "Why does 'Print to PDF' in PowerPoint fail accessibility checks even when PowerPoint's own Accessibility Checker passed?",
        a: "Printing can preserve appearance while losing heading and link information. Try the built-in export path instead."
      },
      {
        q: "Why does PowerPoint on macOS sometimes export untagged PDFs?",
        a: "Check the specific export option and version. Inspect the PDF tags rather than relying on the slide appearance."
      },
      {
        q: "Can PDFtoUA fix a PDF that has 2, 4, or 6 PowerPoint slides printed per page?",
        a: "Inspect the order of each slide on the sheet. A one-slide-per-page export is easier to verify when order is ambiguous."
      },
      {
        q: "Does PDFtoUA preserve exact slide background graphics and animations?",
        a: "Reflow can change the design and spacing. Keep the source presentation for readers who need its original appearance."
      },
      {
        q: "Should faculty upload accessible .pptx files or accessible PDFs into Canvas?",
        a: "Offer the accessible slide deck if students need notes or interactive content. Check each additional format separately."
      },
      {
        q: "How are charts copied from Excel into PowerPoint slides handled?",
        a: "Compare the chart labels and values against Excel. Provide the important trend in words and the underlying data if needed."
      }
    ],
    relatedLinks: [
      {
        href: "/canvas-ally-pdf-fixer",
        label: "Canvas Ally PDF Fixer"
      },
      {
        href: "/guides/canva-pdf-accessibility",
        label: "Canva PDF accessibility guide"
      },
      {
        href: "/pdf-accessibility-errors/tagged-pdf-failed",
        label: "Fix 'Tagged PDF — Failed'"
      },
      {
        href: "/pdf-accessibility-errors/path-or-text-object-not-tagged",
        label: "Fix untagged path objects"
      },
      {
        href: "/pdf-to-accessible-html",
        label: "PDF to accessible HTML"
      }
    ]
  },

  "canva-pdf-accessibility": {
    slug: "canva-pdf-accessibility",
    path: "/guides/canva-pdf-accessibility",
    category: "Authoring Tools & Formats",
    readingTime: "3 min read",
    standards: [
      "WCAG 2.1 AA",
      "PDF/UA-1 (ISO 14289-1)",
      "ADA Title II & EAA"
    ],
    title: "Publish an accessible Canva flyer or PDF",
    metaTitle: "Publish an accessible Canva flyer or PDF",
    metaDescription: "Start with the event details. If a flyer is mostly graphics, provide a text version alongside it with the address, time and registration link.",
    keywords: [
      "Publish an accessible Canva flyer or PDF"
    ],
    eyebrow: "Document guide · Canva PDFs",
    h1: "Publish an accessible Canva flyer or PDF",
    intro: "Start with the event details. If a flyer is mostly graphics, provide a text version alongside it with the address, time and registration link.",
    updatedAt: "2027-01-01",
    takeaways: [
      "Read dates and times aloud and compare them with the design.",
      "Use Canva’s accessibility and PDF export options where available. Verify the exported reading sequence and selectable text."
    ],
    sections: [
      {
        id: "review-steps",
        heading: "Canva event details",
        summary: "Read dates and times aloud and compare them with the design. Check the registration link without relying on a QR code.",
        bullets: [
          "Check whether a link inside a graphic remains a working link in the published version."
        ]
      },
      {
        id: "best-practices-inside-canva",
        heading: "What to do inside Canva before exporting",
        summary: "If your team designs in Canva, follow these four habits first to reduce accessibility failures before remediation.",
        steps: [
          {
            title: "Use Canva's Design Accessibility checker",
            detail: "Open File → Accessibility → Check design accessibility inside Canva to catch obvious color contrast and tiny font size (<12pt) issues early."
          }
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
        q: "Can Canva export a truly PDF/UA-1 (ISO 14289-1) compliant PDF natively?",
        a: "Inspect the exported PDF against your target standard. The presence of an export option cannot demonstrate conformance."
      },
      {
        q: "Can PDFtoUA read text from a Canva PDF where the text was outlined or flattened into an image?",
        a: "Recognition may recover readable lettering. Check names and dates manually and replace unreadable source material."
      },
      {
        q: "Will PDFtoUA keep my Canva background gradients, fonts, and decorative stickers?",
        a: "Decorative styling can change during reflow. Retain the original design if precise branding matters."
      },
      {
        q: "What is the best way for a city, school, or library to share a Canva event flyer online?",
        a: "Publish the date, place, registration details and contact information as text beside the visual flyer."
      },
      {
        q: "Should I switch from Canva to Microsoft Word or Adobe InDesign for long accessible reports?",
        a: "For long reports, compare heading navigation, tables and reading order on a sample export before choosing a tool."
      },
      {
        q: "How much does it cost to fix a 5-page or 6-page Canva newsletter or guide?",
        a: "An eligible first document up to five pages can be fixed free. A six-page file requires sufficient credits for the chosen pages."
      }
    ],
    relatedLinks: [
      {
        href: "/pdf-to-accessible-html",
        label: "PDF to accessible HTML"
      },
      {
        href: "/guides/public-library-pdfs",
        label: "Public library PDF guide"
      },
      {
        href: "/guides/powerpoint-to-pdf",
        label: "PowerPoint to accessible PDF"
      },
      {
        href: "/pdf-accessibility-errors/path-or-text-object-not-tagged",
        label: "Fix 'Path object not tagged'"
      },
      {
        href: "/alternatives/grackledocs",
        label: "PDFtoUA vs. GrackleDocs"
      }
    ]
  },
};
