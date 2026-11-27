import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fixture from "./fixtures/psi-success.json";
import { PSI_ENDPOINT, runPageSpeed, type PageSpeedErrorKind } from "./client";

const KEY = "test-key-123";
const URL_IN = "https://example.com/";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function mockFetch(impl: () => Promise<Response>) {
  return vi.fn<typeof fetch>(impl);
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("runPageSpeed - request", () => {
  it("sends url, uppercase strategy and all four categories, with the key only in a header", async () => {
    const fetchImpl = mockFetch(async () => jsonResponse(fixture));
    await runPageSpeed(URL_IN, "desktop", { fetchImpl, apiKey: KEY });

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [input, init] = fetchImpl.mock.calls[0];
    const requested = new URL(String(input));

    expect(`${requested.origin}${requested.pathname}`).toBe(PSI_ENDPOINT);
    expect(requested.searchParams.get("url")).toBe(URL_IN);
    expect(requested.searchParams.get("strategy")).toBe("DESKTOP");
    expect(requested.searchParams.getAll("category")).toEqual([
      "PERFORMANCE",
      "ACCESSIBILITY",
      "BEST_PRACTICES",
      "SEO",
    ]);
    expect(requested.searchParams.has("key")).toBe(false);
    expect(String(input)).not.toContain(KEY);

    expect(new Headers(init?.headers).get("X-Goog-Api-Key")).toBe(KEY);
    expect(init?.cache).toBe("no-store");
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it("maps mobile to MOBILE", async () => {
    const fetchImpl = mockFetch(async () => jsonResponse(fixture));
    await runPageSpeed(URL_IN, "mobile", { fetchImpl, apiKey: KEY });
    expect(new URL(String(fetchImpl.mock.calls[0][0])).searchParams.get("strategy")).toBe("MOBILE");
  });

  it("never logs the key", async () => {
    const fetchImpl = mockFetch(async () => jsonResponse({ error: { message: "boom" } }, 500));
    await runPageSpeed(URL_IN, "mobile", { fetchImpl, apiKey: KEY });
    const logged = JSON.stringify(vi.mocked(console.error).mock.calls);
    expect(logged).not.toContain(KEY);
  });
});

describe("runPageSpeed - success", () => {
  it("returns the parsed response", async () => {
    const fetchImpl = mockFetch(async () => jsonResponse(fixture));
    const result = await runPageSpeed(URL_IN, "mobile", { fetchImpl, apiKey: KEY });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.lighthouseResult.lighthouseVersion).toBe("13.0.0");
    expect(result.data.lighthouseResult.categories.performance.score).toBe(0.47);
  });

  it("keeps a null category score as null", async () => {
    const fetchImpl = mockFetch(async () => jsonResponse(fixture));
    const result = await runPageSpeed(URL_IN, "mobile", { fetchImpl, apiKey: KEY });
    expect(result.ok && result.data.lighthouseResult.categories.seo.score).toBeNull();
  });
});

describe("runPageSpeed - error classification", () => {
  async function kindFor(
    fetchImpl: typeof fetch,
    opts: { url?: string; apiKey?: string } = {},
  ): Promise<{ kind: PageSpeedErrorKind; status?: number } | null> {
    const result = await runPageSpeed(opts.url ?? URL_IN, "mobile", {
      fetchImpl,
      apiKey: "apiKey" in opts ? opts.apiKey : KEY,
    });
    return result.ok ? null : result.error;
  }

  it("invalid_url without fetching", async () => {
    const fetchImpl = mockFetch(async () => jsonResponse(fixture));
    expect(await kindFor(fetchImpl, { url: "localhost:3000" })).toEqual({ kind: "invalid_url" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it.each([undefined, "", "   "])("not_configured without fetching when key is %j", async (apiKey) => {
    const fetchImpl = mockFetch(async () => jsonResponse(fixture));
    expect(await kindFor(fetchImpl, { apiKey })).toEqual({ kind: "not_configured" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it.each(["TimeoutError", "AbortError"])("timeout when fetch rejects with %s", async (name) => {
    const fetchImpl = mockFetch(async () => {
      throw new DOMException("aborted", name);
    });
    expect(await kindFor(fetchImpl)).toEqual({ kind: "timeout" });
  });

  it("upstream when fetch rejects with a network error", async () => {
    const fetchImpl = mockFetch(async () => {
      throw new TypeError("fetch failed");
    });
    expect(await kindFor(fetchImpl)).toEqual({ kind: "upstream" });
  });

  it("rate_limited on 429", async () => {
    const fetchImpl = mockFetch(async () => jsonResponse({ error: { code: 429, message: "Quota exceeded" } }, 429));
    expect(await kindFor(fetchImpl)).toEqual({ kind: "rate_limited", status: 429 });
  });

  it.each([
    [400, { error: { code: 400, message: "API key not valid. Please pass a valid API key." } }],
    [403, { error: { code: 403, message: "Forbidden", details: [{ reason: "API_KEY_INVALID" }] } }],
  ])("not_configured on %i with an API key error", async (status, body) => {
    const fetchImpl = mockFetch(async () => jsonResponse(body, status));
    expect(await kindFor(fetchImpl)).toEqual({ kind: "not_configured", status });
  });

  it.each([400, 500])("unreachable on %i with a Lighthouse error", async (status) => {
    const body = {
      error: {
        code: status,
        message: "Lighthouse returned error: FAILED_DOCUMENT_REQUEST. Lighthouse was unable to reliably load the page.",
      },
    };
    const fetchImpl = mockFetch(async () => jsonResponse(body, status));
    expect(await kindFor(fetchImpl)).toEqual({ kind: "unreachable", status });
  });

  it.each([
    ["a bare permission error", { error: { code: 403, message: "The caller does not have permission" } }],
    [
      "Google's PERMISSION_DENIED / ACCESS_DENIED body",
      {
        error: {
          code: 403,
          message: "Permission denied on the service.",
          errors: [{ message: "Permission denied on the service.", domain: "global", reason: "forbidden" }],
          status: "PERMISSION_DENIED",
          details: [
            {
              "@type": "type.googleapis.com/google.rpc.ErrorInfo",
              reason: "ACCESS_DENIED",
              domain: "googleapis.com",
              metadata: { service: "pagespeedonline.googleapis.com" },
            },
          ],
        },
      },
    ],
  ])("not_configured on 403 with %s", async (_label, body) => {
    const fetchImpl = mockFetch(async () => jsonResponse(body, 403));
    expect(await kindFor(fetchImpl)).toEqual({ kind: "not_configured", status: 403 });
  });

  it("unreachable on 403 when Lighthouse couldn't load the page", async () => {
    const body = {
      error: {
        code: 403,
        message: "Lighthouse returned error: ERRORED_DOCUMENT_REQUEST. Lighthouse was unable to reliably load the page. (Status code: 403)",
      },
    };
    const fetchImpl = mockFetch(async () => jsonResponse(body, 403));
    expect(await kindFor(fetchImpl)).toEqual({ kind: "unreachable", status: 403 });
  });

  it.each([
    [500, { error: { code: 500, message: "Internal error" } }],
    [400, { error: { code: 400, message: "Invalid value at 'category'" } }],
  ])("upstream with status on other non-2xx (%i)", async (status, body) => {
    const fetchImpl = mockFetch(async () => jsonResponse(body, status));
    expect(await kindFor(fetchImpl)).toEqual({ kind: "upstream", status });
  });

  it("upstream when a non-2xx body is not JSON", async () => {
    const fetchImpl = mockFetch(async () => new Response("<html>Bad gateway</html>", { status: 502 }));
    expect(await kindFor(fetchImpl)).toEqual({ kind: "upstream", status: 502 });
  });

  it("invalid_response when a 2xx body is not JSON", async () => {
    const fetchImpl = mockFetch(async () => new Response("not json", { status: 200 }));
    expect(await kindFor(fetchImpl)).toEqual({ kind: "invalid_response", status: 200 });
  });

  it("invalid_response when a 2xx body fails the schema", async () => {
    const fetchImpl = mockFetch(async () => jsonResponse({ id: "x" }));
    expect(await kindFor(fetchImpl)).toEqual({ kind: "invalid_response", status: 200 });
  });

  it("unreachable when a 2xx body has a Lighthouse runtimeError", async () => {
    const body = {
      ...fixture,
      lighthouseResult: { ...fixture.lighthouseResult, runtimeError: { code: "NO_FCP", message: "No FCP" } },
    };
    const fetchImpl = mockFetch(async () => jsonResponse(body));
    expect(await kindFor(fetchImpl)).toEqual({ kind: "unreachable", status: 200 });
  });
});

describe("runPageSpeed - default key source (F-01)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("reads PAGESPEED_API_KEY from the environment when no apiKey is injected", async () => {
    vi.stubEnv("PAGESPEED_API_KEY", "env-key");
    const fetchImpl = mockFetch(async () => jsonResponse(fixture));
    const result = await runPageSpeed(URL_IN, "mobile", { fetchImpl });

    expect(result.ok).toBe(true);
    expect(new Headers(fetchImpl.mock.calls[0][1]?.headers).get("X-Goog-Api-Key")).toBe("env-key");
  });

  it("returns not_configured without fetching when the env key is empty", async () => {
    vi.stubEnv("PAGESPEED_API_KEY", "");
    const fetchImpl = mockFetch(async () => jsonResponse(fixture));
    const result = await runPageSpeed(URL_IN, "mobile", { fetchImpl });

    expect(result).toEqual({ ok: false, error: { kind: "not_configured" } });
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe("runPageSpeed - timeout wiring (F-02)", () => {
  it("aborts a slow request after timeoutMs and classifies it as timeout", async () => {
    const fetchImpl = vi.fn<typeof fetch>(
      (_input, init) =>
        new Promise<Response>((_resolve, reject) => {
          const signal = init?.signal;
          signal?.addEventListener("abort", () => reject(signal.reason), { once: true });
        }),
    );
    const result = await runPageSpeed(URL_IN, "mobile", { fetchImpl, apiKey: KEY, timeoutMs: 5 });
    expect(result).toEqual({ ok: false, error: { kind: "timeout" } });
  });
});
