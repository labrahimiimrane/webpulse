import { describe, expect, it } from "vitest";
import { reportCacheTag } from "./cache-tag";

const TAG = /^report:(mobile|desktop):[0-9a-f]{64}$/;

describe("reportCacheTag", () => {
  it("is deterministic", () => {
    expect(reportCacheTag("https://example.com/", "mobile")).toBe(reportCacheTag("https://example.com/", "mobile"));
  });

  it("differs by strategy and by URL", () => {
    const base = reportCacheTag("https://example.com/", "mobile");
    expect(reportCacheTag("https://example.com/", "desktop")).not.toBe(base);
    expect(reportCacheTag("https://example.org/", "mobile")).not.toBe(base);
  });

  it("stays well under 256 characters for very long URLs", () => {
    const tag = reportCacheTag(`https://example.com/${"a".repeat(5000)}`, "desktop");
    expect(tag.length).toBeLessThan(256);
    expect(tag).toMatch(TAG);
  });

  it("never contains the raw URL", () => {
    expect(reportCacheTag("https://example.com/secret-path", "mobile")).not.toContain("example");
  });
});
