import { describe, expect, it } from "vitest";
import { formatAnalysisAge, formatAnalysisDate } from "./format";

describe("formatAnalysisDate", () => {
  it("formats an ISO timestamp in UTC", () => {
    expect(formatAnalysisDate("2026-11-26T14:32:00.000Z")).toBe("Nov 26, 2026, 2:32 PM UTC");
  });

  it("converts offsets to UTC", () => {
    expect(formatAnalysisDate("2026-11-26T16:32:00+02:00")).toBe("Nov 26, 2026, 2:32 PM UTC");
  });

  it("handles midnight", () => {
    expect(formatAnalysisDate("2026-01-01T00:00:00Z")).toBe("Jan 1, 2026, 12:00 AM UTC");
  });

  it.each(["", "   ", "not a date", "2026-13-45T99:00:00Z"])("returns null for %j", (input) => {
    expect(formatAnalysisDate(input)).toBeNull();
  });
});

describe("formatAnalysisAge", () => {
  const at = "2026-11-26T14:00:00.000Z";
  const base = Date.parse(at);
  const after = (ms: number) => formatAnalysisAge(at, base + ms);

  it.each([
    [0, "just now"],
    [59_000, "just now"],
    [60_000, "1 minute ago"],
    [9 * 60_000, "9 minutes ago"],
    [59 * 60_000 + 59_000, "59 minutes ago"],
    [60 * 60_000, "1 hour ago"],
    [3 * 60 * 60_000 + 30 * 60_000, "3 hours ago"],
  ])("%i ms later -> %s", (ms, expected) => {
    expect(after(ms)).toBe(expected);
  });

  it("returns null for a future timestamp", () => {
    expect(after(-1)).toBeNull();
  });

  it.each(["", "   ", "not a date"])("returns null for %j", (iso) => {
    expect(formatAnalysisAge(iso, base)).toBeNull();
  });
});
