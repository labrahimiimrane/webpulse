import { beforeEach, describe, expect, it, vi } from "vitest";

// Under Vitest, 'use cache: remote' is an inert string and `server-only` is stubbed
// (vitest.config.mts), so getPageSpeedReport runs directly. Only the cache APIs and
// the PSI client are mocked; the digest codec is the real one.
vi.mock("next/cache", () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock("./client", () => ({ runPageSpeed: vi.fn() }));

import { cacheTag } from "next/cache";
import { reportCacheTag } from "./cache-tag";
import { getPageSpeedReport } from "./cached";
import { runPageSpeed, type PageSpeedErrorKind } from "./client";
import { ERROR_COPY } from "./error-copy";
import type { PsiResponse } from "./schema";

const run = vi.mocked(runPageSpeed);
const KINDS = Object.keys(ERROR_COPY) as PageSpeedErrorKind[];
const URL_ = "https://example.com/";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("getPageSpeedReport", () => {
  it("returns the analysis on success", async () => {
    const data = { lighthouseResult: {} } as unknown as PsiResponse;
    run.mockResolvedValue({ ok: true, data });

    const result = await getPageSpeedReport(URL_, "mobile");

    expect(result).toEqual({ ok: true, data });
    expect(result.ok && result.data).toBe(data);
  });

  it("tags the cache entry with the URL and device", async () => {
    run.mockResolvedValue({ ok: true, data: {} as PsiResponse });

    await getPageSpeedReport(URL_, "desktop");

    expect(cacheTag).toHaveBeenCalledWith(reportCacheTag(URL_, "desktop"));
  });

  it.each(KINDS)("maps a %s failure without a status to ok: false", async (kind) => {
    run.mockResolvedValue({ ok: false, error: { kind } });
    await expect(getPageSpeedReport(URL_, "mobile")).resolves.toEqual({ ok: false, error: { kind } });
  });

  it.each(KINDS)("maps a %s failure with a status to ok: false", async (kind) => {
    run.mockResolvedValue({ ok: false, error: { kind, status: 403 } });
    await expect(getPageSpeedReport(URL_, "mobile")).resolves.toEqual({
      ok: false,
      error: { kind, status: 403 },
    });
  });

  // Flight rebuilds thrown values as plain Errors that keep only `digest`.
  it("reads the failure from the digest of a plain Error", async () => {
    run.mockRejectedValue(Object.assign(new Error("x"), { digest: "PAGESPEED_FAILURE:timeout" }));
    await expect(getPageSpeedReport(URL_, "mobile")).resolves.toEqual({ ok: false, error: { kind: "timeout" } });
  });

  it.each(["NEXT_PRERENDER_INTERRUPTED", "DYNAMIC_SERVER_USAGE", "PAGESPEED_FAILURE:made_up"])(
    "rethrows an error with a foreign digest (%s)",
    async (digest) => {
      const error = Object.assign(new Error("next internal"), { digest });
      run.mockRejectedValue(error);
      await expect(getPageSpeedReport(URL_, "mobile")).rejects.toBe(error);
    },
  );

  it("rethrows a plain Error without a digest", async () => {
    const error = new Error("boom");
    run.mockRejectedValue(error);
    await expect(getPageSpeedReport(URL_, "mobile")).rejects.toBe(error);
  });

  it("rethrows a thrown string", async () => {
    run.mockRejectedValue("boom");
    await expect(getPageSpeedReport(URL_, "mobile")).rejects.toBe("boom");
  });
});
