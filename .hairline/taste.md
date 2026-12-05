# Taste seed

The starting contents of a project's `taste.md`. These are verdicts the Hairline UI owner gave on real drafts, each one written down with what triggered it and the rule it became. They set the bar the skill aims at.

When you copy this into a project, keep the format. New verdicts from the project's own owner go **on top**, and where they conflict with a seed, theirs win.

Entry format:

```
### <short name> (<date or "seed">)
Verdict: "<their words, verbatim if you have them>"
Trigger: <what on the page caused it>
Rule: <what to do from now on>
```

---

## The owner's verdicts (A11yPDF). Newest on top; these win over the seeds below.

### Craft the hero badge & keep horizon dither soft (2026-12-05)
Verdict: "this dither is too sharp and feels too mountainic... i wanted small curves in teh previous dither... this iditoic badge doesnt prasie teh hero quality adn design aestehitc/palate... and upon refresh the heroi flashes, tehre is some lag or perofrmance issue" / "i want pre3vious to previosu dither abck,...and why teh fcuk u removed badge... i told that that it was iditpically designed..."
Trigger: Lazy flat grey dot-pill badge above the hero H1 (and then deleting it instead of crafting it properly), steep Gaussian peaks turning the horizon into sharp triangles, and an unoptimized canvas + competing SSR CSS gradient causing refresh flash and lag.
Rule: Design the hero eyebrow badge with real surface craft matching the site's pill-in-pill + cyan-hairline aesthetic (frosted translucent surface, nested cyan-tinted tag pill, inner specular top highlight) — never a lazy flat grey dot-pill. Keep the gradient dither as the crisp 3px undulating lower horizon (spotless upper ~55%, zero sharp mountain spikes), hoist trig out of the inner pixel loop, fade the canvas in only after frame 1 paints, and never run continuous infinite CSS spin on inner SVG `<g>` elements.

### Match the site's soft geometric DNA (2026-12-05)
Verdict: "this checkmark is competly off teh site desing aestehitc... it doesnt belongs to current hero... looks liek somehting else."
Trigger: A sharp-edged copperplate-style checkmark with double-striped inline cutout, drop-line offset shadow, and vintage diamond ornaments placed inside the soft, modern rounded hero.
Rule: Every graphic inside the hero must share the exact visual language of the page: `Inrond`'s soft rounded strokes (`stroke-linecap: round`, `stroke-linejoin: round`, smooth curves), neutral tonal plates (`var(--surface-2)`), ultra-fine architectural hairlines (`0.75px–1.25px`), and clean cyan accents (`var(--primary)`). Never introduce sharp vintage/crest/diamond ornaments or heavy double-striped clipart.

### No contextless stats in hero graphics (2026-12-05)
Verdict: "where '8092 checks passed, 0 failed, 49 of 49 words, 8 of 8 numbers'.. its just BS.. no context. Crafting enterprise-grade messaging requires strict precision on technical scope boundaries, avoiding exaggerated guarantees while highlighting verified standards adherence"
Trigger: An engraved hero seal displaying counts from an unnamed sample memo (`8,092 checks passed · 49 of 49 words · 8 of 8 numbers`) with no visible document attached.
Rule: Never display sample document counts (`49 of 49 words`, `8,092 checks`) unless the specific document they came from is visibly shown right alongside them. Hero graphics and seals should carry precise, standalone standards and scope boundaries (`ISO 14289-1 (PDF/UA-1)`, `WCAG 2.1 AA`, `ADA Title II`, `Section 508`, `AODA`, `EAA`, verified structure + Studio review).

### Sell our product, not our tech stack (2026-12-05)
Verdict: "if you filter and search.. you will find verapdf verpdf evwerywhere i.e 'veraPDF reads every page. Then the document opens and its reading starts.' wtf... it means you are not selling your own product instead you are advertising another tech stack which you have used.. your user shouldnt give s shit about.. they should only know you..you are the service provider to them ,..not verapdf..."
Trigger: `veraPDF` named as the actor across loading states, hero seal, FAQs, standards strip, SEO pages, certificate sentences, and downloaded filenames (`-veraPDF-certificate.pdf`).
Rule: A11yPDF is the service provider. Never advertise internal libraries or engines (`veraPDF`, `Typst`, `pdf.js`, `PyMuPDF`) in headlines, UI copy, loading states, badges, buttons, certificates, or filenames. Name our product (`A11yPDF` / "we") and the standards buyers care about (`PDF/UA-1 (ISO 14289-1)`, `WCAG 2.1 AA`, `ADA Title II`, `Section 508`, `AODA`, `EAA`). Subprocessors (Google paid API no-training terms, payment processor) belong strictly in procurement/privacy disclosures where IT or finance asks for them.

### We sell the fix, not the deadline (2026-12-05)
Verdict: "why the hell do we need this...??? ... you still dont know whom you are sellign.. and who you are as this saas.. you are not fucing gov who is warnign them for the date.."
Trigger: a plan that leaned on the ADA Title II countdown (a stakes section, a deadline headline), and asked the owner for legal dates, customer logos and references before building.
Rule: we're a software company that fixes PDFs. Buyers already know why they need accessible files; the page sells the fix (what it does, how well, the proof, the price). No countdowns, no deadline scare, no warnings. Decide what can be decided, and don't send the owner lists of questions the page doesn't need.

