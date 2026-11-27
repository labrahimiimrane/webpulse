import { describe, expect, it } from "vitest";
import type { AuditResult, AuditResults } from "./audits";
import { RECOMMENDATION_COPY } from "./recommendation-copy";
import {
  buildRecommendations,
  groupRecommendationsByCategory,
  topRecommendations,
  TOP_RECOMMENDATIONS,
} from "./recommendations";

const DOC = "https://developer.chrome.com/docs/lighthouse/performance/render-blocking-resources/";

function audit(id: string, overrides: Partial<AuditResult> = {}): AuditResult {
  const rating = overrides.rating ?? "poor";
  return {
    id,
    title: overrides.title ?? id,
    description: null,
    category: "performance",
    score: rating === "poor" ? 30 : 70,
    rating,
    status: "failed",
    displayValue: null,
    savingsMs: null,
    savingsDisplay: null,
    details: null,
    ...overrides,
  };
}

function results(parts: Partial<AuditResults>): AuditResults {
  return { opportunities: [], failed: [], passed: [], hiddenCount: 0, ...parts };
}

const ids = (recs: { auditId: string }[]) => recs.map((r) => r.auditId);

describe("buildRecommendations - selection", () => {
  it("returns [] for empty results", () => {
    expect(buildRecommendations(results({}))).toEqual([]);
  });

  it("uses opportunities and failed audits, never passed ones", () => {
    const recs = buildRecommendations(
      results({
        opportunities: [audit("opp", { status: "opportunity" })],
        failed: [audit("fail")],
        passed: [audit("pass", { status: "passed", rating: "good" })],
      }),
    );
    expect(ids(recs).sort()).toEqual(["fail", "opp"]);
  });
});

describe("buildRecommendations - priority", () => {
  it("ranks performance and accessibility above best practices and SEO", () => {
    const recs = buildRecommendations(
      results({
        failed: [
          audit("seo", { category: "seo" }),
          audit("bp", { category: "bestPractices" }),
          audit("a11y", { category: "accessibility" }),
          audit("perf", { category: "performance" }),
        ],
      }),
    );
    expect(ids(recs).slice(0, 2).sort()).toEqual(["a11y", "perf"]);
    expect(ids(recs).slice(2).sort()).toEqual(["bp", "seo"]);
  });

  it("ranks poor before needs improvement within a tier", () => {
    const recs = buildRecommendations(
      results({ failed: [audit("ni", { rating: "needs-improvement" }), audit("poor", { rating: "poor" })] }),
    );
    expect(ids(recs)).toEqual(["poor", "ni"]);
  });

  it("ranks larger savings first, with missing savings last", () => {
    const recs = buildRecommendations(
      results({
        opportunities: [
          audit("none", { status: "opportunity" }),
          audit("small", { status: "opportunity", savingsMs: 200 }),
          audit("big", { status: "opportunity", savingsMs: 2000 }),
        ],
      }),
    );
    expect(ids(recs)).toEqual(["big", "small", "none"]);
  });

  it("breaks remaining ties by title", () => {
    const recs = buildRecommendations(
      results({ failed: [audit("b", { title: "Bravo" }), audit("a", { title: "Alpha" })] }),
    );
    expect(ids(recs)).toEqual(["a", "b"]);
  });

  // The tests above vary one key at a time; these make keys disagree to pin the order
  // tier > rating > savings > title against a reordered comparator.
  it("applies tier, then rating, then savings when they conflict", () => {
    const recs = buildRecommendations(
      results({
        opportunities: [
          audit("perf-ni-big", { status: "opportunity", rating: "needs-improvement", savingsMs: 5000 }),
          audit("perf-poor-small", { status: "opportunity", savingsMs: 100 }),
        ],
        failed: [audit("seo-poor", { category: "seo" }), audit("perf-poor-none")],
      }),
    );
    expect(ids(recs)).toEqual(["perf-poor-small", "perf-poor-none", "perf-ni-big", "seo-poor"]);
  });

  it("puts tier before rating", () => {
    const recs = buildRecommendations(
      results({
        failed: [
          audit("seo-poor", { category: "seo", rating: "poor" }),
          audit("a11y-ni", { category: "accessibility", rating: "needs-improvement" }),
        ],
      }),
    );
    expect(ids(recs)).toEqual(["a11y-ni", "seo-poor"]);
  });

  it("puts rating before savings", () => {
    const recs = buildRecommendations(
      results({
        opportunities: [audit("ni-big", { status: "opportunity", rating: "needs-improvement", savingsMs: 9000 })],
        failed: [audit("poor-none", { rating: "poor" })],
      }),
    );
    expect(ids(recs)).toEqual(["poor-none", "ni-big"]);
  });

  it("puts savings before title", () => {
    const recs = buildRecommendations(
      results({
        opportunities: [
          audit("a-small", { status: "opportunity", title: "A", savingsMs: 100 }),
          audit("z-big", { status: "opportunity", title: "Z", savingsMs: 2000 }),
        ],
      }),
    );
    expect(ids(recs)).toEqual(["z-big", "a-small"]);
  });

  it("assigns contiguous 1-based priorities", () => {
    const recs = buildRecommendations(results({ failed: [audit("x"), audit("y"), audit("z")] }));
    expect(recs.map((r) => r.priority)).toEqual([1, 2, 3]);
  });
});

