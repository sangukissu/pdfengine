# PDFtoUA (formerly A11yPDF) — Engineering & Compliance Changelog

This file is the authoritative engineering record of major architectural, accessibility-engine, UX, and infrastructure changes across `pdf-engine/` and `web/`.

**Purpose for future sessions & agents:** Read this file alongside `docs/PRODUCT_AND_POSITIONING.md`, `docs/SYSTEM_ARCHITECTURE.md`, and `docs/COMPLIANCE_GUIDELINES.md` before modifying extraction, normalization, Typst/HTML compilation, AcroForm injection, triage, pricing, SEO copy, or Cloudflare bindings so hard-won accessibility, positioning, and reliability invariants are never regressed.

---

## [2026-12-10] — SEO Audience Alignment Restructure & Canonical Positioning/Architecture Docs

### 1. Canonical Product, Positioning & Architecture Docs
- **Files:** `docs/PRODUCT_AND_POSITIONING.md`, `docs/SYSTEM_ARCHITECTURE.md`, `docs/COMPLIANCE_GUIDELINES.md`, `README.md`, `docs/plans/pricing-and-funnel.md`, `docs/plans/landing-redesign.md`
- **Changes Made:** Created canonical single-source-of-truth positioning, buyer-segment, pricing, GTM, and end-to-end architecture docs; rebranded remaining `A11yPDF` references in `docs/COMPLIANCE_GUIDELINES.md` and `README.md` to `PDFtoUA (PDFtoUA.com)`; marked superseded Dec 4–5 plans clearly so future sessions never read stale `$3`/`30-day`/certificate rules as current.

### 2. SEO Portfolio Cleanup (Delete 4 Off-Audience Guides, Build 4 High-Intent Pages, Reframe 12 Existing Pages)
- **Files:** `web/src/data/seo/guides-compliance.ts`, `web/src/data/seo/guides-gov-cms.ts`, `web/src/data/seo/guides-states-verticals.ts`, `web/src/data/seo/guides-authoring.ts`, `web/src/data/seo/guides-education.ts`, `web/src/data/seo/alternatives.ts`, `web/src/data/seo/errors-structure.ts`, `web/src/data/seo/errors-reading-lists.ts`, `web/src/data/seo/types.ts`, `web/src/app/(marketing)/guides/page.tsx`, `web/src/app/(marketing)/alternatives/page.tsx`, `web/src/app/(marketing)/examples/page.tsx`, `web/src/components/site-footer.tsx`, `web/public/llms.txt`, `web/tests/seo_quality.test.ts`
- **Changes Made:**
  - Removed 4 off-target guides prior to GSC indexing (no redirects needed): `/guides/eu-eaa-pdf-compliance`, `/guides/aoda-pdf-compliance`, `/guides/section-508-pdf-compliance`, and `/guides/court-legal-pdf-accessibility`.
  - Built 4 high-intent pages mapped directly to our top 2026 self-serve rivals and Rank #1/#2 buyers: `/alternatives/accessibility-on-demand`, `/alternatives/pdfxt`, `/guides/web-agency-pdf-remediation`, and `/guides/special-district-ada-title-ii-pdf-compliance`.
  - Reframed `/guides/drupal`, `/guides/wordpress`, `/guides/indesign-to-accessible-pdf`, `/guides/california-ab-434-pdf-compliance`, `/guides/texas-1-tac-206-213-pdf-compliance`, `/guides/stem-math-pdfs`, `/guides/nonprofit-grant-pdf-accessibility`, `/guides/public-library-pdfs`, `/guides/pdf-ua-vs-wcag`, `/alternatives/{equidox,commonlook,allyant-remediation-services}`, `/alternatives`, `/guides`, `/examples`, `site-footer.tsx`, `llms.txt`, and `sitemap.ts` (`81` focused URLs total: `13` core/trust/legal + `4` tools + `9` alternatives + `25` guides + `30` error pages).

---

## [2026-12-10] — Script-Free HTML Downloads, Universal Horizontal-Row Field Splitting & Prefix-Glued Caption Recovery

### 1. Prevent Cloudflare Edge HTML Rewriter (`beacon.min.js` / Email Obfuscation) on Downloaded HTML Files
- **Files:** `web/src/lib/a11y/download-headers.ts`, `web/tests/p0_infra_security_billing.test.ts`
- **Why:** Cloudflare Automatic Web Analytics (RUM) injects `<script type="module" src="https://static.cloudflareinsights.com/beacon.min.js/...">` into any proxied `Content-Type: text/html` response — even when `Content-Disposition: attachment` is set — breaking our `"100% script-free"` guarantee on downloaded `*-WCAG-2.1-AA.html`, `*-accessible-web-form.html`, and `*-canvas-paste.html` files and leaking our analytics beacon token onto customer LMS/government sites.
- **Changes Made:**
  - Updated `buildDownloadHeaders` to serve non-inline (`attachment`) downloads of `html`, `webform`, and `canvas` with `Content-Type: application/octet-stream` (keeping `Content-Disposition: attachment; filename="...html"` and `X-Content-Type-Options: nosniff`) and `Cache-Control: private, no-store, no-transform`, while preserving `text/html; charset=utf-8` + `INLINE_HTML_SANDBOX_CSP` for `inline=1` previews and `text/plain; charset=utf-8` for `canvas&inline=1`.
- **Result:** Locked in `web/tests/p0_infra_security_billing.test.ts`; `web` `pnpm typecheck` + `pnpm test` **`41 / 41` passed**.

### 2. Universal Class-Level Form Fixes: Prefix-Glued/Plural Legal Captions, Side-by-Side Merged Fields & Multi-Space Padding
- **Files:** `pdf-engine/app/source_layer.py`, `pdf-engine/app/normalizer.py`, `pdf-engine/tests/test_p4_structure_fidelity.py`
- **Why:**
  1. **Prefix-glued & plural legal party captions:** When Vision combined a jurisdiction blank line with a legal caption into one paragraph (e.g. `__________ District of __________ v. Plaintiff Civil Action No. Defendant`) or extracted plural `(s)` captions (`Plaintiff(s)` / `Defendant(s)` on `AO 440`, `Petitioner(s)` / `Respondent(s)`), strict full-paragraph matching and aggressive `)` stripping dropped all party and case-number inputs into plain prose.
  2. **Merged side-by-side form fields & dual signatures:** When Vision merged two horizontal-row inputs into a single `FormFieldBlock` or `ParagraphBlock` (e.g. `Signature of Clerk or Deputy Clerk Attorney’s signature`, `Employee Signature Supervisor Signature`, `First Name Last Name`), `_convert_form_caption_and_signature_blocks` only inspected `ParagraphBlock`s with an `"of ..."` regex.
  3. **Literal multi-space layout padding:** Non-code `TextRun`s containing 50+ visual layout spaces (e.g. `CLERK OF COURT                                                      OR`) leaked verbatim into HTML and AST text.
- **Changes Made:**
  - Added geometry-backed `_split_merged_horizontal_row_fields` + `_caption_under_widget` in `source_layer.py` to split any merged `FormFieldBlock` whose label matches 2+ consecutive same-row native AcroForm widgets' verbatim printed captions (zero hallucinations, zero form-specific keywords).
  - Added universal widget-free `_split_dual_signature_label` in `normalizer.py` applied to both `FormFieldBlock` and `ParagraphBlock` (supporting `X Signature Y Signature`, `Signature of X Signature of Y`, and `Signature of X Y's signature` while rejecting prose sentences).
  - Generalized `_extract_legal_party_caption_blocks` and `_convert_form_prompt_tables` in `normalizer.py` across `Plaintiff`/`Defendant`, `Petitioner`/`Respondent`, and `Appellant`/`Appellee` (preserving `(s)` balanced parentheses and splitting prefix-glued captions at clear blank/newline/brace boundaries without false-splitting prose).
  - Collapsed `[ \t]{2,}` to a single space inside non-`code` `TextRun`s in `_clean_runs` (`normalizer.py`), preserving exact whitespace inside `code=True` runs and `CodeBlock`s.
