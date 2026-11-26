import { describe, expect, it } from "vitest";
import { buildReportHref, deviceOptions, parseStrategy, parseWebsiteUrl, URL_MESSAGES } from "@/lib/website-url";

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

describe("parseStrategy", () => {
  it.each([
    ["mobile", "mobile"],
    ["desktop", "desktop"],
    [undefined, "mobile"],
    ["", "mobile"],
    ["tablet", "mobile"],
    ["MOBILE", "mobile"],
    ["DESKTOP", "mobile"],
    [["desktop", "mobile"], "desktop"],
    [[], "mobile"],
  ] as const)("%j -> %s", (raw, expected) => {
    expect(parseStrategy(raw as string | string[] | undefined)).toBe(expected);
  });
});

describe("buildReportHref", () => {
  it("encodes the normalized URL and writes the strategy", () => {
    expect(buildReportHref("https://example.com/", "mobile")).toBe(
      "/report?url=https%3A%2F%2Fexample.com%2F&strategy=mobile",
    );
    expect(buildReportHref("https://example.com/", "desktop")).toBe(
      "/report?url=https%3A%2F%2Fexample.com%2F&strategy=desktop",
    );
  });

  it("round-trips a URL with its own query string", () => {
    const href = buildReportHref("https://example.com/a?b=1&c=2", "desktop");
    const params = new URLSearchParams(href.slice(href.indexOf("?") + 1));
    expect(params.get("url")).toBe("https://example.com/a?b=1&c=2");
    expect(params.get("strategy")).toBe("desktop");
  });
});

describe("deviceOptions", () => {
  const URL_IN = "https://example.com/";

  it.each(["mobile", "desktop"] as const)("marks %s as the only current option", (current) => {
    const options = deviceOptions(URL_IN, current);
    expect(options.map((o) => o.strategy)).toEqual(["mobile", "desktop"]);
    expect(options.map((o) => o.label)).toEqual(["Mobile", "Desktop"]);
    expect(options.filter((o) => o.current).map((o) => o.strategy)).toEqual([current]);
  });

  it("builds each href with buildReportHref", () => {
    for (const option of deviceOptions(URL_IN, "mobile")) {
      expect(option.href).toBe(buildReportHref(URL_IN, option.strategy));
    }
  });

  it("round-trips a URL that has its own query string", () => {
    const url = "https://example.com/a?b=1&c=2";
    const desktop = deviceOptions(url, "mobile")[1];
    const params = new URLSearchParams(desktop.href.slice(desktop.href.indexOf("?") + 1));
    expect(params.get("url")).toBe(url);
    expect(params.get("strategy")).toBe("desktop");
  });
});
