import "server-only";

import { parseWebsiteUrl, type Strategy } from "@/lib/website-url";
import { psiResponseSchema, type PsiResponse } from "./schema";

export type { Strategy };

export type PageSpeedErrorKind =
  | "invalid_url"
  | "not_configured"
  | "timeout"
  | "rate_limited"
  | "unreachable"
  | "upstream"
  | "invalid_response";

export type PageSpeedError = { kind: PageSpeedErrorKind; status?: number };

export type PageSpeedResult = { ok: true; data: PsiResponse } | { ok: false; error: PageSpeedError };

export type PageSpeedDeps = {
  fetchImpl?: typeof fetch;
  apiKey?: string;
  timeoutMs?: number;
};

export const PSI_ENDPOINT = "https://www.googleapis.com/pagespeedonline/v5/runPagespeed";
const CATEGORIES = ["PERFORMANCE", "ACCESSIBILITY", "BEST_PRACTICES", "SEO"] as const;
const DEFAULT_TIMEOUT_MS = 60_000;

export function buildPsiRequestUrl(url: string, strategy: Strategy): string {
  const params = new URLSearchParams({ url, strategy: strategy.toUpperCase() });
  for (const category of CATEGORIES) params.append("category", category);
  return `${PSI_ENDPOINT}?${params}`;
}

function fail(kind: PageSpeedErrorKind, status?: number): PageSpeedResult {
  // Only the classification is logged: never the key, request headers or response body.
  console.error("[pagespeed]", status === undefined ? { kind } : { kind, status });
  return { ok: false, error: status === undefined ? { kind } : { kind, status } };
}

function errorMessageOf(body: unknown): string {
  if (typeof body !== "object" || body === null) return "";
  const error = (body as { error?: unknown }).error;
  if (typeof error !== "object" || error === null) return "";
  // Stringify the whole error object so reasons nested in `details` are included.
  return JSON.stringify(error);
}

function classifyHttpError(status: number, body: unknown): PageSpeedResult {
  if (status === 429) return fail("rate_limited", status);
  const message = errorMessageOf(body);
  // A site that failed to load wins, even if its own status code appears in the message.
  if (message.includes("Lighthouse returned error")) return fail("unreachable", status);
  // PSI answers 403 only when the key or its project isn't allowed to use the API
  // (PERMISSION_DENIED: API disabled, key restrictions, org policy, billing). That's
  // configuration, not a transient Google error, so retrying never helps.
  if (status === 403) return fail("not_configured", status);
  if (status === 400 && /API_KEY_INVALID|API key/i.test(message)) return fail("not_configured", status);
  return fail("upstream", status);
}

/** Runs a PageSpeed Insights analysis. Server-only: the API key never leaves this module. */
export async function runPageSpeed(
  url: string,
  strategy: Strategy,
  deps: PageSpeedDeps = {},
): Promise<PageSpeedResult> {
  const parsed = parseWebsiteUrl(url);
  if (!parsed.ok) return fail("invalid_url");

  const apiKey = ("apiKey" in deps ? deps.apiKey : process.env.PAGESPEED_API_KEY)?.trim();
  if (!apiKey) return fail("not_configured");

  const fetchImpl = deps.fetchImpl ?? fetch;
  let response: Response;
  try {
    response = await fetchImpl(buildPsiRequestUrl(parsed.url, strategy), {
      headers: { "X-Goog-Api-Key": apiKey, Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(deps.timeoutMs ?? DEFAULT_TIMEOUT_MS),
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    return fail(name === "TimeoutError" || name === "AbortError" ? "timeout" : "upstream");
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    if (name === "TimeoutError" || name === "AbortError") return fail("timeout", response.status);
    return fail(response.ok ? "invalid_response" : "upstream", response.status);
  }

  if (!response.ok) return classifyHttpError(response.status, body);

  const result = psiResponseSchema.safeParse(body);
  if (!result.success) return fail("invalid_response", response.status);
  if (result.data.lighthouseResult.runtimeError) return fail("unreachable", response.status);

  return { ok: true, data: result.data };
}
