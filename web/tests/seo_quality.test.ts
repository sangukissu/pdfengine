import test from "node:test";
import assert from "node:assert/strict";

import {
  ALTERNATIVE_LIST,
  CORE_TOOL_LIST,
  GUIDE_LIST,
  PDF_ERROR_LIST,
} from "../src/data/seo-pages.ts";
import sitemap from "../src/app/sitemap.ts";
import robots from "../src/app/robots.ts";
import { buildFaqSchema, buildSoftwareApplicationSchema } from "../src/lib/seo/schema.ts";

const FORBIDDEN_PUBLIC_TERMS = [
  /\bverapdf\b/i,
  /\btypst\b/i,
  /\bpymupdf\b/i,
  /\bpdf\.js\b/i,
  /\bpdfjs\b/i,
  /\bpikepdf\b/i,
  /\baxe-core\b/i,
  /\bcompliance-certificate\.pdf\b/i,
  /\bconformance certificate\b/i,
];

test("SEO catalog contains 36 deep programmatic pages + 8 core/hub routes = 44 sitemap URLs", () => {
  assert.equal(CORE_TOOL_LIST.length, 4);
  assert.equal(ALTERNATIVE_LIST.length, 6);
  assert.equal(GUIDE_LIST.length, 16);
  assert.equal(PDF_ERROR_LIST.length, 10);

  const entries = sitemap();
  assert.equal(entries.length, 44);
  const uniqueUrls = new Set(entries.map((e) => e.url));
  assert.equal(uniqueUrls.size, entries.length, "Sitemap must not contain duplicate URLs");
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
      !page.metaTitle.includes("| A11yPDF") && !page.metaTitle.includes("| PDF Accessibility Fixer"),
      `${page.path} metaTitle should not duplicate brand suffix: ${page.metaTitle}`
    );
    assert.ok(
      page.metaDescription.length >= 90 && page.metaDescription.length <= 185,
      `${page.path} metaDescription length (${page.metaDescription.length}) out of optimal bounds`
    );
  }
});

test("Zero forbidden internal stack names or removed certificate claims leak into public SEO data", () => {
  const serialized = JSON.stringify({
    core: CORE_TOOL_LIST,
    alternatives: ALTERNATIVE_LIST,
    guides: GUIDE_LIST,
    errors: PDF_ERROR_LIST,
  });

  for (const pattern of FORBIDDEN_PUBLIC_TERMS) {
    assert.equal(
      pattern.test(serialized),
      false,
      `Forbidden internal/removed term matched in public SEO content: ${pattern}`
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

test("Robots.txt disallows private app routes and exposes sitemap, and JSON-LD builders emit valid schemas", () => {
  const r = robots();
  assert.ok(typeof r.sitemap === "string" && r.sitemap.endsWith("/sitemap.xml"));
  const rules = Array.isArray(r.rules) ? r.rules[0] : r.rules;
  assert.ok(rules && Array.isArray(rules.disallow));
  for (const blocked of ["/dashboard", "/documents/", "/fix", "/credits", "/sign-in", "/api/"]) {
    assert.ok(rules.disallow.includes(blocked), `robots.ts should disallow ${blocked}`);
  }

  const appSchema = buildSoftwareApplicationSchema({ path: "/" });
  assert.equal(appSchema["@type"], "SoftwareApplication");
  assert.equal(appSchema.offers.priceCurrency, "USD");

  const faqSchema = buildFaqSchema([{ q: "Test question?", a: "Test answer." }]);
  assert.equal(faqSchema["@type"], "FAQPage");
  assert.equal(faqSchema.mainEntity.length, 1);
});
