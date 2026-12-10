# Accessibility Standards, Compliance Matrix & Pre-Payment Disclosures

This document records every accessibility standard, technical checkpoint, and legal/operational boundary implemented in **PDFtoUA** (`PDFtoUA.com` — `pdf-engine/` + `web/`), marks our exact implementation status for each requirement, and provides ready-to-use customer disclaimers for `/fix`, pricing, `/trust`, and `/terms` before payment.

> **Related Canonical Docs:** [`docs/PRODUCT_AND_POSITIONING.md`](./PRODUCT_AND_POSITIONING.md) (target audience, pricing, positioning & SEO audit) · [`docs/SYSTEM_ARCHITECTURE.md`](./SYSTEM_ARCHITECTURE.md) (end-to-end architecture & invariants) · Live customer pages: `/trust`, `/vpat`, `/terms`, `/privacy#dpa`.

---

## FTC & Matterhorn Honesty Rule (Mandatory Across All Copy)

- **Never promise "100% automated ADA/WCAG compliance."** (The FTC finalized a $1M fine against accessiBe in April 2025 for deceptive automated compliance claims.)
- **Matterhorn Protocol 1.1 defines 136 failure conditions across 31 checkpoints:** `87` (64.0%) are machine-checkable by automated software (`veraPDF` / `PAC`), `47` (34.6%) require human judgment (contextual alt text, complex reading order, scanned OCR verification), and `2` (1.5%) have no specific test.
- **Required positioning:** *"Passes all 87 automated PDF/UA-1 checks + side-by-side Review Studio to verify reading order, tables, and alt text in 2 minutes."* Never reintroduce self-certified "compliance certificate" PDFs.

---

## Status Legend

- **`FOLLOWED (AUTOMATED)`** — Enforced deterministically in the extraction/normalization/compilation pipeline and verified by automated gates (`veraPDF 1.30.4 ua1`, `pac_checks.py`, `axe-core` WCAG 2.2 AA, and `pytest`).
- **`FOLLOWED (WITH HUMAN REVIEW IN STUDIO)`** — Technical structure and AI draft are generated automatically, and semantic accuracy (e.g. domain-specific image descriptions or reading order on noisy scans) requires human spot-check in Review Studio before publishing (as mandated by Matterhorn Protocol 1.1 human checkpoints).
- **`NOT SUPPORTED / DISCLOSED BEFORE PAYMENT`** — Intentionally blocked at zero cost (Red triage) or explicitly disclosed before checkout (Yellow triage / `/fix` pre-payment notes) because semantic reflow cannot legally or technically preserve the source artifact as-is.

---

## 1. Architectural Scope: Semantic Reflow Rebuild vs. In-Place Tagging

PDFtoUA is a **semantic extraction and clean reflow remediation engine** (powered by PyMuPDF + Paid Gemini Vision API + AST v2 Normalizer + Typst 0.15.1 `--pdf-standard ua-1` + `pikepdf` PDF/UA-1 AcroForms + standalone WCAG 2.1 AA HTML5).

- **Why we reflow:** Scanned PDFs, photocopies, broken-CMap (`mojibake`) exports, untagged Word/LaTeX PDFs, and flat forms often lack valid glyph mappings, clean reading streams, or sufficient visual contrast. Rebuilding from a normalized semantic AST guarantees 100% embedded Unicode fonts, >= 4.5:1 text contrast, >= 3:1 form-control contrast, valid tag trees, responsive HTML, and Canvas LMS output.
- **What reflow changes:** Visual pagination, margins, typography, and exact `(x, y)` coordinates are cleanly reflowed rather than pinned millimeter-for-millimeter to the original page image. Every consequence of that design is disclosed below and in `/fix` prior to payment.

---

## 2. ISO 14289-1 (PDF/UA-1) & Matterhorn Protocol 1.1 Matrix

