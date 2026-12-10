# PDFtoUA.com — Product Positioning, Target Audience & GTM Playbook

> **Canonical Source of Truth** (updated `2026-12-10`). Supersedes `docs/plans/pricing-and-funnel.md` and `docs/plans/landing-redesign.md`.
> Read this alongside [`docs/SYSTEM_ARCHITECTURE.md`](./SYSTEM_ARCHITECTURE.md), [`docs/COMPLIANCE_GUIDELINES.md`](./COMPLIANCE_GUIDELINES.md), and [`CHANGELOG.md`](../CHANGELOG.md) before making positioning, pricing, copy, or SEO decisions.

---

## 1. Who We Are

**PDFtoUA.com** (`support@pdftoua.com`) is a solo-built, self-serve document accessibility SaaS built on a lean **Pure Cloudflare Stack** (Workers, D1, R2, Containers).

We do **not** run a sales team, enterprise procurement desk, or manual remediation agency. Every product, pricing, UX, trust, and SEO decision is engineered for **zero-sales-call, credit-card / P-card self-serve buyers** fixing everyday public and instructional PDFs.

### Core Positioning Statement

> **Replace broken public PDFs with clean WCAG 2.1 AA web pages, Canvas LMS snippets, and rebuilt PDF/UA-1 files — built for self-serve buyers (small WordPress/Drupal agencies, small towns & special districts, individual college instructors, and blank-form healthcare clinics) who swipe a card without sales calls.**

### Core Compliance Positioning (FTC & Matterhorn Honesty Shield)

> **Passes all 87 automated PDF/UA-1 checks + side-by-side Review Studio to verify reading order, tables, and alt text in 2 minutes.**

- **Never claim "100% automated ADA/WCAG compliance."** (The FTC finalized a $1M fine against accessiBe in April 2025 for deceptive automated compliance claims.)
- **Matterhorn Protocol 1.1 defines 136 failure conditions across 31 checkpoints:** `87` (64.0%) are machine-checkable, `47` (34.6%) require human judgment, and `2` (1.5%) have no specific test.
- **Review Studio is not optional polish — it is our legal, technical, and brand credibility shield.**

---

## 2. Why Semantic Reflow Rebuild Is Our Moat (And Where We Say "No")

Instead of patching fragile coordinates inside broken print PDFs, PDFtoUA extracts semantic structure (`DocumentAST`) and compiles **clean, high-contrast dual outputs** from one run:

1. **Rebuilt PDF/UA-1 (`accessible.pdf`)** — passes all 87 automated ISO 14289-1 checks (plus keyboard-fillable `<Form>` AcroForm widgets on forms).
2. **Standalone WCAG 2.1 AA HTML5 web page (`accessible.html`)** — responsive 320px reflow, semantic landmarks, MathML, keyboard-scrollable tables, zero third-party scripts or overlays.
3. **Canvas / CMS paste snippet (`canvas-snippet.html`)** — clean body HTML that inherits Canvas, WordPress, Drupal, or CivicPlus stylesheets without bloated CSS overrides.
4. **Script-free WCAG 2.1 AA HTML5 web form (`web-form.html`)** — generated automatically on form PDFs.

