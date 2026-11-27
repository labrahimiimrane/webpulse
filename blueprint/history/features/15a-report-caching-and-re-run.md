# Feature: Report Caching and Re-run

**From build-plan:** feature 15a
**Build attempt:** 1
**Branch:** feature/report-caching-and-re-run
**Status:** verified

## Goal

Stop every report visit from spending a fresh, minute-long Google call.
- Successful PageSpeed results are cached on the server for **10 minutes**,
  keyed by normalized URL plus device, using `'use cache: remote'`.
- Revisits within that window render immediately: the device switch, Back,
  refresh, and Try again after a success. Errors are never cached.
- The report header shows how long ago the analysis ran, and offers a **Re-run**
  button that invalidates that one URL and device entry and analyzes fresh.

This is sub-feature 15a of feature 15. 15b adds the header URL box and the
recent-analyses list.

## In scope

- **Cached analysis** in `lib/pagespeed/cached.ts` (server-only):
  `getPageSpeedReport(url, strategy): Promise<PageSpeedResult>`.
  - It wraps a `'use cache: remote'` function. That function calls
    `cacheLife({ revalidate: 600, expire: 600 })` and
    `cacheTag(reportCacheTag(url, strategy))`, runs `runPageSpeed`, and
    **throws** a `PageSpeedFailure` (carrying the classified error) when the
    result isn't ok, so failures aren't stored.
  - The outer function catches only `PageSpeedFailure` and returns
    `{ ok: false, error }`. Anything else rethrows to `app/report/error.tsx`.
  - `app/report/page.tsx` calls `getPageSpeedReport` instead of `runPageSpeed`.
- **Cache tag:** `reportCacheTag(url, strategy)` in `lib/pagespeed/cache-tag.ts`
  returns `report:<strategy>:<sha256-hex of url>`. It is deterministic and well
  under Next's 256-character tag limit for any URL.
- **Relative age:** `formatAnalysisAge(fetchTimeIso, nowMs)` in
  `lib/report/format.ts` returns "just now", "1 minute ago", "N minutes ago",
  "1 hour ago" or "N hours ago", or `null` when the input is invalid or in the
  future.
  - The header shows "Analyzed <age>" next to the existing UTC date. `now` is
    read at request time, after `searchParams` has been awaited.
- **Re-run:**
  - `app/report/actions.ts` (`'use server'`) exports `rerunAnalysis(formData)`.
    - It treats `formData` as **untrusted**: `parseRerunInput` runs
      `parseWebsiteUrl` and `parseStrategy`, and an invalid input returns
      without doing anything.
    - On valid input it calls `updateTag(reportCacheTag(url, strategy))`.
      Next re-renders the current route, so the page fetches fresh.
  - `components/report/RerunButton.tsx` (`'use client'`):
    - a `<form action={rerunAnalysis}>` with hidden `url` and `strategy` inputs
      and a submit button "Re-run analysis"
    - while submitting (`useFormStatus`), the button is disabled with a spinner
      and reads "Re-running…", and a polite live region announces "Running a
      fresh analysis…"
    - it sits in the report header next to the date and age
- Unit tests for `reportCacheTag`, `formatAnalysisAge` and `parseRerunInput`.

## Out of scope

- The header URL box for analyzing another site, and the recent-analyses list
  (sub-feature 15b).
- Caching errors, or serving stale results past 10 minutes.
- Rate limiting, per-visitor quotas, or authentication on Re-run. Anyone can
  already request any URL; Re-run adds no new kind of PSI spend. Record this in
  the handoff.
- Configuring a custom `cacheHandlers`. The platform's remote handler is used
  on Vercel, and the default handler elsewhere (verify in step 2).
- Changing the PSI client, its timeout, or error classification.

## Build loop

- `workflow.stepReview` is `feature`: implement all steps, then review once at
  the end.
- `workflow.checkpointCommits` is `disabled`: no per-step commits. `/complete`
  makes the single feature commit.
- **Sensitive work:**
  - a new public mutation endpoint (a Server Action) taking untrusted form input
  - a cache shared across visitors
  - changed external-call behavior

  So `qualityGates.regular.independentReview: when-sensitive` selects an
  independent review. After Verify, `/implement` shows the checkpoint
  candidate and asks for explicit commit approval before the review runs.

## Build steps

