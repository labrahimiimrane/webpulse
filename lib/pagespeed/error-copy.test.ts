import { describe, expect, it } from "vitest";
import { ERROR_COPY, getErrorCopy, monitorFailureReason, UNKNOWN_FAILURE_REASON } from "./error-copy";
import type { PageSpeedErrorKind } from "./client";

const EXPECTED_RETRY: Record<PageSpeedErrorKind, boolean> = {
  invalid_url: false,
  not_configured: false,
  timeout: true,
  rate_limited: true,
  unreachable: true,
  upstream: true,
  invalid_response: true,
};

describe("getErrorCopy", () => {
  it("has copy for exactly the known error kinds", () => {
    expect(Object.keys(ERROR_COPY).sort()).toEqual(Object.keys(EXPECTED_RETRY).sort());
  });

  it.each(Object.entries(EXPECTED_RETRY) as [PageSpeedErrorKind, boolean][])(
    "%s has a title, body and retryable=%s",
    (kind, retryable) => {
      const copy = getErrorCopy(kind);
      expect(copy.title.length).toBeGreaterThan(0);
      expect(copy.body.length).toBeGreaterThan(0);
      expect(copy.retryable).toBe(retryable);
    },
  );

  it("uses the link-specific wording for invalid_url (F-03)", () => {
    expect(getErrorCopy("invalid_url")).toEqual({
      title: "This report link doesn't contain a valid website address",
      body: "Go back to the homepage and enter the website you want to analyze.",
      retryable: false,
    });
  });

  it("never leaks upstream internals", () => {
    const all = JSON.stringify(ERROR_COPY);
    for (const banned of ["PSI", "API key", "Lighthouse returned"]) {
      expect(all).not.toContain(banned);
    }
  });

  describe("hints", () => {
    const kinds = Object.keys(ERROR_COPY) as PageSpeedErrorKind[];

    it.each(kinds)("%s has at most 3 short, plain-text hints", (kind) => {
      const hints = getErrorCopy(kind).hints ?? [];
      expect(hints.length).toBeLessThanOrEqual(3);
      for (const hint of hints) {
        expect(hint.trim()).toBe(hint);
        expect(hint.length).toBeGreaterThan(0);
        expect(hint).toMatch(/^[A-Z].*\.$/);
        expect(hint.match(/[.!?](\s|$)/g)).toHaveLength(1);
        expect(hint).not.toMatch(/:\/\/|www\./);
      }
    });

    it.each(["not_configured", "invalid_url"] as const)("%s has no hints", (kind) => {
      expect(getErrorCopy(kind).hints).toBeUndefined();
    });

    it("suggests the other device for a timeout", () => {
      expect(getErrorCopy("timeout").hints?.some((hint) => /other device/i.test(hint))).toBe(true);
    });

    it("gives every retryable kind at least one hint", () => {
      for (const kind of kinds) {
        if (getErrorCopy(kind).retryable) expect(getErrorCopy(kind).hints?.length).toBeGreaterThan(0);
      }
    });
  });
});

describe("monitorFailureReason", () => {
  it("gives every known PageSpeed error kind its own title", () => {
    for (const [kind, copy] of Object.entries(ERROR_COPY)) {
      expect(monitorFailureReason(kind)).toBe(copy.title);
      expect(monitorFailureReason(kind)).not.toBe(UNKNOWN_FAILURE_REASON);
    }
  });

  it("falls back to the generic reason for unknown, missing or inherited values", () => {
    for (const kind of ["quota", "", null, undefined, "constructor", "__proto__", "toString"]) {
      expect(monitorFailureReason(kind)).toBe(UNKNOWN_FAILURE_REASON);
    }
  });
});
