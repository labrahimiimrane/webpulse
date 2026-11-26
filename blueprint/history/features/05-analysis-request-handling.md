# Feature: Analysis Request Handling

**From build-plan:** feature 5
**Build attempt:** 1
**Branch:** feature/analysis-request-handling
**Status:** verified

## Goal

Turn the feature 4 wiring into a real request flow:
- the user picks **Mobile** or **Desktop** before analyzing
- the choice travels in the report URL and is validated on the server
- `/report` shows an informative loading state while PSI runs
- every failure gets a clear message and a safe retry
- repeat submissions and retries can't fire while one is already running

## Design reference

- Device selector in the analyze card: [prototypes/landing.html](../../prototypes/landing.html)
  (segmented Mobile/Desktop control under the input row)
- Loading: [prototypes/loading.html](../../prototypes/loading.html) (progress
  card plus a disabled button). Don't copy the mockup's invented step list or
  "15-30 s" claim; see In scope.
- Errors: [prototypes/error.html](../../prototypes/error.html) (timeout card with
  Retry, rate-limit card). Don't copy the invented "0:42" countdown or "60 s".
- Tokens already live in `app/globals.css`.

## In scope

- **Strategy in the URL contract:** `/report?url=<encoded>&strategy=mobile|desktop`.
  - The server parses `strategy`.
  - Missing or unrecognized values fall back to `mobile`.
  - A repeated param uses its first value.
- **Device selector** in `AnalyzeForm`: a native radio group labelled "Device",
  styled as the mockup's segmented control, default **Mobile**. Submitting
  builds the report link with the chosen strategy.
- **Loading state** (`/report` Suspense fallback):
  - a progress card with an animated indeterminate bar
  - the heading "Analyzing your website". The fallback is in the static shell
    and can't read `searchParams`, so the URL and device appear when the result
    streams in.
  - an elapsed-time counter
  - the text "This usually takes under a minute."
  - skeleton blocks for the result area
  - an announced `role="status"` message, but the per-second counter itself is
    not announced
- **Error UX:** one card per `PageSpeedErrorKind`, with the copy in the table
  under Data / contracts. Error cards render as `role="alert"`.
  - Retryable kinds have a **Try again** button that re-runs the same analysis.
    It is disabled while the retry is pending.
  - Every card links back to `/` ("Analyze another website").
  - No raw PSI text is ever shown.
- **Success card:** the feature 4 card now also shows the device ("Mobile" or
  "Desktop").
- **Unexpected errors:** `app/report/error.tsx` catches anything thrown while
  rendering the report. It shows a generic "Something went wrong" card with Try
  again (error boundary `reset` plus refresh) and the home link. It never shows
  the error message or stack.
- **Duplicate prevention:**
  - the landing form ignores and disables resubmits while navigation is pending
    (already in place; keep it)
  - Try again buttons are disabled while their refresh is pending, so one click
    makes one PSI call
- **Carried findings:** close the test gaps F-01 and F-02 from
  `blueprint/context/findings.md` with tests only, no production changes, and
  mark them `fixed`.

## Out of scope

- Switching device on the report page itself (feature 14). The device shows as
  a label only.
- Polished, layout-accurate report skeletons and empty states (feature 16). The
  fallback here is functional, not pixel-matched.
- Scores and metrics in the success card (features 6-9).
- Server-side caching, in-flight de-duplication across requests, or rate limiting
  of PSI calls. Every request still makes one PSI call; revisit with feature 15
  or 20.
- A fake multi-step progress list. PSI gives no progress events, so the UI must
  not claim steps it can't observe.

## Build loop

- `workflow.stepReview` is `feature`: implement all steps, then review once at
  the end.
- `workflow.checkpointCommits` is `disabled`: no per-step commits. `/complete`
  makes the single feature commit.
- **Sensitive work:** this feature changes untrusted input (`strategy`) that
  reaches the external PSI call, and it changes how upstream errors are exposed.
  So `qualityGates.regular.independentReview: when-sensitive` selects an
  independent review. After Verify, `/implement` shows the checkpoint
  candidate and asks for explicit commit approval before the review runs.
- **Live checks** (rate-limit, timeout and unreachable states) can't all be
  triggered on demand. The unit tests cover the copy mapping for every kind.
  The dev-server checks cover what can be triggered.

## Build steps

