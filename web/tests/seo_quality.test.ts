import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  ALTERNATIVE_LIST,
  CORE_TOOL_LIST,
  GUIDE_LIST,
  PDF_ERROR_LIST,
} from "../src/data/seo-pages.ts";
import { AUDIT_STUDY_2026, STUDY_2026_CSV_PATH, STUDY_2026_PATH } from "../src/data/research/study-2026.ts";
import { SITE_NAME, SITE_URL, SUPPORT_EMAIL } from "../src/data/site.ts";
import { lookupOgCard } from "../src/lib/seo/og-cards.ts";
import sitemap from "../src/app/sitemap.ts";
import robots from "../src/app/robots.ts";
import {
  buildDatasetSchema,
  buildFaqSchema,
  buildSoftwareApplicationSchema,
} from "../src/lib/seo/schema.ts";

const FORBIDDEN_PUBLIC_TERMS = [
  /\btypst\b/i,
  /\bpymupdf\b/i,
  /\bpdf\.js\b/i,
  /\bpdfjs\b/i,
  /\bpikepdf\b/i,
  /\baxe-core\b/i,
  /\bcompliance-certificate\.pdf\b/i,
  /\bconformance certificate\b/i,
];

const VERAPDF_TERM = /\bverapdf\b/i;

const RAW_PDF_DICT_KEYS = [
  /\/ViewerPreferences/,
  /\/StructTreeRoot/,
  /\/CIDToGIDMap/,
  /\/ParentTree/,
  /\/MarkInfo/,
  /\/DisplayDocTitle/,
  /\/ToUnicode/,
  /\/BBox\b/,
  /\/Tabs\b/,
];

function walkFiles(dir: string, exts: readonly string[]): string[] {
  const results: string[] = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

function wordTrigrams(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2);
  const grams = new Set<string>();
  for (let i = 0; i + 2 < words.length; i++) {
    grams.add(`${words[i]} ${words[i + 1]} ${words[i + 2]}`);
  }
  return grams;
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  const [small, big] = a.size <= b.size ? [a, b] : [b, a];
  for (const g of small) {
    if (big.has(g)) intersection++;
  }
  return intersection / (a.size + b.size - intersection);
}

test("Brand is cleanly rebranded to PDFtoUA (https://pdftoua.com) with zero A11yPDF leaks", () => {
  assert.equal(SITE_NAME, "PDFtoUA");
  assert.equal(SITE_URL, "https://pdftoua.com");
  assert.equal(SUPPORT_EMAIL, "support@pdftoua.com");

  const scanTargets = [
    ...walkFiles(path.resolve("src/app/(marketing)"), [".ts", ".tsx"]),
    ...walkFiles(path.resolve("src/components/seo"), [".ts", ".tsx"]),
    ...walkFiles(path.resolve("src/data/seo"), [".ts", ".tsx"]),
    ...walkFiles(path.resolve("src/data/research"), [".ts", ".json"]),
    ...walkFiles(path.resolve("src/lib/seo"), [".ts", ".tsx"]),
    path.resolve("src/data/site.ts"),
    path.resolve("src/components/site-footer.tsx"),
    path.resolve("src/components/site-header-client.tsx"),
    path.resolve("public/llms.txt"),
    path.resolve("public/research/public-pdf-accessibility-study-2026.csv"),
  ];

  for (const file of scanTargets) {
    const content = fs.readFileSync(file, "utf8");
    assert.equal(
      /a11ypdf/i.test(content),
      false,
      `Found legacy 'a11ypdf' leak in public file: ${path.relative(process.cwd(), file)}`
    );
  }
});

