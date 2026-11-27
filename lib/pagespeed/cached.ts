import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import type { Strategy } from "@/lib/website-url";
import { reportCacheTag } from "./cache-tag";
import { runPageSpeed, type PageSpeedResult } from "./client";
import { decodeFailureDigest, encodeFailureDigest } from "./failure-digest";
import type { PsiResponse } from "./schema";

/**
 * Successful analyses only, shared across instances via the platform's remote cache.
 * Takes only serializable arguments and reads no request-time APIs.
 * Next requires expire > revalidate: nothing older than 10 minutes is served, and during
 * the last minute a visit gets the cached report while a fresh one runs in the background.
 *
 * Failures are thrown so they're never stored. React Flight rebuilds a thrown value as a
 * plain Error and keeps only its `digest`, so the classified failure travels in the digest.
 */
async function cachedAnalysis(url: string, strategy: Strategy): Promise<PsiResponse> {
  "use cache: remote";
  cacheLife({ stale: 300, revalidate: 540, expire: 600 });
  cacheTag(reportCacheTag(url, strategy));

  const result = await runPageSpeed(url, strategy);
  if (!result.ok) {
    throw Object.assign(new Error(`PageSpeed analysis failed: ${result.error.kind}`), {
      digest: encodeFailureDigest(result.error),
    });
  }
  return result.data;
}

/** Cached PageSpeed report. Known analysis failures come back as `{ ok: false }`; anything else throws. */
export async function getPageSpeedReport(url: string, strategy: Strategy): Promise<PageSpeedResult> {
  try {
    return { ok: true, data: await cachedAnalysis(url, strategy) };
  } catch (error) {
    const failure = decodeFailureDigest(
      typeof error === "object" && error !== null ? (error as { digest?: unknown }).digest : undefined,
    );
    if (failure) return { ok: false, error: failure };
    throw error;
  }
}