- **Result:** Locked in `test_p4_structure_fidelity.py::test_19_universal_form_caption_prefix_dual_signatures_horizontal_widgets_and_space_collapse`; full `pdf-engine` pytest **`90 / 90` passed**; live end-to-end verification passed with `0` veraPDF errors, `0` PAC issues, `0` visible label hallucinations, and `0` `<script>` tags across **`AO 88B`** (`4` pages, `18,921` passed checks, `34` widgets), **`AO 88`** (`4` pages, `18,092` passed checks, `28` widgets), and **`AO 440`** (`2` pages, `5,200` passed checks, `24` widgets, `Plaintiff(s)`/`Defendant(s)` preserved verbatim).

---

## [2026-12-09] — PDFtoUA.com Self-Serve Launch Sprint (1-Doc Free Trial, P-Card Packs, Agency Subscription, Trust/VPAT & GEO)

### 1. Signed-In 1 Free Complete Document Trial (`<= 5 pages`) & 14-Day Auto-Retention
- **Files:** `web/migrations/0005_free_doc_trials.sql`, `web/src/lib/a11y/free-trial.ts`, `web/src/app/api/documents/init/route.ts`, `web/src/app/api/documents/[id]/remediate/route.ts`, `web/src/lib/a11y/remediate-guard.ts`, `web/src/lib/a11y/engine-callback.ts`, `web/src/lib/a11y/maintenance.ts`, `web/worker.ts`
- **Why:** Market validation showed a browser check alone cannot prove reflow output quality, while the `$3` pay-per-doc entry tier lost ~13% to payment fees. Giving every signed-in user 1 full document conversion (`<= 5 pages`) lets them test Review Studio, rebuilt PDF/UA-1, WCAG HTML, and Canvas snippets before buying while preventing anonymous bot abuse, client `pageCount` spoofing, and delete-and-repeat exploits.
- **Changes Made:**
  - Added dedicated D1 table `free_doc_trials (userId PK, documentId, pages, createdAt)` with **no foreign-key cascade** on `documents` deletion so deleting a verified trial file never resets trial eligibility.
  - Added `purpose: "trial"` in `/api/documents/init` (`1 <= pageCount <= 5`, full document) and atomic lock-first + `claimFreeTrial` + authoritative PyMuPDF recount check (`audited.pageCount > 5` rejects `422 FREE_TRIAL_PAGE_LIMIT` and releases trial) in `/api/documents/[id]/remediate`.
  - Auto-released unverified trials (`firstVerifiedAt IS NULL`) on pre-verification failures (`compile_failed`, `failed`, stale job reap, `TRIAGE_RED_BLOCKED`, or `ALREADY_COMPLIANT`).
  - Reduced `RETENTION_DAYS` in `maintenance.ts` from `30` to `14` days across code, cron comments, and all public documentation.

### 2. Monotonic Pricing Restructure Under `$1,000` P-Card Caps + Agency `$49/mo` Subscription
- **Files:** `web/src/data/plans.ts`, `web/src/lib/accounts/credits.ts`, `web/src/lib/accounts/dodo.ts`, `web/src/lib/accounts/dodo-webhook.ts`, `web/src/app/api/checkout/route.ts`, `web/src/app/api/billing/portal/route.ts`, `.github/workflows/deploy-web.yml`, `web/.env.example`
- **Changes Made:**
  - Retired the `$3` (`$0.50/page`) pay-per-doc checkout tier from `/api/checkout` and UI while retaining backward-compatible webhook resolution for in-flight `DODO_PRODUCT_PAGE` and `DODO_PRODUCT_PACK_6000` settlements.
  - Kept honest `1 page = 1 credit` billing (no synthetic 50-page free-overage cap) across 4 named non-expiring packs all safely under `$1,000` municipal/university P-card limits: **Starter** (`$24 / 60p`, `$0.40/p`), **Pro** (`$89 / 300p`, `$0.30/p`), **Office** (`$349 / 1,500p`, `$0.23/p`), and **Department** (`$899 / 5,000p`, `$0.18/p`).
  - Added **Agency / Team** (`$49/month` for `200 pages/month`, `$0.245/p`, rollover forever, cancel anytime) so per-page rates remain strictly monotonic (`$0.40 > $0.30 > $0.245 > $0.23 > $0.18`) with zero Pro/Office cannibalization.
  - Updated `dodo-webhook.ts` to grant subscription credits strictly once on `payment.succeeded` (idempotent via `UNIQUE dodoPaymentId`) while `subscription.active`/`renewed`/`cancelled`/`expired`/`on_hold`/`failed` only sync `user_wallet.planTier` and `dodoSubscriptionId` without double-granting or wiping rolled-over credits; added authenticated `POST /api/billing/portal` for 1-click Dodo Customer Portal management.

### 3. `/fix` FERPA/HIPAA Guardrails, Prominent Review Studio Delete & Pre-Payment Browser Triage
- **Files:** `web/src/app/(app)/fix/page.tsx`, `web/src/components/check/fix-flow.tsx`, `web/src/app/(app)/documents/[id]/page.tsx`, `web/src/components/review-studio.tsx`, `web/src/components/studio/downloads-panel.tsx`, `web/src/components/studio/fix-panel.tsx`, `web/src/components/app/delete-document.tsx`, `web/src/components/app/credit-packs.tsx`, `web/src/app/(app)/credits/page.tsx`, `web/src/components/pricing-grid.tsx`, `web/src/app/(marketing)/pricing/page.tsx`, `web/src/lib/a11y/browser-check.ts`, `web/src/lib/a11y/pending-file.ts`, `web/src/components/app/doc-copy.ts`
- **Changes Made:**
  - Added bold FERPA/HIPAA/PHI/SSN upload boundary notice directly above the `/fix` dropzone, 1-free-doc (`<= 5p`) trial CTA, recommended pack checkout for `> 5p` or post-trial files, and Mac/Linux positioning.
  - Added prominent `"Delete my files now"` action (immediate R2 + D1 purge with confirmation) alongside 14-day retention notice and *"Passes all 87 automated PDF/UA-1 checks"* positioning inside `DownloadsPanel`.
  - Bumped `CHECK_RESULT_VERSION = 4` in `pending-file.ts` and added pre-payment `notes` detection for math equations/LaTeX and dense graphic posters/brochures in `browser-check.ts`.
  - Preserved all 7 Critical Invariants (zero `<input type="file">`/`browser-check`/`/api/documents` in marketing/SEO/pricing components; zero `pdf-engine/` modifications; zero module-scope bindings).