- [x] **1. Pure helpers, with tests**
  - Add `lib/pagespeed/cache-tag.ts` (`reportCacheTag`, using `node:crypto`
    SHA-256), `formatAnalysisAge` in `lib/report/format.ts`, and
    `parseRerunInput(formData: FormData)` in `lib/report/rerun-input.ts`.
  - Tests:
    - `reportCacheTag`: same input gives the same tag; a different URL or
      strategy gives a different tag; a URL of 5,000 characters gives a tag
      under 256 characters that matches `/^report:(mobile|desktop):[0-9a-f]{64}$/`
    - `formatAnalysisAge`: 0 s and 59 s → "just now"; 60 s → "1 minute ago";
      9 min → "9 minutes ago"; 60 min → "1 hour ago"; 3 h → "3 hours ago";
      a future time, an invalid string or an empty string → `null`
    - `parseRerunInput`: valid input gives the normalized URL plus strategy;
      a missing, invalid or non-public URL gives `null`; an unknown strategy
      falls back to `mobile`; `File` values give `null`
  - **Done when:** `npm test` passes with the new tests, and lint passes.

- [x] **2. Remote-cached analysis wired into `/report`**
  - Add `lib/pagespeed/cached.ts` per In scope, and switch `app/report/page.tsx`
    to `getPageSpeedReport`.
  - Check `node_modules/next/dist/docs/01-app/03-api-reference/01-directives/use-cache-remote.md`,
    `cacheLife.md` and `cacheTag.md` for:
    - the exact `cacheLife` object
    - placement rules: the cached function takes only serializable arguments
      and reads no runtime APIs
    - what happens locally with no `cacheHandlers` configured
  - Record those findings in the handoff.
  - **Done when:**
    - lint, tests and build pass, and `/report` still builds as partial
      prerender (◐)
    - with the dev server and live PSI calls (ask first):
      - loading `/report?url=example.com&strategy=mobile` twice within 10
        minutes calls Google once (the server logs one PSI request, or the
        second load renders in under a second)
      - switching to Desktop and back to Mobile serves Mobile from the cache
      - a forced error (key removed) shows the `not_configured` card, and after
        restoring the key a reload analyzes successfully, so the error wasn't
        cached

- [x] **3. Analysis age and Re-run button in the report header**
  - Add `app/report/actions.ts` and `components/report/RerunButton.tsx`.
  - Extend `ReportHeader` with an `age` string and a slot for `RerunButton`.
  - **Done when:**
    - lint, tests and build pass
    - with the dev server and a live PSI call (ask first):
      - the header shows "Analyzed just now" after a fresh run and "Analyzed N
        minutes ago" on a cached revisit
      - clicking **Re-run analysis** disables the button with "Re-running…"
        and a spinner, and a screen reader hears "Running a fresh analysis…"
      - afterwards the report re-renders with a new date and "Analyzed just
        now"
      - submitting a crafted form with `url=localhost` or `strategy=tablet`
        does nothing harmful (no `updateTag` for an invalid URL, and the
        strategy falls back to mobile)

- [x] **4. Repair F-08: carry classified failures across the cache boundary**
  - React Flight rebuilds a value thrown inside `'use cache'` as a plain
    `Error`, keeping only its `digest`. So `instanceof PageSpeedFailure` never
    matched, and every known failure reached `app/report/error.tsx`.
  - Add `lib/pagespeed/failure-digest.ts` (pure):
    - `encodeFailureDigest(error)` returns `PAGESPEED_FAILURE:<kind>` or
      `PAGESPEED_FAILURE:<kind>:<status>`
    - `decodeFailureDigest(value: unknown)` returns `PageSpeedError | null`. It
      accepts only known kinds (checked with `Object.hasOwn(ERROR_COPY, kind)`)
      and an optional integer status in 100-599
  - `lib/pagespeed/cached.ts` throws an `Error` whose `digest` is the encoded
    failure. Outside the scope it decodes `error.digest`, returns
    `{ ok: false, error }` for a valid digest, and rethrows everything else.
    `PageSpeedFailure` is removed.
  - Tests:
    - a round trip for every kind, with and without a status
    - hostile and malformed digests return `null`: non-strings, the wrong
      prefix, an unknown kind, `__proto__`, extra segments, a non-integer or
      out-of-range status, an empty string
  - Mark F-08 `fixed` in `blueprint/context/findings.md`.
  - **Done when:** `npm test`, lint and build pass, and F-08 reads `fixed`.
    The dev-server check that a removed key shows the `not_configured` card
    (step 2) is the live confirmation, which needs the user's dev server.
    Record it as unverified until then.

