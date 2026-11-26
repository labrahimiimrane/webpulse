# Findings

> **Generated file.** The findings ledger: review findings raised by `/audit`
> against the work in progress, each with a durable ID, severity (P0-P3), and
> status. `/implement` marks repaired findings `fixed`, a later `/audit` pass
> moves them to `closed`, and `/complete` refuses to land while any P0 or P1
> finding is `open` or `fixed`, then archives resolved findings with the work
> and resets this file.

### F-01 [P3] open - Default API key source (process.env) is not exercised by tests

**File:** lib/pagespeed/client.ts:70
**Found:** 2026-11-26 by /audit independent (scope: current; lens: tests)
**Why it matters:** Every test injects `apiKey`, so the production path that reads `process.env.PAGESPEED_API_KEY` (and the `"apiKey" in deps` switch that decides whether to fall back to it) never runs. A regression there, such as a wrong variable name or never falling back, would pass the suite and only surface as `not_configured` at runtime.
**Suggested fix:** Add one test that omits `apiKey` from deps and uses `vi.stubEnv("PAGESPEED_API_KEY", "env-key")` (restored with `vi.unstubAllEnvs()`), asserting the header carries the env value; optionally a second with the env var unset asserting `not_configured` and no fetch. No production code change.
**Resolution:**

### F-02 [P3] open - Timeout wiring is asserted only as "a signal exists"

**File:** lib/pagespeed/client.ts:79
**Found:** 2026-11-26 by /audit independent (scope: current; lens: tests)
**Why it matters:** The timeout tests simulate a rejected fetch with a hand-thrown `DOMException`, and the request test only checks that `init.signal` is an `AbortSignal`. Nothing proves `timeoutMs` (default 60 s, which `maxDuration = 90` is sized around) actually aborts the request, or that a slow body read is classified as `timeout`.
**Suggested fix:** Add a test passing `timeoutMs: 5` with a `fetchImpl` that waits on `init.signal` (rejecting with `init.signal.reason` on abort) and assert `{ kind: "timeout" }`. No production code change.
**Resolution:**
