import { SEO_LAST_UPDATED, type GuidePageSpec } from "./types";

export const EDUCATION_GUIDES: Record<string, GuidePageSpec> = {
  "canvas-lms": {
    slug: "canvas-lms",
    path: "/guides/canvas-lms",
    category: "Higher Ed & LMS",
    readingTime: "7 min read",
    standards: ["ADA Title II", "WCAG 2.1 AA", "PDF/UA-1 (ISO 14289-1)"],
    title: "Canvas LMS PDF Accessibility Guide for Faculty & Instructional Designers",
    metaTitle: "Canvas LMS PDF Accessibility Guide: Turn Red Course Files Green",
    metaDescription:
      "Step-by-step Canvas LMS PDF accessibility guide for public universities preparing for ADA Title II. Decide when to build a Canvas Page vs. replace the PDF.",
    keywords: [
      "canvas lms pdf accessibility",
      "accessible pdf canvas",
      "canvas ada title ii compliance",
      "canvas page vs accessible pdf",
      "faculty pdf remediation workflow",
    ],
    eyebrow: "Higher-ed guide · Canvas LMS",
    h1: "Canvas LMS PDF accessibility guide.",
    h1Aside: "Turn red course files green across every module.",
    intro:
      "Public universities and community colleges face the April 26, 2027 ADA Title II deadline with tens of thousands of legacy syllabi, scanned articles, and slide handouts living inside Canvas Files. Here is the practical workflow instructional designers and faculty use to clear course PDFs without spending weeks inside Adobe Acrobat.",
    updatedAt: SEO_LAST_UPDATED,
    takeaways: [
      "Canvas course materials for currently enrolled students at public institutions are covered under ADA Title II—password login does not exempt active course PDFs.",
      "Audit Canvas Files first: delete unused files from previous semesters before spending a minute remediating.",
      "Replace text-only syllabi and rubrics with native Canvas Pages (pasting clean HTML), and swap scanned chapters, STEM handouts, and image-heavy readings with verified PDF/UA-1 files via the Ally gauge.",
      "A 300-page course pack costs $89 in PDFtoUA ($0.30/page) and fits straight onto a department purchasing card with zero IT setup.",
    ],
    sections: [
      {
        id: "canvas-file-cleanup-first",
        heading: "Step 1: Prune unpublished and unused Canvas Files before remediating",
        summary:
          "Most Canvas courses rolled over across five semesters carry 40–60% orphaned PDFs sitting in Files that are not linked in any Module, Assignment, or Page—delete or unpublish those first.",
        paragraphs: [
          "Before fixing a single document, open your Canvas Ally Course Accessibility Report (or your Canvas Files list) and filter for items actively linked in the current term. Removing three old editions of a syllabus and retired readings cuts your course remediation workload in half immediately.",
        ],
      },
      {
        id: "canvas-page-vs-pdf",
        heading: "Step 2: Native Canvas Page vs. accessible PDF/UA-1 download",
        summary:
          "Canvas's own mobile app renders native HTML Pages far better than embedded PDFs—use Canvas Pages for text-centric materials and remediated PDF/UA-1 files for scans, equations, and printable readings.",
        table: {
          caption: "Canvas LMS publishing decision guide",
          headers: ["Course asset", "Best format in Canvas", "Key tip"],
          rows: [
            ["Course syllabus & weekly schedule", "Native Canvas Page + PDF/UA-1 link", "Paste PDFtoUA's Canvas snippet into HTML Editor (</>) for instant headings & tables."],
            ["Scanned journal articles & book chapters", "Verified PDF/UA-1 uploaded via Ally dial", "Replaces the file in place across every Canvas Module without breaking links."],
            ["Lab manuals, charts & diagram handouts", "Verified PDF/UA-1 (or Canvas Page + uploaded PNGs)", "Canvas strips pasted inline base64 images—keep diagrams inside the rebuilt PDF or upload ZIP images to Files."],
            ["STEM problem sets & math formulas", "Verified PDF/UA-1 with spoken <Formula> tags", "Screen readers hear clear spoken math descriptions alongside crisp rendered notation."],
            ["Slide decks (PowerPoint / Keynote)", "Verified PDF/UA-1 or original accessible PPTX", "Avoid Print-to-PDF; rebuild exported decks so slide titles & bullets nest cleanly."],
          ],
        },
      },
      {
        id: "canvas-upload-and-verify",
        heading: "Step 3: How to replace a failing PDF in Canvas without breaking links",
        summary:
          "Never delete a PDF in Canvas Files and re-upload under a new filename—use either the Ally feedback upload box or exact-filename replacement so Module links stay intact.",
        steps: [
          {
            title: "Download and rebuild in PDFtoUA",
            detail: "Upload the failing PDF inside /fix. PDFtoUA extracts text, splits two-page scans, strips JSTOR/ERIC library stamps, normalizes headings and table headers, and passes all 87 automated ISO 14289-1 checks.",
          },
          {
            title: "Review images and reading order in Review Studio",
            detail: "Faculty confirm subject-specific chart descriptions in the bulk Images tab and spot-check OCR text on scanned pages—rebuilds are free.",
          },
          {
            title: "Swap the file directly in Canvas Ally (or overwrite in Files)",
            detail: "Click the red/orange Ally indicator beside the file, drop accessible.pdf into the upload zone, and let Ally re-score automatically while preserving every link.",
          },
        ],
      },
    ],
    conversion: {
      eyebrow: "Built for faculty & instructional design",
      heading: "Clear an entire Canvas course for $89.",
      headingAside: "300 pages, never expire.",
      body: "Fix scanned readings, syllabi, and STEM PDFs into zero-error PDF/UA-1 and Canvas-ready HTML—payable on a department card with instant receipts.",
      primaryLabel: "Get started",
      secondaryHref: "/canvas-ally-pdf-fixer",
      secondaryLabel: "See every Ally error fixed",
    },
    faqs: [
      {
        q: "Does Canvas's built-in Accessibility Checker check uploaded PDFs?",
        a: "No. Canvas's native Rich Content Editor Accessibility Checker only inspects content written inside Canvas Pages, Assignments, and Discussions. Checking uploaded PDFs requires Anthology Ally, UDOIT (with PDF add-ons), or an external ISO 14289-1 checker like PDFtoUA.",
      },
      {
        q: "Why does Canvas strip images when I paste HTML into the Canvas HTML Editor?",
        a: "Canvas's HTML sanitizer removes inline data:image/base64 payloads for security. For image-free syllabi and policies, Copy for Canvas pastes cleanly in one click; for PDFs with charts or diagrams, upload the rebuilt PDF/UA-1 directly or upload the cropped PNG images from your ZIP bundle into Canvas Files.",
      },
      {
        q: "Are scanned textbook chapters uploaded to Canvas legally covered by ADA Title II?",
        a: "Yes, for public universities and community colleges. Active course readings required for current students must be accessible—and library reserve teams often prioritize replacing degraded scans with publisher-born accessible copies or rebuilding unavoidable scans into tagged PDF/UA-1.",
      },
      {
        q: "How many pages does a typical university course need to remediate?",
        a: "Most humanities and social science courses have 100 to 300 pages of failing PDFs (syllabi + scanned readings), while STEM courses average 60 to 200 pages of handouts and problem sets—fitting comfortably inside PDFtoUA's $24 (60-page) or $89 (300-page) packs.",
      },
      {
        q: "Can our disability services or instructional design team share one page pack across courses?",
        a: "Yes. Instructional design offices commonly purchase the Office ($349 / 1,500p) or Department ($899 / 5,000p — safely under $1,000 P-card limits) pack, or request a custom volume quote by invoice or PO. Pages never expire.",
      },
      {
        q: "Will replacing a PDF via the Ally panel change the file URL in my Canvas Modules?",
        a: "No. Uploading a replacement file through the Ally feedback panel updates the file cleanly behind the existing Canvas file ID so every Module, Page, and Assignment link keeps working.",
      },
    ],
    relatedLinks: [
      { href: "/canvas-ally-pdf-fixer", label: "Canvas Ally PDF Fixer", note: "Complete mapping of all 8 Ally PDF checks" },
      { href: "/guides/scanned-course-syllabi", label: "Fixing scanned syllabi & chapters", note: "Two-page spreads, OCR & JSTOR stamps" },
      { href: "/guides/stem-math-pdfs", label: "STEM & math PDF accessibility", note: "Equations & scientific charts for courses" },
      { href: "/guides/ada-title-ii-april-2027-checklist", label: "ADA Title II 2027 checklist", note: "April 26, 2027 public university rules" },
      { href: "/alternatives/adobe-acrobat-accessibility", label: "Skip Adobe Acrobat Pro", note: "Why faculty rebuild instead of hand-tagging" },
    ],
  },

  "blackboard-ally": {
    slug: "blackboard-ally",
    path: "/guides/blackboard-ally",
    category: "Higher Ed & LMS",
    readingTime: "6 min read",
    standards: ["WCAG 2.1 AA", "PDF/UA-1 (ISO 14289-1)", "ADA Title II"],
    title: "Fix Red Blackboard Ally PDF Scores Fast",
    metaTitle: "Fix Red Blackboard Ally PDF Scores (2026): Complete Instructor Guide",
    metaDescription:
      "Turn red and orange Blackboard Ally PDF gauges green without manually editing tags in Adobe Acrobat. Fix untagged, scanned, low-contrast, and table-heavy course PDFs.",
    keywords: [
      "blackboard ally pdf score",
      "fix red blackboard ally pdf",
      "blackboard ally untagged pdf",
      "blackboard ally scanned pdf",
      "blackboard learn pdf accessibility",
    ],
    eyebrow: "Higher-ed guide · Blackboard Ally",
    h1: "Fix red Blackboard Ally PDF scores.",
    h1Aside: "Fast cleanup for course readings and handouts.",
    intro:
      "Blackboard Learn Ultra and Original courses display Anthology Ally's red, orange, and green dials beside every uploaded PDF. While Ally's inline Quick Fix can patch a missing document title or run basic OCR, fixing untagged PDFs, missing table headers, skipped heading levels, and crooked scans still stalls instructors unless the PDF itself is rebuilt cleanly.",
    updatedAt: SEO_LAST_UPDATED,
    takeaways: [
      "Red gauges (0–33%) almost always mean an image-only scan or completely untagged PDF with zero headings or alt text.",
      "Orange gauges (34–66%) usually stem from partial tagging, missing table header cells (<TH>), skipped heading levels, missing image descriptions, or low contrast.",
      "If you still have the original Word document, fix it in Word and re-export; when you only have the PDF (scans, publisher handouts, legacy syllabi), rebuild it cleanly in PDFtoUA.",
      "Uploading the rebuilt PDF directly inside Blackboard Ally's Instructor Feedback Panel updates the score automatically in seconds.",
    ],
    sections: [
      {
        id: "ally-score-thresholds",
        heading: "Decoding Blackboard Ally's red, orange, and green PDF scores",
        summary:
          "Blackboard Ally weights structural blockers heaviest—an untagged or scanned PDF cannot reach green no matter how many individual metadata fields you patch.",
        table: {
          caption: "Blackboard Ally PDF gauge levels and root causes",
          headers: ["Ally gauge", "Score range", "Most common PDF causes", "Fastest path to green"],
          rows: [
            ["Low (Red)", "0% – 33%", "Image-only scan (0%), completely untagged PDF, missing language/title/headings", "Rebuild in PDFtoUA (OCR + full ISO 14289-1 tag tree in one pass)"],
            ["Medium (Orange)", "34% – 66%", "Tables missing <TH> headers, images without alt text, poor contrast, broken heading order", "Fix in original Word file if available, or rebuild & verify alt text in Review Studio"],
            ["High (Light Green)", "67% – 99%", "Minor remaining image alt text, small contrast gap, or heading skip", "Inspect specific flagged item in Ally panel or rebuild cleanly"],
            ["Perfect (Dark Green)", "100%", "All automated structural, metadata, contrast & alt-text checks clear", "Spot-check reading order and alt-text quality for students"],
          ],
        },
      },
      {
        id: "blackboard-replacement-workflow",
        heading: "How to clear a red Blackboard Ally PDF in 4 steps",
        summary:
          "You never have to delete your Blackboard Content Item or break student links—replace the underlying PDF directly through Ally's Instructor Feedback Panel.",
        steps: [
          {
            title: "Open the Instructor Feedback Panel",
            detail: "In Blackboard Learn (Ultra or Original), click the red or orange gauge next to the PDF to see which checks Ally flagged, then download the original PDF.",
          },
          {
            title: "Rebuild the file in PDFtoUA",
            detail: "Drop the PDF into /fix. PDFtoUA reads scanned and digital pages, restores headings, table headers, spoken math, contrast (>= 4.5:1), language, title, and cropped figures, and passes all 87 automated ISO 14289-1 checks.",
          },
          {
            title: "Confirm figure descriptions in Review Studio",
            detail: "Check the Images tab to refine any technical diagram descriptions or mark purely decorative borders, and preview the reading order.",
          },
          {
            title: "Upload into Blackboard Ally's replacement drop zone",
            detail: "Return to the Blackboard Ally panel, click Browse or drag accessible.pdf into the replacement area, and wait a few seconds for Ally to re-score the course file.",
          },
        ],
      },
      {
        id: "blackboard-ultra-documents",
        heading: "Using PDFtoUA's HTML output inside Blackboard Ultra Documents",
        summary:
          "For text-heavy syllabi and assignment briefs in Blackboard Learn Ultra, pasting clean semantic HTML directly into an Ultra Document often gives students better mobile readability than any PDF.",
        paragraphs: [
          "Every PDFtoUA fix includes both accessible.pdf and clean semantic HTML, so Blackboard faculty can choose per reading whether to overwrite the PDF in Ally or paste clean structured text directly into a Blackboard Ultra Document.",
        ],
      },
    ],
    conversion: {
      eyebrow: "Built for Blackboard Learn faculty",
      heading: "Fix an entire Blackboard course in one afternoon.",
      headingAside: "1st doc free (≤5p) · $89 for 300 pages.",
      body: "No Windows Acrobat plugins and no waiting on central IT tickets. Pages never expire across semesters.",
      primaryLabel: "Get started",
      secondaryHref: "/canvas-ally-pdf-fixer",
      secondaryLabel: "See all 8 Ally checks mapped",
    },
    faqs: [
      {
        q: "Why does Blackboard Ally say 'This PDF is scanned' with a 0% score?",
        a: "A 0% scanned score means the PDF consists purely of flat page pictures with no selectable text layer, so screen readers read nothing at all. PDFtoUA runs Vision OCR, straightens rotated pages, splits two-page book scans, and rebuilds full structural tags.",
      },
      {
        q: "Does Blackboard Ally's Alternative Formats feature make my original PDF compliant?",
        a: "No. While Ally's Alternative Formats (auto-generated HTML, audio, ePub) help students in a pinch, they are generated directly from your source file—garbage in, garbage out. A scanned or badly structured source PDF produces broken alternative formats and still fails ADA Title II audits.",
      },
      {
        q: "Can Blackboard Ally's built-in Quick Fix repair missing table headers?",
        a: "No. Ally can prompt for basic document title, language, OCR, and simple alt text, but it cannot add semantic <TH> table header scope, fix skipped heading levels, or untangle multi-column reading order inside a finished PDF.",
      },
      {
        q: "Will my students see the red Ally dial while I'm fixing course PDFs?",
        a: "No—the red/orange/green accessibility gauge is only visible to instructors and course administrators. Students only see the Alternative Formats download icon.",
      },
      {
        q: "Does this workflow also apply to D2L Brightspace and Moodle sites running Ally?",
        a: "Yes. Anthology Ally evaluates the exact same ISO 14289-1 and WCAG criteria across Blackboard, Canvas, Brightspace, and Moodle.",
      },
      {
        q: "What if a Blackboard course PDF is over 50 pages long?",
        a: "PDFtoUA supports files up to 150 pages and automatically processes 51–150 page files in clean 50-page ranges—or you can split multi-chapter course packets by week so students download smaller accessible files.",
      },
    ],
    relatedLinks: [
      { href: "/canvas-ally-pdf-fixer", label: "Ally PDF error breakdown", note: "All 8 Anthology Ally checks explained" },
      { href: "/guides/scanned-course-syllabi", label: "Scanned course syllabi guide", note: "Handling two-page spreads & photocopies" },
      { href: "/guides/stem-math-pdfs", label: "STEM & math PDFs guide", note: "Equations & lab charts for screen readers" },
      { href: "/guides/canvas-lms", label: "Canvas LMS accessibility guide", note: "Comparable workflow for Canvas courses" },
      { href: "/free-pdf-accessibility-checker", label: "ISO 14289-1 PDF checker", note: "Check any course PDF before uploading" },
    ],
  },

  "scanned-course-syllabi": {
    slug: "scanned-course-syllabi",
    path: "/guides/scanned-course-syllabi",
    category: "Higher Ed & LMS",
    readingTime: "6 min read",
    standards: ["PDF/UA-1 (ISO 14289-1)", "WCAG 2.1 AA", "ADA Title II"],
    title: "How to Convert a Scanned Syllabus PDF into an Accessible Canvas Page",
    metaTitle: "Convert a Scanned Syllabus PDF into an Accessible Canvas Page",
    metaDescription:
      "Turn crooked, image-only scanned syllabi and book chapters into clean Canvas LMS HTML pages and rebuilt PDF/UA-1 files — test your 1st file (<=5 pages) free.",
    keywords: [
      "convert scanned pdf to canvas page",
      "make scanned syllabus accessible canvas",
      "fix blackboard ally low pdf score",
      "two page spread pdf accessibility",
      "scanned syllabus canvas ally",
    ],
    eyebrow: "Higher-ed guide · Scanned syllabi & Canvas",
    h1: "Convert a scanned syllabus PDF into a Canvas Page.",
    h1Aside: "Plus a rebuilt PDF/UA-1 passing all 87 automated checks.",
    intro:
      "Image-only scanned syllabi and book chapters score 0% in Canvas Ally, fail WCAG 1.4.5, and break mobile zoom for over 91% of screen-reader users reading on phones. Universities including Ohio State, Utah State, and CSUN explicitly recommend converting course PDFs into native Canvas Pages whenever possible — and PDFtoUA delivers both a paste-ready Canvas HTML snippet and a rebuilt PDF/UA-1 file from one upload (first file up to 5 pages free).",
    updatedAt: SEO_LAST_UPDATED,
    takeaways: [
      "Plain OCR only embeds invisible text behind a low-contrast photocopy—it still fails tagging, heading hierarchy, reading order, table headers, and contrast checks.",
      "Two-page textbook spreads photographed side by side cause screen readers to merge left-page lines directly into right-page lines unless split before extraction.",
      "PDFtoUA automatically detects sideways/upside-down scans, splits two-page spreads left to right, strips repeated JSTOR/ERIC library stamps, and rebuilds high-contrast text.",
      "Because scanned pages have no original text layer to count against, side-by-side inspection in Review Studio is essential to spot-check names, dates, and numbers.",
    ],
    sections: [
      {
        id: "why-basic-ocr-fails",
        heading: "Why Adobe Acrobat OCR alone still leaves scanned PDFs inaccessible",
        summary:
          "Standard 'Recognize Text' OCR layers hidden characters underneath the blurry scanned picture—meaning low-vision readers still see crooked grey ink, screen readers hear no headings or table structure, and footnotes interrupt paragraphs mid-sentence.",
        table: {
          caption: "Basic OCR vs. full semantic remediation on scanned course readings",
          headers: ["Scan problem", "Basic Acrobat / Ally OCR", "PDFtoUA semantic rebuild"],
          rows: [
            ["Two-page textbook photocopy spread", "Reads straight across the gutter from left page to right page", "Automatically splits two-up spreads left to right before reading"],
            ["Sideways or upside-down pages", "Often produces garbled characters or unreadable rotation", "Detects orientation and rotates pages upright automatically"],
            ["JSTOR / ERIC / ProQuest cover & side stamps", "Read aloud verbatim on every single page", "Stripped or marked decorative (/Artifact) cleanly"],
            ["Faded grey photocopy contrast", "Retains blurry low-contrast source scan image", "Rebuilt into crisp >= 17.7:1 Unicode typography + mobile HTML"],
            ["Footnotes, headings & grading tables", "Flat untagged wall of paragraphs", "Strict H1–H6 headings, linked footnotes & scoped <TH> tables"],
            ["Embedded figures & historical plates", "Often ignored or tagged as full-page images", "Cropped cleanly with AI-drafted alt text ready for faculty review"],
          ],
        },
      },
      {
        id: "quality-check-for-scans",
        heading: "How to review a remediated scan accurately in under 3 minutes",
        summary:
          "Every scanned page carries inherent OCR risk on faded numerals, diacritics, or handwritten margin marks—PDFtoUA explicitly flags scanned pages in Review Studio so you verify only what needs human eyes.",
        steps: [
          {
            title: "Check if a born-digital library version exists first",
            detail: "Before scanning or fixing a photocopy, check if your university library already licenses a born-digital HTML or accessible EPUB/PDF edition—always prefer clean publisher sources when available.",
          },
          {
            title: "Rebuild the scan in PDFtoUA",
            detail: "Upload your scanned PDF (up to 150 pages; split full books by chapter). On our 1976 NASA CR-2674 benchmark scan, PDFtoUA took 346 failed ISO 14289-1 checks down to 0 failed checks.",
          },
          {
            title: "Use Side-by-Side Review Studio on flagged scanned pages",
            detail: "Compare the original scanned image on the left against the extracted text on the right—pay special attention to dates, citations, author names, grading percentages, and non-English terms.",
          },
          {
            title: "Confirm figure descriptions and download",
            detail: "Approve or edit alt text on any cropped illustrations or charts, rebuild for free if you made edits, and upload accessible.pdf to your LMS.",
          },
        ],
      },
    ],
    conversion: {
      eyebrow: "Built for scanned course reserves & Canvas Pages",
      heading: "Turn 0% scans into Canvas Pages & PDF/UA-1.",
      headingAside: "1st doc free (<=5 pages) · no OCR surcharge.",
      body: "Test your first syllabus (up to 5 pages) free, then fix an entire semester (300 pages) for $89 — zero OCR surcharge and zero subscription.",
      primaryLabel: "Try 1 scanned syllabus free",
      secondaryHref: "/examples",
      secondaryLabel: "Inspect real scanned output",
    },
    faqs: [
      {
        q: "Does PDFtoUA charge extra per page for scanned PDFs that require OCR?",
        a: "No. Every page is strictly 1 page = 1 credit — your first complete document (up to 5 pages) is free, and non-expiring packs run from $0.40/page (Starter $24 / 60p) down to $0.18/page (Department $899 / 5,000p), whether it is digital text or a crooked 1970s photocopy.",
      },
      {
        q: "How does PDFtoUA handle two-page textbook scans where two book pages appear on one landscape sheet?",
        a: "Our preprocessor detects two-page spreads automatically and splits each sheet left-to-right before reading, so paragraphs, columns, and page order stay intact instead of merging across the center binding.",
      },
      {
        q: "Why doesn't PDFtoUA show word-match counts on scanned pages?",
        a: "Word and number match verification compares rebuilt text against the original PDF's embedded digital text layer. Because an image-only scan has no reliable original text layer (or only broken invisible OCR), PDFtoUA honestly excludes scanned pages from automated word matching and flags them for quick side-by-side eye review in Studio.",
      },
      {
        q: "Can PDFtoUA fix scans that have faded grey text or dark photocopier shadows around the edges?",
        a: "When the letters are still legible at high zoom, vision OCR reads through photocopy margins, dark binder shadows, and skew, then compiles clean black-on-white high-contrast Unicode text (>= 17.7:1 contrast). If a page is severely degraded or illegible even to human eyes, start from a clearer scan and spot-check flagged scanned pages side by side in Review Studio.",
      },
      {
        q: "What if a scanned syllabus or chapter includes highlighted or handwritten margin notes?",
        a: "Printed body text extracts cleanly; highlighted passages and neat annotations may be read, while messy cursive handwriting in margins can produce stray text. Spot-check those pages in Review Studio and delete any stray margin notes before clicking Rebuild.",
      },
      {
        q: "Should I upload a 350-page scanned textbook as one PDF?",
        a: "No—split textbooks by assigned chapter (under 150 pages each, ideally under 50 pages per chapter). Smaller per-chapter PDFs load faster for students, stay within PDFtoUA's 150-page limit, and align neatly with weekly LMS modules.",
      },
    ],
    relatedLinks: [
      { href: "/examples", label: "See real 1976 NASA scan before/after", note: "346 failed checks → 0 failed checks" },
      { href: "/canvas-ally-pdf-fixer", label: "Canvas Ally PDF Fixer", note: "Clear 0% scanned file alerts in Canvas" },
      { href: "/guides/blackboard-ally", label: "Blackboard Ally guide", note: "Fix scanned readings in Blackboard Learn" },
      { href: "/guides/stem-math-pdfs", label: "Accessible STEM & math PDFs", note: "Scanned calculus & physics handouts" },
      { href: "/pdf-accessibility-errors/tagged-pdf-failed", label: "Fix 'Tagged PDF — Failed'", note: "Why OCR alone doesn't tag a scan" },
    ],
  },

  "stem-math-pdfs": {
    slug: "stem-math-pdfs",
    path: "/guides/stem-math-pdfs",
    category: "Higher Ed & LMS",
    readingTime: "7 min read",
    standards: ["PDF/UA-1 Clause 7.7", "WCAG 2.1 AA", "W3C MathML"],
    title: "Accessible STEM, Math & Science PDFs: Equations, Charts & LaTeX",
    metaTitle: "Accessible STEM & Math PDFs: Equations, MathML & LaTeX Guide",
    metaDescription:
      "How to make calculus, physics, chemistry, economics, and LaTeX PDFs accessible for screen readers using PDF/UA-1 <Formula> spoken descriptions and W3C MathML HTML.",
    keywords: [
      "accessible math pdf",
      "accessible stem pdf",
      "latex accessible pdf",
      "pdf/ua formula tag alt text",
      "accessible equations screen reader mathml",
    ],
    eyebrow: "Higher-ed guide · STEM & Math",
    h1: "Accessible STEM and math PDFs.",
    h1Aside: "Equations spoken clearly and diagrams cropped cleanly.",
    intro:
      "Standard PDF accessibility tools fall apart on STEM documents: fractions split into meaningless vertical numbers, Greek symbols read as gibberish Private Use Area characters, matrices break into scattered text boxes, and LaTeX exports ship completely untagged. PDFtoUA tags recognized equations with spoken descriptions in PDF/UA-1 and native W3C MathML in HTML, and crops charts and diagrams into Review Studio for fast faculty verification.",
    updatedAt: SEO_LAST_UPDATED,
    takeaways: [
      "Default LaTeX (pdflatex / xelatex) produces untagged PDFs with custom math font encodings that screen readers cannot pronounce accurately.",
      "Under ISO 14289-1 Clause 7.7 (Matterhorn CP 19), equations in PDF/UA-1 must be tagged inside <Formula> elements carrying natural spoken /Alt text.",
      "In HTML, native W3C <math> (MathML) paired with aria-label provides structured math markup designed for assistive-technology navigation alongside spoken descriptions; spot-check critical equations in Review Studio and test in students' screen readers.",
      "Scientific charts, free-body diagrams, circuits, and chemical structures need concise domain-accurate alt text—PDFtoUA crops extracted figures into Review Studio so faculty can approve or refine descriptions in seconds.",
    ],
    sections: [
      {
        id: "why-stem-pdfs-break-screen-readers",
        heading: "Why math, physics, and LaTeX PDFs fail blind and low-vision students",
        summary:
          "Visual math typesetting places numerators, exponents, integral limits, and matrix entries at arbitrary 2D coordinates—without semantic <Formula> tags or MathML, screen readers read linear garbage.",
        bullets: [
          "Broken math font CMaps: legacy Computer Modern and Type 3 math fonts map symbols like ∑, ∫, ≤, and α to Private Use Area code points that read aloud as silence or 'box'.",
          "Flattened fractions and exponents: x² + 1/2 frequently gets read as 'x 2 plus 1 2', making exam problems and formulas completely ambiguous.",
          "Multi-column arXiv and IEEE journal papers: untagged two-column papers cause screen readers to read line 1 of column A straight into line 1 of column B.",
          "Unlabeled plots and chemical diagrams: graphs containing data trends, axes, and equilibrium reactions often get exported as dozens of untagged vector path fragments instead of a single <Figure>.",
        ],
      },
      {
        id: "dual-math-output",
        heading: "Spoken <Formula> in PDF/UA-1 + native W3C MathML in HTML",
        summary:
          "Because PDF/UA-1 readers rely on <Formula> spoken text while modern browsers and assistive tech excel at interactive MathML, PDFtoUA delivers both from one upload.",
        table: {
          caption: "How STEM elements are rebuilt across PDFtoUA deliverables",
          headers: ["STEM element", "In accessible.pdf (PDF/UA-1)", "In page.html (WCAG 2.1 AA)"],
          rows: [
            ["Inline & display equations", "Crisp rendered math tagged <Formula> with spoken /Alt text", "Native W3C <math> MathML + spoken aria-label"],
            ["Multi-column research layout", "Ordered column-by-column in clean single/reflowed reading flow", "Responsive single-column HTML reflowing cleanly to 320px"],
            ["Plots, circuits & lab diagrams", "Cropped <Figure> with /BBox and reviewed /Alt description", "Cropped high-DPI PNG inside <figure> with alt & figcaption"],
            ["Data & periodic/lab tables", "Regularized <Table> with <TH> /Scope attributes", "Keyboard-scrollable <table> with W3C H43 headers"],
            ["Code listings & algorithms", "Monospace tagged blocks preserving indentation", "Semantic <pre><code> blocks with high contrast"],
          ],
        },
      },
      {
        id: "alt-text-for-science-diagrams",
        heading: "Writing concise alt text for charts, graphs, and diagrams",
        summary:
          "Good STEM alt text states the chart type, axes/variables, and key scientific takeaway—never waste time transcribing every decorative gridline.",
        bullets: [
          "Function graphs & data plots: Name the graph type, x- and y-axis labels/units, domain/range, and core trend (e.g., 'Line graph of reaction rate in mol/s versus temperature from 20°C to 80°C, peaking at 45°C then dropping sharply').",
          "Free-body diagrams & circuits: List components and force/current directions concisely in logical sequence.",
          "Complex data plots with exact numbers: Put the high-level trend in alt text and accompany it with a short data table or surrounding caption.",
          "In Review Studio: Open the Images tab to edit AI-drafted STEM descriptions directly beside each cropped figure and click Rebuild for free.",
        ],
        callout: {
          tone: "warn",
          title: "Honest expectation check for dense scanned math & proofs",
          body: "Standard syllabus equations, algebra, and clean digital LaTeX extract well into spoken PDF/UA-1 <Formula> tags and interactive W3C MathML HTML. However, crooked scans of dense multi-line calculus proofs, nested matrices, or handwritten derivations can still misread symbols — always test 1 short sample (<=5 pages) free first, favor the MathML HTML page for blind STEM students, and spot-check critical equations in Review Studio.",
        },
      },
    ],
    conversion: {
      eyebrow: "Built for STEM faculty & instructional designers",
      heading: "Test 1 STEM handout free before fixing a full course.",
      headingAside: "1st doc free (≤5p) · MathML HTML + PDF/UA-1.",
      body: "Verify spoken PDF/UA-1 formulas, interactive W3C MathML HTML, and cropped diagram descriptions side by side in Review Studio — zero STEM surcharge.",
      primaryLabel: "Try 1 STEM PDF free",
      secondaryHref: "/canvas-ally-pdf-fixer",
      secondaryLabel: "Fix course PDFs in Canvas",
    },
    faqs: [
      {
        q: "Can PDFtoUA make an existing LaTeX-compiled PDF accessible without editing my .tex source?",
        a: "Yes. While the LaTeX Project's experimental tagpdf workflows require modern engines and careful package compatibility, PDFtoUA works directly on your compiled PDF—extracting equations, headings, multi-column text, tables, footnotes, and cropped figures into a verified PDF/UA-1 and MathML HTML page.",
      },
      {
        q: "Can I edit the spoken math description if an equation uses specialized notation?",
        a: "Yes. Inside Review Studio you can inspect the reading order and edit spoken descriptions (for example, clarifying whether 'v' means velocity or volume, or reading a physics notation in your course's exact convention) and rebuild for free.",
      },
      {
        q: "Does PDFtoUA charge a higher rate for STEM math PDFs?",
        a: "No. While manual remediation vendors often charge $15 to $30+ per page for math and science PDFs, PDFtoUA uses the exact same 1 credit = 1 page rate ($0.18–$0.40/page with non-expiring packs, first doc ≤5p free).",
      },
      {
        q: "Which format should I give blind STEM students: the PDF/UA-1 or the MathML HTML page?",
        a: "Give students both whenever possible. Many blind STEM students using MathML-capable screen readers prefer native MathML in HTML for stepping inside fractions, integrals, and exponents—while the PDF/UA-1 keeps offline and LMS downloads accessible. Note that pasting into Canvas's rich-text editor strips MathML, so host or upload the standalone HTML page (or Canvas snippet file from the ZIP) when native MathML is required.",
      },
      {
        q: "How does PDFtoUA handle two-column arXiv or IEEE papers?",
        a: "Our column-zone detector separates multi-column pages into clean sequential reading order before tagging, ensuring figures, equations, and references stay in the right flow.",
      },
      {
        q: "Does PDFtoUA preserve chemical formulas and superscripts/subscripts?",
        a: "Yes. Inline superscripts, subscripts, Greek letters, and mathematical expressions are extracted into proper Unicode and math structures rather than flattened plain text.",
      },
    ],
    relatedLinks: [
      { href: "/canvas-ally-pdf-fixer", label: "Canvas Ally PDF Fixer", note: "Clear red STEM dials in Canvas courses" },
      { href: "/pdf-to-accessible-html", label: "PDF to accessible HTML (MathML)", note: "Explore our W3C MathML HTML output" },
      { href: "/pdf-accessibility-errors/character-encoding-tounicode-failed", label: "Fix font CMap / PUA errors", note: "Why LaTeX math symbols fail PAC 2026" },
      { href: "/pdf-accessibility-errors/figure-missing-alt-text-or-bbox", label: "Fix Figure alt-text & BBox errors", note: "ISO 14289-1 Clause 7.3 reference" },
      { href: "/guides/scanned-course-syllabi", label: "Scanned course readings", note: "Fixing photocopied STEM problem sets" },
    ],
  },
};