## Files / areas

- New:
  - `lib/pagespeed/cached.ts`
  - `lib/pagespeed/cache-tag.ts`, `lib/pagespeed/cache-tag.test.ts`
  - `lib/report/rerun-input.ts`, `lib/report/rerun-input.test.ts`
  - `app/report/actions.ts`
  - `components/report/RerunButton.tsx`
- Edited:
  - `lib/report/format.ts`, `lib/report/format.test.ts` (`formatAnalysisAge`)
  - `app/report/page.tsx` (use `getPageSpeedReport`, compute the age)
  - `components/report/ReportHeader.tsx` (age plus Re-run slot)
- Reused: `runPageSpeed`, `PageSpeedResult`, `parseWebsiteUrl`,
  `parseStrategy`, and Next's `cacheLife`, `cacheTag` and `updateTag`

## Data / contracts

```ts
// lib/pagespeed/cache-tag.ts
function reportCacheTag(url: string, strategy: Strategy): string; // "report:<strategy>:<sha256hex(url)>"

// lib/pagespeed/cached.ts (server-only)
function getPageSpeedReport(url: string, strategy: Strategy): Promise<PageSpeedResult>;

// lib/report/format.ts
function formatAnalysisAge(fetchTimeIso: string, nowMs: number): string | null;

// lib/report/rerun-input.ts
function parseRerunInput(formData: FormData): { url: string; strategy: Strategy } | null;

// app/report/actions.ts ('use server')
async function rerunAnalysis(formData: FormData): Promise<void>;
```

- **Cache key:** the cached function's arguments, the normalized `url` and the
  `strategy`. Tag: `reportCacheTag(url, strategy)`. Lifetime: revalidate and
  expire at **600 s**.
- **Cached value:** only `{ ok: true, data }` (plain JSON, serializable).
  Failures are thrown inside the cache scope and never stored.
- **Age rule:** `floor((now - fetchTime) / 60s)` minutes.
  - Under 1 minute: "just now".
  - Under 60 minutes: minutes ("1 minute" is singular).
  - Otherwise: `floor` hours ("1 hour" is singular).

## Testing

- Vitest (`npm test`): `cache-tag.test.ts`, `rerun-input.test.ts` and the new
  `formatAnalysisAge` cases. The existing 289 tests stay green.
- The `'use cache: remote'` wrapper and the Server Action are integration
  surfaces. Verify them with the build and dev-server checks (live PSI calls
  need approval), not unit tests.
- An independent review runs after Verify.

## Notes for the AI

- The cached function must take only serializable arguments (two strings) and
  must not read `searchParams`, `cookies()` or `headers()`. The page reads and
  validates first, then calls in.
- Throw a dedicated `class PageSpeedFailure extends Error { constructor(readonly
  error: PageSpeedError) }` inside the cache scope, and catch only that class
  outside. If the docs or a dev check show that rejected results *are* cached,
  stop and report it rather than shipping a cache that stores errors.
- `updateTag` only works inside Server Actions (docs). Keep the action minimal:
  validate, then `updateTag`. Don't call PSI directly from the action; the
  re-render does that.
- Never log the URL with the API key or the response body. The existing
  client logging rules still apply.
- `reportCacheTag` hashes the URL, so arbitrary user URLs never become raw tag
  text and stay under the 256-character limit.
- Render the age as text. Don't add a ticking client timer for it.

<!-- blueprint:completion {"schemaVersion":2,"specBytes":11884,"specSha256":"1fb8b9ad26c9c31c7e0dbef7313862c85705354b839ac0e26b1ceac85940d218","branch":"refs/heads/feature/report-caching-and-re-run","head":"4eca2b9b0a0bfde0b44529ec4d2942b16f197cd8","baseRef":"refs/heads/main","baseCommit":"fdd939df79e6f3afbc80f81a360393db44129006","sourceTree":"6805fc14e83963073b18fee87f04a12d70e919c3","landing":"local-merge","absentOptional":[]} -->

## Findings

### 15a/F-08 [P1] closed - Known PSI failures lose their class across the `'use cache'` boundary and surface as the generic error page