test("SEO catalog contains 68 focused programmatic pages + 13 core/hub/trust/legal/vpat/research routes = 81 sitemap URLs", () => {
  assert.equal(CORE_TOOL_LIST.length, 4);
  assert.equal(ALTERNATIVE_LIST.length, 9);
  assert.equal(GUIDE_LIST.length, 25);
  assert.equal(PDF_ERROR_LIST.length, 30);

  const entries = sitemap();
  assert.equal(entries.length, 81);
  const uniqueUrls = new Set(entries.map((e) => e.url));
  assert.equal(uniqueUrls.size, entries.length, "Sitemap must not contain duplicate URLs");
  for (const entry of entries) {
    assert.ok(entry.url.startsWith("https://pdftoua.com/"), `Sitemap URL must use pdftoua.com: ${entry.url}`);
  }
  for (const mustHave of [
    "https://pdftoua.com/trust",
    "https://pdftoua.com/vpat",
    "https://pdftoua.com/terms",
    "https://pdftoua.com/privacy",
    "https://pdftoua.com/alternatives/docaccessible",
    "https://pdftoua.com/alternatives/accessibility-on-demand",
    "https://pdftoua.com/alternatives/pdfxt",
    "https://pdftoua.com/guides/hhs-section-504-healthcare-clinic-pdfs",
    "https://pdftoua.com/guides/web-agency-pdf-remediation",
    "https://pdftoua.com/guides/special-district-ada-title-ii-pdf-compliance",
  ]) {
    assert.ok(uniqueUrls.has(mustHave), `Sitemap missing expected route: ${mustHave}`);
  }
  for (const pruned of [
    "https://pdftoua.com/guides/eu-eaa-pdf-compliance",
    "https://pdftoua.com/guides/aoda-pdf-compliance",
    "https://pdftoua.com/guides/section-508-pdf-compliance",
    "https://pdftoua.com/guides/court-legal-pdf-accessibility",
  ]) {
    assert.equal(uniqueUrls.has(pruned), false, `Pruned off-audience route must not appear in sitemap: ${pruned}`);
  }
});

test("Every SEO page has sufficient unique FAQs with zero cross-page copy-paste duplication", () => {
  const seenQuestions = new Map<string, string>();

  const checkGroup = (
    pages: ReadonlyArray<{ path: string; faqs: ReadonlyArray<{ q: string; a: string }> }>,
    minFaqs: number
  ) => {
    for (const page of pages) {
      assert.ok(
        page.faqs.length >= minFaqs,
        `${page.path} only has ${page.faqs.length} FAQs (minimum ${minFaqs})`
      );
      for (const faq of page.faqs) {
        const normalized = faq.q.trim().toLowerCase();
        assert.ok(faq.a.trim().length >= 60, `${page.path} has a thin FAQ answer for: ${faq.q}`);
        assert.ok(
          !seenQuestions.has(normalized),
          `Duplicate FAQ question across ${seenQuestions.get(normalized)} and ${page.path}: "${faq.q}"`
        );
        seenQuestions.set(normalized, page.path);
      }
    }
  };

  checkGroup(CORE_TOOL_LIST, 7);
  checkGroup(ALTERNATIVE_LIST, 6);
  checkGroup(GUIDE_LIST, 6);
  checkGroup(PDF_ERROR_LIST, 5);
});

test("All SEO titles and meta descriptions are unique, clean, and well-sized", () => {
  const allMeta = [
    ...CORE_TOOL_LIST,
    ...ALTERNATIVE_LIST,
    ...GUIDE_LIST,
    ...PDF_ERROR_LIST,
  ];
  const titles = new Set<string>();
  const descriptions = new Set<string>();

  for (const page of allMeta) {
    assert.ok(!titles.has(page.metaTitle), `Duplicate metaTitle: ${page.metaTitle}`);
    assert.ok(!descriptions.has(page.metaDescription), `Duplicate metaDescription: ${page.metaDescription}`);
    titles.add(page.metaTitle);
    descriptions.add(page.metaDescription);

    assert.ok(
      !page.metaTitle.includes("| PDFtoUA") && !page.metaTitle.includes("| PDF Accessibility Fixer"),
      `${page.path} metaTitle should not duplicate brand suffix: ${page.metaTitle}`
    );
    assert.ok(
      page.metaDescription.length >= 90 && page.metaDescription.length <= 185,
      `${page.path} metaDescription length (${page.metaDescription.length}) out of optimal bounds`
    );
  }
});

test("Plain-English error-lead guard: error H1 and BLUF never dump raw PDF dictionary keys", () => {
  for (const err of PDF_ERROR_LIST) {
    assert.ok(err.exactMessages && err.exactMessages.length >= 2, `${err.path} must include verbatim exactMessages`);
    assert.ok(err.screenReaderBefore && err.screenReaderBefore.length >= 30, `${err.path} needs screenReaderBefore`);
    assert.ok(err.screenReaderAfter && err.screenReaderAfter.length >= 30, `${err.path} needs screenReaderAfter`);

    const leadText = `${err.h1} ${err.h1Aside ?? ""} ${err.bluf}`;
    for (const keyPattern of RAW_PDF_DICT_KEYS) {
      assert.equal(
        keyPattern.test(leadText),
        false,
        `${err.path} leaks raw PDF dictionary syntax (${keyPattern}) in H1/BLUF — keep plain English first!`
      );
    }
  }
});

