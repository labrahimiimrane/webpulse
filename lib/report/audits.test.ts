import { describe, expect, it } from "vitest";
import fixture from "@/lib/pagespeed/fixtures/psi-success.json";
import { psiResponseSchema, type PsiResponse } from "@/lib/pagespeed/schema";
import { extractAudits, groupAuditsByCategory, type AuditResults } from "./audits";

type Ref = { id: string; group?: string; weight?: number };

/** Fixture with given auditRefs per PSI category and extra audits (shared JSON untouched). */
function build(refs: Record<string, unknown>, audits: Record<string, Record<string, unknown>>): PsiResponse {
  const categories = Object.fromEntries(
    Object.entries(fixture.lighthouseResult.categories).map(([key, cat]) => [
      key,
      key in refs ? { ...cat, auditRefs: refs[key] } : cat,
    ]),
  );
  const extra = Object.fromEntries(
    Object.entries(audits).map(([id, fields]) => [id, { id, title: fields.title ?? id, ...fields }]),
  );
  return psiResponseSchema.parse({
    ...fixture,
    lighthouseResult: {
      ...fixture.lighthouseResult,
      categories,
      audits: { ...fixture.lighthouseResult.audits, ...extra },
    },
  });
}

const refs = (...ids: (string | Ref)[]): Ref[] => ids.map((r) => (typeof r === "string" ? { id: r } : r));

describe("extractAudits - membership", () => {
  it("returns empty groups for the fixture (no auditRefs)", () => {
    expect(extractAudits(psiResponseSchema.parse(fixture))).toEqual({
      opportunities: [],
      failed: [],
      passed: [],
      hiddenCount: 0,
    });
  });

  it("assigns an audit to the first category in order and lists it once", () => {
    const psi = build(
      { seo: refs("shared"), accessibility: refs("shared") },
      { shared: { score: 0, scoreDisplayMode: "binary" } },
    );
    const { failed } = extractAudits(psi);
    expect(failed).toHaveLength(1);
    expect(failed[0].category).toBe("accessibility");
  });

  it("excludes metrics and hidden group refs", () => {
    const psi = build(
      {
        performance: refs(
          { id: "largest-contentful-paint", group: "metrics" },
          { id: "secret", group: "hidden" },
          "visible",
        ),
      },
      { secret: { score: 0 }, visible: { score: 1, scoreDisplayMode: "binary" } },
    );
    const results = extractAudits(psi);
    expect(results.passed.map((a) => a.id)).toEqual(["visible"]);
    expect(results.failed).toEqual([]);
    expect(results.hiddenCount).toBe(0);
  });

  it("skips refs to audits that do not exist", () => {
    const psi = build({ seo: refs("ghost", "real") }, { real: { score: 1 } });
    expect(extractAudits(psi).passed.map((a) => a.id)).toEqual(["real"]);
  });

  it("ignores a malformed auditRefs value without throwing", () => {
    const psi = build({ seo: "not-an-array", accessibility: refs("ok") }, { ok: { score: 1 } });
    const results = extractAudits(psi);
    expect(results.passed.map((a) => a.id)).toEqual(["ok"]);
  });
});

describe("extractAudits - classification", () => {
  const classifyOne = (fields: Record<string, unknown>) =>
    extractAudits(build({ performance: refs("a") }, { a: fields }));

  it.each([
    [{ score: 1, scoreDisplayMode: "binary" }, "passed"],
    [{ score: 0, scoreDisplayMode: "binary" }, "failed"],
    [{ score: 0.95, scoreDisplayMode: "numeric" }, "passed"],
    [{ score: 0.6, scoreDisplayMode: "numeric" }, "failed"],
    [{ score: 0.4, scoreDisplayMode: "metricSavings", details: { overallSavingsMs: 1340 } }, "opportunities"],
    [{ score: 0.5, details: { type: "opportunity" } }, "opportunities"],
  ] as const)("%j -> %s", (fields, group) => {
    const results = classifyOne(fields);
    const key = group === "opportunities" ? "opportunities" : group;
    expect(results[key]).toHaveLength(1);
  });

  it.each([
    { score: null, scoreDisplayMode: "informative" },
    { score: null, scoreDisplayMode: "notApplicable" },
    { score: null, scoreDisplayMode: "manual" },
    { score: 0, scoreDisplayMode: "error" },
    { score: 1, scoreDisplayMode: "informative" },
    { score: null },
    {},
    { score: 1.5 },
  ])("hides and counts %j", (fields) => {
    const results = classifyOne(fields);
    expect(results.hiddenCount).toBe(1);
    expect([...results.opportunities, ...results.failed, ...results.passed]).toEqual([]);
  });

  it("does not treat a passing audit with savings as an opportunity", () => {
    const results = classifyOne({ score: 0.95, details: { overallSavingsMs: 500 } });
    expect(results.passed).toHaveLength(1);
    expect(results.passed[0].savingsMs).toBeNull();
  });

  it("builds the full AuditResult for an opportunity", () => {
    const [audit] = classifyOne({
      title: "Properly size images",
      description: "Serve images that are appropriately sized. [Learn more](https://example.com)",
      score: 0.42,
      displayValue: " Potential savings of 1,102 KiB ",
      details: { type: "opportunity", overallSavingsMs: 1340 },
    }).opportunities;
    expect(audit).toEqual({
      id: "a",
      title: "Properly size images",
      description: "Serve images that are appropriately sized. [Learn more](https://example.com)",
      category: "performance",
      score: 42,
      rating: "poor",
      status: "opportunity",
      displayValue: "Potential savings of 1,102 KiB",
      savingsMs: 1340,
      savingsDisplay: "1.3 s",
      details: { type: "opportunity", overallSavingsMs: 1340 },
    });
  });

  it.each([0, -50, undefined, "1000"])("has no savings for overallSavingsMs %j", (overallSavingsMs) => {
    const results = classifyOne({ score: 0.5, details: { type: "opportunity", overallSavingsMs } });
    expect(results.opportunities[0]).toMatchObject({ savingsMs: null, savingsDisplay: null });
  });

  it("treats a blank displayValue as null", () => {
    expect(classifyOne({ score: 0.2, displayValue: "   " }).failed[0].displayValue).toBeNull();
  });
});