- [x] **1. Strategy parsing and the report link contract, with tests**
  - In `lib/website-url.ts`, add `STRATEGIES = ["mobile", "desktop"] as const`,
    `type Strategy`, `parseStrategy(raw: string | string[] | undefined): Strategy`,
    and change `buildReportHref(url, strategy)`. Order the params `url` then
    `strategy`.
  - `lib/pagespeed/client.ts` imports `Strategy` from there instead of declaring
    it, so client components never touch the server-only module.
  - Update `lib/website-url.test.ts`:
    - `parseStrategy` for `mobile`, `desktop`, `undefined`, `""`, `"tablet"`,
      `"MOBILE"` (falls back to mobile; matching is case-sensitive) and
      `["desktop", "mobile"]`
    - `buildReportHref` for both strategies
  - **Done when:** `npm test` passes with the new cases; lint passes; no file
    outside `lib/pagespeed/` imports `lib/pagespeed/client`, except
    `app/report/page.tsx`.

- [x] **2. Device selector on the landing form**
  - In `components/landing/AnalyzeForm.tsx`, add a `<fieldset>` with a
    visually hidden `<legend>Device</legend>` and two native radio inputs
    (`name="strategy"`, values `mobile`/`desktop`) with Lucide `Smartphone` and
    `Monitor` icons. Style them as the segmented control: the checked pill uses
    `bg-card` and `shadow-sm`, focus is visible through `has-focus-visible`.
  - Arrow keys move between options natively. The radios are disabled while
    navigation is pending.
  - Submit calls `buildReportHref(parsed.url, strategy)`.
  - **Done when:** lint, tests and build pass. With the dev server:
    - picking Desktop and submitting `example.com` lands on
      `/report?url=https%3A%2F%2Fexample.com%2F&strategy=desktop`
    - the default lands on `&strategy=mobile`
    - Tab reaches the group, arrow keys switch the option, and a screen reader
      announces "Device, Mobile, radio button, 1 of 2"

- [x] **3. Error copy mapping, with tests**
  - `lib/pagespeed/error-copy.ts`, a plain module with no `server-only` import:
    `getErrorCopy(kind): { title: string; body: string; retryable: boolean }`,
    covering exactly the table under Data / contracts.
  - `lib/pagespeed/error-copy.test.ts` asserts every `PageSpeedErrorKind` has an
    entry, the retryable flags match the table, and no copy includes "PSI",
    "API key" or "Lighthouse returned".
  - **Done when:** `npm test` passes; a TypeScript exhaustiveness check
    (`satisfies Record<PageSpeedErrorKind, …>`) fails to compile if a kind is
    added without copy.

- [x] **4. Report page: strategy, loading state, error cards, retry and error boundary**
  - `app/report/page.tsx`:
    - read `strategy` with `parseStrategy` and pass it to `runPageSpeed`
    - success card shows the device label
    - error card uses `getErrorCopy`, shows the URL and device as text, has Try
      again when `retryable`, and always has the home link
  - `components/report/RetryButton.tsx` (`'use client'`): `router.refresh()`
    inside `startTransition`, disabled with "Retrying…" while `isPending`.
  - `components/report/AnalysisLoading.tsx`: the Suspense fallback.
    - It contains `components/report/ElapsedTime.tsx` (`'use client'`,
      `aria-hidden`, `m:ss` counter started on mount).
    - The fallback can't read `searchParams` (it's the static shell), so it
      shows "Analyzing your website" without the URL. The URL and device appear
      once the result streams in.
    - Record this in the handoff.
  - `app/report/error.tsx` (`'use client'`): a generic card with Try again (call
    `reset()` and `router.refresh()` inside `startTransition`, following the
    Next 16 `error.md` docs) and the home link. It logs nothing to the page.
  - **Done when:** lint, tests and build pass, and `/report` still builds as
    partial prerender (◐). With the dev server:
    - `/report?url=example.com&strategy=desktop` shows the loading card with a
      ticking timer, then a success card labelled Desktop (live PSI call; ask
      first)
    - with the key removed, the `not_configured` copy shows with no Try again
    - double-clicking Try again on a retryable card triggers one refresh
      (network tab shows one RSC request)

- [x] **5. Close carried findings F-01 and F-02 (tests only)**
  - F-01: a test that omits `apiKey` and uses
    `vi.stubEnv("PAGESPEED_API_KEY", "env-key")` to assert the header value; a
    second with the env var stubbed to `""` asserts `not_configured` and no
    fetch. Restore with `vi.unstubAllEnvs()`.
  - F-02: a test with `timeoutMs: 5` and a `fetchImpl` that waits on
    `init.signal` and rejects with `signal.reason` asserts `{ kind: "timeout" }`.
  - Set both findings to `fixed` in `blueprint/context/findings.md`, with a
    one-line Resolution naming the test.
  - **Done when:** `npm test` passes with the new tests, and both entries read
    `fixed`. Only a later `/audit` may close them.