test("Anti-cannibalization uniqueness gate: no two guides or error pages share boilerplate copy", () => {
  const checkUniqueness = (
    items: ReadonlyArray<{ path: string; body: string }>,
    maxJaccard: number
  ) => {
    const sets = items.map((item) => ({ path: item.path, grams: wordTrigrams(item.body) }));
    for (let i = 0; i < sets.length; i++) {
      for (let j = i + 1; j < sets.length; j++) {
        const sim = jaccardSimilarity(sets[i]!.grams, sets[j]!.grams);
        assert.ok(
          sim < maxJaccard,
          `Potential doorway/boilerplate duplication between ${sets[i]!.path} and ${sets[j]!.path} (Jaccard=${sim.toFixed(3)})`
        );
      }
    }
  };

  checkUniqueness(
    GUIDE_LIST.map((g) => ({
      path: g.path,
      body: [
        g.h1,
        g.intro,
        ...g.takeaways,
        ...g.sections.map((s) => `${s.heading} ${s.summary} ${(s.paragraphs ?? []).join(" ")} ${(s.bullets ?? []).join(" ")}`),
      ].join(" "),
    })),
    0.25
  );

  checkUniqueness(
    PDF_ERROR_LIST.map((e) => ({
      path: e.path,
      body: [
        e.h1,
        e.bluf,
        e.screenReaderImpact,
        e.screenReaderBefore ?? "",
        e.screenReaderAfter ?? "",
        ...e.rootCauses,
        ...e.manualFixSourceSteps.map((s) => `${s.title} ${s.detail}`),
        ...e.manualFixAcrobatSteps.map((s) => `${s.title} ${s.detail}`),
      ].join(" "),
    })),
    0.25
  );
});

test("Zero forbidden internal stack names or removed certificate claims leak into public SEO or study data (veraPDF rule codes allowed strictly on error encyclopedia pages)", () => {
  const csvContent = fs.readFileSync(
    path.resolve("public/research/public-pdf-accessibility-study-2026.csv"),
    "utf8"
  );
  const serializedAll = JSON.stringify({
    core: CORE_TOOL_LIST,
    alternatives: ALTERNATIVE_LIST,
    guides: GUIDE_LIST,
    errors: PDF_ERROR_LIST,
    study: AUDIT_STUDY_2026,
    csv: csvContent,
  });

  for (const pattern of FORBIDDEN_PUBLIC_TERMS) {
    assert.equal(
      pattern.test(serializedAll),
      false,
      `Forbidden internal/removed term matched in public SEO/study content: ${pattern}`
    );
  }

  // Keep veraPDF out of marketing/study/guides/alternatives; allow it strictly on /pdf-accessibility-errors/* for exact rule code lookups.
  const serializedNonError = JSON.stringify({
    core: CORE_TOOL_LIST,
    alternatives: ALTERNATIVE_LIST,
    guides: GUIDE_LIST,
    study: AUDIT_STUDY_2026,
    csv: csvContent,
  });
  assert.equal(
    VERAPDF_TERM.test(serializedNonError),
    false,
    "veraPDF should only appear inside /pdf-accessibility-errors/* technical rule code lookups"
  );

  const serializedErrors = JSON.stringify(PDF_ERROR_LIST);
  for (const ruleCode of ["veraPDF 7.1-3", "veraPDF 7.1-10", "veraPDF 7.3-1"]) {
    assert.ok(
      serializedErrors.includes(ruleCode),
      `Error encyclopedia should expose exact validator rule code ${ruleCode}`
    );
  }
});