### 4. Static `/trust`, `/vpat`, AI Search (GEO), Calculator Upgrade & veraPDF Error Codes
- **Files:** `web/src/app/(marketing)/trust/page.tsx`, `web/src/app/(marketing)/vpat/page.tsx`, `web/src/app/robots.ts`, `web/public/4f8a2e9c7b1d6034e5a9f2c8d1b7e409.txt`, `web/scripts/ping-indexnow.mjs`, `web/src/app/sitemap.ts`, `web/src/components/seo/cost-calculator.tsx`, `web/src/app/(marketing)/pdf-remediation-cost-calculator/page.tsx`, `web/src/data/seo/*.ts`, `web/src/components/seo/*.tsx`, `web/src/app/(marketing)/**/*.tsx`, `web/public/llms.txt`, `web/tests/*.test.ts`
- **Changes Made:**
  - Published static `/trust` (TLS 1.3 + R2 AES-256, zero AI model training under Google Paid Gemini API without falsely claiming Vertex ZDR, 14-day auto-purge + instant delete, exact Cloudflare/Google/Dodo/Resend/OAuth/Open Analytics subprocessor table, FERPA/HIPAA scope boundary, Matterhorn 87/47 honesty), static `/vpat` (self-completed HTML VPAT 2.5Rev WCAG 2.1 AA ACR), static `/terms` (Terms of Service with FERPA/HIPAA/PHI ban, no-legal-advice / FTC shield, semantic reflow scope, Dodo MoR billing terms, AS-IS warranties, 12-month/`$100` liability cap, and customer indemnification), and static `/privacy` (Privacy Policy with exact retention schedule, subprocessors, and click-through `#dpa` Data Processing Terms), wired with click-wrap acceptance on `/sign-in` and footer/guardrail links (`81` sitemap URLs total).
  - Updated `robots.ts` to explicitly allow `OAI-SearchBot`, `ChatGPT-User`, `PerplexityBot`, `Claude-SearchBot`, `Bingbot`, and `Googlebot` with private-route disallows; added static IndexNow key + `web/scripts/ping-indexnow.mjs` submission script; installed Open Analytics tracking (`next/script` `afterInteractive`) in `web/src/app/layout.tsx`.
  - Upgraded `/pdf-remediation-cost-calculator` in place with ADA Title II / HHS Section 504 entity-deadline selector and `$1,000` P-card cap check; added `/alternatives/docaccessible` and `/guides/hhs-section-504-healthcare-clinic-pdfs`; upgraded `/alternatives/docaccess`, `/guides/civicplus`, `/guides/scanned-course-syllabi`, `/free-pdf-accessibility-checker`, and all 30 `/pdf-accessibility-errors/*` pages with exact `veraPDF` ISO 14289-1 rule codes (`veraPDF 7.1-3`, `7.1-10`, `7.3-1`, etc.) and `PAC 2026` copy (`79` sitemap URLs total).
  - **Production Cutover Checklist:**
    1. Create two new Dodo Payments products and add to GitHub Secrets: `DODO_PRODUCT_PACK_5000` (`$899` one-time, `5,000` pages) and `DODO_PRODUCT_AGENCY_MONTHLY` (`$49/month` recurring subscription, `200` pages/month).
    2. Enable Dodo webhook events: `payment.succeeded`, `payment.refunded`, `refund.succeeded`, `subscription.active`, `subscription.renewed`, `subscription.cancelled`, `subscription.expired`, `subscription.on_hold`, `subscription.failed`.
    3. Apply remote D1 migration `web/migrations/0005_free_doc_trials.sql` (runs automatically on deploy via `deploy-web.yml` or `pnpm db:migrate:remote`).
    4. In Cloudflare Dashboard → Security → Bots, verify `OAI-SearchBot`, `ChatGPT-User`, `PerplexityBot`, and `Claude-SearchBot` are not blocked.
    5. After deploy, run `node web/scripts/ping-indexnow.mjs` to notify Bing & ChatGPT Search of all 79 URLs.
- **Result:** `pnpm typecheck` (`0` errors), `pnpm test` (`41 / 41` passed across all 7 test suites), and `pnpm build` (`83 / 83` static pages generated cleanly).

---

## [2026-12-09] — Scanned-Packet Edge-Case Hardening & Audit Verification

### 1. Top-of-Page Decorative Figure Guard, Multi-Field OCR Email Parsing & Zod Schema Test Coverage
- **Files:** `pdf-engine/app/normalizer.py`, `pdf-engine/tests/test_p4_structure_fidelity.py`, `web/tests/core.test.ts`
- **Why:**
  - Auditing the existing scanned-packet `figure_kind` / packet-break / OCR-sanity implementation (shipped in `45d08f6`, Section 4 below) uncovered two subtle edge cases:
    1. If a scanned page began with a suppressed/decorative `FigureBlock` (e.g., a top-of-page university `logo` or `seal_stamp`) before a non-bold `Academic Year : ...` or institutional letterhead divider, `_promote_packet_divider_headings` added that page to `seen_pages` on the figure block, preventing the subsequent divider from promoting to `HeadingBlock(level=2)` and triggering `#pagebreak(weak: true)`.
    2. On single-line scanned letterhead contact bars containing a valid email followed by another field (e.g., `E-mail : registrar@annauniv.edu   Website : www.annauniv.edu`), `detect_scanned_page_ocr_warnings` captured the trailing `Website : ...` text as part of the email value and emitted a false-positive OCR warning; meanwhile, `_regularize_table(..., flatten_spans=True)` skipped `_normalize_prose_latex_and_dates` on flattened table cells.
- **Changes Made:**
  - Updated `_promote_packet_divider_headings` (`normalizer.py`) to skip decorative and normal-sized non-informational `FigureBlock`s (`< 35%` page area) before tracking `seen_pages` and `non_suppressed_count`, keeping `_has_giant_unocred_figure` and giant-figure safeguards untouched.
  - Added `_TRAILING_CONTACT_FIELD_RE` stripping in `detect_scanned_page_ocr_warnings` so valid `E-mail:` values followed by `Website:`/`Phone:`/`Fax:` on the same line do not false-flag while malformed addresses (`malakarmannsins adu`) still warn; aligned `flatten_spans=True` table cells with `_normalize_prose_latex_and_dates`.
  - Extended `test_p4_structure_fidelity.py::test_16` to lock top-of-page suppressed logos before non-bold `Academic Year` dividers and multi-field `E-mail` + `Website` contact lines, and added `figure_kind` + `ocr_warnings` preservation assertions to `web/tests/core.test.ts`.
- **Result:** `pdf-engine` pytest **`89 / 89` passed** (including all 15 tests in `test_p0_triage_and_security.py` and `test_p4_structure_fidelity.py::test_01`–`test_18`, `0` veraPDF failures, `0` PAC issues); `web` `pnpm typecheck` + `pnpm test` **`40 / 40` passed**.

---

## [2026-12-07] — Zero-Hallucination Form Labels, Inline PDF/UA-1 Blanks & Statutory Outline Alignment

### 1. Separation of `visibleLabel` vs. `accessibleName` (`hide_label`) & Deterministic `/Btn` Checkbox Restoration
- **Files:** `pdf-engine/app/schemas.py`, `pdf-engine/app/source_layer.py`, `pdf-engine/app/normalizer.py`, `pdf-engine/app/compiler_typst.py`, `pdf-engine/app/compiler_html.py`, `pdf-engine/scripts/build_example.py`, `web/src/lib/a11y/ast-schema.ts`, `web/src/components/studio/paper-preview.tsx`
- **Why:**
  1. **Model-invented visible labels on legal forms:** When Vision extracted multi-line or inline blanks without printed captions (e.g. `AO 88` Page 2), internal/inferred names (`served details continued`, `amount`, `travel fees`, `service fees`, `total fees`) leaked into visible printed PDF/HTML text.
  2. **Dropped ZapfDingbats/AcroForm checkboxes:** Shadowed square glyphs (`❏`, `🗹`) and native `/Btn` radio/checkbox widgets (`I served...`, `I returned...`) could be flattened by Vision or leave duplicate ballot glyphs next to `/Widget` squares.
  3. **Shattered inline fee/date sentences & unaligned signature captions:** Mid-sentence blanks (`My fees are $ ___ for travel and $ ___ for services, for a total of $ ___.`, `on (date) ___ ; or`) were split into full-width rows, while court-caption party prompts (`Plaintiff / v. / Defendant`) and italic under-line signature prompts (`Server's signature`, `Printed name and title`, `Server's address`) needed consistent `12em` aligned columns.
  4. **Parenthesized statutory subsection headings:** When Vision tagged `(1)`, `(2)`, `(3)` clauses in FRCP Rule 45 as `HeadingBlock`s instead of list items, multi-sentence clauses rendered in bold heading font and broke `(ii) -> (C)` column-continuation nesting.
- **Changes Made:**
  - Added `hide_label: bool = False` to `FormFieldBlock` across Python and TypeScript AST schemas, routing hidden/synthesized labels exclusively to PDF AcroForm `/TU` tooltips and `web-form.html` `<label>`/`aria-label` (never visible document copy), enforced by `compute_visible_label_hallucinations` in `build_example.py`.
  - Upgraded `enrich_extracted_fields_from_widgets` (`source_layer.py`) to deterministically restore native `/Btn` checkboxes and ground visible field labels against `page_text`, plus stripped leading ballot/dingbat symbols (`❏❐❑❒☐☑☒□■🗳-🗹`) from checkbox labels.
  - Added inline interactive PDF/UA-1 `/Widget` blanks (`inline_width_pt` in `acroform_ua1.py` + `_make_inline_blank` in `compiler_typst.py`), `12em` shared label-column alignment for short standalone labels, `#pagebreak(weak: true)` before major multi-page form sections (`PROOF OF SERVICE`, `Rule 45`), `_convert_form_caption_and_signature_blocks`, and `_convert_parenthesized_subsection_outlines`.