## Files / areas

- Edited:
  - `lib/website-url.ts`, `lib/website-url.test.ts`
  - `lib/pagespeed/client.ts` (type import only), `lib/pagespeed/client.test.ts`
    (F-01, F-02)
  - `components/landing/AnalyzeForm.tsx`, `app/report/page.tsx`
  - `blueprint/context/findings.md` (F-01 and F-02 status)
- New:
  - `lib/pagespeed/error-copy.ts`, `lib/pagespeed/error-copy.test.ts`
  - `components/report/RetryButton.tsx`, `components/report/AnalysisLoading.tsx`,
    `components/report/ElapsedTime.tsx`
  - `app/report/error.tsx`

## Data / contracts

### Report URL

`/report?url=<encodeURIComponent(normalized url)>&strategy=<mobile|desktop>`

- `strategy` is optional when reading; it defaults to `mobile`.
- `buildReportHref` always writes it, so links are explicit.
- Feature 14 switches device by linking to the same URL with the other
  `strategy`.

### Error copy (`getErrorCopy`)

| `kind` | Title | Body | Retry |
|---|---|---|---|
| `invalid_url` | This website address isn't valid | Go back and enter a public website address, like example.com. | no |
| `not_configured` | Analysis is temporarily unavailable | WebPulse can't reach its analysis service right now. Please try again later. | no |
| `timeout` | The analysis took too long | Google PageSpeed Insights didn't finish in time. Slow or very heavy pages can cause this. | yes |
| `rate_limited` | Too many analyses right now | We've reached the analysis service's request limit. Your URL is fine; wait a moment and try again. | yes |
| `unreachable` | We couldn't load this page | Google couldn't load the page to analyze it. Check that it's public and loads in your browser. | yes |
| `upstream` | The analysis service had a problem | Something went wrong on Google's side. Try again in a moment. | yes |
| `invalid_response` | We got an unexpected result | The analysis came back in a format we couldn't read. Try again in a moment. | yes |

### Rendering rules

- The URL comes from `parseWebsiteUrl`. It is rendered as text only and never
  linked.
- Copy comes only from `getErrorCopy`. `error.status` is not shown to users.

## Testing

- Vitest (`npm test`):
  - `parseStrategy` and `buildReportHref` cases (step 1)
  - error-copy completeness, retry flags and banned strings (step 3)
  - F-01 and F-02 client tests (step 5)
- UI and route behavior: lint, build (◐ for `/report`), and the dev-server
  checks in steps 2 and 4. The live PSI success needs approval. Rate-limit,
  timeout and unreachable cards are covered by the copy tests and code review,
  not by a live trigger.
- No browser harness is declared.

## Notes for the AI

- Next.js 16 with `cacheComponents`. The Suspense fallback is part of the
  prerendered shell, so it can't depend on `searchParams`. Keep runtime reads
  inside the Suspense child.
- Check `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/error.md`
  for the current `error.tsx` props (`reset` and/or `unstable_retry`) before
  writing it.
- `router.refresh()` re-runs the server components, so Try again makes one new
  PSI call. Don't add `cache: "force-cache"` or `"use cache"`.
- Radio group: a native `<input type="radio">` inside a `<label>` per option.
  Hide the input visually (`sr-only`), not with `display: none`, so focus and
  arrow keys keep working.
- Keep `ElapsedTime` `aria-hidden`. Screen readers get the static `role="status"`
  text once, not an announcement every second.
- Never import `lib/pagespeed/client.ts` from `'use client'` files. Shared types
  come from `lib/website-url.ts` and `lib/pagespeed/error-copy.ts`.
- When marking F-01 and F-02 `fixed`, keep their IDs, headings and history
  intact. Change only the status and the `Resolution` line.

<!-- blueprint:completion {"schemaVersion":2,"specBytes":13177,"specSha256":"98b165eb2eab8a8cfaf8db2398031355e35e3215bb4c2320edc6685c06909878","branch":"refs/heads/feature/analysis-request-handling","head":"bc826378adcd24a3e6a63417bf558281768d1b3c","baseRef":"refs/heads/main","baseCommit":"eebb0652e0b0936b00601cad23fd8fd7d545267c","sourceTree":"bc7b8da353678260b0f378f95aaa1569386642cb","landing":"local-merge","absentOptional":[]} -->

## Findings

