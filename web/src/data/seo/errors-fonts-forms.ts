import { SEO_LAST_UPDATED, type PdfErrorPageSpec } from "./types";

export const FONTS_LINKS_FORMS_ERRORS: Record<string, PdfErrorPageSpec> = {
  "character-encoding-tounicode-failed": {
    slug: "character-encoding-tounicode-failed",
    path: "/pdf-accessibility-errors/character-encoding-tounicode-failed",
    category: "Fonts, Links & Forms",
    errorLabel: "Character encoding failed (garbled copy-paste text)",
    exactMessages: [
      "Character encoding — Failed",
      "Glyph cannot be mapped to Unicode",
      "Font missing ToUnicode CMap",
      "Text cannot be copied or read reliably",
      "veraPDF 7.21.7-1: Font glyph cannot be mapped to Unicode",
    ],
    metaTitle: "Fix 'Character Encoding — Failed' & veraPDF 7.21.7-1 Garbled Text",
    metaDescription:
      "Plain-English guide to fixing Adobe Acrobat's 'Character encoding — Failed' and PAC 2026 / veraPDF 7.21.7-1 'Glyph cannot be mapped to Unicode' errors.",
    keywords: [
      "character encoding failed acrobat",
      "verapdf 7.21.7-1 tounicode",
      "glyph cannot be mapped to unicode pac 2026",
      "pdf copies gibberish accessibility",
      "fix font unicode mapping pdf",
    ],
    h1: "Character encoding failed (garbled text).",
    h1Aside: "Why your PDF looks crisp on screen but copies as gibberish.",
    bluf:
      "'Character encoding — Failed' (or PAC 2026 and veraPDF's 'Glyph cannot be mapped to Unicode') means the PDF draws the right shapes on screen, but the hidden character map behind a font is missing or broken. Copy-pasting produces random symbols, search stops working, and screen readers skip words or read gibberish.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clause 7.21.7",
    matterhornCheckpoint: "Checkpoint 31",
    wcagCriterion: "WCAG 2.1 SC 1.3.1 (Info & Relationships) & SC 4.1.2",
    flaggedBy: ["Adobe Acrobat Checker", "PAC 2026", "veraPDF (Rule 7.21.7-1)", "PDFtoUA Audit"],
    screenReaderImpact:
      "Words look completely normal to sighted readers, yet a screen reader drops 'fi' and 'fl' ligatures (reading 'o ce' instead of 'office'), skips custom bullet symbols, turns minus signs into blanks, or reads whole paragraphs as meaningless punctuation.",
    screenReaderBefore:
      "Screen reader announces: 'The o ce will be closed on July   ve'—silently dropping the 'ffi' and 'fi' ligatures and skipping accented letters.",
    screenReaderAfter:
      "Screen reader announces: 'The office will be closed on July five'—every letter, bullet, accent, and math symbol maps cleanly to standard Unicode text.",
    rootCauses: [
      "Custom decorative fonts, icon fonts (Wingdings, Webdings), or older PostScript Type 1 fonts were exported without a Unicode character map.",
      "Design software (especially older InDesign, Illustrator, Canva, or LaTeX setups) merged letter pairs like 'fi', 'fl', and 'ffi' into unmapped ligature glyphs.",
      "A document was printed through a generic PDF printer driver that turned fonts into broken custom encodings.",
    ],
    manualFixSourceSteps: [
      {
        title: "Switch to standard Unicode OpenType or TrueType fonts",
        detail: "Replace legacy PostScript Type 1 fonts, Wingdings bullet characters, and novelty web fonts with modern Unicode fonts (such as Calibri, Aptos, Arial, Georgia, Noto Sans, or Inter) and re-export directly to PDF.",
      },
      {
        title: "Disable custom ligatures if an older font breaks 'fi' and 'fl'",
        detail: "In InDesign or Word font advanced settings, turn off discretionary ligatures if you notice words like 'official' or 'profile' breaking when copied out of the exported PDF.",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Test by copying a paragraph into Notepad",
        detail: "Highlight text from the flagged page and paste it into a plain text editor. Whatever looks garbled, dropped, or replaced by empty boxes is the exact font causing the failure.",
      },
      {
        title: "Try Acrobat Preflight's Unicode font fixup",
        detail: "Open Print Production → Preflight → Single Fixups, search for 'Unicode' or 'Embed', and test 'Embed missing fonts' or 'Create ToUnicode CMap'. Note that if the font itself lacks mapping data, Preflight cannot guess the letters.",
      },
      {
        title: "Re-recognize or rebuild stubborn font pages",
        detail: "When a legacy font has zero recoverable character data inside the file, re-exporting from the original source file or rebuilding the document cleanly through PDFtoUA is the fastest reliable fix.",
      },
    ],
    automatedRebuildDetail:
      "PDFtoUA detects broken font encodings automatically—even running visual recognition when a PDF's text layer produces gibberish—and recompiles every word using fully embedded modern Unicode fonts so copy-paste, search, and screen readers work on every single character.",
    verificationChecklist: [
      "Copying any paragraph from the PDF and pasting it into plain text produces 100% clean, readable spelling (including 'fi', 'fl', accents, and dashes).",
      "Pressing Ctrl+F finds words containing 'fi', 'fl', and accented characters reliably.",
      "Both Adobe Acrobat's Character Encoding check and PAC 2026 / veraPDF Fonts checks show green.",
    ],
    conversion: {
      eyebrow: "PDF copies gibberish or fails font checks?",
      heading: "Rebuild with clean embedded Unicode fonts.",
      headingAside: "1st doc free (≤5p) · packs from $24.",
      body: "Even when a legacy font's text map is broken beyond Acrobat Preflight's reach, PDFtoUA recovers the words and outputs clean PDF/UA-1 and HTML.",
      primaryLabel: "Get started",
      secondaryHref: "/pdf-accessibility-errors/font-not-embedded-or-cidset-missing",
      secondaryLabel: "Font embedding errors",
    },
    faqs: [
      {
        q: "How can I quickly spot a character encoding problem without any special tool?",
        a: "Select a few sentences in your PDF, press Ctrl+C, and paste them into Notepad or a browser search bar. If words come out as boxes, random symbols, or missing 'fi'/'fl' letters, your PDF has a broken character encoding.",
      },
      {
        q: "Why do custom bullet icons (like checkmarks or arrows) fail character encoding checks?",
        a: "Symbol fonts like Wingdings put a checkmark where a normal letter lives without mapping it to a real Unicode bullet character. Replace them with standard Word bullets or real Unicode symbols.",
      },
      {
        q: "Can Adobe Acrobat's 'Fix' button solve 'Character encoding — Failed'?",
        a: "Usually no—Acrobat's quick-fix button is grayed out or fails on broken font maps because Acrobat doesn't know what letters the unmapped shapes represent. Re-exporting with Unicode fonts or rebuilding the document solves it permanently.",
      },
      {
        q: "Why did my LaTeX or academic journal PDF fail this check?",
        a: "Older LaTeX PDFs often use Computer Modern Type 1 or custom math symbol fonts without complete Unicode maps, causing screen readers to drop ligatures, accents, and Greek characters.",
      },
      {
        q: "Does fixing character encoding also improve Google search indexing of my public PDF?",
        a: "Yes! Search engines and internal site search rely on the exact same hidden Unicode text map—fixing garbled encodings makes your public PDFs searchable again.",
      },
    ],
    relatedLinks: [
      { href: "/pdf-accessibility-errors/font-not-embedded-or-cidset-missing", label: "Font not embedded", note: "Embedding fonts cleanly for PDF/UA" },
      { href: "/pdf-accessibility-errors/math-formula-missing-spoken-alt", label: "Math formula accessibility", note: "Fixing garbled equations & Greek letters" },
      { href: "/pdf-accessibility-errors/scanned-image-only-pdf-failed", label: "Scanned image-only PDF", note: "When there is no selectable text at all" },
      { href: "/free-pdf-accessibility-checker", label: "ISO 14289-1 PDF Checker", note: "Spot broken font encodings immediately" },
    ],
  },

  "untagged-link-or-form-annotation": {
    slug: "untagged-link-or-form-annotation",
    path: "/pdf-accessibility-errors/untagged-link-or-form-annotation",
    category: "Fonts, Links & Forms",
    errorLabel: "Untagged link or form field annotation",
    exactMessages: [
      "Tagged annotations — Failed",
      "Tagged form fields — Failed",
      "Link annotation is not nested inside a Link structure element",
      "Widget annotation not nested inside a Form structure element",
      "veraPDF 7.18.1-2 / 7.18.5-1: Annotation not nested inside Link or Form tag",
    ],
    metaTitle: "Fix 'Tagged Annotations — Failed' & Untagged Links/Forms in PDF",
    metaDescription:
      "Plain-English guide to fixing untagged hyperlinks and form fields (veraPDF 7.18.1-2) in Adobe Acrobat Pro, PAC 2026, Word, and InDesign for keyboard users.",
    keywords: [
      "tagged annotations failed acrobat",
      "verapdf 7.18.1-2 annotation nesting",
      "tagged form fields failed acrobat",
      "link annotation not nested inside link pac 2026",
      "widget annotation not nested inside form",
    ],
    h1: "Untagged link or form field annotation.",
    h1Aside: "Why clickable links and fill-in boxes vanish for keyboard users.",
    bluf:
      "'Tagged annotations — Failed' or 'Tagged form fields — Failed' means your PDF has clickable links, email addresses, or fillable form boxes floating on the page without being wired into the document's tag tree. Sighted mouse users can click them, but screen-reader and keyboard users either skip right past them or hear unlabeled blanks.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clause 7.18",
    matterhornCheckpoint: "Checkpoint 28",
    wcagCriterion: "WCAG 2.1 SC 1.3.1, SC 2.4.4 (Link Purpose) & SC 4.1.2 (Name, Role, Value)",
    flaggedBy: ["Adobe Acrobat Checker", "PAC 2026", "veraPDF (Rules 7.18.1-2 & 7.18.5-1)", "PDFtoUA Audit"],
    screenReaderImpact:
      "When a hyperlink or form field sits outside the tag tree, blind readers stepping line by line through a paragraph miss the link completely—or discover 15 unlabelled form fields dumped randomly at the very end of the document with no clue which prompt goes with which box.",
    screenReaderBefore:
      "Screen reader reads 'Please submit your application online' as plain dead text, completely skipping the clickable link—or lands on 'Edit text, blank' with no field label.",
    screenReaderAfter:
      "Screen reader announces: 'Please submit your application online, link: County Permit Application Portal' and 'Applicant Full Name, edit text, required.'",
    rootCauses: [
      "Clickable hyperlinks or fillable form fields were added inside Adobe Acrobat AFTER the PDF was originally exported, leaving them detached from the existing tag tree.",
      "Adobe Acrobat's Prepare Form tool created text boxes and checkboxes automatically without placing them inside matching Form tags or adding Tooltips.",
      "Canva, Chrome Print-to-PDF, or email-to-PDF exports drew clickable link rectangles without wiring them into a Link tag.",
    ],
    manualFixSourceSteps: [
      {
        title: "Create hyperlinks directly inside Word, Google Docs, or InDesign",
        detail: "Insert real hyperlinks with meaningful link text in your source document (Ctrl+K / Cmd+K) instead of painting link hotspots on top of the finished PDF later.",
      },
      {
        title: "Keep forms as accessible web forms whenever you don't legally need a PDF",
        detail: "For intakes, surveys, and registrations, a native HTML web form is easier to fill on phones and requires zero manual PDF tag wiring.",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Find unmarked links and form widgets in the Tags panel",
        detail: "Open the Tags panel, click the Options menu → Find → choose 'Unmarked Links' (or 'Unmarked Annotations'), and click Find.",
      },
      {
        title: "Tag each link or form field into its matching spot in the tree",
        detail: "Click 'Tag Element' to wrap the annotation in a Link tag (for URLs) or Form tag (for fillable inputs), then drag it into the exact paragraph where it belongs in reading order.",
      },
      {
        title: "Add a Tooltip to every fillable form field",
        detail: "Open Prepare a Form, double-click each input box, and type a clear label in the Tooltip box (e.g., 'Street Address')—that Tooltip is what screen readers announce out loud.",
      },
    ],
    automatedRebuildDetail:
      "PDFtoUA binds every hyperlink cleanly inside a tagged Link element with descriptive text, converts fillable forms into properly tagged AcroForm fields with matching Tooltips and structure tab order, AND delivers a responsive web-form HTML version automatically.",
    verificationChecklist: [
      "Every clickable web link and email address sits inside a Link tag in the exact sentence where it appears.",
      "Every fillable text box, checkbox, and signature box sits inside a Form tag with a plain-English Tooltip label.",
      "Pressing Tab steps cleanly through links and form fields in top-to-bottom reading order.",
    ],
    conversion: {
      eyebrow: "PDF application or permit form failing checks?",
      heading: "Tag every link and fillable field automatically.",
      headingAside: "1st doc free (≤5p) · packs from $24.",
      body: "Get a fillable PDF/UA-1 form with properly wired fields and Tooltips plus a mobile-friendly accessible HTML web form in the same download.",
      primaryLabel: "Get started",
      secondaryHref: "/accessible-pdf-forms",
      secondaryLabel: "How PDFtoUA handles forms",
    },
    faqs: [
      {
        q: "Why did adding one link in Adobe Acrobat break accessibility on a previously passing PDF?",
        a: "Drawing a link with Acrobat's Link tool creates a visual hotspot on the page without attaching it to the Tags tree. Every time you add a link or form field in Acrobat, you have to wire it into the Tags panel manually (or rebuild cleanly).",
      },
      {
        q: "What is the difference between a form field's 'Name' and its 'Tooltip' in Adobe Acrobat?",
        a: "The field Name is an internal identifier (like `txt_addr_1`), while the Tooltip is the human-readable label screen readers actually speak out loud (like 'Mailing street address'). Every fillable field MUST have a clear Tooltip.",
      },
      {
        q: "Do URLs inside a PDF also need Alternate Text?",
        a: "If the visible link text already clearly describes the destination (e.g., '2026 Resident Parking Permit Application'), no extra link description is strictly needed—though PAC 2026 and veraPDF check that Link annotations have an accessible name/Contents entry.",
      },
      {
        q: "Why did 'Tagged form fields — Failed' show up on a flat PDF that isn't even fillable?",
        a: "Sometimes a stray invisible form widget, digital signature box, or leftover submit button hides off to the edge of a page. Open Prepare a Form in Acrobat to inspect and remove orphaned widgets.",
      },
      {
        q: "Will PDFtoUA keep my application form fillable?",
        a: "Yes! On standard fillable AcroForm and flat application forms, PDFtoUA builds properly tagged fillable PDF/UA-1 form fields alongside a clean interactive web-form HTML version.",
      },
    ],
    relatedLinks: [
      { href: "/pdf-accessibility-errors/form-field-missing-required-or-instructions", label: "Form field labels & instructions", note: "Tooltips, checkboxes & required fields" },
      { href: "/pdf-accessibility-errors/non-descriptive-link-text-bare-urls", label: "'Click here' & bare URLs", note: "Writing meaningful link text" },
      { href: "/pdf-accessibility-errors/tab-order-not-set-to-structure", label: "Tab order — Failed", note: "Fixing keyboard jump order across fields" },
      { href: "/accessible-pdf-forms", label: "Accessible PDF Forms", note: "PDF/UA-1 forms + accessible web forms" },
    ],
  },

  "font-not-embedded-or-cidset-missing": {
    slug: "font-not-embedded-or-cidset-missing",
    path: "/pdf-accessibility-errors/font-not-embedded-or-cidset-missing",
    category: "Fonts, Links & Forms",
    errorLabel: "Font not embedded or incomplete font table",
    exactMessages: [
      "Font is not embedded",
      "CIDSet in subset font is incomplete",
      "Width information for rendered glyphs is inconsistent",
      "Standard 14 font not embedded",
      "veraPDF 7.21.4.1-1: Font program shall be embedded",
      "veraPDF 7.21.4.2-2: CIDSet in subset font incomplete",
    ],
    metaTitle: "Fix 'Font Is Not Embedded' & veraPDF 7.21.4.1-1 Errors (PAC 2026)",
    metaDescription:
      "Plain-English guide to fixing PAC 2026 and veraPDF 7.21.4.1-1 'Font is not embedded' and CIDSet errors in Word, InDesign, and Adobe Acrobat Pro Preflight.",
    keywords: [
      "font is not embedded pac 2026",
      "verapdf 7.21.4.1-1 font embedded",
      "pdf/ua font not embedded fix",
      "cidset incomplete pac 2026",
      "embed fonts adobe acrobat preflight",
    ],
    h1: "Font not embedded or incomplete.",
    h1Aside: "Why Helvetica, Times, and Arial still fail strict PDF/UA checks.",
    bluf:
      "PDF/UA-1 requires every single font used in your document—even basic ones like Arial, Helvetica, or Times New Roman—to be embedded directly inside the PDF file. When a font isn't embedded, different computers swap in fallback fonts that shift line breaks, hide symbols, and fail PAC 2026 and veraPDF immediately.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clause 7.21.4",
    matterhornCheckpoint: "Checkpoint 31",
    wcagCriterion: "Supports Reliable Text Extraction (ISO 14289-1 Required)",
    flaggedBy: ["PAC 2026", "veraPDF (Rules 7.21.4.1-1 & 7.21.4.2-2)", "PDFtoUA Audit", "CommonLook Validator"],
    screenReaderImpact:
      "Missing embedded fonts cause characters, mathematical operators, and bullet icons to silently substitute or vanish on devices that don't have the author's exact desktop fonts installed—especially on phones, Chromebooks, and Linux screen-reader workstations.",
    screenReaderBefore:
      "PAC 2026 fails 'Fonts → Font Embedding' (veraPDF 7.21.4.1-1) on Helvetica and Symbol, and Chromebook users see shifted columns or empty boxes where special characters should appear.",
    screenReaderAfter:
      "Every font subset is cleanly embedded inside the PDF with accurate character metrics, passing PAC 2026 and veraPDF across Windows, Mac, iOS, Android, and Chromebooks.",
    rootCauses: [
      "Legacy PDF generators skip embedding the 'Standard 14' system fonts (Helvetica, Times, Courier, Symbol) assuming every PC already has them—which PDF/UA-1 strictly forbids.",
      "Microsoft Word or PowerPoint was configured without font embedding, or used a restricted commercial font whose license blocked embedding.",
      "Older PDF writers emitted an outdated or incomplete subset character-index table (CIDSet) that modern PAC 2026 and veraPDF flag as invalid.",
    ],
    manualFixSourceSteps: [
      {
        title: "Turn on font embedding in Microsoft Word before saving",
        detail: "In Word on Windows, go to File → Options → Save → check 'Embed fonts in the file'. When exporting via File → Save As → PDF → Options, confirm 'ISO 19005-1 compliant (PDF/A)' is NOT checked unless needed (since PDF/A can interfere with some PDF/UA settings), and stick to standard system or open-licensed fonts.",
      },
      {
        title: "Use open-licensed or embeddable fonts in InDesign and Canva",
        detail: "Avoid desktop fonts marked 'No Embedding Allowed'. In InDesign's PDF Export dialog under Advanced, keep 'Subset fonts when percent of characters used is less than' at 100% so all used glyphs embed cleanly.",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Check which fonts are missing in Document Properties",
        detail: "In Adobe Acrobat Pro, press Ctrl+D (Cmd+D on Mac) and open the Fonts tab. Every single font in the list should say '(Embedded)' or '(Embedded Subset)' next to its name.",
      },
      {
        title: "Run Acrobat Preflight's Embed Missing Fonts fixup",
        detail: "Open All Tools → Use Print Production → Preflight → Single Fixups (blue wrench) → search 'Embed' → run 'Embed missing fonts' (only works if those fonts are installed on your computer!).",
      },
      {
        title: "Fix broken CIDSet tables via Preflight",
        detail: "If PAC 2026 or veraPDF specifically complains about an incomplete CIDSet on an already-embedded font, search Acrobat Preflight Single Fixups for 'CIDSet' and run 'Remove CIDSet entry from subset fonts' or 'Rebuild CIDSet'.",
      },
    ],
    automatedRebuildDetail:
      "PDFtoUA compiles every rebuilt document using fully embedded, open-licensed Unicode font subsets with exact glyph metrics—eliminating unembedded Standard 14 fonts, broken CIDSet tables, and licensing-blocked typefaces permanently.",
    verificationChecklist: [
      "Every font listed in File → Properties → Fonts shows '(Embedded)' or '(Embedded Subset)'.",
      "Zero unembedded Helvetica, Times, Courier, or Symbol references remain.",
      "PAC 2026 and veraPDF Fonts checks turn completely green.",
    ],
    conversion: {
      eyebrow: "Don't own the missing desktop fonts?",
      heading: "Rebuild with clean embedded fonts automatically.",
      headingAside: "1st doc free (≤5p) · packs from $24.",
      body: "Acrobat Preflight can't embed a font you don't own on your PC. PDFtoUA rebuilds the document cleanly with fully embedded Unicode fonts.",
      primaryLabel: "Get started",
      secondaryHref: "/pdf-accessibility-errors/character-encoding-tounicode-failed",
      secondaryLabel: "Character encoding errors",
    },
    faqs: [
      {
        q: "Why does PAC 2026 fail Helvetica and Times New Roman when every computer has them?",
        a: "PDF/UA-1 (ISO 14289-1) explicitly requires ALL fonts—including the classic Standard 14 system fonts—to be embedded inside the file so text extraction and rendering never depend on what fonts happen to be installed on the user's device.",
      },
      {
        q: "Why did Adobe Acrobat's 'Embed missing fonts' fixup fail on my PDF?",
        a: "Acrobat can only embed a font if that exact font file is installed on your computer AND its font license permits embedding. If a contractor built the PDF on a Mac using a paid agency font you don't have, Acrobat can't embed it.",
      },
      {
        q: "What does 'CIDSet in subset font is incomplete' mean in plain English?",
        a: "Some older PDF writers include an optional inventory list of which characters were embedded, and accidentally get the count wrong by one or two characters. Strict PDF/UA validators catch that mismatch immediately.",
      },
      {
        q: "Will embedding fonts make my PDF file huge?",
        a: "No. Modern PDFs use 'font subsetting', meaning they only embed the specific letters actually used in your document—usually adding just 20–80 KB.",
      },
      {
        q: "Does Adobe Acrobat's standard Accessibility Checker flag unembedded fonts?",
        a: "No! Acrobat's Accessibility Checker doesn't check font embedding at all, which is why so many 'Acrobat-passing' PDFs immediately turn red in PAC 2026 and veraPDF.",
      },
    ],
    relatedLinks: [
      { href: "/pdf-accessibility-errors/character-encoding-tounicode-failed", label: "Character encoding failed", note: "When embedded fonts still copy gibberish" },
      { href: "/pdf-accessibility-errors/pdf-ua-identifier-missing", label: "PDF/UA identifier missing", note: "Other strict PAC 2026 failures" },
      { href: "/guides/pdf-ua-vs-wcag", label: "PDF/UA-1 vs. WCAG 2.1 AA", note: "Why PAC 2026 catches what Acrobat misses" },
      { href: "/research/2026-public-pdf-accessibility-study", label: "2026 Public PDF Study", note: "Real font failure rates across 100 PDFs" },
    ],
  },

  "content-stream-syntax-operator-error": {
    slug: "content-stream-syntax-operator-error",
    path: "/pdf-accessibility-errors/content-stream-syntax-operator-error",
    category: "Fonts, Links & Forms",
    errorLabel: "Broken PDF syntax or corrupted page structure",
    exactMessages: [
      "PDF syntax error in page content stream",
      "StructParents entry missing on page or annotation",
      "Broken cross-reference or invalid tag parent link",
      "Real content nested inside Artifact",
      "veraPDF 7.1-1 / 7.1-2: Real content nested inside Artifact or vice versa",
    ],
    metaTitle: "Fix PDF Syntax & Corrupted Tag Structure Errors in PAC 2026",
    metaDescription:
      "Plain-English guide to fixing PAC 2026 and veraPDF 7.1-2 syntax, StructParents, and 'Artifact inside real content' errors caused by merging or editing PDFs.",
    keywords: [
      "pac 2026 syntax error pdf",
      "verapdf 7.1-2 artifact inside tagged content",
      "real content inside artifact pac 2026",
      "artifact inside real content pdf/ua",
      "structparents missing pdf accessibility",
      "fix corrupted pdf tag tree",
    ],
    h1: "Broken PDF syntax or corrupted tag structure.",
    h1Aside: "What happens after a PDF gets merged, stamped, or edited five times.",
    bluf:
      "PDF syntax and structural-link errors—such as 'Real content inside Artifact' or broken tag-to-page links—usually appear after a PDF has been merged with other files, watermarked, Bates-stamped, or repeatedly edited in different tools. Because these errors live in corrupted internal wiring, rebuilding a clean file is usually faster than patching the broken shell.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clause 7.1 & ISO 32000-1",
    matterhornCheckpoint: "Checkpoint 01, 02 & 09",
    wcagCriterion: "WCAG 2.1 SC 4.1.1 (Parsing) & SC 1.3.1",
    flaggedBy: ["PAC 2026", "veraPDF (Rules 7.1-1 & 7.1-2)", "PDFtoUA Audit", "CommonLook Validator"],
    screenReaderImpact:
      "Corrupted parent links or real words accidentally trapped inside an Artifact wrapper cause screen readers to silently skip whole paragraphs, crash mid-page, or jump erratically back to page 1.",
    screenReaderBefore:
      "Screen reader reads page 1 normally, hits a corrupted merged page from another department, skips an entire section silently, and announces 'Blank page.'",
    screenReaderAfter:
      "Every page shares one clean, unbroken structure tree with zero conflicting artifacts or severed page links—reading smoothly from page 1 to the end.",
    rootCauses: [
      "Combining PDFs from multiple departments (for example, a city council agenda packet assembled from Word, Excel, and scanned attachments) mashed incompatible tag trees together.",
      "Redaction tools, electronic signature stamps, Bates numbering, or free browser PDF mergers overwrote internal page pointers without updating the accessibility tags.",
      "Manual edits in Acrobat accidentally nested a real text tag inside a decorative Artifact container (or vice versa).",
    ],
    manualFixSourceSteps: [
      {
        title: "Combine source documents before exporting to PDF whenever possible",
        detail: "Rather than merging six mismatched PDFs after the fact, assemble sections cleanly or remediate the final assembled packet as one unified document.",
      },
      {
        title: "Avoid free online PDF compressors and browser mergers on accessible files",
        detail: "Most consumer 'Compress PDF' and 'Merge PDF' web tools rewrite the file to shrink size while silently corrupting or deleting accessibility tags.",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Run Acrobat Preflight's PDF Syntax inspection",
        detail: "Open All Tools → Use Print Production → Preflight → Single Fixups, search for 'PDF/UA' or 'Syntax', and run 'Fix problems in PDF tagging structure' on a backup copy of the file.",
      },
      {
        title: "Audit the Content panel for 'Artifact inside real content'",
        detail: "If PAC 2026 or veraPDF pinpoints one specific page with an artifact nested inside a tagged paragraph, open Acrobat's Content panel on that page, drag the artifact container outside the real text container, and save.",
      },
      {
        title: "When a merged packet has hundreds of broken links, rebuild cleanly",
        detail: "If a 30-page board packet fails dozens of syntax and parent-tree errors after merging, hand-editing the Content panel rarely pays off—rebuild a fresh tag tree instead.",
      },
    ],
    automatedRebuildDetail:
      "Because PDFtoUA extracts the document's real text, tables, lists, and figures and compiles a brand-new ISO 14289-1 PDF from scratch rather than patching broken legacy layers, merged-packet syntax corruption and artifact-nesting bugs disappear completely.",
    verificationChecklist: [
      "Zero real words or informative figures sit trapped inside an Artifact container.",
      "PAC 2026's Basic Requirements → Syntax and Logical Structure sections both pass cleanly.",
      "No text vanishes when stepping through merged pages with a screen reader.",
    ],
    conversion: {
      eyebrow: "Merged board packet failing PAC 2026 syntax checks?",
      heading: "Compile a brand-new, uncorrupted PDF/UA-1 file.",
      headingAside: "1st doc free (≤5p) · packs from $24.",
      body: "Don't waste hours debugging broken Content-panel trees in Acrobat. Rebuild the entire document cleanly in minutes.",
      primaryLabel: "Get started",
      secondaryHref: "/guides/municipal-board-agendas",
      secondaryLabel: "Merged agenda packet guide",
    },
    faqs: [
      {
        q: "Why did compressing my accessible PDF break PAC 2026?",
        a: "Many 'Reduce File Size' and online PDF compressor tools strip metadata, flatten fonts, or renumber page objects without updating the accessibility tag tree—instantly breaking a file that used to pass.",
      },
      {
        q: "What does 'Artifact present inside tagged content' mean in PAC 2026?",
        a: "ISO 14289-1 forbids mixing decorative Artifacts and real tagged content inside each other. A decorative line or page number must sit cleanly beside a paragraph tag—never tucked inside it.",
      },
      {
        q: "Why do combined city council agenda packets fail syntax checks so often?",
        a: "Agenda packets merge Word memos, Excel spreadsheets, scanned letters, and e-signed resolutions from five different apps. Every attachment brings incompatible internal numbering that breaks when glued together.",
      },
      {
        q: "Does adding a digital signature invalidate an accessible PDF?",
        a: "Cryptographic signatures lock the PDF bytes so nothing can be altered afterward. Always finish and verify accessibility BEFORE applying a final cryptographic signature—and note that PDFtoUA alerts you upfront if a file is already cryptographically signed.",
      },
      {
        q: "Can Adobe Acrobat's 'Save As Reduced Size PDF' preserve tags safely?",
        a: "Acrobat's PDF Optimizer can preserve tags if 'Discard Structure' is explicitly left unchecked, though you should always re-run a full ISO 14289-1 check after any optimization pass.",
      },
    ],
    relatedLinks: [
      { href: "/pdf-accessibility-errors/path-or-text-object-not-tagged", label: "Untagged shapes & text", note: "Separating artifacts from real content" },
      { href: "/pdf-accessibility-errors/role-map-invalid-or-unmapped-tag", label: "Unmapped custom tags", note: "Tag-tree errors from InDesign & Word" },
      { href: "/guides/municipal-board-agendas", label: "Municipal board agenda packets", note: "Handling multi-source combined PDFs" },
      { href: "/free-pdf-accessibility-checker", label: "ISO 14289-1 PDF Checker", note: "Run a complete structural audit" },
    ],
  },

  "non-descriptive-link-text-bare-urls": {
    slug: "non-descriptive-link-text-bare-urls",
    path: "/pdf-accessibility-errors/non-descriptive-link-text-bare-urls",
    category: "Fonts, Links & Forms",
    errorLabel: "Unhelpful 'Click here' links & raw web URLs",
    exactMessages: [
      "Non-descriptive link text ('click here', 'read more', 'here')",
      "Raw URL used as link text",
      "Link annotation missing descriptive label or Contents",
      "veraPDF 7.18.5-2: Link annotation missing alternative description (Contents)",
    ],
    metaTitle: "Fix 'Click Here' Links, Bare URLs & veraPDF 7.18.5-2 in PDFs",
    metaDescription:
      "Why 'click here' and long raw https:// URLs fail WCAG 2.1 AA link-purpose checks and veraPDF 7.18.5-2 — plus quick fixes in Word, Google Docs, and Acrobat.",
    keywords: [
      "click here link accessibility pdf",
      "verapdf 7.18.5-2 link contents",
      "bare url pdf accessibility wcag",
      "wcag 2.4.4 link purpose pdf",
      "link annotation contents pac 2026",
    ],
    h1: "Unhelpful 'Click here' links & bare URLs.",
    h1Aside: "What happens when a screen reader spells out a 90-character web address.",
    bluf:
      "Blind readers frequently pull up a document's Links List to jump straight to applications, forms, or resources—without reading every surrounding paragraph. A list full of 'click here', 'link', or 90-character `https://www.city.gov/sites/default/files/2026-04/app_v3_final.pdf` strings gives them zero context and fails WCAG 2.1 AA.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clause 7.18.5",
    matterhornCheckpoint: "Checkpoint 28 (Link Purpose)",
    wcagCriterion: "WCAG 2.1 SC 2.4.4 (Link Purpose in Context — Level A)",
    flaggedBy: ["PAC 2026 (Link Contents)", "veraPDF (Rule 7.18.5-2)", "WCAG / ADA Audits", "PDFtoUA Audit"],
    screenReaderImpact:
      "Screen readers read raw URLs painfully slowly—pronouncing every slash, percent sign, underscore, and tracking parameter—while vague 'click here' links force the listener to hunt backward through surrounding prose to figure out where each link goes.",
    screenReaderBefore:
      "Screen reader announces: 'Link: h t t p s colon slash slash w w w dot district dot k 1 2 dot u s slash portal slash index dot php question mark i d equals 4 8 2 9 1... Link: click here. Link: click here.'",
    screenReaderAfter:
      "Screen reader announces: 'Link: Submit Free and Reduced Lunch Application. Link: Download 2026–2027 Bus Route Map.'",
    rootCauses: [
      "Authors pasted raw URLs directly from their browser address bar into Word, Google Docs, or email notices.",
      "Templates reused generic phrases like 'Click here', 'More info', or 'Download' across ten different links on the same page.",
      "Print-first handouts printed bare URLs for paper readers without turning them into clean descriptive links for digital readers.",
    ],
    manualFixSourceSteps: [
      {
        title: "Turn the meaningful phrase itself into the link",
        detail: "In Word or Google Docs, rewrite 'To apply for a permit, click here' to 'Apply for a Residential Building Permit', highlight the action phrase, press Ctrl+K (Cmd+K on Mac), and paste the destination URL.",
      },
      {
        title: "Use a short clean vanity URL when the document will also be printed on paper",
        detail: "If paper readers need to type an address by hand, use a short readable address like `city.gov/permits` rather than a 120-character CMS file path—and still link meaningful words in the digital version.",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Add descriptive text to Link annotations in Acrobat Pro",
        detail: "In Adobe Acrobat's Tags panel, locate the Link tag, right-click → Properties → Tag tab → enter a clear destination description in Alternate Text (e.g., '2026 Student Financial Aid Portal') so screen readers announce it instead of spelling out a long URL.",
      },
      {
        title: "Keep the visible link text clean whenever you can edit the source",
        detail: "Editing link wording in Word or Google Docs is always better than overriding it in Acrobat, because visual scanners and voice-control users (who say 'Click Building Permit') also need clear visible link labels.",
      },
    ],
    automatedRebuildDetail:
      "PDFtoUA tags every hyperlink cleanly with proper Link annotation metadata (passing PAC 2026 and veraPDF 7.18.5-2 Link Contents rules automatically) and surfaces readable links in both the PDF/UA-1 output and the responsive WCAG 2.1 AA web page.",
    verificationChecklist: [
      "Every link tells the reader where it goes even if read out of context in a Links List.",
      "Long tracking parameters (`?utm_source=...`, SharePoint hashes) are never read aloud character by character.",
      "Every Link tag carries a valid accessible description/Contents entry in PAC 2026 and veraPDF.",
    ],
    conversion: {
      eyebrow: "Public notices packed with web links?",
      heading: "Publish accessible PDFs and clean web links together.",
      headingAside: "1st doc free (≤5p) · packs from $24.",
      body: "Every PDFtoUA run delivers a verified PDF/UA-1 document with compliant tagged links alongside a crisp WCAG 2.1 AA web page.",
      primaryLabel: "Get started",
      secondaryHref: "/pdf-accessibility-errors/untagged-link-or-form-annotation",
      secondaryLabel: "Fix untagged link annotations",
    },
    faqs: [
      {
        q: "Does PAC 2026 fail bare URLs automatically?",
        a: "PAC 2026 and veraPDF 7.18.5-2 fail Link annotations that are missing a `/Contents` description or aren't nested inside a Link tag. Human ADA and WCAG 2.1 AA audits also flag vague 'click here' and long unreadable URLs under SC 2.4.4.",
      },
      {
        q: "Are short, clean URLs like 'IRS.gov' or 'Medicare.gov' okay as visible link text?",
        a: "Yes! Short, human-readable domain names (like `IRS.gov` or `Colorado.gov/accessibility`) read cleanly aloud and help paper readers too. Avoid long messy file paths with random numbers and query strings.",
      },
      {
        q: "Should I write 'Link to...' inside my link text?",
        a: "No. Screen readers already announce 'Link' automatically—writing 'Link to Budget Report' makes them say 'Link: Link to Budget Report'. Just write '2026 Annual Budget Report'.",
      },
      {
        q: "How do voice-control users get hurt by 'Click here' links?",
        a: "People using Dragon or Apple Voice Control speak link labels out loud ('Click Apply for Permit'). When five links on one page all say 'Click here', voice navigation breaks down immediately.",
      },
      {
        q: "Should links that open a PDF or external site mention that in the label?",
        a: "Adding a brief cue like '(PDF)' or '(opens enrollment portal)' helps both sighted and screen-reader users know what will happen before clicking.",
      },
    ],
    relatedLinks: [
      { href: "/pdf-accessibility-errors/untagged-link-or-form-annotation", label: "Untagged link annotations", note: "Wiring links into the tag tree" },
      { href: "/pdf-accessibility-errors/tab-order-not-set-to-structure", label: "Tab order — Failed", note: "Keyboard navigation across links" },
      { href: "/guides/google-docs-to-accessible-pdf", label: "Google Docs to accessible PDF", note: "Fixing links before exporting" },
      { href: "/guides/k12-school-district-pdfs", label: "K-12 school district PDFs", note: "Family flyers & portal links" },
    ],
  },

  "dynamic-xfa-form-not-accessible": {
    slug: "dynamic-xfa-form-not-accessible",
    path: "/pdf-accessibility-errors/dynamic-xfa-form-not-accessible",
    category: "Fonts, Links & Forms",
    errorLabel: "Dynamic XFA form ('Please wait...') not accessible",
    exactMessages: [
      "Please wait... If this message is not eventually replaced by the proper contents of the document",
      "Dynamic XFA forms are not permitted in PDF/UA-1",
      "XFA form cannot be opened in Chrome, Edge, Safari, or mobile PDF viewers",
      "veraPDF 7.18.1-1: Dynamic XFA forms are prohibited in PDF/UA-1",
    ],
    metaTitle: "Fix 'Please Wait...' Dynamic XFA PDF Forms (Not Accessible)",
    metaDescription:
      "Why legacy Adobe LiveCycle / AEM Dynamic XFA forms fail PDF/UA-1, break in every browser, and cannot be auto-remediated—plus how to replace them cleanly.",
    keywords: [
      "please wait pdf xfa form accessibility",
      "dynamic xfa form pdf/ua",
      "convert xfa pdf to accessible form",
      "adobe livecycle xfa accessibility error",
    ],
    h1: "Dynamic XFA form ('Please wait...') cannot pass PDF/UA.",
    h1Aside: "Why legacy LiveCycle forms break browsers and screen readers alike.",
    bluf:
      "If your PDF shows 'Please wait... If this message is not eventually replaced' in Chrome, Safari, Edge, or Preview, it is a legacy Adobe LiveCycle / AEM Dynamic XFA form—not a standard PDF. Dynamic XFA was deprecated from the PDF 2.0 standard, is explicitly banned in PDF/UA-1, and cannot be made accessible through automated tagging; it must be rebuilt as a native HTML web form or standard AcroForm.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clause 7.18 & ISO 32000-2 (XFA Deprecated)",
    matterhornCheckpoint: "Checkpoint 28 (XFA Prohibited in PDF/UA)",
    wcagCriterion: "WCAG 2.1 SC 4.1.2 (Name, Role, Value) & SC 2.1.1 (Keyboard)",
    flaggedBy: ["PAC 2026", "veraPDF (Rule 7.18.1-1)", "PDFtoUA Instant Pre-Check (Blocked Free)", "Chrome / Safari / Edge"],
    screenReaderImpact:
      "On phones, Chromebooks, macOS Preview, and browser PDF viewers, blind and sighted users alike hear only the 1-page 'Please wait...' error message—the entire form is completely inaccessible unless opened in desktop Windows Adobe Reader with specialized settings.",
    screenReaderBefore:
      "Screen reader opens a state tax or court form in Chrome and announces: 'Please wait... If this message is not eventually replaced by the proper contents of the document, your PDF viewer may not be able to display this type of document.'",
    screenReaderAfter:
      "Replacing the deprecated XFA file with a real HTML web form (or a standard tagged AcroForm PDF) works instantly in every browser, phone, and screen reader with zero plugins.",
    rootCauses: [
      "The form was created years ago in Adobe LiveCycle Designer or Adobe Experience Manager (AEM) Forms with dynamic expanding rows or JavaScript show/hide panels.",
      "Government agencies, courts, insurance carriers, and universities kept uploading old LiveCycle templates even after modern browsers dropped XFA support.",
    ],
    manualFixSourceSteps: [
      {
        title: "Rebuild the intake as a native accessible web form (strongly recommended)",
        detail: "Because XFA forms usually exist to handle repeating sections or conditional questions, moving them to a standard WCAG 2.1 AA web form (using your agency's form builder or CMS) solves mobile, browser, and ADA Title II compliance permanently.",
      },
      {
        title: "If you legally must keep a downloadable PDF, recreate it as a standard AcroForm",
        detail: "Print the blank XFA form from desktop Adobe Acrobat to a clean static layout (or export from the original Word/InDesign layout) and build standard tagged AcroForm fields—giving up dynamic auto-expanding rows in exchange for universal compatibility.",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Verify whether the file is XFA inside Acrobat",
        detail: "Open the file in desktop Adobe Acrobat Pro → File → Properties → Description tab. If 'Application' lists Adobe LiveCycle Designer or AEM Forms—or if Prepare a Form warns 'This form cannot be edited in Adobe Acrobat'—it is an XFA form.",
      },
      {
        title: "Flatten or export only if no dynamic scripts are legally required",
        detail: "If the agency doesn't rely on hidden XFA XML submission scripts, print to static PDF from desktop Acrobat, then rebuild clean tagged AcroForm fields (or upload the flattened static form to PDFtoUA to build both a tagged AcroForm PDF/UA-1 and an accessible HTML web form).",
      },
    ],
    automatedRebuildDetail:
      "PDFtoUA checks for Dynamic XFA on your device immediately and blocks it upfront at $0 so you never pay for an impossible conversion. Once you export or flatten a static copy of the form without XFA scripts, PDFtoUA can turn that static form into both a tagged fillable AcroForm PDF/UA-1 and a mobile-friendly HTML web form.",
    verificationChecklist: [
      "The replacement form opens cleanly in Chrome, Edge, Safari, iPhone, and Android without any 'Please wait...' fallback screen.",
      "Every input field, checkbox, and radio button is keyboard-reachable and announces its plain-English label.",
      "Zero XFA streams remain inside the PDF.",
    ],
    conversion: {
      eyebrow: "Unsure if your form is XFA or standard AcroForm?",
      heading: "PDFtoUA detects XFA forms instantly on your device—free.",
      headingAside: "$0 upfront block.",
      body: "We never charge you for Dynamic XFA forms that can't be converted. Standard AcroForm and flat application PDFs rebuild cleanly into PDF/UA-1 + HTML web forms.",
      primaryLabel: "Get started",
      secondaryHref: "/accessible-pdf-forms",
      secondaryLabel: "See what form types PDFtoUA supports",
    },
    faqs: [
      {
        q: "Why does PDFtoUA block Dynamic XFA forms upfront instead of charging to try?",
        a: "Dynamic XFA forms hide their entire layout inside proprietary Adobe XML scripts that literally cannot be rendered or validated under ISO 14289-1. Blocking them upfront at $0 protects you from wasting money on a broken file.",
      },
      {
        q: "Are IRS and federal forms XFA forms?",
        a: "Many older federal, state court, and immigration PDFs were built in Adobe LiveCycle as XFA forms—we even found live public XFA forms in our 2026 Public PDF Study. Even standard federal statutory forms carry strict visual layout rules that agencies must preserve carefully.",
      },
      {
        q: "What is the difference between AcroForm and XFA?",
        a: "AcroForm is the standard, universal PDF form format supported by every browser, screen reader, and PDF/UA-1 validator. XFA is Adobe's proprietary XML-based form format that was deprecated in PDF 2.0 and rejected by Chrome, Safari, Edge, and mobile PDF viewers.",
      },
      {
        q: "If I flatten an XFA form to a normal PDF, can PDFtoUA make it fillable and accessible?",
        a: "Yes! Once a static visual copy is printed from desktop Acrobat (without XFA XML streams), PDFtoUA can detect the prompts and rebuild a tagged fillable AcroForm PDF/UA-1 plus a matching accessible HTML web form—provided the agency doesn't require the original proprietary barcode/XML script.",
      },
      {
        q: "Why did an XFA form break ADA Title II compliance for our state agency?",
        a: "Under ADA Title II (and state laws like Texas HB 5195 and Colorado HB21-1110), active public forms must meet WCAG 2.1 AA across assistive technologies and browsers—which deprecated XFA forms cannot meet.",
      },
    ],
    relatedLinks: [
      { href: "/accessible-pdf-forms", label: "Accessible PDF Forms", note: "What forms work vs. upfront $0 blocks" },
      { href: "/pdf-accessibility-errors/form-field-missing-required-or-instructions", label: "Form field tooltips & instructions", note: "Accessible AcroForm field rules" },
      { href: "/research/2026-public-pdf-accessibility-study", label: "2026 Public PDF Study", note: "Real XFA forms found in our 100-PDF audit" },
      { href: "/guides/texas-1-tac-206-213-pdf-compliance", label: "Texas digital form rules", note: "Modernizing legacy agency forms" },
    ],
  },

  "form-field-missing-required-or-instructions": {
    slug: "form-field-missing-required-or-instructions",
    path: "/pdf-accessibility-errors/form-field-missing-required-or-instructions",
    category: "Fonts, Links & Forms",
    errorLabel: "Form field missing label, tooltip, or required cue",
    exactMessages: [
      "Field descriptions — Failed",
      "Form field missing TU (Tooltip) entry",
      "Checkbox or radio button group missing accessible label",
      "Required field indicated only by red asterisk",
      "veraPDF 7.18.4-1: Form field missing TU (Tooltip) description",
    ],
    metaTitle: "Fix 'Field Descriptions — Failed' & veraPDF 7.18.4-1 Form Labels",
    metaDescription:
      "Plain-English guide to fixing unlabeled PDF form boxes, missing Acrobat Tooltips (veraPDF 7.18.4-1), broken radio/checkbox groups, and required-field cues.",
    keywords: [
      "field descriptions failed acrobat",
      "verapdf 7.18.4-1 tu tooltip",
      "pdf form tooltip accessibility",
      "form field missing tu entry pac 2026",
      "accessible pdf checkboxes and radio buttons",
    ],
    h1: "Form field missing label or instructions.",
    h1Aside: "Why blind applicants hear 'Edit text, blank' on every box.",
    bluf:
      "'Field descriptions — Failed' (or PAC 2026 and veraPDF's missing Tooltip error) means a fillable PDF input box has no spoken label attached to it. Even when 'Date of Birth (MM/DD/YYYY)' is printed neatly beside the box on paper, screen readers only announce what is typed inside the field's hidden Tooltip property.",
    updatedAt: SEO_LAST_UPDATED,
    isoClause: "ISO 14289-1 Clause 7.18.4",
    matterhornCheckpoint: "Checkpoint 28",
    wcagCriterion: "WCAG 2.1 SC 3.3.2 (Labels or Instructions) & SC 4.1.2 (Name, Role, Value)",
    flaggedBy: ["Adobe Acrobat Checker", "PAC 2026", "veraPDF (Rule 7.18.4-1)", "PDFtoUA Audit"],
    screenReaderImpact:
      "A blind parent filling out a school registration PDF presses Tab from box to box and hears 'Text box... Text box... Check box unchecked... Check box unchecked' with zero indication whether the box asks for their child's name, allergy warning, or photo release consent.",
    screenReaderBefore:
      "Screen reader announces: 'Edit, blank. Edit, blank. Check box, not checked. Check box, not checked.'",
    screenReaderAfter:
      "Screen reader announces: 'Student Full Name, required, edit text. Date of Birth, format M M slash D D slash Y Y Y Y, edit text. Photo permission: Yes, allow school newsletter photos, check box, not checked.'",
    rootCauses: [
      "Adobe Acrobat's 'Prepare Form' auto-detected boxes and generated cryptic internal field names like `Text1`, `Check Box 4`, or `Group2` while leaving Tooltips blank.",
      "Format instructions like '(MM/DD/YYYY)' or '(Required)' sat as separate text outside the field Tooltip, so screen readers skipped them in Forms Mode.",
      "Radio buttons ('Yes / No') shared identical labels without telling the listener which question each Yes/No pair answered.",
    ],
    manualFixSourceSteps: [
      {
        title: "Write crystal-clear prompts and format cues in your source layout",
        detail: "Include exact format hints ('Date of Birth (MM/DD/YYYY)') and spell out '(Required)' rather than relying on a lone red asterisk whose meaning only appears in tiny print at the bottom of the page.",
      },
      {
        title: "Publish high-traffic public forms as accessible web forms",
        detail: "Accessible HTML forms give screen-reader users real error summaries, date pickers, and mobile keyboards that PDF forms still struggle to match.",
      },
    ],
    manualFixAcrobatSteps: [
      {
        title: "Open Prepare a Form and check every field's Tooltip",
        detail: "Go to All Tools → Prepare a Form, double-click every text box, dropdown, checkbox, and radio button, and write a clear plain-English label in the Tooltip box on the General tab—including format rules and 'Required' if mandatory.",
      },
      {
        title: "Check 'Required' on mandatory fields",
        detail: "In each mandatory field's General tab, check the 'Required' checkbox AND include the word '(required)' in the Tooltip so every screen reader announces it reliably.",
      },
      {
        title: "Include the question inside Yes/No radio button Tooltips",
        detail: "For radio groups, put the question in the Tooltip ('Have you lived in this district for 12 months?') and put the specific choice ('Yes' / 'No') in Options → Radio Button Choice.",
      },
    ],
    automatedRebuildDetail:
      "PDFtoUA matches every form box to its surrounding prompt, writes clean plain-English Tooltips, marks checkboxes and text inputs inside properly tagged AcroForm widgets with structure tab order, AND generates a WCAG 2.1 AA interactive HTML web form from the exact same upload.",
    verificationChecklist: [
      "Every single text box, dropdown, checkbox, and signature line has a descriptive plain-English Tooltip.",
      "Format rules (MM/DD/YYYY, 5-digit ZIP) and Required cues are included inside the spoken Tooltip—not just in a footnote.",
      "Pressing Tab steps through every field in exact reading order without skipping any control.",
    ],
    conversion: {
      eyebrow: "Registration, permit, or intake PDF form?",
      heading: "Rebuild labeled AcroForm fields plus an accessible web form.",
      headingAside: "1st doc free (≤5p) · packs from $24.",
      body: "Get both a tagged fillable PDF/UA-1 form with proper Tooltips and a mobile-friendly accessible HTML web form in one run.",
      primaryLabel: "Get started",
      secondaryHref: "/accessible-pdf-forms",
      secondaryLabel: "How PDFtoUA handles forms",
    },
    faqs: [
      {
        q: "Does Acrobat's auto-detect form wizard create accessible Tooltips automatically?",
        a: "Rarely well enough to pass WCAG 2.1 AA. Acrobat often guesses the wrong nearby label, truncates multi-line questions, or leaves checkboxes named `Check Box 12` with blank Tooltips.",
      },
      {
        q: "Why should I put 'MM/DD/YYYY' inside the Tooltip when it's already printed on the form?",
        a: "When screen-reader users press Tab through a fillable PDF, their screen reader enters Forms Mode and reads ONLY the field's Tooltip—skipping surrounding static text unless it's built into the Tooltip.",
      },
      {
        q: "Should a PDF form use a red asterisk (*) alone to show required fields?",
        a: "No! Relying solely on red color fails colorblind readers, and many screen readers skip bare punctuation characters by default. Check the field's Required flag and write '(required)' clearly in the label and Tooltip.",
      },
      {
        q: "Do signature fields need Tooltips too?",
        a: "Yes. Give every signature and date box a clear Tooltip such as 'Applicant Signature' and 'Date Signed (MM/DD/YYYY)' so blind applicants don't accidentally sign the witness or staff-only line.",
      },
      {
        q: "What if our form is a federal IRS or state court statutory form whose boxes cannot move?",
        a: "PDFtoUA discloses upfront before payment whenever a document is a statutory court or tax form whose exact visual layout is legally fixed—so you can choose whether a companion accessible HTML/fillable version fits your agency workflow.",
      },
    ],
    relatedLinks: [
      { href: "/pdf-accessibility-errors/untagged-link-or-form-annotation", label: "Untagged form annotations", note: "Wiring fields into the tag tree" },
      { href: "/pdf-accessibility-errors/dynamic-xfa-form-not-accessible", label: "Dynamic XFA form error", note: "When 'Please wait...' blocks all browsers" },
      { href: "/pdf-accessibility-errors/tab-order-not-set-to-structure", label: "Tab order — Failed", note: "Fixing keyboard Tab sequence" },
      { href: "/accessible-pdf-forms", label: "Accessible PDF Forms", note: "Fillable PDF/UA-1 + web form outputs" },
    ],
  },
};