describe("extractAudits - sorting", () => {
  it("orders opportunities by savings desc (null last), then score, then title", () => {
    const psi = build(
      { performance: refs("small", "none-b", "big", "none-a") },
      {
        small: { score: 0.3, details: { overallSavingsMs: 200 } },
        big: { score: 0.5, details: { overallSavingsMs: 2000 } },
        "none-a": { title: "Alpha", score: 0.4, details: { type: "opportunity" } },
        "none-b": { title: "Beta", score: 0.4, details: { type: "opportunity" } },
      },
    );
    expect(extractAudits(psi).opportunities.map((a) => a.id)).toEqual(["big", "small", "none-a", "none-b"]);
  });

  it("orders failed by score asc, then title", () => {
    const psi = build(
      { seo: refs("c", "a", "b") },
      { a: { title: "Zed", score: 0.2 }, b: { title: "Abe", score: 0.2 }, c: { title: "Mid", score: 0.1 } },
    );
    expect(extractAudits(psi).failed.map((x) => x.id)).toEqual(["c", "b", "a"]);
  });

  it("orders passed by title", () => {
    const psi = build(
      { seo: refs("x", "y", "z") },
      { x: { title: "Charlie", score: 1 }, y: { title: "alpha", score: 1 }, z: { title: "Bravo", score: 1 } },
    );
    expect(extractAudits(psi).passed.map((a) => a.title)).toEqual(["alpha", "Bravo", "Charlie"]);
  });
});

describe("groupAuditsByCategory", () => {
  const EMPTY: AuditResults = { opportunities: [], failed: [], passed: [], hiddenCount: 0 };

  it("always returns all four category keys", () => {
    const grouped = groupAuditsByCategory(EMPTY);
    expect(Object.keys(grouped)).toEqual(["performance", "accessibility", "bestPractices", "seo"]);
    for (const key of Object.keys(grouped) as (keyof typeof grouped)[]) {
      expect(grouped[key]).toEqual({ opportunities: [], failed: [], passed: [] });
    }
  });

  const psi = build(
    {
      performance: refs("p-opp-small", "p-fail", "p-opp-big", "p-pass"),
      accessibility: refs("a-fail-2", "a-fail-1"),
      seo: refs("s-pass"),
    },
    {
      "p-opp-small": { score: 0.4, details: { overallSavingsMs: 300 } },
      "p-opp-big": { score: 0.4, details: { overallSavingsMs: 3000 } },
      "p-fail": { score: 0.2 },
      "p-pass": { score: 1 },
      "a-fail-1": { title: "Alpha", score: 0.1 },
      "a-fail-2": { title: "Beta", score: 0.3 },
      "s-pass": { score: 1 },
    },
  );
  const results = extractAudits(psi);

  it("splits audits into their categories, keeping the sort order", () => {
    const grouped = groupAuditsByCategory(results);
    expect(grouped.performance.opportunities.map((a) => a.id)).toEqual(["p-opp-big", "p-opp-small"]);
    expect(grouped.performance.failed.map((a) => a.id)).toEqual(["p-fail"]);
    expect(grouped.performance.passed.map((a) => a.id)).toEqual(["p-pass"]);
    expect(grouped.accessibility.failed.map((a) => a.id)).toEqual(["a-fail-1", "a-fail-2"]);
    expect(grouped.bestPractices).toEqual({ opportunities: [], failed: [], passed: [] });
  });

  it("gives a passed-only category empty opportunities and failed lists", () => {
    expect(groupAuditsByCategory(results).seo).toMatchObject({
      opportunities: [],
      failed: [],
      passed: [expect.objectContaining({ id: "s-pass" })],
    });
  });

  it("does not mutate the input lists", () => {
    const before = JSON.stringify(results);
    groupAuditsByCategory(results);
    expect(JSON.stringify(results)).toBe(before);
  });
});