| Clause / Matterhorn Checkpoint | Requirement | Status | Implementation & Verification |
| :--- | :--- | :--- | :--- |
| **7.1 / MP CP 01, 06, 07** | Document tagged (`/MarkInfo << /Marked true >>`), XMP `pdfuaid:part=1`, non-empty `dc:title` & `/ViewerPreferences << /DisplayDocTitle true >>` | `FOLLOWED (AUTOMATED)` | Typst `--pdf-standard ua-1` + `pac_checks.py` (`NO_STRUCT_TREE`, `MISSING_PDFUA_ID`, `MISSING_DOC_TITLE`, `DISPLAY_DOC_TITLE_FALSE`) + `veraPDF ua1`. |
| **7.2 / MP CP 09, 11** | Logical reading order in `<Document>` structure tree; valid BCP-47 `/Lang` on catalog and foreign-script spans | `FOLLOWED (WITH HUMAN REVIEW IN STUDIO)` | `column_layout.py` multi-column zone detector (`<= 8%` inversion gate) + `normalizer.py` BCP-47 & foreign-script `/Lang` tagger. Complex magazines/scans should be spot-checked in Studio **Read aloud** tab. |
| **7.3 / MP CP 13** | Graphics & `<Figure>` tags carry meaningful `/Alt` text and `/BBox`; decorative graphics/rules marked `/Artifact` | `FOLLOWED (WITH HUMAN REVIEW IN STUDIO)` | `compiler_typst.py` + `pac_checks.py` (`FIGURE_MISSING_ALT`, `FIGURE_MISSING_BBOX` auto-healer). AI-drafted alt text is flagged (`needs_human_alt_review`) when uncertain so authors can refine in Review Studio. |
| **7.4 / MP CP 14** | Headings `<H1>`–`<H6>` strictly nested with zero skipped levels (`H2 -> H4` forbidden), starting at `<H1>`, no empty headings | `FOLLOWED (AUTOMATED)` | `normalizer.py` promotes opening page-1 heading to sole `H1` (zero duplicate title banner), clamps `level <= prev + 1`, and `compiler_typst.py` places TOC `H2` after `H1` (`pac_checks.py`: `HEADING_SKIP`, `EMPTY_HEADING`, `FIRST_HEADING_NOT_H1`). |
| **7.5 / MP CP 15** | Tables use `<Table>`, `<TR>`, `<TH>` (`/Scope /Col` or `/Row`, explicit `Headers` on complex spans), and `>= 1` `<TD>` data cell; layout-only prompt grids converted out of `<Table>` | `FOLLOWED (AUTOMATED)` | `_convert_form_prompt_tables`, `_regularize_table`, `_ensure_table_has_data_cells` (`normalizer.py`), `compiler_typst.py`, `compiler_html.py` (W3C `H43`), `pac_checks.py` (`TABLE_NO_TH`, `TABLE_NO_TD`, `TH_MISSING_SCOPE`). |
| **7.6 / MP CP 16** | Lists & legal/academic outlines use nested `<L>`, `<LI>`, `<Lbl>`, `<LBody>` with progressive margin indents and true hanging indents (zero `\t` or space padding); cross-page/column continuations stitched | `FOLLOWED (AUTOMATED)` | `_split_outline_paragraphs`, `_strip_typed_list_labels`, `_relevel_labelled_items`, `_nest_labelled_lists`, `_merge_lists_across_pages` (`normalizer.py`) + recursive `#enum(numbering: ..., enum.item(n)[...])` (`compiler_typst.py`). |
| **7.7 / MP CP 19** | Mathematical expressions tagged `<Formula>` with spoken `/Alt` (PDF) and W3C `<math>` MathML + `aria-label` (HTML) | `FOLLOWED (AUTOMATED)` | `latex_to_typst.py` + `compiler_typst.py` (`#math.equation(alt: ...)`) + `compiler_html.py` (`latex2mathml`). |
| **7.9 / MP CP 17** | Notes & footnotes properly linked and tagged | `FOLLOWED (AUTOMATED)` | Typst `#footnote[...]` (`<Note>`) and bidirectional `#fn-N` / `#fnref-N` links in `compiler_html.py`. |
| **7.18.1 & 7.18.4 / MP CP 28** | Interactive form fields use `/Widget` annotations nested in `<Form>` tags, wired into `/StructParent` & `/ParentTree`, with non-empty `/TU` tooltip, `/AP` stream, Print flag (bit 3), and page `/Tabs /S` | `FOLLOWED (AUTOMATED)` | `acroform_ua1.py` (`inject_pdf_ua1_acroform_widgets`) + `pac_checks.py` (`WIDGET_UNTAGGED`, `WIDGET_MISSING_TU`, `WIDGET_MISSING_AP`, `PAGE_TABS_NOT_S`) + `veraPDF` Clause 7.18 checks. |
| **7.18.3 / MP CP 11, 28** | Tab order on every page with annotations follows structure order (`/Tabs /S`) | `FOLLOWED (AUTOMATED)` | Enforced on all annotated pages by `acroform_ua1.py` and `pac_checks.py`. |
| **7.18.5 / MP CP 31** | Links tagged `<Link>` with `/StructParent`, `/Contents` accessible description, and valid URI/internal destination | `FOLLOWED (AUTOMATED)` | `compiler_typst.py` + `pac_checks.py` (`LINK_UNTAGGED`, `LINK_MISSING_CONTENTS` auto-healer). |
| **7.21 / MP CP 31 (Fonts)** | Every font embedded with complete `/ToUnicode` CMap, valid `/CIDToGIDMap`, and zero Private Use Area (`U+E000..U+F8FF`) or `.notdef` glyphs | `FOLLOWED (AUTOMATED)` | `sanitize_pua_and_control` + `_sanitize_pua_for_typst` + embedded Liberation Serif / Inter / Noto multi-script stacks + `veraPDF` Clause 7.21 gate. |
| **MP CP 02 / Artifact Hygiene** | Running headers/footers, pagination, Bates stamps, decorative borders, court caption parens `)`, and fill-in blank lines marked `/Artifact` or stripped so screen readers never read layout noise | `FOLLOWED (AUTOMATED)` | `strip_repeated_headers_footers_and_watermarks` (`text_quality.py`), `_drop_print_stamps`, `strip_decorative_ascii_borders`, `_TYPST_BLANK_BOX` (`compiler_typst.py`). |

