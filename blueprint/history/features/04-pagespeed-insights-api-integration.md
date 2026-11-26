# Feature: PageSpeed Insights API Integration

**From build-plan:** feature 4
**Build attempt:** 1
**Branch:** feature/pagespeed-insights-api-integration
**Status:** verified

## Goal

Add a secure, server-only client for the Google PageSpeed Insights (PSI) v5 API.
It takes a validated URL and a strategy, keeps `PAGESPEED_API_KEY` on the server,
validates the response envelope, and returns a typed success or classified
error. The `/report` page calls it directly so the integration is reachable,
and `/api/health` lands for deployment.

## In scope

- `lib/pagespeed/client.ts` (server-only): `runPageSpeed(url, strategy)`
  - re-validates the URL
  - sends the key in a header, never in the URL
  - requests all four categories
  - times out after 60 s
  - classifies every failure into a fixed error kind (see Data / contracts)
- `lib/pagespeed/schema.ts`: a Zod schema and TypeScript types for the PSI
  response fields later features read. It is loose, so unknown fields pass
  through.
- `/report` wiring: for a valid `url`, call `runPageSpeed(url, "mobile")` inside
  the existing `<Suspense>` boundary.
  - Success: a minimal confirmation (final URL, Lighthouse version, fetch time).
  - Failure: a minimal error card showing the error kind.
  - Feature 5 replaces both with real loading and error UX.
- `GET /api/health` → `200 {"status":"ok"}`. It makes no PSI call and doesn't
  reveal configuration.
- Unit tests for request building, success parsing and every error kind, using
  an injected `fetch`.

## Out of scope

- Mobile/Desktop selection, user-facing error copy, retry, and duplicate-request
  prevention (feature 5). This feature hard-codes `mobile`.
- Extracting scores, metrics, Core Web Vitals and audits (features 6-8,
  10-13). The schema only validates the envelope those features read.
- A public analysis API route. The user chose direct server calls from the
  report page, so no endpoint can be used as a key proxy.
- Response caching or rate limiting on WebPulse's side. Every report request
  makes one PSI call.
- Vercel deployment configuration (feature 20), apart from `maxDuration` on
  `/report`.

## Build loop

- `workflow.stepReview` is `feature`: implement all steps, then review once at
  the end.
- `workflow.checkpointCommits` is `disabled`: no per-step commits. `/complete`
  makes the single feature commit.
- **Sensitive work:** this feature handles a secret and calls an external
  service, so `qualityGates.regular.independentReview: when-sensitive` selects
  an independent review, which includes the audit. After Verify passes,
  `/implement` must show the checkpoint candidate and ask for explicit commit
  approval before the review runs. Configuration never grants that approval.
- **Live call:** the step 3 live check spends one PSI request with the user's
  key. Ask before running it; otherwise hand the user the exact command.

## Build steps

- [x] **1. PSI response schema and server-only client, with unit tests**
  - `lib/pagespeed/schema.ts`: `psiResponseSchema` plus exported types, shaped
    as described under Data / contracts.
  - `lib/pagespeed/client.ts`:
    - starts with `import "server-only"`
    - exports `Strategy`, `PageSpeedErrorKind`, `PageSpeedResult` and
      `runPageSpeed(url, strategy, deps?)`
    - `deps = { fetchImpl?, apiKey?, timeoutMs? }` is the test seam; the
      defaults are global `fetch`, `process.env.PAGESPEED_API_KEY` and `60_000`
  - Vitest: add an alias from `server-only` to an empty stub file. Next.js
    handles `server-only` itself during builds; Vitest doesn't.
  - `lib/pagespeed/client.test.ts`, with a small hand-written fixture
    `lib/pagespeed/fixtures/psi-success.json` that matches the schema. It
    covers:
    - request URL, params and header (the key appears only in the header)
    - success parsing
    - every row of the error classification table
  - **Done when:** `npm test` passes with the new tests; lint passes; `grep -rn
    "PAGESPEED_API_KEY" app components` finds nothing (the key is read only in
    `lib/pagespeed/client.ts`).