### Why This Wins in 2026–2028
- **91.3% of screen-reader users access content on mobile devices** (WebAIM Survey #10), where fixed-layout PDFs break magnification even when tagged cleanly.
- **DOJ Title II (`28 CFR § 35.202`) favors replacing broken PDFs:** Separate "conforming alternate versions" (like CivicPlus DocAccess JS overlays that leave the broken original PDF live) are only allowed when fixing the original is technically or legally impossible — lack of staff skill does not qualify. Because PDFtoUA delivers **both** a clean web page *and* a verified PDF/UA-1, buyers can delete the broken original altogether.

### Document Compatibility Matrix (Own the Trade-Off Upfront)

| Document Type | Fit for Semantic Reflow | Guidance |
| :--- | :--- | :--- |
| **Syllabi, course readings, scanned handouts, lecture decks** | **Loves it** | Canvas HTML snippet + mobile readability + verified PDF/UA-1 saves hours. |
| **Town agendas, minutes, public notices, fee schedules, policy guides** | **Loves it** | Clerks want clean web content and rapid posting before notice deadlines, not print graphics. |
| **Blank clinic care guides, policies & basic intake/consent forms** | **Strong fit** | Accessible HTML web form + fillable PDF/UA-1 removes mobile patient barriers (blank templates ONLY — zero PHI). |
| **Court, tax, IRS, OMB, or state-locked statutory forms** | **Rejects for official filing** | Fixed millimeter box/barcode geometry is legally required. Disclosed before spend (`statutory_locked_form`); only use HTML companion alongside official form. |
| **Signed contracts, deeds, transcripts, PDF/A legal archives** | **Rejects immediately** | Rebuilding breaks cryptographic PKI signatures and archival visual fidelity. Disclosed before spend (`signed_document`). |
| **Branded annual reports, glossy print brochures, Canva print posters** | **Rejects if print layout is sacred** | Designers guard exact print layouts; only convert if replacing with clean HTML/mobile reading edition. Disclosed before spend. |
| **Heavy dense STEM proofs / multi-line scanned math** | **Use with human review** | Engine supports `<Formula>` spoken alt + W3C MathML HTML, which beats generic reflow tools, but dense scanned math still requires careful Studio spot-checking. |
| **Dynamic LiveCycle XFA, password-locked PDFs, portfolios, CAD/GIS maps, >150p** | **Blocked at $0** | Hard Red-tier block on device & server before any credit spend. |

---

## 3. Target Audience (Ranked by Urgency + Card Authority + Reflow Fit)

### Primary Self-Serve Buyers (Chase These 4)

| Rank | Buyer Segment | PDFs They Fix | Why They Swipe a Card | What Makes Them Walk Away |
| :---: | :--- | :--- | :--- | :--- |
| **1** | **Small WordPress / Drupal Web Agencies & Freelance Web Designers** | Client PDFs on town, school, nonprofit, and clinic websites (guides, notices, blank forms) | Swipe their own agency card, mark up remediation or fold it into retainers, love clean zero-bloat HTML + HTML forms for CMS publishing. | Bloated HTML needing CSS cleanup; no recurring agency tier (`$49/mo` Agency solves this). |
| **2** | **Small Towns (<50k), Special Districts & Colorado Local Govs** | Council agendas, minutes, public notices, fee schedules, basic permit packets | CivicPlus hiked DocAccess from `$50/mo` to `$3,000/yr + $500 setup`; Colorado HB 21-1110 is already enforced (`$3,500/violation`); April 26, 2028 federal wave aligns with Google SEO ramp; part-time clerks hate Acrobat. | Sales tax friction on tax-exempt P-cards; packs over `$1,000` P-card caps; forcing a sales call. |
| **3** | **Individual College Instructional Designers & Adjuncts** | Syllabi, scanned book chapters, lecture handouts, study guides | Stuck with red/orange Canvas & Blackboard Ally scores on scanned PDFs; campuses without UDOIT Advantage face clunky copy-paste. | Strict campus cloud-upload bans; vague AI-training terms; garbled math/scans without Studio verification. |
| **4** | **Small/Midsize Healthcare Clinics (15+ Staff, HHS Section 504)** | Public patient brochures, pre/post-op care guides, **blank** intake & consent forms | HHS Section 504 deadlines hit May 11, 2027 (`15+` staff) and May 10, 2028 (`<15` staff) for any Medicare/Medicaid clinic; office/web managers swipe a card. | **Any fear of HIPAA/PHI exposure** (must explicitly reassure: blank public templates only, zero patient data, instant file delete); clunky form output. |

*Secondary organic self-serve segments that also fit cleanly without procurement friction:* **small K-12 school districts (<50k)**, **public library districts** (special districts, April 2028), and **small Section 504 grant-funded nonprofits**.

### Segments to Skip Bluntly (Do NOT Chase)

1. **Central R1 University IT & Large City / State / Federal Procurement:** Demands HECVAT v4.1.6 workbooks, third-party VPAT audits (`$1.5k–$30k`), SOC 2 Type II (`$60k–$95k/yr`), FedRAMP/TX-RAMP/DIR contracts, and multi-month legal redlines. Many already pay `$31.5k–$150k/yr` for Blackboard Ally, YuJa Panorama, or Equidox. Never burn months chasing `$899` packs through central IT.
2. **European SMEs (EAA) as a Launch Focus:** The EAA exempts service microenterprises (`<10` staff and `<= €2M` turnover), which account for **94% of all EU SMEs**. The remaining 10–249 employee firms raise heavy GDPR, custom DPA, and U.S. CLOUD Act objections. Accept organic EU self-serve buyers (covered by our click-through `/privacy#dpa`), but do not prioritize EU acquisition.
3. **Traditional In-Place PDF Remediation Freelancers:** Paid to preserve pixel-exact print layouts on branded brochures and statutory legal filings using Acrobat Pro, CommonLook, axesPDF, or PDFix. Only freelancers selling "PDF-to-HTML replacement" fit PDFtoUA.

---

## 4. Pricing, Trial & Unit Economics

### Pricing Architecture (`web/src/data/plans.ts`)

- **Billing Rule:** Strictly **`1 page = 1 credit`** (digital text, crooked scans, tables, math, or fillable forms). No artificial 50-page free-overage cap; files `51–150` pages split cleanly into `<=50`-page jobs.
- **Zero-Cost Guarantee:** If a file is Red-blocked, already passes all 87 automated ISO 14289-1 checks, or fails verification before first verified build, page credits (or the free trial) return automatically.
- **Strictly Monotonic Per-Page Ladder** (`$0.40 → $0.30 → $0.245 → $0.23 → $0.18`) — zero self-cannibalization, and every one-time pack stays safely **under standard `$1,000` municipal/university P-card caps**:

| Tier | Price | Pages | Per-Page | Type | Target Buyer |
| :--- | :---: | :---: | :---: | :--- | :--- |
| **Free Trial** | `$0` | 1 doc (`<=5p`) | Free | Signed-in one-time | Every new account tests Review Studio, PDF/UA-1, WCAG HTML & Canvas snippet before paying |
| **Starter** | `$24` | `60` | `$0.40` | One-time (never expires) | One person, a few documents, small clinic or adjunct |
| **Pro** | `$89` | `300` | `$0.30` | One-time (never expires) | A course, a semester, or a small clinic/town cleanup |
| **Agency / Team** | `$49/mo` | `200/mo` | `$0.245` | Monthly subscription (unused pages roll over forever; cancel anytime via Dodo Portal) | WordPress/Drupal agencies & teams with recurring client PDFs (creates monthly revenue floor & counters DocAccessible `$29–$49/mo`) |
| **Office** | `$349` | `1,500` | `$0.23` | One-time (never expires) | An office, consultant, small town, or library year |
| **Department** | `$899` | `5,000` | `$0.18` | One-time (never expires) | A department's year — fits under `$1,000` P-card limits |
| **5,000+ Pages** | Custom | Custom | Custom | Direct invoice / PO via `/procurement` | Larger backlogs without polluting self-serve card checkout |

- **Retired Tiers (Do Not Reintroduce):** `$3` pay-per-doc (`$0.50/p`, lost ~13% to payment fees), `$1,200` 6,000-page pack (crossed `$1,000` P-card cliff), and `$4,800` 30,000-page pack (exceeded Dodo product cap & P-card ceiling).
- **Merchant of Record & Tax Exemption:** **Dodo Payments** acts as Merchant of Record (global tax/VAT, itemized receipts). Tax-exempt U.S. schools, towns, and nonprofits email `support@pdftoua.com` with their exemption certificate for tax removal/refund or request a direct tax-exempt invoice/PO on `/procurement`.
- **Unit Economics:** Typical AI/compute cost `~$0.022–$0.025/page` (`~$0.044–$0.05/page` worst-case heavy scans / 2027 Gemini rates) plus Dodo fees (`~4% + $0.40`), maintaining **~70%–85%+ gross margins** across every pack and subscription tier.

---

## 5. Regulatory Deadlines Driving Demand

| Law / Mandate | Entity Tier | Formal Deadline | Key Fact |
| :--- | :--- | :--- | :--- |
| **DOJ ADA Title II** (`28 CFR Part 35`) | Public entities `50,000+` residents, state agencies, public universities | **April 26, 2027** | Extended 1 year in April 2026; NFB lawsuit challenging extension pending; active-use PDFs are never exempt under `§ 35.201`. |
| **DOJ ADA Title II** (`28 CFR Part 35`) | Small towns `<50,000` & **all special districts** | **April 26, 2028** | Lands right as `PDFtoUA.com`'s Google domain authority matures (16–17 months from Dec 2026). |
| **HHS Section 504** (`45 CFR Part 84`) | Medicare/Medicaid clinics with `15+` employees | **May 11, 2027** | Covers public clinic websites, care guides, and blank patient intake PDFs. |
| **HHS Section 504** (`45 CFR Part 84`) | Medicare/Medicaid clinics with `<15` employees | **May 10, 2028** | Second small-clinic wave aligned with mature SEO. |
| **Colorado HB 21-1110** (`8 CCR 1501-11`) | All Colorado local governments & special districts (4,000+ entities) | **Active now** (safe harbor ended July 2025) | `$3,500` statutory penalty per violation; immediate urgent wedge for direct outreach. |

---

## 6. Trust, Privacy & Legal Shield (Live Routes)

- **`/trust`**: Encryption (TLS 1.3 + R2 AES-256), Zero AI model training on Google Paid Gemini API (truthfully distinguished from Vertex Enterprise ZDR), `14-day` auto-deletion + instant `"Delete my files now"`, exact 6-subprocessor table (Cloudflare, Google Paid Gemini API, Dodo Payments, Resend, optional Google/GitHub OAuth, Open Analytics), FERPA/HIPAA boundary, Matterhorn 87/47 honesty.
- **`/vpat`**: Honest, self-completed HTML **VPAT 2.5Rev (WCAG 2.1 Level AA)** Accessibility Conformance Report for PDFtoUA's own web app.
- **`/terms`**: Static Terms of Service — prohibited-data ban (FERPA, HIPAA/PHI / explicitly not a Business Associate & no BAA, SSNs, PCI, ITAR/CUI/FedRAMP), FTC/no-legal-advice shield, semantic reflow scope, Dodo MoR billing & trial anti-abuse, AS-IS warranties, liability cap (`max(12-month fees paid, $100 USD)`), customer indemnification.
- **`/privacy` & `/privacy#dpa`**: Exact retention table (`14 days` docs / instant purge / `1h` abandoned uploads / `6h` unowned), exact subprocessors, cookies/IndexedDB disclosure, and self-serve click-through Data Processing Terms (`#dpa`).
- **Enforceable UX Guardrails:** Click-wrap acceptance of `/terms` & `/privacy` on `/sign-in`, bold FERPA/HIPAA/PHI ban directly above `/fix` dropzone, and `"Delete my files now"` in Review Studio & Dashboard.

---

## 7. Go-To-Market, SEO/GEO Playbook & Kill Criteria

### Acquisition Reality (Fresh December 2026 Domain)
Google takes `9–18+` months to rank a brand-new domain for competitive head terms — missing the April/May 2027 wave if you wait on Google alone. **Four channels win now while Google builds for the April/May 2028 small-entity wave:**

1. **"Fix One File First" Direct Outreach (Fastest Revenue):** Target 100 small WordPress/Drupal agencies serving towns/clinics + 100 Colorado special districts/small towns with broken public PDFs. Rebuild one real public PDF from their site, email a 4-line note attaching the clean HTML preview + rebuilt PDF/UA-1 for free.
2. **Short 2-Minute YouTube Demos + Honest Community Replies:** Five targeted demos (scanned syllabus → Canvas, Mac PDF check without PAC, `$3,000/yr` DocAccess alternative, blank clinic intake PDF → HTML form). Pair with transparent, non-spammy replies in `r/WordPress`, `r/edtech`, `r/Professors`, `r/accessibility`, and `web-a11y` Slack (always disclose ownership + reflow limits; never claim "AI fixes everything").
3. **Bing + IndexNow + AI Search (GEO):** `robots.ts` explicitly welcomes `OAI-SearchBot`, `ChatGPT-User`, `PerplexityBot`, `Claude-SearchBot`, and `Bingbot`; `web/scripts/ping-indexnow.mjs` submits all `81` sitemap URLs on deploy; every SEO page uses light nav, 40–70 word direct answer blocks, clean `<8`-row comparison tables, and concrete stats from our 100-PDF study. Also list on G2, Capterra, and AlternativeTo.
4. **Hyper-Specific Long-Tail SEO Clusters:**
   - Exact `veraPDF` / `PAC 2026` / Matterhorn error codes (30 live pages → expand to 40+)
   - Angry CivicPlus DocAccess switchers & small-town / Colorado / special-district queries
   - Canvas LMS scanned syllabi & Mac/Linux checker users (PAC 2026 is Windows-only)
   - Blank PDF form → accessible HTML form + HHS Section 504 clinic queries
   - Direct self-serve comparisons (`PDFtoUA vs. DocAccessible`, `Accessibility On Demand`, `PDFxt`, `Acrobat`)

### Concrete Day-30 & Day-60 Decision Gates

| Checkpoint | Green Light (Keep Going) | Yellow Light (Pivot Pricing/Angle) | Red Light (Kill / Shelve) |
| :--- | :--- | :--- | :--- |
| **Day 30** (100 "fix 1 file" demos + community shares) | `5+` paying customers (`$250+`), `<10%` reflow refund/complaint rate, `>=10%` reply rate in >=1 segment | Users love free trial (`1–4` buyers) but balk at per-page pricing vs. DocAccessible or ask for bulk/Word export | `0–1` paying customers after 100 personalized demos AND prospects reject losing original layout |
| **Day 60** (200+ outreaches + free tools + YouTube + Bing) | `15–20+` paying customers (`$1,200–$2,000+`), `>=3%–5%` trial-to-paid conversion, `>=2` repeat buys or Agency subs | `300+` free scans/mo and rising impressions but `<2%` paid conversion → test flat per-doc tiers or pure agency HTML tool | `<5` paying customers (`<$300` total), heavy manual support fixing garbled scans for `$24` orders, zero repeat buys |

---

## 8. Live SEO Portfolio Map (All 81 Focused URLs — Cleaned Dec 2026)

Every route in `web/src/app/sitemap.ts` is aligned with our 4 self-serve credit-card buyer segments (4 off-target enterprise/EAA/AODA/court guides were cleanly pruned prior to GSC submission):

- **Core, Hub, Trust, Legal & Research Routes (13):** `/`, `/pricing`, `/examples`, `/trust`, `/vpat`, `/terms`, `/privacy`, `/procurement`, `/pdf-remediation-cost-calculator`, `/research/2026-public-pdf-accessibility-study`, `/alternatives`, `/guides`, `/pdf-accessibility-errors`.
- **Core Tool Landing Pages (4):** `/free-pdf-accessibility-checker`, `/pdf-to-accessible-html`, `/canvas-ally-pdf-fixer`, `/accessible-pdf-forms`.
- **Competitor Comparisons (9):**
  - **2026 Self-Serve Rivals:** `/alternatives/docaccessible`, `/alternatives/accessibility-on-demand`, `/alternatives/pdfxt`
  - **Angry Switchers & Sticker-Shock Comparisons:** `/alternatives/docaccess`, `/alternatives/adobe-acrobat-accessibility`, `/alternatives/equidox`, `/alternatives/commonlook`, `/alternatives/allyant-remediation-services`, `/alternatives/grackledocs`
- **Buyer, Deadline, CMS & Authoring Guides (25):**
  - **Rank #1 — Web Agencies:** `/guides/web-agency-pdf-remediation`, `/guides/wordpress`, `/guides/drupal`
  - **Rank #2 — Small Towns, Special Districts & Local Gov:** `/guides/special-district-ada-title-ii-pdf-compliance`, `/guides/colorado-hb21-1110-pdf-compliance`, `/guides/civicplus`, `/guides/municipal-board-agendas`, `/guides/public-library-pdfs`, `/guides/ada-title-ii-april-2027-checklist`, `/guides/california-ab-434-pdf-compliance`, `/guides/texas-1-tac-206-213-pdf-compliance`, `/guides/k12-school-district-pdfs`
  - **Rank #3 — Higher Ed & LMS Faculty:** `/guides/scanned-course-syllabi`, `/guides/canvas-lms`, `/guides/blackboard-ally`, `/guides/stem-math-pdfs`
  - **Rank #4 — Clinics & Section 504 Nonprofits:** `/guides/hhs-section-504-healthcare-clinic-pdfs`, `/guides/nonprofit-grant-pdf-accessibility`
  - **Authoring & Technical Standards:** `/guides/microsoft-word-to-accessible-pdf`, `/guides/google-docs-to-accessible-pdf`, `/guides/indesign-to-accessible-pdf`, `/guides/excel-to-accessible-pdf`, `/guides/powerpoint-to-pdf`, `/guides/canva-pdf-accessibility`, `/guides/pdf-ua-vs-wcag`
- **Programmatic Error Encyclopedia (30):** All 30 `/pdf-accessibility-errors/*` pages with verbatim `veraPDF`, `PAC 2026`, and `Adobe Acrobat` error strings.

### Pruned Off-Audience Routes (Removed Dec 2026 Before GSC Indexing)
- `/guides/eu-eaa-pdf-compliance` (EU SMEs skipped at launch; organic EU covered via `/privacy#dpa`)
- `/guides/aoda-pdf-compliance` (Ontario 50+ enterprise reporting outside U.S. GTM)
- `/guides/section-508-pdf-compliance` (Federal FedRAMP/CUI central IT procurement skipped)
- `/guides/court-legal-pdf-accessibility` (Locked statutory court filings reject semantic reflow)

### Phase 2 Expansion (Days 61–90)
- Expand `/pdf-accessibility-errors/*` from `30` → `40+` pages driven strictly by real query impressions in Bing Webmaster Tools & Google Search Console.