describe("buildRecommendations - copy and docs", () => {
  it("uses curated copy and takes the docs link from Google's description", () => {
    const [rec] = buildRecommendations(
      results({
        failed: [
          audit("render-blocking-resources", {
            title: "Eliminate render-blocking resources",
            description: `Resources are blocking the first paint. [Learn how to eliminate them](${DOC}).`,
            savingsDisplay: "1.3 s",
          }),
        ],
      }),
    );
    expect(rec).toEqual({
      auditId: "render-blocking-resources",
      category: "performance",
      title: RECOMMENDATION_COPY["render-blocking-resources"].title,
      rating: "poor",
      savingsDisplay: "1.3 s",
      priority: 1,
      source: "curated",
      whyItMatters: RECOMMENDATION_COPY["render-blocking-resources"].whyItMatters,
      howToFix: RECOMMENDATION_COPY["render-blocking-resources"].howToFix,
      docsUrl: DOC,
    });
  });

  it("falls back to Google's title and description for unknown audits", () => {
    const description = "Some new audit. [Learn more](https://developer.chrome.com/docs/x)";
    const [rec] = buildRecommendations(results({ failed: [audit("brand-new-insight", { title: "New insight", description })] }));
    expect(rec).toMatchObject({
      source: "lighthouse",
      title: "New insight",
      whyItMatters: description,
      howToFix: null,
      docsUrl: "https://developer.chrome.com/docs/x",
    });
  });

  it("has no why or docs link when there is no description", () => {
    const [rec] = buildRecommendations(results({ failed: [audit("unknown-audit")] }));
    expect(rec).toMatchObject({ source: "lighthouse", whyItMatters: null, howToFix: null, docsUrl: null });
  });

  it("drops an unsafe docs link", () => {
    const [rec] = buildRecommendations(
      results({ failed: [audit("unknown-audit", { description: "Bad [link](javascript:alert(1)) here" })] }),
    );
    expect(rec.docsUrl).toBeNull();
  });

  it("emits the canonical https docs href (F-04)", () => {
    const [rec] = buildRecommendations(
      results({ failed: [audit("unknown-audit", { description: "[Docs](https:developer.chrome.com/x)" })] }),
    );
    expect(rec.docsUrl).toBe("https://developer.chrome.com/x");
  });

  it("does not treat inherited object keys as curated ids", () => {
    const [rec] = buildRecommendations(results({ failed: [audit("toString")] }));
    expect(rec.source).toBe("lighthouse");
  });
});

describe("topRecommendations and grouping", () => {
  const many = buildRecommendations(
    results({
      failed: [
        audit("p1", { category: "performance" }),
        audit("p2", { category: "performance", rating: "needs-improvement" }),
        audit("a1", { category: "accessibility" }),
        audit("s1", { category: "seo" }),
        audit("s2", { category: "seo", rating: "needs-improvement" }),
        audit("b1", { category: "bestPractices" }),
        audit("b2", { category: "bestPractices", rating: "needs-improvement" }),
      ],
    }),
  );

  it("returns at most 5, in priority order", () => {
    expect(TOP_RECOMMENDATIONS).toBe(5);
    const top = topRecommendations(many);
    expect(top).toHaveLength(5);
    expect(top.map((r) => r.priority)).toEqual([1, 2, 3, 4, 5]);
  });

  it("returns all when there are fewer than 5", () => {
    expect(topRecommendations(many.slice(0, 2))).toHaveLength(2);
  });

  it("groups every category key, keeping priority order within groups", () => {
    const grouped = groupRecommendationsByCategory(many);
    expect(Object.keys(grouped)).toEqual(["performance", "accessibility", "bestPractices", "seo"]);
    expect(ids(grouped.performance)).toEqual(["p1", "p2"]);
    expect(ids(grouped.seo)).toEqual(["s1", "s2"]);
    for (const group of Object.values(grouped)) {
      const priorities = group.map((r) => r.priority);
      expect(priorities).toEqual([...priorities].sort((x, y) => x - y));
    }
  });

  it("returns empty groups for no recommendations", () => {
    expect(groupRecommendationsByCategory([])).toEqual({ performance: [], accessibility: [], bestPractices: [], seo: [] });
  });
});

describe("RECOMMENDATION_COPY", () => {
  const entries = Object.entries(RECOMMENDATION_COPY);

  it("covers the curated audit ids from the spec", () => {
    expect(Object.keys(RECOMMENDATION_COPY).sort()).toEqual(
      [
        "render-blocking-resources",
        "uses-responsive-images",
        "offscreen-images",
        "modern-image-formats",
        "unused-javascript",
        "unused-css-rules",
        "uses-text-compression",
        "server-response-time",
        "image-alt",
        "color-contrast",
        "label",
        "button-name",
        "link-name",
        "document-title",
        "meta-description",
        "is-on-https",
      ].sort(),
    );
  });

  it.each(entries)("%s has non-empty copy with no URLs or numbers", (_id, copy) => {
    for (const text of [copy.title, copy.whyItMatters, copy.howToFix]) {
      expect(text.trim().length).toBeGreaterThan(0);
      // No URLs (the words "HTTP"/"HTTPS" are allowed in the HTTPS guidance).
      expect(text).not.toMatch(/:\/\/|www\./i);
      expect(text).not.toMatch(/\d/);
    }
  });
});