- **Result:** Verified on U.S. Courts Form `AO 88` (`0` failed veraPDF checks, `18,235` passed checks, `0` PAC issues, `0` visible label hallucinations, `29` interactive PDF/UA-1 widgets, intact inline fee/date sentences, and unified 4-level Rule 45 `<L>` outlines) and locked in `test_p4_structure_fidelity.py::test_13` & `test_14`.

### 3. Hybrid Scanned-Letter OCR Guard, Packet Page Breaks & List Indent Rebasing
- **Files:** `pdf-engine/app/text_quality.py`, `pdf-engine/app/extractor.py`, `pdf-engine/app/normalizer.py`, `pdf-engine/app/compiler_typst.py`, `pdf-engine/tests/test_p4_structure_fidelity.py`
- **Why:**
  1. **WCAG 1.4.5 failure on hybrid "caption + embedded scan" pages:** Pages with 25–150 chars of typed Word captions (`Sample Scanned Copy:\nAcademic Year : 2012-2013`) above a large embedded scanned letter photo were previously classified `trust="high"`, causing Gemini to wrap the entire letter inside a raw `<Figure>` instead of OCR-transcribing its text.
  2. **Duplicate opening title & orphaned packet headers:** Opening bold paragraphs matching `ast.title` (`Sample Scanned Copy:`) duplicated the synthetic `H1`, and multi-letter scanned packets stranded `Academic Year : YYYY-YYYY` headers at the bottom of the previous letter's page.
  3. **Glued year+date OCR runs & `[1, 1, 1]` -> `[0, 1, 1]` list-clamping bug:** `normalize_ast` previously clamped item 0 to `0` while keeping items 1+ at `1`, falsely nesting flat sibling bullets under bullet 1.
- **Changes Made:**
  - Added `has_embedded_scan_candidate` in `text_quality.py` (`raster_coverage >= 0.35`, `< 160` chars), `200 DPI` rendering + `HYBRID SCANNED PAGE ALERT` + WCAG 1.4.5 rule in `EXTRACTION_SYSTEM_PROMPT`, and `_has_giant_unocred_figure` automatic OCR retry guard in `extractor.py`.
  - Promoted opening title-matching paragraphs to sole `H1`, promoted page-top bold packet dividers (`Academic Year : ...`, `Exhibit ...`) to `HeadingBlock(level=2)`, added `#pagebreak(weak: true)` between distinct titled scanned pages in `compiler_typst.py`, split glued year+date tokens (`201418.08.2014` -> `2014 18.08.2014`), and rebased list indents by `min(it.indent)` before clamping.
- **Result:** Verified in `test_p4_structure_fidelity.py::test_15_hybrid_scanned_packet_ocr_guard_title_dedup_pagebreaks_and_list_rebase` and full `pdf-engine` pytest suite.

### 4. Scanned-Packet `figure_kind` Filtering, Non-Bold Divider Page Breaks, OCR Sanity & Reflow Disclosure
- **Files:** `pdf-engine/app/schemas.py`, `pdf-engine/app/preprocess.py`, `pdf-engine/app/extractor.py`, `pdf-engine/app/normalizer.py`, `pdf-engine/app/triage.py`, `pdf-engine/app/auditor.py`, `pdf-engine/tests/test_p4_structure_fidelity.py`, `web/src/lib/a11y/ast-schema.ts`, `web/src/lib/a11y/browser-check.ts`, `web/src/lib/a11y/pending-file.ts`, `web/src/components/check/check-report.tsx`, `web/src/components/app/doc-copy.ts`, `web/src/components/review-studio.tsx`, `web/src/components/studio/downloads-panel.tsx`, `docs/COMPLIANCE_GUIDELINES.md`
- **Why:**
  1. **Clipped logos, circular seals, wet signatures, and untranscribed letterheads on scanned correspondence:** Vision extraction previously emitted `FigureBlock` crops for institutional crests, circular stamps, faded letterhead headers (e.g. Page 4 of `Naac_appLetter.pdf`), and handwritten signatures, with `pad=12` px slicing into adjacent printed names (`"Prof. K. SH"`, `"Dr. T. V. GEET"`).
  2. **Non-bold scanned packet dividers & oversized interior headings:** On scanned pages where `apply_native_styles` is skipped, Gemini occasionally returned `Academic Year : YYYY - YYYY` with `bold=False` (merging separate letters mid-page) or tagged interior salutations (`To whom so ever it may concern`) as `level=1`.
  3. **Glued postal PIN+date tokens, prose LaTeX delimiters, dangling preposition line wraps & silent garbled OCR emails:** Spaced 6-digit PIN codes glued to dates (`630 61214.10.2016`), raw `$2/3$` / `$-18^{th}$` prose tokens, mid-sentence wraps after trailing prepositions (`including\nTraveling Allowances.`, `Sciences of\nAnna University`), and faded letterhead `E-mail:` misreads (`malakarmannsins adu`) needed deterministic cleanup and Review Studio surfacing.
  4. **Upfront scanned-PDF reflow expectation:** Users uploading scanned correspondence need a clear pre-payment yellow notice that scanned pages are rebuilt into high-contrast PDF/UA-1 + WCAG 2.1 AA HTML (excluding decorative letterheads, stamps, and wet signatures) and advising them to archive the original scan if wet signatures or visual stamps are required for official/legal filing.