- [x] **2. `/api/health` route**
  - `app/api/health/route.ts`: `GET` returns `Response.json({ status: "ok" })`.
  - Check `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/route.md`
    for how GET handlers behave under `cacheComponents`. Prefer a per-request
    response, so the check proves the server is up rather than serving a
    build-time file.
  - **Done when:** build passes, the build output lists `/api/health`, and
    `curl -i localhost:3000/api/health` against the dev server returns `200` with
    `{"status":"ok"}`.

- [x] **3. Wire `/report` to the client**
  - In `app/report/page.tsx`, after `parseWebsiteUrl` succeeds, `await
    runPageSpeed(parsed.url, "mobile")` inside the existing Suspense child.
  - Success card: "Analysis received", final URL as text, Lighthouse version,
    fetch time, and the existing "Analyze another website" link.
  - Error card (`role="alert"`): "We couldn't analyze this website right now",
    the error kind in small mono text, and the same link. Never render the PSI
    message body.
  - Suspense fallback: the existing skeleton card plus the text "Analyzing… this
    can take up to a minute."
  - Add `export const maxDuration = 90` to the page, so the 60 s PSI timeout
    fits inside the platform limit. Confirm it builds with `cacheComponents`.
  - **Done when:**
    - lint, tests and build pass, and `/report` still builds as partial
      prerender (◐)
    - **Live check (needs user approval):** with the dev server and a real key,
      `/report?url=https%3A%2F%2Fexample.com%2F` shows "Analysis received" with
      a Lighthouse version
    - with the key removed from `.env.local`, the same page shows the error
      card with `not_configured`
    - the browser's network tab shows no request to `googleapis.com`, and the
      page source never contains the key

## Files / areas

- New:
  - `lib/pagespeed/client.ts`, `lib/pagespeed/schema.ts`,
    `lib/pagespeed/client.test.ts`, `lib/pagespeed/fixtures/psi-success.json`
  - `app/api/health/route.ts`
  - an empty stub for `server-only`, used only by Vitest (for example
    `lib/test/server-only-stub.ts`)
- Edited: `app/report/page.tsx`, `vitest.config.mts` (alias)
- Untouched: `.env.local` (already defines `PAGESPEED_API_KEY` and is
  git-ignored through `.env*`). Never print, log or commit its value.

## Data / contracts

### Request

- `GET https://www.googleapis.com/pagespeedonline/v5/runPagespeed`
- Query parameters:
  - `url=<normalized url>`
  - `strategy=MOBILE|DESKTOP`
  - `category=PERFORMANCE&category=ACCESSIBILITY&category=BEST_PRACTICES&category=SEO`
- Header: `X-Goog-Api-Key: <key>`. The key never goes in the query string.
- `cache: "no-store"` and `signal: AbortSignal.timeout(timeoutMs)`.

### `runPageSpeed(url: string, strategy: Strategy, deps?)`

`Strategy = "mobile" | "desktop"`. The return type is
`PageSpeedResult = { ok: true; data: PsiResponse } | { ok: false; error: { kind: PageSpeedErrorKind; status?: number } }`.

Classification, checked in this order:

| Condition | `kind` | Fetch made? |
|---|---|---|
| `parseWebsiteUrl(url)` fails | `invalid_url` | no |
| key missing or blank | `not_configured` | no |
| fetch rejects with `TimeoutError`/`AbortError` | `timeout` | yes |
| fetch rejects otherwise (network) | `upstream` | yes |
| HTTP 429 | `rate_limited` | yes |
| HTTP 400/403 and the error body mentions the API key (`API_KEY_INVALID`, "API key") | `not_configured` | yes |
| HTTP 4xx/5xx and the error message contains "Lighthouse returned error" | `unreachable` | yes |
| any other non-2xx | `upstream` (with `status`) | yes |
| 2xx but the body isn't JSON or fails `psiResponseSchema` | `invalid_response` | yes |
| 2xx with `lighthouseResult.runtimeError` | `unreachable` | yes |
| 2xx, valid | `ok: true` | yes |