**File:** lib/pagespeed/cached.ts:38
**Found:** 2026-11-26 by /audit independent (scope: current; lens: quality, tests)
**Why it matters:** `cachedAnalysis` throws `PageSpeedFailure` inside the `'use cache: remote'` scope, and `getPageSpeedReport` maps it back with `error instanceof PageSpeedFailure`. The wrapper does not hand the original exception to the caller. It renders the function through React Flight (`renderToReadableStream`), and every hit and miss path decodes the result with `createFromReadableStream` (`node_modules/next/dist/server/use-cache/use-cache-wrapper.js:2565`). The Flight client rebuilds a thrown value as a plain `Error`. In production that error carries only a digest and a generic message (`resolveErrorProd` in `react-server-dom-webpack-client.edge.production.js:1904`). In development it gets the message and stack (`resolveErrorDev`). Neither is a `PageSpeedFailure` instance, and neither has the `.error` field. So every classified failure (`not_configured`, `timeout`, `rate_limited`, `unreachable`, `upstream`, `invalid_response`) goes through the rethrow branch to `app/report/error.tsx` ("Something went wrong"). That breaks the spec contract ("The outer function catches only `PageSpeedFailure` and returns `{ ok: false, error }`"), step 2's "a forced error shows the `not_configured` card", and the error cards and retry behavior that already shipped. Errors are still not stored: the default handler's `set` drops errored streams. The failure mode is the lost classification. Unit tests do not cover this mapping, so the regression passes `npm test`, lint and build.
**Suggested fix:** Carry the classification in a channel Flight keeps. `createReactServerErrorHandler` respects a digest that is already set (`node_modules/next/dist/server/app-render/create-error-handler.js:81`), so you could set `digest` on the thrown error to a fixed-prefix encoding such as `PAGESPEED_FAILURE:<kind>:<status?>`. Outside, decode it with a type guard that checks `error.digest`, matches the prefix, and validates `kind` against the known `PageSpeedErrorKind` union. Rethrow everything else. Put the encode and decode in a small pure helper with unit tests: a round trip for each kind, with and without a status, plus a foreign digest, a malformed digest and a non-Error value. Then confirm with the dev server (key removed shows the `not_configured` card) before the next checkpoint. No current requirement is lost.
**Resolution:** fixed in feature 15a step 4: `lib/pagespeed/cached.ts` now throws an `Error` whose `digest` is `encodeFailureDigest(error)` (`PAGESPEED_FAILURE:<kind>[:<status>]`), and outside the cache scope `getPageSpeedReport` decodes `error.digest` with `decodeFailureDigest` (known kinds via `Object.hasOwn(ERROR_COPY, kind)`, integer status 100-599) and rethrows anything else; `PageSpeedFailure` removed. `lib/pagespeed/failure-digest.test.ts` covers round trips for every kind and 22 hostile/malformed digests. Live confirmation (removed key shows the `not_configured` card) still needs the dev server. Awaiting `/audit` to close.
Closed 2026-11-26 by /audit independent (Phase B, fresh subagent; scope: current; lenses: quality, security, performance, tests) after re-examining `lib/pagespeed/cached.ts`, `lib/pagespeed/failure-digest.ts` and Next 16.4.6 / React 19.3.0 source. The thrown `Error` keeps its own `digest`: the cache scope's Flight `onError` is `createReactServerErrorHandler` (`use-cache-wrapper.js:893`, used on every render path at :913, :937, :1063-1081 and :1113), which skips none of the well-known-digest checks for our prefix (`create-error-handler.js:48-61`), respects an existing `err.digest` (:81-99) and returns it (:120). The Flight server writes it into the error row in production (`react-server-dom-webpack-server.node.production.js:2006-2008`, `{digest}` only) and development (`...server.node.development.js:3181-3225`, digest plus message). The Flight client sets `error.digest = row.digest` in both (`...client.node.production.js:2052-2057`, `...client.node.development.js:4817-4822`), so `getPageSpeedReport` sees the encoded digest. `decodeFailureDigest` accepts only `Object.hasOwn(ERROR_COPY, kind)` kinds and a 3-digit status in 100-599, and every other error (including Next's own digests such as dynamic-usage, prerender-interrupted and cache-timeout errors) is rethrown to `app/report/error.tsx`. Errored results stay uncached: the errors collected by `handleError` make `collectResult` error the saved stream (`use-cache-wrapper.js:768-771`), and the default handler's `set` drops it in its `catch` (`lib/cache-handlers/default.js:124-135`). The repair introduces no new defect. The live dev-server confirmation (removed key shows the `not_configured` card) and the Vercel remote handler's errored-entry behavior remain unverified runtime signals, recorded in the review receipt's Remaining risk.

