import { describe, expect, it } from "vitest";
import { ERROR_COPY, getErrorCopy } from "./error-copy";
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

  it("never leaks upstream internals", () => {
    const all = JSON.stringify(ERROR_COPY);
    for (const banned of ["PSI", "API key", "Lighthouse returned"]) {
      expect(all).not.toContain(banned);
    }
  });
});