Rules:
- Unexpected exceptions inside the client are never swallowed as `ok: true`.
  Anything not matched above becomes `upstream`.
- Logging: at most one `console.error` with `kind` and `status`. Never log the
  request URL with headers, the key, or the full response body.

### `psiResponseSchema` (Zod 4, loose objects)

- `id: string`, `analysisUTCTimestamp: string`
- `loadingExperience?: loose object` (field data; feature 8 tightens it)
- `lighthouseResult`:
  - `requestedUrl: string`
  - `finalUrl?: string`, `finalDisplayedUrl?: string`, `mainDocumentUrl?: string`
    (Lighthouse versions differ; the success card uses
    `finalDisplayedUrl ?? finalUrl ?? requestedUrl`)
  - `lighthouseVersion: string`, `fetchTime: string`
  - `runtimeError?: { code: string; message?: string }`
  - `categories: Record<string, { id: string; title: string; score: number | null }>`
  - `audits: Record<string, { id: string; title: string; description?: string; score?: number | null; scoreDisplayMode?: string; displayValue?: string; numericValue?: number; details?: unknown }>`
- Scores stay `null` when PSI sends `null`; never coerce them to `0`.

### `GET /api/health`

`200`, `Content-Type: application/json`, body `{"status":"ok"}`.

## Testing

- Vitest, through `npm test`. `client.test.ts` uses an injected `fetchImpl`, so
  no network or real key is involved. It asserts:
  - the exact request (URL, `strategy` mapping, four `category` params, key in
    the header and absent from the URL)
  - every classification row
  - success returns the parsed fixture
  - a `null` category score survives as `null`
- Route and page behavior: build output plus the step 2 and step 3 dev-server
  checks. The live PSI call is manual and needs approval. No browser harness.

## Notes for the AI

- Next.js 16 with `cacheComponents`. The PSI fetch happens inside a Suspense
  child that already reads `searchParams`, so it runs per request. Don't add
  `"use cache"`.
- Never import `lib/pagespeed/client.ts` from a `'use client'` file. The
  `server-only` import turns that mistake into a build error.
- PSI strategy values are uppercase enums. The client maps `mobile` → `MOBILE`.
- If a PSI field in the schema turns out wrong for the current Lighthouse
  version (seen in the live check), make that field optional rather than
  guessing. Record the change in the final handoff.
- Render the final URL as React text only. It comes from a third party.
- Keep the error kinds exactly as listed. Feature 5 maps them to user-facing
  copy, and feature 9 relies on `ok: true` data matching the schema.

<!-- blueprint:completion {"schemaVersion":2,"specBytes":10492,"specSha256":"14703df10fe8485b1a8ab31ae4c56f8914836b5cef7a9cbefd134e94341111e3","branch":"refs/heads/feature/pagespeed-insights-api-integration","head":"67db074467ccc937daa1c3b3f8c93d086a99cc7e","baseRef":"refs/heads/main","baseCommit":"2d7a78dd4b411156b02fee966634e51ca64e0c26","sourceTree":"bcd30e2999f17df620200201f9e3940176212713","landing":"local-merge","absentOptional":[]} -->

## Independent review

**Status:** passed
**Target commit:** 67db074467ccc937daa1c3b3f8c93d086a99cc7e
**Base commit:** 2d7a78dd4b411156b02fee966634e51ca64e0c26
**Base ref:** main
**Spec hash:** 14703df10fe8485b1a8ab31ae4c56f8914836b5cef7a9cbefd134e94341111e3
**Prepared by:** claude
**Builder model:** claude-opus-5-5
**Requested reviewer:** claude
**Requested model:** claude-opus-5-5
**Requested execution:** automatic
**Requested at:** 2026-11-26T15:32:00Z
**Workflow:** regular
**Check required:** no
**Reviewer adapter:** claude
**Reviewer model:** claude-opus-5-5
**Reviewer context:** fresh subagent
**Actual execution:** automatic
**Reviewed at:** 2026-11-26T15:34:02Z
**Scope:** current
**Lenses:** quality, security, performance, tests
**Verdict:** passed
**Check result:** not-required

