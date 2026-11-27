import { describe, expect, it } from "vitest";
import { parseRerunInput } from "./rerun-input";

function form(entries: Record<string, string | File>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(entries)) data.append(key, value);
  return data;
}

describe("parseRerunInput", () => {
  it("returns the normalized URL and strategy for valid input", () => {
    expect(parseRerunInput(form({ url: "  Example.COM ", strategy: "desktop" }))).toEqual({
      url: "https://example.com/",
      strategy: "desktop",
    });
  });

  it.each([
    ["missing url", form({ strategy: "mobile" })],
    ["empty url", form({ url: "", strategy: "mobile" })],
    ["non-public url", form({ url: "localhost:3000", strategy: "mobile" })],
    ["non-http protocol", form({ url: "ftp://example.com", strategy: "mobile" })],
    ["file instead of url", form({ url: new File(["x"], "x.txt"), strategy: "mobile" })],
  ])("returns null for %s", (_label, data) => {
    expect(parseRerunInput(data)).toBeNull();
  });

  it.each([
    ["unknown strategy", form({ url: "example.com", strategy: "tablet" })],
    ["missing strategy", form({ url: "example.com" })],
    ["file strategy", form({ url: "example.com", strategy: new File(["x"], "s.txt") })],
  ])("falls back to mobile for %s", (_label, data) => {
    expect(parseRerunInput(data)).toEqual({ url: "https://example.com/", strategy: "mobile" });
  });
});