### Blog-post headline (2026-12-05)
Verdict: "this blog post title is not what should be the h1 of a landing... so think strategically... we are writing landing copy, not blog post."
Trigger: a two-sentence H1, "Accessible PDFs that pass the PDF/UA check. Every word and number checked against your original."
Rule: the H1 is one short claim in the buyer's own words (about six words). The explaining goes in the one line under it. Every section heading is copy too, never a summary.

### Content from the code (2026-12-05)
Verdict: "plan the landing content from the codebase.. not what we have earlier on the landing"
Trigger: about to reuse the old page's copy and sections.
Rule: every claim traces to something the engine or the app actually does (pdf-engine/app, web/src). Nothing is carried over because it was on the old page.

### Selling a free thing that's gated (2026-12-05)
Verdict: "why we have a upload area on landing page when free check is only after the login... the site is still selling the free thing."
Trigger: the public drop zone "Drop any PDF to check it for free", "Check a PDF free" CTAs, "Free check, nothing uploaded", "Free checker" in the nav.
Rule: public pages sell the paid product. The one free check (per account, after sign-up) is a single quiet line near the CTA, never the pitch. No upload on any public page.

### Filthy palettes (2026-12-05)
Verdict: "These filthy colors not modern or premium like our current blue one"
Trigger: sage, lime, raspberry and champagne accents on green- or olive-tinted greys, with buttons muddied by a navy mix.
Rule: neutral greys; one clean, saturated accent; light that falls from the product. Cyan was picked live (dark #22cfe6, light #0a7f92). Cyan is an action and a layer, never cyan text cards on black (see Neon on black).

### Obvious reassurance (2026-12-05)
Verdict: "what type of pitch is this. if they are not fixed.. its obvious that they are back to user... what special here???"
Trigger: "Pages come back if we can't fix it" pitched in panels and footnotes.
Rule: cut anything a buyer already assumes. Refund rules live in the FAQ and in failure states only.

### Account work behind the wall (2026-12-04)
Verdict: "teh worj which needs ot be done in a dashabord behind a real wall shoudl eb in dashabord not siiting on ladning page"
Trigger: account and dashboard work (ranges, buying, uploads) on public pages.
Rule: public pages carry the pitch, the proof and one CTA. Anything that needs an account happens in the signed-in app.

### Neon on black (2026-11-23)
Verdict: "Not upto the mark at all... Pathetic color pallate. And it's nowhere close to the quality of promptwatch."
Trigger: a black page with three dark cards of AI answer text and thin cyan threads.
Rule: match a reference's density first: real product screens with charts, tables, icons and numbers, plus one signature graphic. A single neon accent on pure black is not a palette.

### Hell of text (2026-11-22)
Verdict: "This is hell of text. Everywhere all I can see is text." / "filthy AI slop"
Trigger: a hero made of quotes and a text brief; a first section that was a text-only product window.
Rule: every first screen leads with one crafted visual that isn't text. Count the words on each screen. Put the first screen beside the best pages before showing it.

### Dated look (2026-11-10)
Verdict: "it did this shit from 2019" / "design sense was from 2015"
Trigger: a pale flat page, big sparse UI cells, no light, no texture.
Rule: dense, lit product UI at 11 to 13px with real chrome, light coming from the product, and one signature visual.

### Glow and lift (2026-11-10)
Verdict: "too much glow with elevated shadows feels generic and ai slop"
Trigger: coloured halos, light pooled under windows, lifted glass cards with soft drop shadows.
Rule: mark state with a fill, an edge or a line. No coloured halos or lift shadows on product UI.

### Lit, not plain (2026-10-30)
Verdict: "you killed that whole gradient vibes which were making this page look more premium... i want apple level aesthetic"
Trigger: a correct, restrained black room with grey type and hairlines.
Rule: on dark pages, a screen that's on lights the room. Coloured light from the product, rounded tiles lit from inside, smooth spring scroll.

### Clear before rich (2026-10-29)
Verdict: "this new front end is not clear enough. It feels cluttered, people need easiness to understand the selling point."
Trigger: visual richness competing with the offer.
Rule: a visitor gets what's offered, for whom and at what price within seconds. One visual idea per screen.

### Product words, not metaphor (2026-11-04)
Verdict: "If land on this page i will feel like its related to something aeroplane and flights"
Trigger: a themed world whose copy had to be decoded.
Rule: headlines, nav, buttons and section names in plain product words. Show the product's own objects (here, real documents).

### Method headings (2026-11-29)
Verdict: "another proof of ai shit"
Trigger: a heading that explained our method ("word for word", "hand-picked").
Rule: headings say the thing itself. Sourcing and method stay in comments, never in copy.

### No plain blue (2026-11-24)
Verdict: "never build any hero in this plain blue color ever"
Trigger: a cobalt signal colour.
Rule: no default SaaS blue for the signal, the buttons or the highlights.

## Seeds (from the skill)

## Looks

### The tasteful-AI look (seed)
Verdict: "why do you always build sites in Claude style"
Trigger: warm cream paper, editorial italic serif headings, a terracotta or orange accent, mono uppercase kickers everywhere.
Rule: never this kit. If the product is warm or crafted, find its own warmth from its world.

### Purple (seed)
Verdict: violet "looks very bad"; the owner "hates purple".
Trigger: a `#6c4dff` accent; gradients that pass through violet.
Rule: no violet or purple accents, gradients or tinted backgrounds. Pick a signal colour that means something in the concept.

### Cards everywhere (seed)
Verdict: "pathetic, noob work"
Trigger: cards everywhere, drop shadows, chips on every label, a card nested in a card, coloured icons (blue checks, green shield, amber callout).
Rule: typography and whitespace do the work. Hairlines instead of boxes, one solid button where an action is needed, and an element only when it earns its place.

### Stark minimal (seed)
Verdict: "more pathetic"
Trigger: everything stripped to black and white hairlines, no brand colour, no surfaces.
Rule: clean means decluttering *inside* a real identity, not removing the identity.

### Toy props (seed)
Verdict: reads as "a kid's playground"
Trigger: skeuomorphic printers, rubber stamps, X-ray films, a crowd of eyes.
Rule: maturity comes from typography and motion. Take a reference's vision and motion quality, never its props.

### Flat mascot (seed)
Verdict: "not so good"
Trigger: a geometric SVG blob with dot eyes as a character.
Rule: characters are illustrated with shading and detail, and rigged in code (breathing, blinking, leaning). Every pose must be reachable within a few seconds of a normal visit.

### Swapped poses (seed)
Verdict: "pathetic… I can clearly distinguish frames of different photos"
Trigger: a character acting through six separate still poses swapped in place.
Rule: an action needs in-between frames or continuous motion in code, never a slideshow of stills.

## Structure

### Explainer as hero (seed)
Verdict: "I haven't seen any landing page with this type of hero"
Trigger: a full-width playable cutaway diagram with stage tabs as the first section.
Rule: the hero is a headline, a promise, a CTA and one striking visual. The explainer goes in section two or three.

### Popups on a landing page (seed)
Verdict: "what do these popups even mean on a landing page"
Trigger: integration "blueprints", plan reviews, fake reports and tours opening in modals.
Rule: links go somewhere and demos run in place. A mobile nav menu is fine.

### Library look inside a page (seed)
Verdict: the component library was "everywhere"
Trigger: the hero phone, an editor, a versions card, the testimonial and the pricing card were all rebuilt from habit in one house component style (white panel, 1px ring, 36px pills, sliding segmented thumbs).
Rule: every mockup and control gets a visual language invented from this page's concept. Compare against your own past work and redesign whatever matches.

### Off-shape control (seed)
Verdict: "for pricing toggle... you used round pill... WTF"
Trigger: a round pill toggle on a square, cut-corner page, and two arrow buttons in different styles side by side.
Rule: one shape language, swept across every control. Paired buttons become one plate.

### Decoration that says nothing (seed)
Verdict: cut in an honest-opinion round
Trigger: a halftone photo band and a side column of event logs that had nothing to do with the product.
Rule: every section must say something about the product. If it only looks designed, cut it.

### Repeated blocks (seed)
Verdict: "the repeats weren't" fine
Trigger: one section repeating three covers at full width after a grid already showed them.
Rule: no section says what another already said.

## Motion

### Jitter on phones (seed)
Verdict: "vibrating too much… irritates", "I want smooth experience while scrolling"
Trigger:
- A wave whose speed was computed as time × a changing rate.
- A fixed element chasing a scrolling one from JS.
- UI placed only after hydration.
- Two animations for one landing.
- Lazy-loaded pose images.
- Reactions starting after the visitor had scrolled past.
Rule: follow `motion.md` to the letter, and check on a phone-sized viewport.

### Broken-looking transitions (seed)
Verdict: "page transitions are literally pathetic"
Trigger: 16 tiled CSS mask layers, 12px dither cells and a black veil on every load.
Rule: one canvas, 4px cells or smaller, paper-coloured, under 0.8s, never blocking the first paint.

### Effects as defaults (seed)
Verdict: "there are more effects and style for these things in the world... we don't have to use them every time"
Trigger: the same text morph, rolling numbers and morphing buttons on every page.
Rule: choose each page's effects from its concept, different from the last page's.

## Honesty

### Overclaiming (seed)
Verdict: "you hallucinated"
Trigger: reporting a check as proof when it covered less than claimed, and pitching an idea as a signature without evidence.
Rule: say only what was looked at. State each check's blind spots, and never call anything verified that you didn't see.

### Fake proof (seed)
Trigger: invented congratulations, round stats, testimonials from "Sarah Chen, TechCorp".
Rule: real proof verbatim, or specific realistic demo content in a template, or a marked placeholder for a real product.
