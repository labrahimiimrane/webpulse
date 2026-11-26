import { describe, expect, it } from "vitest";
import { joinList, summarizeScores } from "./summary";

describe("summarizeScores", () => {
  it("matches the spec example (mixed with one unavailable)", () => {
    expect(summarizeScores({ performance: 47, accessibility: 94, bestPractices: 78, seo: null })).toEqual({
      sentences: [
        "Accessibility is in good shape.",
        "Performance needs the most attention.",
        "Best Practices could also be improved.",
        "SEO couldn't be measured in this run.",
      ],
      tone: "poor",
    });
  });

  it("says all good when every category is good", () => {
    expect(summarizeScores({ performance: 92, accessibility: 100, bestPractices: 95, seo: 90 })).toEqual({
      sentences: ["All measured categories are in good shape."],
      tone: "good",
    });
  });

  it("handles 2 good, 1 needs improvement, 1 poor", () => {
    expect(summarizeScores({ performance: 30, accessibility: 95, bestPractices: 60, seo: 98 })).toEqual({
      sentences: [
        "Accessibility and SEO are in good shape.",
        "Performance needs the most attention.",
        "Best Practices could also be improved.",
      ],
      tone: "poor",
    });
  });

  it("orders attention by score, breaking ties by category order", () => {
    const summary = summarizeScores({ performance: 70, accessibility: 55, bestPractices: 55, seo: 80 });
    expect(summary.sentences).toEqual([
      "Accessibility needs the most attention.",
      "Best Practices, Performance and SEO could also be improved.",
    ]);
    expect(summary.tone).toBe("needs-improvement");
  });

  it("omits the good sentence when nothing is good", () => {
    expect(summarizeScores({ performance: 10, accessibility: 20, bestPractices: 30, seo: 40 }).sentences[0]).toBe(
      "Performance needs the most attention.",
    );
  });

  it("notes unavailable categories after an all-good result", () => {
    expect(summarizeScores({ performance: null, accessibility: 95, bestPractices: null, seo: 91 })).toEqual({
      sentences: [
        "All measured categories are in good shape.",
        "Performance and Best Practices couldn't be measured in this run.",
      ],
      tone: "good",
    });
  });

  it("handles every category unavailable", () => {
    expect(summarizeScores({ performance: null, accessibility: null, bestPractices: null, seo: null })).toEqual({
      sentences: ["We couldn't get category scores for this analysis."],
      tone: "unavailable",
    });
  });

  it("treats a real 0 as poor, not unavailable", () => {
    expect(summarizeScores({ performance: 0, accessibility: 95, bestPractices: 95, seo: 95 }).tone).toBe("poor");
  });

  it("never includes numbers in the sentences", () => {
    const { sentences } = summarizeScores({ performance: 47, accessibility: 94, bestPractices: 78, seo: 12 });
    expect(sentences.join(" ")).not.toMatch(/\d/);
  });
});

describe("joinList", () => {
  it.each([
    [[], ""],
    [["A"], "A"],
    [["A", "B"], "A and B"],
    [["A", "B", "C"], "A, B and C"],
  ])("%j -> %s", (items, expected) => {
    expect(joinList(items)).toBe(expected);
  });
});