## Independent review

**Status:** passed
**Target commit:** 4eca2b9b0a0bfde0b44529ec4d2942b16f197cd8
**Base commit:** fdd939df79e6f3afbc80f81a360393db44129006
**Base ref:** main
**Spec hash:** 1fb8b9ad26c9c31c7e0dbef7313862c85705354b839ac0e26b1ceac85940d218
**Prepared by:** claude
**Builder model:** claude-opus-5-5
**Requested reviewer:** claude
**Requested model:** claude-opus-5-5
**Requested execution:** automatic
**Requested at:** 2026-11-26T23:55:24Z
**Workflow:** regular
**Check required:** no
**Reviewer adapter:** claude
**Reviewer model:** claude-opus-5-5
**Reviewer context:** fresh subagent
**Actual execution:** automatic
**Reviewed at:** 2026-11-27T00:00:11Z
**Scope:** current
**Lenses:** quality, security, performance, tests
**Verdict:** passed
**Check result:** not-required

### Handoff

Review the active spec and the complete `fdd939df79e6f3afbc80f81a360393db44129006..4eca2b9b0a0bfde0b44529ec4d2942b16f197cd8` delta in a fresh
session or isolated subagent without the builder conversation. Run all Audit lenses from scratch.
Run Check when required above. Do not edit product code, accept findings, or
reuse the existing findings as the review scope.

### Commands

- `git rev-parse HEAD` / `git merge-base main HEAD` / `shasum -a 256 blueprint/context/current-feature.md` / `git status --porcelain`: pass (HEAD, merge base and spec hash match the request. The only dirty path is `blueprint/context/review.md`.)
- `npm test`: pass (16 files, 350 tests)
- `npm run lint`: pass (exit 0, no output)
- `npm run build`: pass (exit 0; `/report` builds as ◐ partial prerender, `/` static, `/api/health` dynamic)
- `grep -rn "dangerouslySetInnerHTML" app components lib`: pass (no matches)
- Client-bundle leak scan of `.next/static`: pass (0 files contain the PAGESPEED_API_KEY value, the `PAGESPEED_API_KEY` name, `pagespeedonline`, `runPageSpeed`, `decodeFailureDigest`, `PAGESPEED_FAILURE`, `createHash`, `node:crypto` or `report:`. The key value also appears 0 times in `.next/server` and the build log. The value was counted and never printed.)
- `/check`: not required; not run
- Live PSI calls and dev-server checks: unavailable (no dev server and no network calls, by instruction)

### Evidence

- The complete delta `fdd939d..4eca2b9` was reviewed: 17 files, including both commits `6ace21b` and `4eca2b9`. `review.md` and `findings.md` were left out of the code scope.
- F-08 repair, traced in Next 16.4.6 and React 19.3.0 (`next/dist/compiled/react-server-dom-webpack`):
  - Every cache-fill path uses `createReactServerErrorHandler` as Flight `onError` (`use-cache-wrapper.js:893`, used at :913, :937, :1063-1081 and :1113).
  - That handler keeps an existing `err.digest` and returns it (`create-error-handler.js:81-120`). The well-known-digest checks at :48-61 do not match the `PAGESPEED_FAILURE` prefix.
  - The Flight server writes the digest into the error row in production (`server.node.production.js:2006-2008`) and in development (`server.node.development.js:3181-3225`).
  - The Flight client sets `error.digest = row.digest` in both modes (`client.node.production.js:2052-2057`, `client.node.development.js:4817-4822`).
  - Joined and shared invocations decode the same forked stream.
  - F-08 is closed.
- Errored results are not stored:
  - `collectResult` errors the saved stream whenever `handleError` collected an error (`use-cache-wrapper.js:768-771`).
  - The default handler's `set` drops it in its `catch` (`lib/cache-handlers/default.js:124-135`).
- `decodeFailureDigest` (`lib/pagespeed/failure-digest.ts:14-27`):
  - It accepts only strings with 2 or 3 segments, the exact prefix, an own-key kind from `ERROR_COPY`, and a status of `^\d{3}$` in 100-599.
  - `getPageSpeedReport` (`lib/pagespeed/cached.ts:34-44`) rethrows anything else to `app/report/error.tsx`, including Next's internal digests.