### Handoff

Review the active spec and the complete `2d7a78dd4b411156b02fee966634e51ca64e0c26..67db074467ccc937daa1c3b3f8c93d086a99cc7e` delta in a fresh
session or isolated subagent without the builder conversation. Run all Audit lenses from scratch.
Run Check when required above. Do not edit product code, accept findings, or
reuse the existing findings as the review scope.

### Commands

- `git rev-parse HEAD` / `git merge-base main HEAD` / `shasum -a 256 blueprint/context/current-feature.md` / `git status --porcelain --untracked-files=all`: pass (match Target, Base, Spec hash; only review.md dirty)
- `npm test`: pass (3 files, 43 tests)
- `npm run lint`: pass
- `npm run build`: pass (`/api/health` listed as dynamic, `/report` as partial prerender)
- `grep -rn PAGESPEED_API_KEY app components lib`: pass (only `lib/pagespeed/client.ts:70`)
- Build-output secret scan (value read into a shell variable, counts only, never printed): pass (0 files in `.next/static` or `.next/server` contain the key value; 0 static chunks contain the variable name or the PSI endpoint)
- Live PSI call, dev-server `curl /api/health`, browser network/page-source check: unavailable (not run by instruction)

### Evidence

- Full `2d7a78d..67db074` delta reviewed: `lib/pagespeed/{client,schema,client.test}.ts`, fixture, `app/report/page.tsx`, `app/api/health/route.ts`, `lib/test/server-only-stub.ts`, `vitest.config.mts`, spec.
- Secret boundary: `client.ts` starts with `import "server-only"`; key sent only as `X-Goog-Api-Key` header; request URL built from `url`, `strategy`, `category` only; logs contain only `{ kind, status }`; no `'use client'` file imports the client; `.env*` is git-ignored and no env file is tracked.
- Untrusted input: `url` param re-validated by `parseWebsiteUrl` (http/https, no credentials, public hostname) in both page and client; PSI fields (`finalUrl`, `lighthouseVersion`, `fetchTime`) rendered as React text; PSI error message body never rendered.
- Classification table matches spec order row for row (invalid_url, not_configured, timeout, upstream network, 429, 400/403 key, Lighthouse error, other non-2xx, invalid_response, runtimeError, ok); extra body-read timeout handling is consistent with the rules.
- Timeouts: `AbortSignal.timeout(60_000)` covers fetch and body read; `maxDuration = 90` on `/report`; `cache: "no-store"`; build accepted it under `cacheComponents`.
- Tests cover every classification row, exact request shape, key absent from URL and logs, success parse and null score preservation.

### Findings

- F-01 [P3] open - env key fallback untested (`lib/pagespeed/client.ts:70`)
- F-02 [P3] open - timeout wiring untested beyond signal presence (`lib/pagespeed/client.ts:79`)

### Remaining risk

- Live PSI call not run: schema fit against the current Lighthouse version and real error-body wording (API key / "Lighthouse returned error" matching) are unverified.
- Dev-server checks not run: `curl /api/health` response, `/report` success and `not_configured` cards, browser network tab and page-source key check.
- `/report` is public and every valid request spends one PSI call with the project key; no caching or rate limiting by design (out of scope, feature 5/20 follow-up).
- Run-state dashboard helper not invoked (reviewer limited to writing findings.md and review.md).

## Try it now

Run or do:

`npm run dev`, then in another terminal run `curl -i localhost:3000/api/health`. Then open http://localhost:3000/report?url=https%3A%2F%2Fexample.com%2F and wait up to a minute.

Expected:

`curl` prints `HTTP/1.1 200` and `{"status":"ok"}`. The report page first shows "Analyzing… this can take up to a minute." It then switches to "Analysis received" with `https://example.com/`, a Lighthouse version and a fetch time. If the key is rejected, it shows "We couldn't analyze this website right now" with `error: not_configured`.

This proves:

The health check is live, and `/report` makes a real server-side PageSpeed call with your key and shows either a validated result or a classified error.