---

## 3. WCAG 2.1 / 2.2 Level AA & W3C PDF Techniques (`PDF1`–`PDF23`) Matrix

| WCAG SC & W3C Technique | Requirement | Status | Notes & Implementation |
| :--- | :--- | :--- | :--- |
| **1.1.1 Non-text Content** (`PDF1`, `PDF4`) | Meaningful alt text on informative images; decorative images hidden as `/Artifact` | `FOLLOWED (WITH HUMAN REVIEW IN STUDIO)` | Vision alt-text generation + decorative toggle in Review Studio; uncertain descriptions flagged for author review. |
| **1.3.1 Info and Relationships** (`PDF6`, `PDF9`, `PDF10`, `PDF12`, `PDF17`, `PDF20`, `PDF21`, `H43`) | Headings, lists, tables (`Scope` + `id`/`headers`), and form labels/roles/values programmatically determinable | `FOLLOWED (AUTOMATED)` | Enforced across `accessible.pdf`, `page.html`, `canvas.html`, and `web-form.html`; verified by `veraPDF`, `pac_checks.py`, and `axe-core`. |
| **1.3.2 Meaningful Sequence** (`PDF3`) | Logical reading & tab sequence across single- and multi-column layouts | `FOLLOWED (WITH HUMAN REVIEW IN STUDIO)` | `column_layout.py` zone cropping + `/Tabs /S` + Studio block reordering controls. |
| **1.4.1 Use of Color** | Color never used as the sole visual means of conveying emphasis or links | `FOLLOWED (AUTOMATED)` | Links are underlined (`#1D4ED8`); colored source spans also receive bold weight (`style_transfer.py` + compilers). |
| **1.4.3 Contrast (Minimum)** | Body text contrast `>= 4.5:1` (`>= 3:1` large text) | `FOLLOWED (AUTOMATED)` | Primary ink `#111827` on `#FFFFFF` (`17.7:1`), headings `#0F172A` (`19.0:1`), secondary help text `#4B5563` (`7.56:1`), links `#1D4ED8` (`6.70:1`); low-contrast source colors darkened via `accessible_text_color()`. |
| **1.4.4 / 1.4.10 Resize Text & Reflow** | Content reflows to 320 CSS px without 2D scrolling (except data tables) | `FOLLOWED (AUTOMATED)` | Every job includes responsive WCAG 2.1 AA `page.html` (`max-width: 72ch`, keyboard-scrollable `.table-wrap`) and `web-form.html`. |
| **1.4.5 Images of Text** (`PDF7`) | Scanned image-only pages converted via OCR into real selectable Unicode text | `FOLLOWED (WITH HUMAN REVIEW IN STUDIO)` | Vision OCR pipeline; scanned pages are flagged in fidelity reporting so authors spot-check numbers/names. |
| **1.4.8 Visual Presentation** | Web HTML avoids full text justification (`text-align: justify` omitted) and maintains `1.65` line height | `FOLLOWED (AUTOMATED)` | `compiler_html.py` leaves web prose ragged-right with comfortable line spacing. |
| **1.4.11 Non-text Contrast** | UI components and form input boundaries have `>= 3.0:1` contrast against adjacent colors | `FOLLOWED (AUTOMATED)` | Enclosed form controls in PDF, HTML, Web Form, and Studio use `#475569` borders (`7.58:1` on `#FFFFFF`, `7.21:1` on `#F8FAFC`). |
| **2.1.1 Keyboard** (`PDF23`) | All form fields operable via keyboard Tab/Space/Arrow keys in PDF viewers and browsers | `FOLLOWED (AUTOMATED)` | Real `/Widget` AcroForm fields in `accessible.pdf` + native `<input>`/`<select>`/`<textarea>` in `web-form.html`. |
| **2.4.1 Bypass Blocks** (`PDF2`, `PDF9`) | Skip-to-main-content link in HTML; PDF outline bookmarks generated from headings | `FOLLOWED (AUTOMATED)` | `<a class="skip-link" href="#main-content">` in HTML/Web Form; automatic PDF bookmarks via Typst headings. |
| **2.4.2 Page Titled** (`PDF18`) | Descriptive document title shown in window/tab bar | `FOLLOWED (AUTOMATED)` | `document_metadata_title()` derives human title (replacing weak headings like `"0. Guidelines"` with clean filename title). |
| **2.4.3 Focus Order** (`PDF3`) | Focus order matches visual & logical reading order | `FOLLOWED (AUTOMATED)` | Sequential `<Form>` placement per page + `/Tabs /S`. |
| **2.4.4 Link Purpose** (`PDF11`, `PDF13`) | Links carry descriptive text and `/Contents` | `FOLLOWED (AUTOMATED)` | `pac_checks.py` heals `/Contents` on every `/Link` annotation. |
| **2.4.6 Headings and Labels** (`PDF10`) | Descriptive headings and form labels (`/TU` + visible label + `<label for>`) | `FOLLOWED (AUTOMATED)` | Duplicate labels stripped; options/format hints appended cleanly. |
| **2.4.7 / 2.4.11 Focus Visible** | High-contrast `:focus` outline (`3px solid #1d4ed8`) on HTML links, tables, and form inputs | `FOLLOWED (AUTOMATED)` | Built into `compiler_html.py` stylesheets. |
| **3.1.1 / 3.1.2 Language of Page & Parts** (`PDF16`, `PDF19`) | Document language (`lang` / `/Lang`) and foreign-script phrases tagged | `FOLLOWED (AUTOMATED)` | `sanitize_lang()` + `_infer_foreign_run_lang()` across Arabic, Hebrew, CJK, Cyrillic, Greek, Devanagari, Thai. |
| **3.3.2 Labels or Instructions** (`PDF10`, `PDF22`) | Required state (`(required)` / `required aria-required="true"`), format hints (`mm/dd/yyyy`), and select option summaries preserved | `FOLLOWED (AUTOMATED)` | Enriched from native widgets (`source_layer.py`) and rendered in both PDF and `web-form.html`. |
| **4.1.2 Name, Role, Value** (`PDF12`) | Every interactive control exposes accessible name (`/TU` / `<label>`), role (`/FT` / HTML element), and state/value (`/V`, `/AS`, `/Ff`, `/Opt`) | `FOLLOWED (AUTOMATED)` | Verified by `veraPDF`, `pac_checks.py`, and `verify_generated_outputs_a11y.mjs` (`axe-core` + Chrome AXTree). |

