> **HISTORICAL / SUPERSEDED (2026-12-10):** This early `2026-12-05` design plan (A11yPDF, enterprise framing, compliance certificates, `$0.50/p`, 30-day retention, zero free-doc trial) has been superseded. Read [`docs/PRODUCT_AND_POSITIONING.md`](../PRODUCT_AND_POSITIONING.md) and [`docs/SYSTEM_ARCHITECTURE.md`](../SYSTEM_ARCHITECTURE.md) for current PDFtoUA.com positioning, audience, and architecture.

# A11yPDF landing page: content overhaul and redesign plan (2026-12-05)

Plan only, nothing built yet. This is also the design brief (the skill's `DESIGN.md`); the taste file and ledger it was checked against are in `.hairline/` at the repo root.

The aim: a home page that reads like a funded enterprise company. The site stops selling a free check, and every claim comes from what the code does.

## 1. Decisions on content and funnel

1. **No upload on any public page.** The in-browser checker leaves the home page and every SEO page (`seo-landing-template.tsx` embeds it). `pdf-checker-widget.tsx` is retired. `lib/a11y/browser-check.ts` stays: the signed-in `/fix` flow and `check-report.tsx` still use it.
2. **The entry is sign-up.** The primary CTA everywhere is **Get started**, which goes to `/sign-in`. A new account gets one full PDF/UA check, already built (`free-check.ts`). The page mentions that once, as a quiet line beside the CTA, never as the pitch.
3. **`/free-pdf-accessibility-checker` keeps its URL,** because it's an SEO page. It becomes "PDF accessibility checker": what the full check reports, with an example report, and Get started as its CTA. "Free checker" leaves the nav and the footer.
4. **The funnel becomes:** find (SEO pages) → Get started → one full check → buy pages. `pricing-and-funnel.md` needs updating to match: its rule "the server does no paid work before payment" now has one exception, the per-account check (about $0.006 each).
5. **We are the service provider, not our tech stack.** Never name internal libraries or engines (`veraPDF`, `Typst`, `pdf.js`, `PyMuPDF`) in public copy, UI states, badges, buttons, certificates, or downloaded filenames. Sell **A11yPDF** and the **standards buyers are audited against**: `PDF/UA-1 (ISO 14289-1)`, `WCAG 2.1 AA`, `ADA Title II`, `Section 508`, `AODA`, and `EAA`. Subprocessors (Google's paid API no-training terms, payment merchant of record) stay strictly inside procurement and data-privacy answers where IT and purchasing ask for them.

## 2. Facts, from the code

**What it does:** it rebuilds a PDF as a tagged PDF/UA-1 file that a screen reader reads in the right order. It proves every word and number of the original came through, and it delivers the same document for the web, for Canvas, and as a fillable form.

**Before spending** (`triage.py`, no AI used): it rates each file green, yellow or red, and finds:
- sideways and upside-down scans, and two-page textbook spreads;
- garbled text layers, invisible bad OCR, and outlined "design" text (Canva);
- maps and blueprints, encrypted or locked files, XFA forms, portfolios and signatures;
- unsupported scripts and very wide tables.

**Reading** (`extractor.py`, `preprocess.py`, `text_quality.py`, `source_layer.py`):
- Every page is read as an image together with its own text layer.
- Scans are turned upright, and two-page spreads are split left to right.
- Tables are stitched across three or more pages, and paragraphs are joined across page breaks.
- Running headers, footers, watermarks (DRAFT, CONFIDENTIAL), Bates stamps and repeated library stamps (JSTOR, ERIC) are stripped or marked decorative.
- Wingdings bullets become real lists. Legal list labels like "(1)(A)(ii)" and form IDs like "AO 88 (Rev. 02/14)" are restored.
- Fillable fields are copied from the original.
- Supported scripts: Latin, Arabic and Hebrew (right to left), CJK, Cyrillic, Greek, Devanagari and Thai.

**Structure** (`normalizer.py`):
- One title, and heading levels in order.
- Regular tables with header scope.
- A description on every meaningful image; when the reader couldn't write one, the image is flagged for a person.
- A spoken version of every equation, with MathML on the web.
- Code blocks, quotes, footnotes that link both ways, and bookmarks.

**The look stays theirs** (`style_transfer.py`): serif or sans, body size, paper size and justification are measured from the original. Coloured emphasis words keep their colour, darkened until it reads at 4.5:1.

**Proof:**
- `postprocess.py` validates every rebuilt PDF against ISO 14289-1 (PDF/UA-1), repairs only the broken part, and blocks download unless it passes with 0 failed checks.
- `fidelity.py` and `normalizer.py` count words and numbers against the original's text layer. They also catch any number that isn't in the original (for example $14,250 read as $14,520). Scanned pages have no text layer to count against, so they're left out of the count and named.

**Standards & compliance mapping (from the code):**
- `PDF/UA-1 (ISO 14289-1)`: every rebuilt PDF is compiled tagged and validated to 0 failed checks before delivery (`compiler_typst.py`, `postprocess.py`, `verapdf_client.py`).
- `WCAG 2.1 AA`: high-contrast typography (minimum 4.5:1 via `style_transfer.py`, colored emphasis paired with bold so color is never the sole cue), semantic headings, table header scopes, language/RTL declarations, spoken math + MathML, alt text / decorative artifacting, skip links, keyboard-scrollable tables, and script-free labeled HTML5 forms (`compiler_html.py`).
- **Regulations served:** ADA Title II (WCAG 2.1 AA), Section 508 (WCAG 2.0 AA + PDF/UA-1), AODA (WCAG 2.0 AA), and the European Accessibility Act / EN 301 549 (WCAG 2.1 AA + PDF/UA). All of them map to the same two technical standards we verify.
- **Honest boundaries (never overclaimed):** we rebuild into a clean reflowable layout rather than tagging graphic posters in place; fillable PDF forms convert to an accessible HTML5 web form plus a readable PDF/UA-1 copy; contextual accuracy of image descriptions and reading order still requires human review in the Studio. Automated validation verifies technical structure, never a legal guarantee.

**Outputs, one bundle:**
- `accessible.pdf`
- `accessible.html` (WCAG 2.1 AA, MathML, tables that scroll by keyboard)
- `canvas-snippet.html` (safe for Canvas's editor)
- `web-form.html` (for forms; no scripts, fieldsets and labels)
- `compliance-certificate.pdf` (ISO 14289-1, 0 failed checks, the source file's SHA-256, the word and number counts)

**The studio** (`review-studio.tsx`):
- The original and the rebuilt page side by side.
- Tabs: Text, Images (descriptions in bulk, with "Needs a description"), Details (the title screen readers announce, the language, the layout), Form, and Read aloud (the exact script a screen reader will speak).
- Rebuilding is free, as many times as needed.

**Canvas:** eight checks that mirror Ally's (`auditor.py`).

**Limits:** 150 pages per file, read 50 at a time; 50 MB.

**Data and buying:**
- Files are deleted after 30 days (`maintenance.ts`).
- Pages are read through Google's paid Gemini API, which doesn't use them to improve Google's products.
- Card, invoice or PO; vendor registration and tax forms on request.

**The deal:** $0.50 a page ($3 minimum). Packs never expire: 60 pages for $24, 300 for $89, 1,500 for $349, and 6,000 for $1,200.

**Real proof on hand:**
- Two real examples in `public/examples`, each with the original, the fixed file, the web page and the certificate:
  - the subpoena form: **1,425 of 1,435 words, 29 of 29 numbers, 0 failed checks**;
  - the archives memo: 49 of 49 words, 8 of 8 numbers.
- Four sample files in `sample-pdfs/`.
- No customers, logos or quotes yet. None are invented.

## 3. The headline

Landing copy, not a blog title: one short claim, with the explaining left to the line under it.

**Recommended:**

> # Make any PDF accessible in minutes.
> Every file rebuilt to pass PDF/UA, every word and number counted against your original, and a certificate for your records. $0.50 a page.
> **[Get started]**  See pricing
> *Your first full check is on us.*

Why: "remediation" is the buyer's own word; it's what coordinators and clerks search for and put in RFPs. "Prove" is the one thing no rival offers together: a validator pass, a word count and a certificate.

**Alternates:**
- "Accessible PDFs. Every word accounted for."

**Section headings,** first drafts, in the site's two tones (a statement, then an aside):

| Section | Statement | Aside |
| --- | --- | --- |
| Standards | Built for global accessibility standards. | Verified before download. |
| Pipeline | From broken file to certified, in minutes. | |
| Hard files | Built for the files nobody wants to fix. | |
| Proof | Rebuilt, not retyped. | A changed number never ships quietly. |
| Studio | Your team checks only what needs a person. | |
| Outputs | One upload. Everywhere you publish. | |
| Procurement | Ready for procurement. | Card, invoice or PO. |
| Pricing | $0.50 a page. | Packs that never expire. |

### Exact standards & compliance copy (drop-in)

Buyers and purchasing managers rarely search for "ISO 14289-1"—they look for the standards and regulations their organization has to meet. Name those plainly, tie them directly to what A11yPDF verifies, and never promise a legal ruling or use lawsuit scare copy.

**1. Standards strip (Section 2, directly beneath the hero)**
- **Row:** `PDF/UA-1 (ISO 14289-1)` · `WCAG 2.1 AA` · `ADA Title II` · `Section 508` · `AODA` · `EAA`
- **Line:**
  > Rebuilt to ISO 14289-1 (PDF/UA-1) and WCAG 2.1 AA—built for teams meeting ADA Title II, Section 508, AODA, and European Accessibility Act requirements.

**2. Procurement / compliance card (Section 9 & `/procurement`)**
- **Heading:** `Standards & verification`
- **Copy:**
  > A11yPDF rebuilds every document into a tagged ISO 14289-1 (PDF/UA-1) file and semantic WCAG 2.1 AA HTML—the technical standards behind ADA Title II, Section 508, AODA, and the European Accessibility Act (EAA). Every PDF passes automated structural validation with zero failed checks before download, and includes a conformance certificate with original-to-rebuilt word and number counts.
  >
  > Automated validation checks technical structure, not legal compliance. Review image descriptions and reading order in the Studio before you publish.

**3. FAQ entry (Section 11 & home FAQ)**
- **Q:** `Does A11yPDF cover ADA Title II, Section 508, AODA, and the EAA?`
- **A:** `Those laws all point to the same two technical standards: PDF/UA-1 (ISO 14289-1) and WCAG 2.1 AA. A11yPDF rebuilds your file to pass ISO 14289-1 with zero failed checks and exports matching WCAG 2.1 AA HTML, along with a conformance certificate for your records. Because contextual image descriptions and reading order always need human sign-off, use the Studio to review your document before publishing.`

*(Note on WCAG 2.2 AA: static PDF/HTML documents already align with WCAG 2.2 AA except for `2.5.8 Target Size (24×24px)` on interactive checkboxes/radios inside `web-form.html`. Only add `WCAG 2.2 AA` to copy once those form controls enforce a 24×24px minimum hit target in `compiler_html.py`.)*

## 4. Concept

**The page shows the layer a screen reader reads.**

Every accessible PDF carries an invisible layer: its tags, reading order, descriptions and language. That layer decides what a blind reader hears. The page draws it in cyan over real documents, as outlined blocks, a numbered reading path and the spoken line, and then proves it with the word count and zero-error PDF/UA-1 validation.

**Candidates:**

| Candidate | Verdict |
| --- | --- |
| A. The layer a screen reader reads | **Won.** One glance shows it; it carries every section, each with a different layer type; buyers recognise tags from Acrobat and Ally; and it's built from our real Read aloud tab. |
| B. Every word accounted for | Kept as the proof section. On its own it's numbers and text, which risks "hell of text". |
| C. The backlog cleared | Urgency, not identity, and a stack of files is a prop. Dropped: we sell the fix, not the deadline. |
| D. The before/after slider | The whole category uses it, so it fails the swap test. |
| E. The certificate as a seal | Too close to the stamps the owner already rejected. The certificate appears plainly. |

**What the visitor does:** they hover over (or tap) any block on any document, and its tag and spoken line appear, in the hero, the hard-files tiles and the studio. The closing section reveals this page's own layer.

## 5. System

- **Colour:**
  - Neutral greys as today, dark by default.
  - **Cyan means two things only: the action, and the structure layer** (what a machine reads).
  - Ink and grey are the document as people see it.
  - Red is only for a failed check or a changed number; green only for a match or a pass.
  - The hero keeps the cyan room light. The hero window is lit from inside: a screen that's on.
- **Type:**
  - Inrond for words.
  - One mono face for the layer's tags (H2, TH, Figure, the reading numbers) and for figures. The page has no mono kickers.
  - The headline sits large and left-aligned, tight. The ledger says v1 was centred.
- **Shape language:**
  - The human UI is round: plates, pills, the studio window.
  - The machine layer is square: 1.5px cyan outlines with a 3px radius and a square tag tab on the corner.
  - That contrast is the system, and it applies to every overlay.
- **Imagery:**
  - Real pages from our own runs (`public/examples`, plus `sample-pdfs` once rendered), shown as the documents themselves.
  - Product UI built in HTML with real data, 11 to 13px with real chrome.
  - Phones get their own composition, rendered to images.
  - No stock art and no generated images.

## 6. Section map

| # | Section | Proves | Mechanic (a variation on the layer) | Composition |
| --- | --- | --- | --- | --- |
| 1 | Hero | What it is, and that it's proven | The studio window shows the subpoena form. Its layer traces in reading order, the Read aloud strip speaks the current block, and a status line shows "PDF/UA-1 · 0 failed · 1,425 of 1,435 words · 29 of 29 numbers". | Left-aligned headline, with the line and CTA to its right. Full-width lit window below, standing on the fold. Phone: a rendered composition. |
| 2 | Standards strip | What it's built for and measured against | Static row: `PDF/UA-1 (ISO 14289-1) · WCAG 2.1 AA · ADA Title II · Section 508 · AODA · EAA`, plus the one-line standards mapping from §3. Real standards and regulations buyers are audited against, never internal library names or fake customer logos. | One quiet row |
| 4 | Pipeline | It's a real pipeline, not a chatbot | Scroll-scrubbed. One real page passes through five states, each adding to the layer: triage (green tier, "page 3 sideways"), read, rebuild, validate (PDF/UA-1 rules tick to 0 failed), count. | Pinned split: steps left, page right |
| 5 | Hard files | It handles the mess real backlogs are made of | Eight lit tiles, each a small before→after with its layer: a sideways scan, a two-page spread, a table across three pages, an equation (spoken line plus MathML), a form (to fields), Arabic right-to-left, a JSTOR stamp (decorative), Wingdings bullets (a list). | Bento grid |
| 6 | Proof | Rebuilt, not retyped | A budget table whose numbers match in cyan as it scrolls in. One altered figure ($14,250 → $14,520) is caught in red as "Not in your original". The real certificate sits beside it. | Large object plus table |
| 7 | Studio | People review only what needs a person | Runs in place when it scrolls into view: the Images tab fills "Needs a description", Details sets the title and language, Read aloud speaks. | Wide app window |
| 8 | Outputs | One job serves every channel | Five real files from the subpoena example (PDF, web page, Canvas copy, web form, certificate), each linking to the real file. Plus "Canvas Ally checks: 8 of 8" and platform row (`Canvas · Blackboard · WordPress · Drupal · CivicPlus`). | A row of file objects |
| 9 | Procurement | It can be bought inside a university or a city | Facts only: standards & verification (§3 copy), 30-day deletion, paid API no-training terms, card, invoice or PO, vendor forms, SHA-256 on the certificate, no contract. | Two-column spec sheet |
| 10 | Pricing | The deal | The pack ladder, rewritten, with Get started. | Existing data, new copy |
| 11 | FAQ | The doubts | Rewritten from §2 and §3: ADA / Section 508 / AODA / EAA coverage, the 150-page limit, what can't be fixed (triage says so first), scans, languages, layout, "why not ChatGPT", data, editing. | Sticky split |
| 12 | Closing | Pays off the concept | "This page has a reading order too." This page's own headings appear as a screen reader reads them, ending on "Link: Get started". | Full-width, quiet |

What goes: the current drop zone, the three "how it works" plates (replaced by §4), the "Built for real documents / Honest about the rest" pair (its facts move to the FAQ and §5), the workflow link grid (it moves to the footer), and the trust line.

## 7. Site-wide copy changes (scope)

- **`site-header-client.tsx`:** nav becomes Product · Canvas · PDF to web page · Pricing · Procurement; CTAs Sign in and Get started.
- **`site-footer.tsx`:** drop "Free PDF checker" and "Free checks, no account needed"; rewrite the blurb; take in the guide links.
- **`pricing-grid.tsx`, `pricing/page.tsx`:** "Check a PDF free" → "Get started"; meta description, lead and FAQ rewritten.
- **`seo-landing-template.tsx`:** remove the widget and the "check as many as you like, free" lead. Each SEO page ends on Get started.
- **`free-pdf-accessibility-checker`:** rewritten as the explainer described in §1.3.
- **`examples/page.tsx`, `procurement/page.tsx`:** the "the free check never uploads" lines go; add the standards & compliance mapping on `procurement/page.tsx`.
- **Site-wide tech-stack cleanup (no `veraPDF` leaks):** remove `veraPDF` from all customer-facing copy, UI loading states (`fix-flow.tsx`), hero seal (`hero-seal.tsx`), FAQs (`page.tsx`, `pricing/page.tsx`, `seo-pages.ts`), example labels (`examples/page.tsx`), certificate copy (`certificate-dialog.tsx`, `compiler_typst.py`), download filename (`download-headers.ts` → `-compliance-certificate.pdf`), and user-visible API error strings (`remediate-guard.ts`, `engine-callback.ts`, `credits.ts`). A11yPDF is the service provider; PDF/UA-1 (ISO 14289-1) is the standard.
- **`how-it-works.tsx`, `pdf-checker-widget.tsx`:** retired once the new sections land.
- **`docs/plans/pricing-and-funnel.md`:** the funnel update from §1.4.

## 8. Motion

**Big moments:**
- The hero layer traces in reading order on load, in CSS.
- The pipeline is scroll-scrubbed (one page, five states, on a damped spring).
- The changed number is caught in Proof.
- The closing outline appears.

**Small motion:** hover or tap on a block reveals its tag and spoken line. Nothing fades up by reflex.

**Loops:** the hero's reading path cycles 3 to 4 blocks only while on screen, and holds under hover.

**Reduced motion:** every layer is shown finished.

**Performance:** checked at 4× CPU slowdown and at 390px.

## 9. Kept out on purpose

- Fake logos, quotes and stats.
- Internal tech-stack names (`veraPDF`, `Typst`, `pdf.js`) in public copy, UI states, badges, certificates, or downloaded filenames — A11yPDF is the service provider.
- Legal guarantees ("ADA compliant", "WCAG guaranteed", "lawsuit-proof") and lawsuit fear-mongering — name the standards and regulations honestly ("built for teams meeting…", "verified against ISO 14289-1"), never promise a legal ruling.
- Any public upload.
- The before/after slider.
- Stamps and seals.
- Cyan text cards on black.
- Glow halos and lifted cards.
- Mono kickers.
- An announcement bar.
- Modals (demos run in place, and the outputs link to real files).
- Explanations in the hero.
- "Pages come back" reassurance in the pitch.

## 10. Decided, not asked

- **No deadline anywhere on the home page:** no countdown, no stakes section, no warnings. We're a software company selling the fix (owner, 2026-12-05). The guide pages about Title II stay as search content.
- **Proof** is the real example runs, the standards it's checked against and the certificate. No logos or quotes until real ones exist.
- **More example files** for the hard-files tiles cost a few cents of Gemini each; I'll ask before running them.

## 11. Build order

1. **Content cleanup** (§1, §7). Small, and shipped first, so the live site stops selling free today.
2. **The hero's first screen** on desktop and phone, put beside the best pages and shown to the owner before anything else is built.
3. Sections 3 to 12.
4. `look.mjs` at 1440 and 390, the cold critic, a 4× CPU check, then the owner.

## 12. Checked / not checked

- **Checked:** every claim in §2 against the source files named there; the example counts from the real certificates.
- **Not checked:** whether R2 encryption at rest can be claimed (left out until verified); and every visual (nothing is rendered yet).