- **Changes Made:**
  - Added `figure_kind` (`"chart" | "diagram" | "photo" | "map" | "logo" | "seal_stamp" | "signature" | "letterhead" | "decorative"`) to Python/Zod `FigureBlock` schemas and `EXTRACTION_SYSTEM_PROMPT` Rule 6; reduced `crop_figures_from_image` padding from `12` px to `2` px; deterministically skipped/suppressed normal-sized (`< 35%` page area) non-informational kinds in `preprocess.py` and `normalizer.py` **only after** `_has_giant_unocred_figure` runs (never suppressing `>= 35%` giant figures so un-OCR'd page scans always retry OCR).
  - Relaxed `all(r.bold)` in `_promote_packet_divider_headings` (`normalizer.py`) for explicit packet dividers (`Academic Year : ...`, `Exhibit ...`) and scanned page-top institutional headers, while clamping interior letter headings below `level=2`.
  - Extended `_GLUED_YEAR_DATE_RE` to split 5/6-digit postal/PIN codes + dates (`630 612 14.10.2016`), stripped raw `$...$` LaTeX delimiters on prose ordinals/simple fractions (preserving `$100` currency and real `MathBlock`s), unwrapped prose lines ending on dangling prepositions/conjunctions, split multi-line `• ...` bullet paragraphs into `<L>`/`<LI>` items, and added `detect_scanned_page_ocr_warnings` (`PageMeta.ocr_warnings`) surfaced as a warning banner in `ReviewStudio` and `DownloadsPanel`.
  - Aligned the scanned-PDF reflow rebuild disclosure across `triage.py` (`ocr_vision_reflow`), `auditor.py`, `browser-check.ts` (including hybrid sparse-caption scan packets, `CHECK_RESULT_VERSION = 3`), `check-report.tsx` (warn icon callout), `doc-copy.ts`, and `docs/COMPLIANCE_GUIDELINES.md`.
- **Result:** Verified live on 7-page `Naac_appLetter.pdf` (`0` cropped logos/seals/signatures across `accessible.pdf`, `accessible.html`, and `canvas-snippet.html`; Page 4 letterhead 100% transcribed including `registrar@annauniv.edu`; all 7 `Academic Year` letters starting cleanly on their own page; `0` glued PIN+date strings; `0` raw `$` LaTeX strings; `veraPDF ua1` = `0` failed rules / `23,224` passed checks; `pac_checks` = `0` issues), `pdf-engine` pytest **`87 / 87` passed**, and `web` `pnpm typecheck` + `pnpm test` **`34 / 34` passed**.

### 5. Multi-Clause AcroForm Edge Cases (`AO 88B`), Vertical `y0` Date Anchoring & Page-1 Form Identifier
- **Files:** `pdf-engine/app/source_layer.py`, `pdf-engine/app/normalizer.py`, `pdf-engine/app/text_quality.py`, `pdf-engine/app/extractor.py`, `pdf-engine/app/compiler_typst.py`, `pdf-engine/tests/test_p4_structure_fidelity.py`
- **Why:**
  1. **Single-word `/Btn` checkbox lead-ins (`Production:`) & duplicate 1-option checkbox choices (`Inspection of Premises`):** On U.S. Courts Form `AO 88B` Page 1, `_words_right_of` halted at the first colon (`"Production"` = 1 word `< 3`), excluding `check_1` (`Production:`) from `/Btn` restoration when flattened into prose, while `_merge_specs` left `options=['Inspection of Premises']` on lone checkbox `check 2` (causing `compiler_typst.py` to print a duplicate standalone `☐ Inspection of Premises` *below* its command clause plus an ungrounded `Details (if selected)` `textarea`).
  2. **Duplicate `on (date)` field placement & cross-run inline blank tooltips on Page 2:** `AO 88B` / `AO 88` Page 2 carries two distinct `on (date)` prompts (`Date_Received` after `I received this subpoena...` and `Place_Served_Date` after `I served...`, with zero date field under `I returned the subpoena unexecuted because`). Without vertical `y0` anchoring, a dropped/misordered `on (date)` could detach from `I received...` or land below `I returned...`; additionally, `_render_runs_typst` passed per-run slices rather than cross-run context into `_infer_inline_blank_spec`, labeling blanks after italic `(name of individual...)` / `(date)` runs as `"Fill-in blank"`.
  3. **Multi-prompt colon lines & `runs`-only `form_field` blocks:** Gemini occasionally flattens 2-column prompt boxes into `"Place: \tDate and Time:"` paragraphs or emits `form_field` captions inside `rb.runs` instead of `rb.label`.
  4. **Page-1 statutory form identifier (`AO 88B (Rev. 02/14)`):** `strip_repeated_headers_footers_and_watermarks` stripped the 3-page running header from `cleaned_by_page[1]`, starving `restore_form_number` on Page 1.
- **Changes Made:**
  - Captured full `clause_prefix` (`stop_at_colon=False`) on lone `/Btn` checkboxes in `_merge_specs` (`source_layer.py`), cleared 1-element `options` on lone single-box checkboxes when `tooltip` matches `caption`, restored 1-word `<caption_word>:` `/Btn` checkboxes (`Production:`), and gated follow-up `Details (if selected)` `textarea` insertion on non-period clauses backed by a native `textarea` widget in vertical `y0` range (`Sampling_Material` under `Production:`, zero spurious `textarea` under `Inspection of Premises:`).
  - Added `_anchor_duplicate_inline_date_fields` + vertical `y0` pairing bonus + `_split_multi_colon_form_prompt_paragraphs` in `source_layer.py` and `_relocate_misplaced_proof_of_service_dates` in `normalizer.py`, plus `rb.runs` fallback on `form_field` blocks in `extractor.py` and cross-run `context_before`/`context_after` in `compiler_typst.py`.
  - Preserved compact statutory form codes (`_FORM_HEADER_ID_RE`, e.g. `AO 88B (Rev. 02/14)`) in `cleaned_by_page[1]` (`text_quality.py`) so `restore_form_number` restores the form identifier once on Page 1 while Pages 2+ strip running headers as artifacts (verified 100% compatible with sole-`H1` deduplication).
  - Verified Page 3 legal citations (`Rule 45(c);`, `Rule 45(d)(3)(B)`, `(Effective 12/1/13)`) remain plain text with `0` `<Formula>` tags (no math-mode change required).
- **Result:** Locked in `test_p4_structure_fidelity.py::test_17_ao88b_command_checkboxes_duplicate_on_date_form_id_and_zero_formula_tags`; full `pdf-engine` pytest suite **`88 / 88` passed**; verified end-to-end on both live **`AO 88`** (`0` failed veraPDF checks / `18,386` passed, `0` PAC issues, `0` visible label hallucinations, `1,433/1,433` words, `31/31` numbers, `30` widgets) and **`AO 88B`** (`0` failed veraPDF checks / `18,950` passed, `0` PAC issues, `0` visible label hallucinations, `1,464/1,464` words, `31/31` numbers, `32` widgets, `0` `<Formula>` tags).

### 6. Class-Level AcroForm Architecture: Exact MCID `<Form>` Splicing, Universal Multi-Prompt Splitting & Dense-Form Anti-Orphan Rhythm
- **Files:** `pdf-engine/app/acroform_ua1.py`, `pdf-engine/app/source_layer.py`, `pdf-engine/app/normalizer.py`, `pdf-engine/app/extractor.py`, `pdf-engine/app/compiler_typst.py`, `pdf-engine/tests/test_p4_structure_fidelity.py`
- **Why:**
  1. **Systemic `/StructTreeRoot` `<Form>` shift across all multi-blank forms:** `_find_parent_block_for_page` (`acroform_ua1.py`) previously attached at most one `<Form>` per `/P` in sequential index order while ignoring `/Span` elements. On any form with intro prose (`0` blanks), multi-blank sentences (`2+` inline blanks), or Typst `#block` `/Span` fields, every `<Form>` shifted onto the wrong paragraph and overflow `<Form>` elements dumped loose at the bottom of `<Document>`.
  2. **LLM field-grouping & duplicate-label ordering variance across form types:** Across vision runs, stacked identity/signature rows (`"Server's signature: Printed name and title: Server's address"`, `"Applicant Name: Department: Date"`) could collapse into a single colon-joined `FormFieldBlock` without a trailing colon; short duplicate-label fields (`Date`, `Location`, `on (date)`) needed general monotonic `y0`-interval anchoring rather than subpoena-specific rules; multi-line signature layout tables and fill-in `TableBlock` cells (`___`) needed interactive PDF/UA-1 widgets; and invisible `source_field=True` blocks could prematurely consume `emitted_pages` before `starts_form_section` page breaks.
  3. **Dense-form orphan footer spillover:** Dense single-page form fronts (`>= 10` interactive controls, such as `AO 88B` Page 1 with 17 controls) missed fitting their bottom statutory notice by `~22pt`, stranding a 3-line footer on a 92%-blank overflow page before `#pagebreak(weak: true)`.
- **Changes Made:**
  - **Pillar 1 (`acroform_ua1.py`):** Replaced `_find_parent_block_for_page` with exact content-stream MCID anchoring (`_extract_page_stream_mcids`, `_compute_marker_mcid_anchor`, `_locate_mcid_chain`, `_splice_form_elem_at_mcid`). Before marker redaction, aligns `pikepdf.parse_content_stream` MCIDs 1-to-1 with `fitz.Page.get_texttrace()`, splices every `<Form> -> /OBJR` right beside its owning `MCID` in exact inline reading order, and climbs safely out of inline/heading tags (`/Em`, `/Strong`, `/Code`, `/Link`, `/H1`–`/H6`, `/Lbl`) while keeping `<Form>` inside `/P`, `/Span`, `/TD`, `/TH`, `/LBody`, or `/Document`.
  - **Pillar 2 (`source_layer.py`, `normalizer.py`, `extractor.py`):** Added universal `parse_colon_joined_form_prompts` (splitting `2–6` short noun-phrase prompts across both `FormFieldBlock` and `ParagraphBlock` while rejecting notices, clauses, and 1-colon static dividers), wired `page_words` into `enrich_extracted_fields_from_widgets` for monotonic source-`y0` interval relocation and vertical-proximity duplicate-label widget pairing, added a high-trust long-underscore repetition-glitch word guard, unwrapped multi-line signature layout tables, preserved spaces between adjacent ALL-CAPS runs (`CLERK OF COURT OR`), and wired interactive `inline_blank_fn` widgets into form `TableBlock` cells.
  - **Pillar 3 (`compiler_typst.py`):** Added form-only dense vertical rhythm (`is_dense_form` when `is_form_doc` and any page has `>= 10` controls: tighter inter-field `#block` gaps `0.42em`, `par(leading: 0.68em, spacing: 0.95em)`, and tighter form heading spacing, leaving non-form documents 100% byte-identical), skipped `source_field=True` blocks at the top of the block loop so section page breaks stay deterministic, and preserved parenthetical date tooltips (`(intake date)` -> `"Intake date"`).
- **Result:** Locked in generic Municipal Building Permit regression test `test_p4_structure_fidelity.py::test_18_class_level_form_mcid_struct_order_merged_prompt_split_and_y0_duplicate_labels` (zero subpoena keywords); full `pdf-engine` pytest suite **`89 / 89` passed**; `web` `pnpm typecheck` + `pnpm test` **`39 / 39` passed**; live verification on **`AO 88`** (`4` pages, `0` failed veraPDF checks / `18,470` passed, `0` PAC issues, `0` visible label hallucinations, `31` widgets) and **`AO 88B`** (`4` pages — zero orphan Page 2 spillover, `0` failed veraPDF checks / `19,299` passed, `0` PAC issues, `0` visible label hallucinations, `34` widgets, 3 cleanly aligned stacked server signature/identity rows, exact MCID `<Form>` reading order).

### 7. Full-Context Fillable `web-form.html` & Removal of `source_field=True` Shadow-Block Bloat
- **Files:** `pdf-engine/app/compiler_html.py`, `pdf-engine/app/normalizer.py`, `pdf-engine/app/compiler_typst.py`, `pdf-engine/app/extractor.py`, `pdf-engine/app/main.py`, `pdf-engine/app/source_layer.py`, `pdf-engine/tests/test_p4_structure_fidelity.py`, `pdf-engine/tests/test_pac_wcag_and_screen_reader.py`
- **Why:**
  1. **Missing instructions & clauses in `web-form.html`:** `compile_accessible_web_form` previously dropped all mid-form prose, legal disclaimers, tables, and trailing statutory appendices (e.g., `"YOU ARE COMMANDED..."`, `"I declare under penalty of perjury..."`, and Rule 45 on `AO 88B`) while rendering raw internal PDF widget names.
  2. **`source_field=True` AST bloat & Review Studio edit desync:** `extractor.py` previously injected duplicate `source_field=True` shadow blocks via `add_source_fields` on every AcroForm page (bloating `ast.json` by ~35% and forcing downstream loops to filter them out). Because Review Studio hid `source_field=True` blocks, editing form fields in Studio and clicking "Rebuild files" updated `accessible.pdf` and `page.html` but silently ignored edits in `web-form.html`.
- **Changes Made:**
  - Promoted `infer_inline_blank_spec` to a shared helper in `normalizer.py` used by both `compiler_typst.py` and `compiler_html.py`.
  - Upgraded `compile_accessible_web_form` (`compiler_html.py`) to render the **complete normalized document** in lockstep with `accessible.pdf` and Review Studio: interactive sections wrap in `<fieldset><legend>` with all surrounding prose/instructions/lists/tables/figures/math, inline `____` blanks become genuine `<input>` controls with descriptive `aria-label`, `hide_label=True` fields use `.sr-only` `<label>`s, and read-only appendices (e.g., Rule 45) render cleanly outside `</form>` in `<section class="reference-section">` with strict WCAG heading order (`h1 -> h2 -> h3`). Kept full backwards compatibility for legacy stored ASTs carrying `source_field=True`.
  - Stopped calling `add_source_fields` in `extractor.py` (falling back to visible `source_field=False` widget fields only when an AcroForm page yields zero extracted fields/blanks), guarded `normalizer.py` Case B continuation merging so distinct named fields never collapse into one `textarea`, widened `_caption_left_of` gap detection (`source_layer.py`), and stripped glued trailing `OR` from signature captions.
- **Result:** Live Chromium `axe-core` WCAG 2.0/2.1/2.2 AA + Best Practices passed with **`0` violations** across all 6 stress/example outputs plus live **`AO 88`** (`31` inputs, `37` rules passed, `0` shadow blocks, `61 KB` AST) and **`AO 88B`** (`34` inputs, `3` `<fieldset>` sections, full Rule 45 `<section class="reference-section">`, `37` rules passed, `0` shadow blocks, `69 KB` AST); `pdf-engine` pytest **`89 / 89` passed**; `web` `pnpm typecheck` + `pnpm test` **`40 / 40` passed**.

### 2. `/fix` Check-Stage Clarity, Flat-Form False-Positive Fix & Mobile Dock Tooltip
- **Files:** `web/src/lib/a11y/browser-check.ts`, `web/src/components/check/check-report.tsx`, `web/src/components/check/fix-flow.tsx`, `web/src/components/app/dock.tsx`
- **Why:**
  1. Non-form PDFs with 4+ decorative underscore rules (e.g. syllabus guidelines) showed `Form field labels: No form fields.` directly above a contradictory `Form layout note: fields are rebuilt...`.
  2. Users with credits in their wallet saw two equal-weight buttons (`Fix N pages` vs. `Run the full PDF/UA check, free`) without realizing the instant report was only a local `pdf.js` check and that `Fix N pages` already runs the full `veraPDF` check first with automatic refund if the PDF passes.
  3. On mobile touch devices, tapping dock icons fired `onPointerEnter` without `onPointerLeave`, pinning the `"Documents"` tooltip over page content.
- **Changes Made:**
  - Tightened `FLAT_FORM_PROMPT_RE` in `browser-check.ts` to require labeled form prompts or checkbox clauses (and aligned `Form field labels` card status with `isFlatForm` so card + note never contradict).
  - Explicitly labeled the browser pre-check as `"Quick check"` on `"your device"`, added the auto-refund reassurance directly below `Fix N pages`, and demoted the standalone audit-only option to a quiet secondary link when credits already cover the job (keeping the full button only when the user hasn't bought pages yet).
  - Ignored `pointerType === "touch"` in `useDockTooltip` (`dock.tsx`) and dismissed tooltips on click.
  - Cached the versioned `BrowserCheckResult` (`CHECK_RESULT_VERSION`) alongside the pending `File` in IndexedDB (`pending-file.ts`) so refreshing `/fix` restores the report immediately without re-running `pdf.js`, and added a `"Choose another PDF"` reset action in the `/fix` header.
  - Placed the `"Fix this N-page PDF"` action card at the top of `/fix` (above the quick-check breakdown on mobile and sticky top-aligned on desktop), and positioned `PaperPreview`'s `816px` sheet out-of-flow (`position: absolute`, `useLayoutEffect` scaling, `min-w-0` + `overflow-hidden` on `ReviewStudio` grid columns) to eliminate horizontal layout shift and right-edge text clipping on mobile.
- **Result:** Verified via `pnpm typecheck`, `pnpm test` (`28/28`), and `pnpm build`.

---

## [2026-12-06] — Standards-Compliant Form Controls, Title/TOC Semantics & Pre-Payment Disclosures

### 1. WCAG 1.4.11 Enclosed Form Controls, Single-Box Checkboxes & Field-Type Normalization
- **Files:** `pdf-engine/app/compiler_typst.py`, `pdf-engine/app/acroform_ua1.py`, `pdf-engine/app/compiler_html.py`, `pdf-engine/app/normalizer.py`, `web/src/components/studio/paper-preview.tsx`
- **Why:**
  1. **Double-stacked checkbox bug:** `compiler_typst.py` previously drew a static `0.8em` stroked `#box` containing a `1pt` marker token while `acroform_ua1.py` assumed `marker_rect.y1` was the bottom of the box (`y0 = marker_rect.y1 + 1.5 - side`). Because Typst top-aligns box content by default, the `/Widget` `/AP` square was drawn one full box-height *above* Typst's static square, producing two stacked checkboxes.
  2. **Oversized 4-line caverns vs. bare underlines:** Vision extraction classified short single-line prompts (`Plaintiff`, `Defendant`, `To`, `Place`, `Server's address`) as `textarea` (`4.2em` tall), while single-line `text` fields used baseline-only underlines instead of enclosed WCAG 2.1 SC 1.4.11 (`>= 3:1` contrast) hit targets.
  3. **Duplicate checkbox/prompt labels:** On court/government forms (e.g. U.S. Courts AO 88), a checkbox statement followed immediately by a multi-line explanation blank repeated the full sentence twice, and colon-ending intro paragraphs (`The name, address, e-mail address... are:`) duplicated truncated field labels right below them.
- **Changes Made:**
  - Updated `square()` in `compiler_typst.py` so when interactive `/Widget` markers are active, Typst emits an unstroked spacer `#box(width: 0.92em, height: 0.92em)[#place(top + left)[{anchor}]]` and ONLY `acroform_ua1.py`'s vector `/AP` stream draws the single `#475569` (`7.58:1` contrast) border, `#F8FAFC` fill, and checkmark/radio dot.
  - Anchored all interactive form boxes via `#place(top + left, dx: -inset_x, dy: -inset_y)` and updated `_compute_widget_rect` in `acroform_ua1.py` so `(marker_rect.x0, marker_rect.y0)` maps 1:1 to the outer top-left corner of every checkbox, single-line box (`1.55em`/`1.65em`), and `textarea` (`2.85em`), with portrait/landscape right margins matching Typst's exact `0.85in`/`0.65in` page margins.
  - Unified PDF, WCAG HTML, and Studio `PaperPreview` form fields on WCAG 1.4.11 enclosed boxes (`#475569` border = `7.58:1` against `#FFFFFF`, `#F8FAFC` fill).
  - Added `_normalize_form_field_type` in `normalizer.py` to downgrade false-positive `textarea` fields to single-line types unless the prompt genuinely requests multi-line prose (`documents`, `describe`, `explain`, `reason`, `because`, `details`, `additional`, `information`, multi-item contact blocks, etc.).
  - Extended `_drop_repeated_field_labels` in `normalizer.py` to deduplicate checkbox + follow-up `textarea` pairs (`Details (if selected)` / `Reason (if selected)`), merge colon-ending prefix-duplicate paragraphs into the field label, and strip orphaned leading clause punctuation (`; or` -> `or`).
- **Result:** Verified in `test_p4_structure_fidelity.py::test_11_wcag_1_4_11_form_controls_checkbox_alignment_and_field_type_normalization` — 0 veraPDF errors, 0 PAC/WCAG errors, single aligned checkbox `/Widget` within `< 4.5pt` of label text, and compact 3-page AO 88 output.

### 2. AcroForm Source Widget Hygiene, Select Options Enrichment & Legal Outline Nesting
- **Files:** `pdf-engine/app/source_layer.py`, `pdf-engine/app/extractor.py`, `pdf-engine/app/normalizer.py`
- **Why:**
  - Native AcroForm PDFs often contain viewer-only pushbuttons (`Print`, `Save As...`, `Add Attachment`, `Reset`) and ReadOnly calculated `0.00` widgets that polluted Gemini Vision page renders, word/numeric recall baselines, and extracted text.
  - `extractor.py` previously checked for `FormFieldBlock`s *before* converting degenerate form-prompt tables (`Place: | Courtroom No.:`), causing Page 1's 14 native AcroForm widgets to be dumped a second time at the bottom of Page 1.
  - Multi-column legal rules (e.g. Fed. R. Civ. P. 45 `(d)(3)(B)(ii)` -> `(C)` across column/page splits) inverted list indentation when a split fragment began mid-outline with `(ii)`.
- **Changes Made:**
  - Added `prepare_page_widgets_in_memory` and `enrich_extracted_fields_from_widgets` in `source_layer.py` to strip pushbuttons and unfilled ReadOnly zero values in memory before rendering/extraction, while preserving real dropdown `options` (e.g. 94 U.S. District Courts), `required` flags, and `help_text`.
  - Ordered `_convert_form_prompt_tables` before the `native_form_fields` fallback in `extractor.py`.
  - Stripped decorative court-caption stacked parentheses (`)\n)\n)\n)\n)`) and decorative `)`/`|` table brace columns in `normalizer.py` so screen readers never chant `"right parenthesis"` five times.
  - Added canonical outline rank (`I < 1 < A < a < i`) to `_relevel_labelled_items` and `_nest_labelled_lists` in `normalizer.py`.
- **Result:** Verified in `test_p4_structure_fidelity.py::test_10_form_widget_hygiene_label_dedup_table_braces_and_split_legal_outline` — 0 duplicate widgets, preserved dropdown options, and exact `[0, 1, 2, 2, 1, 2, 2]` legal outline nesting.

### 3. Document Title `H1` Deduplication & Table-of-Contents Tag-Order Fix
- **Files:** `pdf-engine/app/normalizer.py`, `pdf-engine/app/compiler_typst.py`, `pdf-engine/app/compiler_html.py`, `pdf-engine/app/fidelity.py`, `web/src/components/studio/paper-preview.tsx`, `web/src/components/studio/block-editor-card.tsx`, `web/src/components/studio/details-tab.tsx`
- **Why:**
  - Compilers previously pasted a synthetic `= {ast.title}` (`<h1>`) above Page 1 even when Page 1 already had its own real opening heading (e.g. `"Biology 2361 Syllabus"` pasted above `"Biol 2361-002 Plant Form & Function..."`, or `"NASTRAN"` pasted above `"4. NASTRAN"`).
  - When `has_body_h1=True` AND `has_toc=True` (documents with 3+ bookmarks), `compiler_typst.py` emitted `#heading(level: 2)[Table of Contents]` *before* Page 1's `H1`, triggering PAC 2026 `FIRST_HEADING_NOT_H1`.
- **Changes Made:**
  - Upgraded `_title_present_in_first_page_headings` in `normalizer.py` to promote Page 1's opening heading to sole `H1` whenever Page 1 already contains a `level == 1` heading or `>= 60%` content-word overlap with `ast.title` (keeping `ast.title` in PDF `/Title` metadata and HTML `<title>`).
  - Deferred `#heading(level: 2, outlined: false)[Table of Contents]` in `compiler_typst.py` until immediately *after* the opening `H1` block when `has_body_h1=True`.
  - Updated `recount_fidelity` and Studio `PaperPreview`, `BlockEditorCard` (`Level 1` option), and `DetailsTab` outline indentation to match.
- **Result:** Verified in `test_p4_structure_fidelity.py::test_08` & `test_09` — sole `H1`, valid `H1 -> H2 (TOC)` tag order, 0 veraPDF/PAC errors.

### 4. Nested PDF/UA-1 `<L>`/`<LI>`/`<Lbl>`/`<LBody>` Outlines with Hanging Indents (Zero Tab/Space Padding)
- **Files:** `pdf-engine/app/normalizer.py`, `pdf-engine/app/compiler_typst.py`, `pdf-engine/app/compiler_html.py`, `web/src/components/studio/paper-preview.tsx`
- **Why:**
  1. **Flush-left `<p>...<br>...</p>` outline flattening:** Vision extraction frequently packs multi-level statutory/academic outlines (`(1) ... \n (A) ... \n (i) ...`) into a single `\n`-separated `ParagraphBlock`, rendering every depth slammed flush-left with wrapped lines falling underneath `(i)`.
  2. **Empty `<Lbl>` on own-labelled list items:** `compiler_typst.py` previously rendered `(A)` and `(i)` items with `marker: ([])` and the label inside `<LBody>`, omitting hanging indents and leaving `<Lbl>` empty.
  3. **Mid-sentence page/column splits & orphan gaps:** Continuation lines (`for an order compelling...` before `(ii)`) and column splits between `(i)` and `(ii)` broke list rhythm with extra paragraph gaps.
- **Changes Made:**
  - Added `_split_outline_paragraphs` in `normalizer.py` to split multi-line labelled paragraphs into real `ListBlock`s, join standalone `(1)` paragraphs onto following `(2)...` `ListBlock`s, stitch lowercase continuation fragments across page/column breaks into the preceding `ListItem`, and converge list nesting in a single idempotent pass.
  - Added `_render_structured_list_typst` in `compiler_typst.py` using recursive Typst `#enum(numbering: ..., enum.item(n)[...])` / `#list(...)` calls (zero `\t` or space padding) so every depth (`(1)`, `(A)`, `(i)`) produces genuine PDF/UA-1 `<L>` -> `<LI>` -> `<Lbl>` + `<LBody>` tags with progressive left margins and true hanging indents.
  - Added matching CSS gutter hanging indents (`role="list"`, `padding-left` + negative `margin-left` label span) in `compiler_html.py` and `PaperPreview`.
  - Expanded `_convert_form_prompt_tables` and `_promote_standalone_form_colon_prompts` in `normalizer.py` to convert 0-data court-caption (`Plaintiff / v. / Defendant`) and signature layout boxes into clean `FormFieldBlock`s.
- **Result:** Verified in `test_p4_structure_fidelity.py::test_12_multiline_outline_paragraphs_become_nested_pdfua_lists_with_hanging_indent` — 0 veraPDF/PAC errors, progressive hanging indents `x((1)) < x((A)) < x((i))`, non-empty `<Lbl>`, and unbroken sibling rhythm.

### 5. Accurate Pre-Payment Form & Statutory Locked-Layout Disclaimers
- **Files:** `pdf-engine/app/triage.py`, `pdf-engine/app/auditor.py`, `web/src/lib/a11y/browser-check.ts`, `web/src/components/check/check-report.tsx`
- **Why:**
  - Stale triage text still claimed forms were *"not an in-place fillable PDF AcroForm"*, whereas our engine now outputs both a reflowed, keyboard-fillable PDF/UA-1 form and a standalone HTML5 web form — AND users uploading statutory court/tax forms (`AO 88`, `Form W-9`, `Form 1040`, `OMB No.`) need an explicit upfront warning *before* payment that visual geometry is reflowed (so legally locked agency forms should not be reflowed for court/tax filing).
- **Changes Made:**
  - Updated `triage.py` and `auditor.py` form headlines/warnings and added `statutory_locked_form` detection for court, IRS, and OMB statutory forms.
  - Added client-side pre-payment `notes` detection in `browser-check.ts` and rendered a clear `"Before you pay"` callout inside `CheckReport` (`check-report.tsx`) on `/fix` for forms, statutory court/tax forms, and digitally signed PDFs.
- **Result:** Users see exact, honest disclosures on `/fix` before spending credits; all 15 tests in `test_p0_triage_and_security.py` pass.

---

## [2026-12-06] — Marketing Hero (`HeroWaveShowcase`) & Live Before/After Showcase

- **Files:** `web/src/components/marketing/hero.tsx`, `web/src/components/marketing/hero-wave-showcase.tsx`, `web/src/components/marketing/live-showcase.tsx`, `web/src/data/examples.json`, `web/public/examples/`
- **Why:** The landing page needed an immediate visual demonstration of remediation quality plus real, unedited before-and-after engine outputs on `#showcase` and `/examples`.
- **Changes Made:**
  - Built edge-to-edge `HeroWaveShowcase` (`prefers-reduced-motion` safe, `aria-hidden` decorative stage) and `LiveShowcase` side-by-side plates backed by real engine-built assets validated by `veraPDF`, `PAC`, and `axe-core` WCAG 2.2 AA.
- **Result:** Deployed and verified (`pnpm typecheck`, `pnpm test`, `verify_generated_outputs_a11y.mjs`, `pnpm build`).

---

## [2026-12-06] — Cloudflare Workers Reliability Fix & Single `/fix` Upload Funnel

- **Files:** `web/src/lib/cf/bindings.ts`, `web/src/lib/accounts/session.ts`, `web/src/components/app/app-dock.tsx`, `web/src/app/(app)/dashboard/page.tsx`, `web/src/components/studio/downloads-panel.tsx`, `web/src/components/studio/pdf-canvas-preview.tsx`, `web/src/components/studio/paper-preview.tsx`, `web/src/components/studio/review-studio.tsx`
- **Why:**
  1. **50% page transition/refresh crash (`This page couldn't load`):** Caching Cloudflare `env` bindings across requests in a module-scope `WeakMap` caused Cloudflare Workers `"Cannot perform I/O on behalf of a different request"` isolate exceptions on subsequent navigations.
  2. **Confusing multi-upload UX & cheap-looking HTML preview:** Users saw upload triggers in three places (bottom dock, `/dashboard`, `/fix`), oversized download buttons pushing Review Studio below the fold, unclear container-rebuild costs, and unstyled HTML previews on mobile.
- **Changes Made:**
  - Wrapped `getBindings()` and `getCachedWallet()` in React per-request `cache()` instead of module-scope cross-request caches, resolving the Workers cross-request I/O crash permanently.
  - Consolidated all uploads onto `/fix` only.
  - Built compact `DownloadsPanel`, explicit free vs. PDF-rebuild editing flow, `PdfCanvasPreview` (rendering actual compiled `accessible.pdf` bytes via `pdfjs-dist`), and scaled `816px` US Letter `PaperPreview` for live pre-build edits.
- **Result:** Zero cross-request Workers crashes, clean mobile & desktop sheet preview, 28/28 `web` unit tests passing.

---

## [2026-12-06] — PAC 2026, Matterhorn 1.1 & WCAG 2.1 AA Engine Hardening

- **Files:** `pdf-engine/app/acroform_ua1.py`, `pdf-engine/app/column_layout.py`, `pdf-engine/app/pac_checks.py`, `pdf-engine/app/postprocess.py`, `pdf-engine/app/compiler_typst.py`, `pdf-engine/app/compiler_html.py`, `pdf-engine/app/normalizer.py`
- **Why:** Passing `veraPDF ua1` alone is necessary but not sufficient: real screen-reader users and PAC 2026 / WCAG 2.1 AA audits also require multi-column reading order, interactive keyboard-focusable PDF `<Form>` widgets (`PDF23` / `PDF10`), W3C `H43` complex table header IDs, foreign-language run tagging (`WCAG 3.1.2`), and zero decorative underscore chanting.
- **Changes Made:**
  - Added `acroform_ua1.py` to inject real PDF/UA-1 `/Widget` annotations with `<Form>` structure elements, `/StructParent`, `/ParentTree`, `/TU` tooltips, `/Tabs /S`, Print flag bit 3, and vector `/AP` appearance streams.
  - Added `column_layout.py` to detect 2- and 3-column academic/report layouts and automatically re-extract cropped column zones whenever cross-column reading-order inversion exceeds `8%`.
  - Added `pac_checks.py` post-compile auditor & healer (verifying `/Title`, `/DisplayDocTitle`, `/Lang`, heading hierarchy, `<Figure>` `/Alt` + `/BBox`, `<Table>` `<TH>` + `<TD>`, `<Link>` `/Contents` + `/StructParent`, `<Form>` `/TU` + `/AP`, and `/Tabs /S`).
  - Removed self-issued "compliance certificate" PDFs across engine, API, and UI — technical structural checks are reported transparently alongside a human-review reminder.
- **Result:** 82/82 `pdf-engine` tests and 6/6 `axe-core` WCAG 2.2 AA + AXTree checks passing.

---

## Critical Invariants — Do Not Regress

1. **Never cache Cloudflare `env` / `D1` / `R2` bindings at module scope** in `web/src/lib/cf/bindings.ts` — always resolve per-request via `getCloudflareContext({ async: true })` + React `cache()`.
2. **Never force a duplicate `= {ast.title}` (`<h1>`)** when `_title_present_in_first_page_headings` is true, and **never emit TOC `H2` before `H1`** in `compiler_typst.py` (`FIRST_HEADING_NOT_H1`).
3. **Never put a static Typst border stroke on interactive checkboxes/radios** when `widget_specs` is active, and always anchor markers with `#place(top + left, dx: -inset_x, dy: -inset_y)` so `acroform_ua1.py` `/Widget` rects align 1:1 with Typst boxes.
4. **Never emit literal `____` underscore runs** in compiled PDF or HTML — always render `/Artifact` rules/boxes (`_TYPST_BLANK_BOX` / `.fill-blank`).
5. **Never add `<input type="file">`, `browser-check`, or `/api/documents` imports to public marketing pages** (`web/src/app/(marketing)/**`, `web/src/components/marketing/**`) — enforced by `web/tests/p2_free_check.test.ts`.
6. **Never reintroduce self-certified "compliance certificate" PDFs** — report exact `veraPDF` + fidelity counts and remind users to review alt-text, tables, and reading order before publishing.
7. **Never print synthesized/inferred form field names visibly** — if a field label is not grounded in the source page's printed text (`compute_visible_label_hallucinations`), set `hide_label=True` so it populates only PDF `/TU` and HTML `<label>`/`aria-label`, and never use literal `\t` or space padding for list indentation.