---

## 4. Operational, Legal & File-Type Boundaries (DOJ ADA Title II & Section 508)

| Category | Handling | Status | Why & User Guidance |
| :--- | :--- | :--- | :--- |
| **Statutory / Court / Tax Locked-Geometry Forms** (e.g. U.S. Courts `AO 88`, IRS `W-9`/`1040`, `OMB No.` forms) | Allowed with **explicit pre-payment warning** (`statutory_locked_form`) | `NOT SUPPORTED FOR EXACT-GEOMETRY FILING / DISCLOSED BEFORE PAYMENT` | Courts and tax agencies frequently mandate millimeter-exact official form geometry or barcode positions. Reflowing alters visual coordinates; users should publish `web-form.html` alongside the official PDF or tag the original in place if filing rules lock geometry. |
| **Standard Internal / University / Municipal Forms** (intake, registration, consent, HR, syllabi forms) | Rebuilt as reflowed fillable PDF/UA-1 + standalone WCAG 2.1 AA `web-form.html` | `FOLLOWED (AUTOMATED)` | Pre-payment note explains that fields are rebuilt in a clean reflowable layout rather than fixed original coordinates. |
| **Dynamic Adobe LiveCycle XFA Forms** | Blocked at $0 (`tier="red"`, `xfa_unsupported`) | `NOT SUPPORTED / DISCLOSED BEFORE PAYMENT` | Dynamic XFA XML scripts are deprecated in PDF 2.0 / PDF/UA and cannot be rendered outside Adobe Reader. Users are instructed to print to flat PDF first or rebuild as an HTML web form. |
| **Cryptographic Digital Signatures (`/Sig`)** | Allowed with **explicit pre-payment warning** (`signed_document`) | `NOT SUPPORTED / DISCLOSED BEFORE PAYMENT` | Any byte modification or PDF rebuild invalidates PKI cryptographic signatures by design; users must re-sign after remediation if a cryptographic seal is required. |
| **Graphic Posters / Canva Vector-Outlined Flyers** | Allowed with **explicit pre-payment warning** (`canva_vector_brochure`) | `FOLLOWED AS CLEAN REFLOW / DISCLOSED BEFORE PAYMENT` | Outlined vector artwork text is extracted into a clean, high-contrast reflowable document rather than preserving decorative poster backgrounds. |
| **Oversized CAD Blueprints & Dense GIS Maps** (ANSI D/E `>= 24x36"` or `> 1.5 MB` vector `/Form` XObjects) | Blocked at $0 (`tier="red"`, `map_blueprint_unsupported`) | `NOT SUPPORTED / DISCLOSED BEFORE PAYMENT` | Spatial maps/blueprints require human geographic/architectural narrative summaries under Section 508 & ADA Title II rather than automated text reflow. |
| **Password-Locked PDFs (Open Password)** | Blocked at $0 (`tier="red"`, `user_encrypted_unsupported`) | `NOT SUPPORTED / DISCLOSED BEFORE PAYMENT` | Cannot be decrypted without user's password; user unlocks locally first. |
| **Owner Copy/Accessibility-Restricted PDFs** | Requires explicit authorization checkbox before payment (`requires_owner_ack`) | `FOLLOWED (AUTOMATED)` | User must attest authorization to remediate before upload/payment. |
| **PDF Portfolios (`/Collection`) & Packets `> 150` Pages** | Portfolios & `> 150p` blocked at $0; `51–150p` split into `<= 50p` page-range jobs | `FOLLOWED (AUTOMATED)` | Guarantees deterministic verification latency and memory safety. |
| **Client-Side JavaScript Calculations in AcroForms** | Stripped (`prepare_page_widgets_in_memory`); static prompts kept | `NOT SUPPORTED / DISCLOSED BEFORE PAYMENT` | Acrobat JavaScript (`AFSimple_Calculate`, viewer buttons) is non-portable across screen readers and mobile PDF viewers; `0.00` auto-sum placeholders and Print/Reset buttons are stripped cleanly. |
| **FERPA Student Records, HIPAA/PHI Patient Data, SSNs, PCI & ITAR/CUI/FedRAMP** | Strictly prohibited in `/fix` guardrail, `/sign-in` click-wrap, `/trust`, and `/terms` | `PROHIBITED / NO HIPAA BAA` | PDFtoUA is built strictly for public, blank, and instructional files. We are **not** a HIPAA Business Associate and do not sign BAAs; blank clinic intake forms and patient care guides contain zero PHI and are supported, while completed patient or student records are strictly prohibited. Uploaded files auto-delete after 14 days or immediately via `"Delete my files now"`. |

