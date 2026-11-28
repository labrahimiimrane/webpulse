import { describe, expect, it } from "vitest";
import { safeReturnPath } from "./return-url";

const ORIGIN = "https://webpulse.example";

describe("safeReturnPath", () => {
  it("keeps same-site relative paths with their query and hash", () => {
    expect(safeReturnPath("/account", ORIGIN)).toBe("/account");
    expect(safeReturnPath("/report?url=https%3A%2F%2Fa.com#seo", ORIGIN)).toBe(
      "/report?url=https%3A%2F%2Fa.com#seo",
    );
  });

  it("reduces a same-origin absolute URL to its path", () => {
    expect(safeReturnPath("https://webpulse.example/account?tab=1", ORIGIN)).toBe("/account?tab=1");
  });

  it.each([
    ["protocol-relative", "//evil.com"],
    ["protocol-relative with path", "//evil.com/account"],
    ["other origin", "https://evil.com/account"],
    ["same host, other scheme", "http://webpulse.example/account"],
    ["javascript scheme", "javascript:alert(1)"],
    ["data scheme", "data:text/html,hi"],
    ["backslash", "/\\evil.com"],
    ["leading backslashes", "\\\\evil.com"],
    ["control character", "/\tjavascript:alert(1)"],
    ["bare relative", "account"],
    ["empty", ""],
    ["whitespace", "   "],
  ])("falls back to / for %s input", (_label, raw) => {
    expect(safeReturnPath(raw, ORIGIN)).toBe("/");
  });

  it("falls back to / for missing input", () => {
    expect(safeReturnPath(null, ORIGIN)).toBe("/");
    expect(safeReturnPath(undefined, ORIGIN)).toBe("/");
  });
});
