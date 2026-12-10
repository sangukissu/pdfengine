> **HISTORICAL / SUPERSEDED (2026-12-10):** This early `2026-12-04` plan (A11yPDF, `$3` pay-per-doc, `$1,200` 6,000p pack, compliance certificates, 30-day retention, zero free-doc trial) has been superseded. Read [`docs/PRODUCT_AND_POSITIONING.md`](../PRODUCT_AND_POSITIONING.md) and [`docs/SYSTEM_ARCHITECTURE.md`](../SYSTEM_ARCHITECTURE.md) for current PDFtoUA.com pricing, trial rules, audience, and architecture.

# Pricing and funnel plan (2026-12-04)

The rule: **the server does no paid work for anyone who hasn't paid,** with one exception: each account gets one free veraPDF check (31bbbb7). No free pages and no free preview. A fake account costs at most one container wake.

> **Changed 2026-12-05:** public pages no longer have an upload or sell a free check. Every public CTA is "Get started" → `/fix`, which signs the visitor in and brings them back. The in-browser check now runs only inside `/fix`; the public widget (`pdf-checker-widget.tsx`) is deleted. Public copy mentions the free check once, quietly: "Your first full PDF/UA check is on us." See `docs/plans/landing-redesign.md`.

- **The quick check** runs in the browser inside `/fix`, so it costs nothing however many people use it.
- **Proof** comes from a static before/after gallery and from the check itself, which lists exactly what we fix.
- **The first purchase is one document at its exact price,** so starting is an obvious, small step.
- **Packs that never expire** serve repeat buyers. The biggest are sized to fit a university or government purchasing card.

## Who buys this

**The deadline that drives demand.** In April 2026 the DOJ extended the ADA Title II web rule by a year. Public entities serving 50,000+ people must meet WCAG 2.1 AA by **26 April 2027**, and smaller ones and special districts by **26 April 2028**. The rule names PDFs and other documents posted online. Demand peaks from now until those dates.

| Buyer | What they fix | How they pay |
|---|---|---|
| Faculty, instructional designers (public universities, community colleges) | Syllabi, handouts, scanned readings, slides saved as PDF; a few pages at a time | Department purchasing card, small amounts, no procurement |
| Accessibility and disability services offices | Course readings and scanned chapters as accommodations; thousands of pages a year | Yearly budget, purchasing card up to its limit, or invoice / PO |
| Local government (city and county clerks, school districts, special districts) | Agendas, minutes, budgets, permit forms, archive backlog | Purchasing card, invoice |
| Consultants and web agencies fixing documents for clients | Steady volume, price-sensitive | Card |

**How institutions buy.** Most purchasing cards cap one purchase at $2,500–$10,000, most often $5,000. Low-cost software under that cap usually needs no procurement process. So anything we sell must fit under $5,000 and be payable by card without talking to anyone. The owner is solo: no sales calls, and quotes only for buyers above that size.

## What a page costs us

These are estimates until real conversions show on `/admin/costs` (the per-run meter is live, but no reading run has been metered yet).

| Part | Per page |
|---|---|
| Gemini reading (about 3k tokens in, 4k out including thinking, plus 30% for retries and split strips), at 2026 rates | ≈ $0.022 |
| Same at 2027 rates (Gemini Flash list price doubles on 1 Jan 2027, see `run-cost.ts`) | ≈ $0.044 |
| Container (reading, build, veraPDF, a share of the 6-minute idle time) | ≈ $0.002–0.006 |
| **Planning figure** | **$0.05** |

If `/admin/costs` shows more than $0.08 a page, revisit the 1,500-page and larger packs first.

## What the market charges

All figures are from vendors' own pages, December 2026.

| Vendor | Price | Free use |
|---|---|---|
| Accessibility On Demand / CASO Comply | AI $0.30/page; checked to 95%+ on PAC $1.80/page; expert review from $12/page | 100-page trial on request |
| AccessiblePDF | $30/mo for 60 pages, $50/mo for 120, $100/mo for 250; extra pages $0.50 | Free check after creating an account |
| RemeDocs | From $100/mo flat | First PDF free after sign-up |
| Human remediation (Allyant, accessibility.build, others) | $3–$25+ per page; $100+ for complex forms | None |
| Desktop tools (CommonLook, PDFix Pro) | About $600–$900 per seat per year, plus manual work | Trial |

What we deliver matches the validated tier, not the cheapest one:
- the rebuilt PDF passes veraPDF PDF/UA-1 with zero errors
- an accessible web page
- Canvas-ready HTML
- a certificate
- an editor for alt text and reading order

Every competitor that gives anything away does it after sign-up, never to anonymous visitors.

## Pricing

**Decided: pay per document, or page packs that never expire.** There are no subscriptions: institutions budget yearly, individuals buy when they need to, and "never expire" beats the monthly use-it-or-lose-it plans competitors sell. Scans, tables, math and forms all cost the same flat price per page. Pages come back if a document can't be fixed; that's the only refund, so no cash refund can be abused.

**Pay per document**, the first purchase for most people: $0.50 a page, $3 minimum, paid at checkout for exactly the pages of this document ("Fix this 12-page PDF: $6"). The minimum covers Dodo's fixed $0.40, so a 6-page document still clears 73% after the fee and $0.05 a page. It's one Dodo product, "1 page", bought with a quantity.