---

## 5. Ready-to-Use Pre-Payment Disclaimer Copy (For `/fix`, Pricing & Terms)

Use the disclosures below verbatim wherever upfront customer expectations need to be set before checkout:

### A. General Pre-Payment Disclosure (All Documents)
> **How PDFtoUA fixes your file:** We extract every heading, paragraph, list, table, equation, figure, and form prompt from your PDF and rebuild a clean, reflowable **PDF/UA-1 (ISO 14289-1)** document, a **WCAG 2.1 AA web page**, and a **Canvas-ready HTML package**. Because your document is cleanly reflowed for accessibility and high contrast, page breaks and exact visual layout will adjust rather than staying pixel-identical to the original scan or design. Automated checks verify all 87 machine-checkable ISO 14289-1 rules (`0` failed checks); Matterhorn Protocol 1.1 includes 47 checks requiring human judgment, so always review image descriptions, complex tables, and reading order in Review Studio before publishing.

### B. Fillable & Printable Forms Disclosure
> **Form layout disclosure:** Forms are rebuilt into **both** a keyboard-fillable PDF/UA-1 document (with tagged `<Form>` fields and screen-reader tooltips) **and** a standalone, script-free WCAG 2.1 AA HTML5 web form. Input boxes are arranged in a clean, single-column accessible layout rather than preserving original fixed `(x, y)` coordinates or embedded Acrobat JavaScript calculations.

