import { describe, expect, it } from "vitest";
import { formatAnalysisDate } from "./format";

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