| Pack | Price | Per page | Who it's for | Our margin* |
|---|---|---|---|---|
| 60 pages | $24 | $0.40 | One person, a few documents | 82% |
| 300 pages | $89 | $0.30 | A course or a semester | 79% |
| 1,500 pages | $349 | $0.23 | An office, a consultant | 74% |
| 6,000 pages | $1,200 | $0.20 | A department's year | 71% |
| More | Quote (invoice/PO) | | Larger college or city backlogs | |

*(Note 2026-12-07: The original 30,000-page / $4,800 pack was removed because Dodo Payments caps single products at $2,000 for this business type. Requests above 6,000 pages go through the procurement quote/invoice form.)*

*After Dodo's fee (4% + $0.40 by card, 1.5% capped at $15 by bank transfer) and $0.05 a page for every page used.

**Against the market:**
- **Below AccessiblePDF at every size,** 20% below their smallest plan and with no subscription. Only Accessibility On Demand's basic $0.30 tier, which isn't checked against a validator, costs less, and only compared with our 60-page pack.
- **4–11× cheaper than the validated $1.80 tier,** which is the one our output matches.
- **10–100× cheaper than human remediation.**

## The funnel

1. **Find:** SEO pages: the Title II deadlines, an accessible syllabus for Canvas, accessible meeting agendas, fixing scanned PDFs. Each one leads to "Get started" (sign-in, then `/fix`) and the examples.
2. **Quick check, in the browser, after sign-in (since 2026-12-05):** pdf.js reads the file on the visitor's own computer inside `/fix`. Nothing is uploaded and the server does no work. The account's one free veraPDF check is offered there too.
   - **What it checks:** tagged structure, language, title, selectable text per page (finds scanned pages), image descriptions (from the structure tree), bookmarks on long documents, labelled form fields.
   - **The price shown next to the result:** "Fix this 12-page PDF: $6", plus each failing check named with what we do about it.
   Under the result, the same page links to the before/after gallery: real public documents (a syllabus, a council agenda, a scanned handout, a form), converted once by the owner and served as static files. It shows the PDF, the web page and the certificate a buyer gets.
3. **Sign in** (now before the check): an email code. Signing in costs nothing on our side: no upload and no engine call.
4. **Pay:** "Fix this 12-page PDF: $6", or pages from a pack they already own. Dodo checkout, then back to the app.
5. **Only now does the server work:** the file uploads from the browser, then the paid job runs (check, AI reading, rebuild, veraPDF) and the result opens in the studio. The "before" veraPDF count for the certificate is part of this paid job.
6. **Institutions:** the pricing page shows the 6,000-page ($1,200) pack with card checkout plus a custom quote card above 6,000 pages. "Need an invoice or a PO?" opens a short form that emails the owner, who replies with a Dodo invoice. A procurement page covers:
   - what we keep and for how long
   - that Google does not train on files sent through the paid Gemini API
   - a W-9 on request

**Spam costs nothing.** Fake accounts can't start a job, because a job needs pages already paid for. The only thing they can trigger is a sign-in email, which is rate-limited per IP and per address. Uploads are refused unless the account has paid pages to cover the document.

## What we stop

- **Every server step before payment:** no upload, no veraPDF check (a container wake, ≈ $0.006 for each check on a quiet day) and no AI preview for anyone who hasn't paid. The check runs in the browser and the gallery is static.
- **Monthly plans** (Pro $39, Agency $99): production has no subscribers, so nothing needs migrating.

## Build list, in order

1. **In-browser checker:** `pdfjs-dist`, loaded only on pages that show the checker. It replaces the server audit on the home page and SEO pages, with the same 8-check card design and the price line.
2. **No server work before payment:**
   - `/api/documents/init` needs a session and enough paid pages for the page count the browser read.
   - The paid job's first step counts the pages again, before any AI work. If the file has more pages than were paid for, the job stops and asks for the difference; if fewer, the extra pages go back.
   - The audit becomes the first step of the paid job.
   - Delete the anonymous-token paths and the free preview (`preview-lock.ts`, the preview route, the widget's preview step).
3. **Pay per document:** a "1 page" Dodo product bought with a quantity ($0.50 each, minimum 6). The webhook credits the pages and the job starts.
4. **Carry the file across sign-in and checkout** (IndexedDB), and start the job on return.
5. **Plans:** pay per document plus four packs (60, 300, 1,500, 6,000) in `data/plans.ts`, the pricing page and its copy, removing the monthly plans and their webhook paths.
6. **Before/after gallery:** 4 public documents (a syllabus, a council agenda, a scanned handout, a form), converted once and served as static files.
7. **Invoice request and procurement page:** the form emails the owner.
8. **Retention:** delete documents automatically after 30 days (people can delete sooner), and state it on the procurement page.

**The owner's part:**
- Create the five Dodo products (the "1 page" product and the four packs) and set `DODO_PRODUCT_*` for each.
- Convert the 4 gallery documents once, a few cents.
- Have a W-9 ready.

## What to watch

- **Conversion steps:** checks → sign-ups → first purchase (counts by week).
- **Server cost spent on anyone who hasn't paid:** must stay $0.
- **Cost per page on `/admin/costs`** against the $0.05 planning figure.
- **Pack mix:** if most buyers take 60 pages and come back, the 300-page pack is priced too high.