### 5/F-01 [P3] closed - Default API key source (process.env) is not exercised by tests

**File:** lib/pagespeed/client.ts:70
**Found:** 2026-11-26 by /audit independent (scope: current; lens: tests)
**Why it matters:** Every test injects `apiKey`, so the production path that reads `process.env.PAGESPEED_API_KEY` (and the `"apiKey" in deps` switch that decides whether to fall back to it) never runs. A regression there, such as a wrong variable name or never falling back, would pass the suite and only surface as `not_configured` at runtime.
**Suggested fix:** Add one test that omits `apiKey` from deps and uses `vi.stubEnv("PAGESPEED_API_KEY", "env-key")` (restored with `vi.unstubAllEnvs()`), asserting the header carries the env value; optionally a second with the env var unset asserting `not_configured` and no fetch. No production code change.
**Resolution:** fixed in feature 5: `lib/pagespeed/client.test.ts` "runPageSpeed - default key source (F-01)" covers the env key header and the empty-env `not_configured` path; awaiting `/audit` to close. Closed 2026-11-26 by /audit independent (fresh subagent, scope: current): re-examined `lib/pagespeed/client.test.ts:177-198` against `lib/pagespeed/client.ts:70`; the tests omit `apiKey` so the `"apiKey" in deps` fallback to `process.env.PAGESPEED_API_KEY` runs, assert the header value and the no-fetch `not_configured` path, and restore env with `vi.unstubAllEnvs()`. No production change; no new defect. `npm test` passes (64/64).

### 5/F-02 [P3] closed - Timeout wiring is asserted only as "a signal exists"

**File:** lib/pagespeed/client.ts:79
**Found:** 2026-11-26 by /audit independent (scope: current; lens: tests)
**Why it matters:** The timeout tests simulate a rejected fetch with a hand-thrown `DOMException`, and the request test only checks that `init.signal` is an `AbortSignal`. Nothing proves `timeoutMs` (default 60 s, which `maxDuration = 90` is sized around) actually aborts the request, or that a slow body read is classified as `timeout`.
**Suggested fix:** Add a test passing `timeoutMs: 5` with a `fetchImpl` that waits on `init.signal` (rejecting with `init.signal.reason` on abort) and assert `{ kind: "timeout" }`. No production code change.
**Resolution:** fixed in feature 5: `lib/pagespeed/client.test.ts` "runPageSpeed - timeout wiring (F-02)" aborts a pending fetch via `timeoutMs: 5` and asserts `{ kind: "timeout" }`; awaiting `/audit` to close. Closed 2026-11-26 by /audit independent (fresh subagent, scope: current): re-examined `lib/pagespeed/client.test.ts:201-213` against `lib/pagespeed/client.ts:79`; the fake fetch only settles when `init.signal` aborts, so the result proves `timeoutMs` drives `AbortSignal.timeout` and the `TimeoutError` maps to `timeout`. No production change; no new defect. `npm test` passes (64/64).

## Independent review

**Status:** passed
**Target commit:** bc826378adcd24a3e6a63417bf558281768d1b3c
**Base commit:** eebb0652e0b0936b00601cad23fd8fd7d545267c
**Base ref:** main
**Spec hash:** 98b165eb2eab8a8cfaf8db2398031355e35e3215bb4c2320edc6685c06909878
**Prepared by:** claude
**Builder model:** claude-opus-5-5
**Requested reviewer:** claude
**Requested model:** claude-opus-5-5
**Requested execution:** automatic
**Requested at:** 2026-11-26T15:43:46Z
**Workflow:** regular
**Check required:** no
**Reviewer adapter:** claude
**Reviewer model:** claude-opus-5-5
**Reviewer context:** fresh subagent
**Actual execution:** automatic
**Reviewed at:** 2026-11-26T15:46:30Z
**Scope:** current
**Lenses:** quality, security, performance, tests
**Verdict:** passed
**Check result:** not-required

### Handoff

Review the active spec and the complete `eebb0652e0b0936b00601cad23fd8fd7d545267c..bc826378adcd24a3e6a63417bf558281768d1b3c` delta in a fresh
session or isolated subagent without the builder conversation. Run all Audit lenses from scratch.
Run Check when required above. Do not edit product code, accept findings, or
reuse the existing findings as the review scope.

### Commands