test("2026 Public PDF Study JSON and downloadable CSV are 100% consistent with 100 unique SHA-256 PDFs", () => {
  const docs = AUDIT_STUDY_2026.documents;
  assert.equal(docs.length, 100);
  assert.equal(AUDIT_STUDY_2026.summary.totalDocuments, 100);

  const uniqueSha = new Set(docs.map((d) => d.sha256));
  assert.equal(uniqueSha.size, 100, "All 100 study PDFs must have unique SHA-256 hashes");

  const computedPages = docs.reduce((acc, d) => acc + d.pages, 0);
  const tested = docs.filter(d => d.triageTier !== "red");
  const computedFailing = tested.filter((d) => !d.isoCompliant).length;
  const computedPassing = tested.filter((d) => d.isoCompliant).length;
  const computedTagged = tested.filter((d) => d.isTagged).length;
  const computedTaggedFail = tested.filter((d) => d.isTagged && !d.isoCompliant).length;

  assert.equal(AUDIT_STUDY_2026.summary.totalPages, computedPages);
  assert.equal(AUDIT_STUDY_2026.summary.testedDocuments, 98);
  assert.equal(AUDIT_STUDY_2026.summary.excludedDocuments, 2);
  assert.equal(AUDIT_STUDY_2026.summary.testedPages, 1834);
  assert.equal(AUDIT_STUDY_2026.summary.medianFailedChecks, 421);
  assert.equal(AUDIT_STUDY_2026.summary.failingDocuments, 97);
  for (const groups of [AUDIT_STUDY_2026.byCategory, AUDIT_STUDY_2026.byAuthoringTool]) {
    assert.equal(groups.reduce((n, row) => n + row.docs, 0), tested.length);
    assert.equal(groups.reduce((n, row) => n + row.failingDocs, 0), computedFailing);
  }
  assert.equal(AUDIT_STUDY_2026.summary.failingDocuments, computedFailing);
  assert.equal(AUDIT_STUDY_2026.summary.passingDocuments, computedPassing);
  assert.equal(AUDIT_STUDY_2026.summary.taggedDocuments, computedTagged);
  assert.equal(AUDIT_STUDY_2026.summary.taggedButFailing, computedTaggedFail);

  // Check downloadable CSV has header + exactly 100 matching SHA-256 rows
  const csvPath = path.resolve("public", STUDY_2026_CSV_PATH.replace(/^\//, ""));
  assert.ok(fs.existsSync(csvPath), "Downloadable CSV must exist in public/research/");
  const csvLines = fs.readFileSync(csvPath, "utf8").trim().split(/\r?\n/);
  assert.equal(csvLines.length, 101, "CSV must contain 1 header row + 100 data rows");
  assert.equal(csvLines.filter(line => line.endsWith(",red,,,,,,")).length, 2);
  for (const doc of docs) {
    assert.ok(
      csvLines.some((line) => line.includes(doc.sha256)),
      `CSV missing SHA-256 for document #${doc.rank} (${doc.id})`
    );
  }
});

test("Every relatedLinks target resolves to a valid route in the sitemap", () => {
  const validPaths = new Set(
    sitemap().map((entry) => new URL(entry.url).pathname)
  );

  const allWithLinks = [
    ...CORE_TOOL_LIST,
    ...ALTERNATIVE_LIST,
    ...GUIDE_LIST,
    ...PDF_ERROR_LIST,
  ];

  for (const page of allWithLinks) {
    assert.ok(page.relatedLinks.length >= 4, `${page.path} should link to at least 4 related resources`);
    for (const link of page.relatedLinks) {
      const cleanPath = link.href.split("#")[0]!;
      assert.ok(
        validPaths.has(cleanPath),
        `Broken relatedLink on ${page.path}: "${link.href}" is not in sitemap`
      );
      assert.notEqual(cleanPath, page.path, `${page.path} should not self-link in relatedLinks`);
    }
  }
});

test("Robots.txt explicitly allows AI & search crawlers, disallows private routes, exposes sitemap, IndexNow key exists, and JSON-LD builders emit valid schemas", () => {
  const r = robots();
  assert.ok(typeof r.sitemap === "string" && r.sitemap === "https://pdftoua.com/sitemap.xml");
  const ruleList = Array.isArray(r.rules) ? r.rules : [r.rules];
  const expectedAgents = [
    "OAI-SearchBot",
    "ChatGPT-User",
    "PerplexityBot",
    "Claude-SearchBot",
    "Bingbot",
    "Googlebot",
    "*",
  ];
  for (const agent of expectedAgents) {
    const matching = ruleList.find((rule) =>
      Array.isArray(rule.userAgent) ? rule.userAgent.includes(agent) : rule.userAgent === agent
    );
    assert.ok(matching, `robots.ts should explicitly configure userAgent ${agent}`);
    assert.equal(matching.allow, "/", `robots.ts should allow / for ${agent}`);
    assert.ok(Array.isArray(matching.disallow), `robots.ts should specify private disallow list for ${agent}`);
    for (const blocked of ["/dashboard", "/documents/", "/fix", "/credits", "/sign-in", "/api/"]) {
      assert.ok(matching.disallow.includes(blocked), `robots.ts should disallow ${blocked} for ${agent}`);
    }
  }

  const indexNowKey = "4f8a2e9c7b1d6034e5a9f2c8d1b7e409";
  const indexNowFile = path.resolve(`public/${indexNowKey}.txt`);
  assert.ok(fs.existsSync(indexNowFile), "Static IndexNow verification key file must exist in web/public/");
  assert.equal(fs.readFileSync(indexNowFile, "utf8").trim(), indexNowKey);

  const appSchema = buildSoftwareApplicationSchema({ path: "/" });
  assert.equal(appSchema["@type"], "SoftwareApplication");
  assert.equal(appSchema.offers.priceCurrency, "USD");

  const faqSchema = buildFaqSchema([{ q: "Test question?", a: "Test answer." }]);
  assert.equal(faqSchema["@type"], "FAQPage");
  assert.equal(faqSchema.mainEntity.length, 1);

  const datasetSchema = buildDatasetSchema({
    path: STUDY_2026_PATH,
    name: "2026 Public PDF Study",
    description: "Empirical audit of 100 real public PDFs",
    datePublished: "2026-12-07",
    dateModified: "2026-12-07",
    csvPath: STUDY_2026_CSV_PATH,
    keywords: ["PDF accessibility"],
    variableMeasured: ["ISO 14289-1 compliance"],
  });
  assert.equal(datasetSchema["@type"], "Dataset");
  assert.equal(datasetSchema.distribution[0]?.contentUrl, `https://pdftoua.com${STUDY_2026_CSV_PATH}`);
});

test("Public marketing & SEO routes stay 100% static (zero getSession, headers, cookies, D1, or force-dynamic)", () => {
  const staticTargets = [
    ...walkFiles(path.resolve("src/app/(marketing)"), [".ts", ".tsx"]),
    path.resolve("src/components/site-header.tsx"),
    path.resolve("src/components/site-footer.tsx"),
    path.resolve("src/app/layout.tsx"),
  ];

  const dynamicLeakPattern =
    /\b(getSession|getCachedWallet|ensureWallet|getBindings)\b|from\s+["']next\/headers["']|dynamic\s*=\s*["']force-dynamic["']/;

  for (const file of staticTargets) {
    const content = fs.readFileSync(file, "utf8");
    assert.equal(
      dynamicLeakPattern.test(content),
      false,
      `Public marketing/SEO file triggers dynamic Worker SSR or auth/D1: ${path.relative(process.cwd(), file)}`
    );
  }
});

test("Error encyclopedia uses SEO-friendly /pdf-accessibility-errors slug and all brand/favicon/OG/example assets exist", () => {
  const entries = sitemap().map((e) => new URL(e.url).pathname);
  assert.ok(entries.includes("/pdf-accessibility-errors"), "Sitemap must include /pdf-accessibility-errors");
  assert.equal(
    entries.some((p) => p === "/errors" || p.startsWith("/errors/")),
    false,
    "Legacy /errors slug should not appear in sitemap (replaced by /pdf-accessibility-errors)"
  );

  const requiredAssets = [
    "public/favicon.ico",
    "public/apple-touch-icon.png",
    "public/manifest.webmanifest",
    "public/icons/favicon-16x16.png",
    "public/icons/favicon-32x32.png",
    "public/icons/icon-192.png",
    "public/icons/icon-512.png",
    "public/icons/icon-maskable-512.png",
    "public/brand/logo-mark-96.webp",
    "public/brand/logo-mark-96.png",
    // what app/og/route.tsx draws every share card with
    "public/brand/logo-mark-256.png",
    "public/fonts/og/inrond-500.ttf",
    "public/fonts/og/inrond-600.ttf",
  ];
  for (const rel of requiredAssets) {
    const full = path.resolve(rel);
    assert.ok(fs.existsSync(full), `Missing required brand/OG asset: ${rel}`);
    assert.ok(fs.statSync(full).size > 500, `Asset looks empty/corrupt: ${rel}`);
  }

  // Every sitemap route must be allowlisted in lookupOgCard, while arbitrary/spoofed paths are rejected.
  for (const pathname of entries) {
    const card = lookupOgCard(pathname);
    assert.ok(card && card.title.length >= 10, `Missing /og allowlist entry for sitemap route: ${pathname}`);
  }
  assert.equal(lookupOgCard("/not-a-real-route"), null);
  assert.equal(lookupOgCard("/../etc/passwd"), null);
  assert.equal(lookupOgCard("FREE CRYPTO SCAM"), null);

  const examples = JSON.parse(fs.readFileSync(path.resolve("src/data/examples.json"), "utf8"));
  assert.ok(Array.isArray(examples) && examples.length >= 5, `Expected >= 5 real /examples proofs, got ${examples.length}`);
  for (const ex of examples) {
    assert.equal(ex.after.failedChecks, 0, `/examples/${ex.slug} must have 0 failed PDF/UA-1 checks`);
    for (const f of ["original.png", "accessible.png"]) {
      assert.ok(fs.existsSync(path.resolve("public/examples", ex.slug, f)), `Missing /examples/${ex.slug}/${f}`);
    }
  }

  // Keep interactive third-party content out of every level of the public gallery.
  const examplesRoot = path.resolve("public/examples");
  for (const file of fs.readdirSync(examplesRoot, { recursive: true })) {
    const full = path.join(examplesRoot, file);
    const info = fs.lstatSync(full);
    if (info.isDirectory()) continue;
    assert.ok(info.isFile() && /^(original|accessible)\.png$/.test(path.basename(file)),
      `Only image previews belong in public/examples. Unexpected file: ${file}`);
    assert.equal(fs.readFileSync(full).subarray(0, 8).toString("hex"), "89504e470d0a1a0a",
      `Expected a PNG preview: ${file}`);
  }
});

test("Public copy distinguishes reader checks, vendor estimates and rebuild limits", () => {
  const pages = [...GUIDE_LIST, ...PDF_ERROR_LIST, ...CORE_TOOL_LIST, ...ALTERNATIVE_LIST];
  for (const page of pages) {
    assert.doesNotMatch(JSON.stringify(page), /zero-error|eliminates thousands|60% or more of the PDFs|unlimited free rebuilds/i, page.path);
  }
  const pricing = fs.readFileSync("src/app/(marketing)/pricing/page.tsx", "utf8");
  const compile = fs.readFileSync("src/app/api/documents/[id]/compile/route.ts", "utf8");
  const limit = compile.match(/MAX_REBUILDS_PER_DOC = (\d+)/)?.[1];
  assert.ok(limit && pricing.includes("up to " + limit + " times per document"));
  assert.doesNotMatch(pricing, /as many times as needed/i);
  const costs = fs.readFileSync("src/app/(marketing)/pdf-remediation-cost-calculator/page.tsx", "utf8");
  assert.doesNotMatch(costs, /\$5–\$25|3–10 business days/);
});

test("search landing pages retain the specific task in their title and share card", () => {
  const pages = [...ALTERNATIVE_LIST, ...CORE_TOOL_LIST, ...GUIDE_LIST];
  for (const [slug, phrase] of [
    ["pdf-to-accessible-html", "PDF to Accessible HTML"],
    ["canvas-lms", "LMS PDF Accessibility"],
    ["municipal-board-agendas", "Board Meeting Packets"],
    ["adobe-acrobat-accessibility", "PDF Tagging"],
    ["equidox", "Equidox Alternative"],
    ["colorado-hb21-1110-pdf-compliance", "HB21-1110 PDF Accessibility"],
  ] as const) {
    const page = pages.find(p => p.slug === slug);
    assert.ok(page?.metaTitle.includes(phrase), slug);
    assert.equal(lookupOgCard(page!.path)?.title, page!.metaTitle);
  }
});

test("the free cost calculator describes estimates without promising savings", () => {
  const path = "/pdf-remediation-cost-calculator";
  const name = lookupOgCard(path)?.title;
  assert.ok(name?.includes("PDF Remediation Cost Calculator"));
  const schema = buildSoftwareApplicationSchema({ name, path, freeCalculator: true });
  assert.equal(schema.offers.price, "0");
  assert.ok(schema.featureList.includes("Vendor quote comparison"));
  for (const file of ["cost-calculator", "vendor-quote", "calculator-deadlines"]) {
    const source = fs.readFileSync("src/components/seo/" + file + ".tsx", "utf8");
    assert.doesNotMatch(source, /saves? at least|agencyLow|agencyHigh|preferMonthly|business days|all 87/i);
  }
});
