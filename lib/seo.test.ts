import { describe, expect, it } from "vitest";
import { reportTitle, siteUrl } from "./seo";

describe("siteUrl", () => {
  it.each([
    ["unset", {}, "http://localhost:3000"],
    ["empty", { VERCEL_PROJECT_PRODUCTION_URL: "" }, "http://localhost:3000"],
    ["whitespace", { VERCEL_PROJECT_PRODUCTION_URL: "   " }, "http://localhost:3000"],
    ["a bare host", { VERCEL_PROJECT_PRODUCTION_URL: "webpulse.vercel.app" }, "https://webpulse.vercel.app"],
    ["a padded host", { VERCEL_PROJECT_PRODUCTION_URL: " webpulse.example.com " }, "https://webpulse.example.com"],
    ["a full URL", { VERCEL_PROJECT_PRODUCTION_URL: "https://webpulse.example.com/" }, "https://webpulse.example.com"],
  ])("handles %s", (_label, env, expected) => {
    expect(siteUrl(env)).toBe(expected);
  });
});

describe("reportTitle", () => {
  it.each([
    ["example.com", "example.com audit report"],
    ["https://www.example.com/path?q=1", "www.example.com audit report"],
    [["Example.COM", "other.com"], "example.com audit report"],
    ["localhost", "Audit report"],
    ["", "Audit report"],
    [undefined, "Audit report"],
    [[], "Audit report"],
  ])("%j → %s", (input, expected) => {
    expect(reportTitle(input)).toBe(expected);
  });
});