- `git rev-parse HEAD` / `git merge-base main HEAD` / `shasum -a 256 blueprint/context/current-feature.md` / `git status --porcelain`: pass (HEAD = target, merge base = base, spec hash matches, only `blueprint/context/review.md` modified)
- `npm test`: pass (4 files, 64 tests)
- `npm run lint`: pass (exit 0, no output)
- `npm run build`: pass (TypeScript clean; `/report` builds as partial prerender ◐)
- Client-bundle key scan (`.next/static`, value compared without printing): pass (0 files contain the key value, the `PAGESPEED_API_KEY` name, or the PSI endpoint)
- `/check`: not required by this request; not run

### Evidence

- Reviewed the full `eebb065..bc82637` delta (15 files; review/findings excluded from code scope): `lib/website-url.ts`, `lib/pagespeed/{client,error-copy}.ts` and tests, `components/landing/AnalyzeForm.tsx`, `components/report/{AnalysisLoading,ElapsedTime,RetryButton}.tsx`, `app/report/{page,error}.tsx`, `app/globals.css`.
- Untrusted `strategy`: `parseStrategy` (`lib/website-url.ts:59`) allowlists `mobile`/`desktop` case-sensitively, takes the first repeated value, defaults to `mobile`; the PSI request builds params with `URLSearchParams` (`lib/pagespeed/client.ts:32`). Untrusted `url` is re-validated by `parseWebsiteUrl` in both the page and `runPageSpeed`, and rendered as text only.
- Server-only boundary: `lib/pagespeed/client` is imported at runtime only by `app/report/page.tsx`; `error-copy.ts` uses `import type` from it (erased); no `'use client'` file imports it; the key is read only from non-public `PAGESPEED_API_KEY` and sent as a header.
- Error cards render `getErrorCopy` title/body, URL text and device label only; `error.status` and upstream text never reach the UI or client props (`RetryButton` takes no props). All seven entries in `lib/pagespeed/error-copy.ts` match the spec table verbatim, and retry flags match; `satisfies Record<PageSpeedErrorKind, ErrorCopy>` enforces exhaustiveness.
- `app/report/error.tsx` uses the Next 16.4.6 `retry` prop per `node_modules/next/dist/docs/.../error.md`; `node_modules/next/dist/client/components/error-boundary.js` shows `retry` = `startTransition(refresh + reset)`, i.e. the spec's reset-plus-refresh. It renders no error message, stack or digest and logs nothing.
- Duplicate prevention: `RetryButton` and the error boundary button are disabled while their transition is pending; the landing form fieldset and submit are disabled while navigation is pending.
- Accessibility (code review): native radios in `<label>`s inside `<fieldset>` with sr-only `<legend>Device</legend>`, inputs `sr-only` (not hidden), visible focus via `has-focus-visible`; error cards `role="alert"`; loading card `role="status"` with `ElapsedTime` `aria-hidden`.
- F-01 and F-02 repairs re-examined and closed (tests only, no production change).

### Findings

- F-01 [P3] closed (repair verified)
- F-02 [P3] closed (repair verified)
- F-03 [P3] open - invalid report-link card at `app/report/page.tsx:27` bypasses `getErrorCopy`, so the spec table's `invalid_url` copy is never shown (non-blocking)

### Remaining risk

- Live PSI call not made (by instruction): the success card with device label and real upstream error classification are unverified at runtime.
- Dev server not started: device selector navigation (`&strategy=desktop`/`mobile`), ticking timer, `not_configured` card with no Try again, and the one-RSC-request double-click retry were not observed.
- No browser harness or screen reader: radio-group announcement ("Device, Mobile, radio button, 1 of 2"), arrow-key behavior, focus ring, and `role="status"`/`role="alert"` announcements are verified by code review only. A `role="status"` region present at first paint (direct load of `/report`) may not be announced by some screen readers.
- No component or route tests cover `page.tsx`, `RetryButton`, `error.tsx`, or `AnalyzeForm`; copy tests assert completeness, flags and banned strings, not exact wording (manually compared to the spec table).
- No dependency or vulnerability scanner was run.

## Try it now

Run or do:

`npm run dev`, open http://localhost:3000, type `example.com`, click **Desktop**, then press Enter.

Expected:

The browser goes to `/report?url=https%3A%2F%2Fexample.com%2F&strategy=desktop` and shows the "Analyzing your website" card with a moving bar and a timer counting up from `0:00`. Within about a minute it switches to "Analysis received", with **Device: Desktop**, a Lighthouse version and a fetch time. If the key isn't accepted, you see "Analysis is temporarily unavailable" with only an "Analyze another website" button.

This proves:

The chosen device travels through the report URL to the server-side Google call, and the report page shows a working loading state followed by either the result or the matching error message.