### C. Official Court, Tax & Statutory Government Forms Disclosure
> **Official / statutory form warning:** If this PDF is a court filing (e.g., U.S. Courts AO forms), IRS/state tax return, or government agency form whose exact visual geometry, box placement, or barcode position is mandated by law, **do not submit a reflowed PDF for official filing**. Instead, keep the agency's official PDF and publish our accessible HTML5 web form alongside it, or use manual in-place Acrobat tagging where agency rules permit.

### D. Digitally Signed PDFs Disclosure
> **Digital signature disclosure:** Rebuilding a PDF creates a brand-new accessible file and cannot carry forward existing cryptographic digital signatures or PKI certificates. If your workflow requires a cryptographic signature, apply the signature after downloading your remediated PDF/UA-1 file (using a PDF/UA-preserving signing tool).

### E. Scanned Documents & Complex Figures Disclosure
> **OCR & scanned reflow disclosure:** Pages without a trustworthy text layer are read using Vision OCR and rebuilt into a clean, high-contrast PDF/UA-1 document and WCAG 2.1 AA web page (excluding decorative letterheads, circular stamps, and wet signatures; genuine charts, diagrams, photos, and maps receive AI-drafted descriptions). Keep your original scan archived if wet signatures or visual stamps are required for official or legal filing, and spot-check critical names, contact emails, numbers, and image descriptions in Review Studio (included free with every job).



> **Note on visual vs. programmatic list & form formatting:** Screen readers rely on the underlying PDF/UA-1 tag tree (`<L>`/`<LI>`/`<Lbl>`/`<LBody>` and `<Form>`/`/Widget`/`/TU`), while sighted, low-vision, and cognitive-accessibility readers rely on clear visual hierarchy. PDFtoUA enforces **both** layers simultaneously: progressive layout-margin hanging indents on nested lists (never literal `\t` or space padding), enclosed `>= 3:1` form controls, and strict `hide_label` separation so synthesized accessible names populate `/TU` and `aria-label` without ever injecting non-source words into visible legal or academic text.