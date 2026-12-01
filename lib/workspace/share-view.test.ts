import { describe, expect, it } from "vitest";
import fixture from "@/lib/pagespeed/fixtures/psi-preview.json";
import { isShareToken, parseSharedReport } from "./share-view";

const FETCH = fixture.lighthouseResult.fetchTime;
const share = (overrides: Partial<{ url: string; analyzedAt: string; snapshot: unknown }> = {}) => ({
  url: "https://example.com/",
  analyzedAt: FETCH,
  snapshot: fixture,
  ...overrides,
});

describe("parseSharedReport", () => {
  it("returns the parsed snapshot and the normalized URL for a valid share", () => {
    const report = parseSharedReport(share({ url: "https://Example.com" }));
    expect(report?.url).toBe("https://example.com/");
    expect(report?.snapshot.lighthouseResult.fetchTime).toBe(FETCH);
  });

  it.each([
    ["a snapshot of the wrong shape", { snapshot: { lighthouseResult: { nope: true } } }],
    ["a snapshot that is not an object", { snapshot: "corrupt" }],
    ["a non-public URL", { url: "http://localhost/" }],
    ["an unparseable URL", { url: "http://exa mple" }],
    ["a fetch time that differs from the stored analysis time", { analyzedAt: "2020-01-01T00:00:00.000Z" }],
  ])("rejects %s", (_label, overrides) => {
    expect(parseSharedReport(share(overrides))).toBeNull();
  });
});

describe("isShareToken", () => {
  it("accepts exactly 43 base64url characters", () => {
    expect(isShareToken("A".repeat(41) + "-_")).toBe(true);
  });

  it.each(["A".repeat(42), "A".repeat(44), "A".repeat(42) + "+", "A".repeat(42) + "/", "", 43, null, undefined])(
    "rejects %j",
    (value) => {
      expect(isShareToken(value)).toBe(false);
    },
  );
});