- Server Action `rerunAnalysis` (`app/report/actions.ts:12-16`):
  - It accepts only string `url` values that pass `parseWebsiteUrl`, which allows public http(s) hosts and rejects credentials, localhost, IP literals and dotless hosts.
  - `strategy` falls back to `mobile`.
  - It returns nothing, calls no PSI, and leaks nothing.
  - The tag is `report:<strategy>:<sha256 hex>` (`lib/pagespeed/cache-tag.ts:8-10`), so tag injection is impossible and the length is fixed at 80.
  - The form posts `parsed.url` (`app/report/page.tsx:73`), and re-parsing it is idempotent, so the Re-run tag matches the cache scope's tag.
  - The client bundle holds only a `createServerReference` stub.
- Unauthenticated Re-run and invalidation of any URL are explicitly out of scope in the spec. They add no new kind of PSI spend over requesting uncached URLs.
- Cache key:
  - The cached function takes only `(normalized url, strategy)` and reads no request APIs. `searchParams` is awaited and validated in the page first.
  - The cached value is the Google PSI response only, with no per-visitor data.
  - `cacheLife({ stale: 300, revalidate: 540, expire: 600 })` means nothing older than 600 s is served. From 540 to 600 s a visit is served stale while a background PSI call refreshes the entry (see F-10).
- The `AnalysisAge` client component renders `null` on the server, so there is no hydration mismatch. It computes the age once per `fetchTime` without a ticking timer. Its lint exception is limited to one line with a reason.
- Re-run accessibility:
  - The `role="status"`, `aria-live="polite"` region is mounted empty and gets "Running a fresh analysis…" while pending.
  - The spinner is `aria-hidden`, and global CSS honors `prefers-reduced-motion` (`app/globals.css:201`).
  - The button is disabled while pending, matching the existing `RetryButton` pattern.
- Tests: the cache tag, age (including boundaries, future and invalid input), Re-run input (including `File` values, a non-public host and an unknown strategy) and the digest codec (a round trip for every kind, with and without a status, plus 22 hostile digests including `__proto__`) are covered.

### Findings

- F-08 [P1] closed: the repair is verified against the Next and React source in both development and production.
- F-09 [P3] unverified: in development, the default `'use cache'` fill timeout (54 s) may cut off a PSI call that takes 54-60 s (`lib/pagespeed/cached.ts:19`).
- F-10 [P3] open: the verified spec does not record the cacheLife, client-side age or digest-transport deviations (`blueprint/context/current-feature.md:26`).
- F-11 [P3] open: the `getPageSpeedReport` mapping has no regression test (`lib/pagespeed/cached.ts:34`).
- F-05, F-06, F-07 [P3] open: from earlier features and outside this delta; their status is unchanged.

### Remaining risk

- Live PSI calls were not made. A real run with the success and failure cards rendering end to end is unverified.
- Not confirmed on the dev server: with the key removed, the page shows the `not_configured` card, and after the key is restored a reload analyzes fresh. This proves F-08 at runtime and shows that errors are not cached.
- Cache hits are not verified at runtime: a second load within 10 minutes making no PSI call, and the device switch and Back being served from cache.
- Re-run is not verified at runtime: the `updateTag` re-render returning a fresh report with "Analyzed just now".
- The Vercel remote cache handler's handling of errored entries was not inspected. Only Next's default handler was verified to drop them.
- Browser and screen-reader checks did not run. Unconfirmed: the live-region announcement, focus behavior when the focused button becomes disabled while pending, and the spinner.
- F-09: the dev fill timeout against the 60 s PSI timeout needs a slow PSI run to confirm.
- `/check` was not required and did not run.

## Try it now

Run or do:

`npm run dev`, open http://localhost:3000/report?url=https%3A%2F%2Fexample.com%2F&strategy=mobile and wait for the report. Reload the page, then click **Re-run analysis** in the header.

Expected:

The first load takes up to a minute and the header shows the UTC date followed by "· Analyzed just now". The reload, within 10 minutes, renders almost immediately with the same date, because no new Google call is made. Clicking **Re-run analysis** disables it as "Re-running…" with a spinner. Then the report re-renders with a new date and "Analyzed just now". If you temporarily remove the key from `.env.local`, the page shows "Analysis is temporarily unavailable" rather than the generic error page, and after you restore the key, a reload analyzes successfully.

This proves:

Successful reports are reused for 10 minutes instead of re-running Google, failures are shown with their own message and never cached, and Re-run fetches a fresh analysis on demand.
