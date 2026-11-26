import { describe, expect, it } from "vitest";
import { buildReportHref, parseWebsiteUrl, URL_MESSAGES } from "@/lib/website-url";

describe("parseWebsiteUrl - valid input is normalized", () => {
  it.each([
    ["  example.com ", "https://example.com/"],
    ["HTTP://Example.COM/Path?q=1#top", "http://example.com/Path?q=1"],
    ["https://www.example.com:443", "https://www.example.com/"],
    ["bücher.de", "https://xn--bcher-kva.de/"],
    ["example.com:8080/a", "https://example.com:8080/a"],
  ])("%j -> %s", (input, expected) => {
    expect(parseWebsiteUrl(input)).toEqual({ ok: true, url: expected });
  });
});

describe("parseWebsiteUrl - invalid input is rejected with the right message", () => {
  it.each([
    ["", URL_MESSAGES.empty],
    ["   ", URL_MESSAGES.empty],
    ["javascript:alert(1)", URL_MESSAGES.unparseable],
    ["http://", URL_MESSAGES.unparseable],
    ["ftp://example.com", URL_MESSAGES.protocol],
    ["https://user:pass@example.com", URL_MESSAGES.credentials],
    ["localhost:3000", URL_MESSAGES.notPublic],
    ["app.localhost", URL_MESSAGES.notPublic],
    ["192.168.0.1", URL_MESSAGES.notPublic],
    ["[::1]", URL_MESSAGES.notPublic],
    ["intranet", URL_MESSAGES.notPublic],
  ])("%j", (input, message) => {
    expect(parseWebsiteUrl(input)).toEqual({ ok: false, error: message });
  });
});

describe("buildReportHref", () => {
  it("encodes the normalized URL into the url query param", () => {
    expect(buildReportHref("https://example.com/")).toBe("/report?url=https%3A%2F%2Fexample.com%2F");
  });

  it("round-trips a URL with its own query string", () => {
    const href = buildReportHref("https://example.com/a?b=1&c=2");
    const url = new URLSearchParams(href.split("?").slice(1).join("?")).get("url");
    expect(url).toBe("https://example.com/a?b=1&c=2");
  });
});
