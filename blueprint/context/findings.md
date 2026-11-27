# Findings

> **Generated file.** The findings ledger: review findings raised by `/audit`
> against the work in progress, each with a durable ID, severity (P0-P3), and
> status. `/implement` marks repaired findings `fixed`, a later `/audit` pass
> moves them to `closed`, and `/complete` refuses to land while any P0 or P1
> finding is `open` or `fixed`, then archives resolved findings with the work
> and resets this file.

### F-05 [P3] fixed - Duplicate heading keys produce duplicate React keys in the details table

**File:** components/report/DetailsTable.tsx:22
**Found:** 2026-11-26 by /audit independent (scope: current; lens: quality)
**Why it matters:** `parseDetailsTable` keeps every heading with a string key, including repeated keys (probe: headings `[{key:"a"},{key:"a"}]` give two columns `a`). `DetailsTable` uses `column.key` as the React key for `<th>` (line 22) and `<td>` (line 38). Malformed or unusual PSI details therefore trigger React duplicate-key errors, and children can be dropped or mismatched on reconciliation. The row still renders on the server, so the impact is low.
**Suggested fix:** Use the column index as the key for `<th>`/`<td>` (the column order is fixed per render), or drop repeated keys in `parseDetailsTable` (`lib/report/audit-details.ts:87`). Add a test for repeated keys. No current requirement is lost.
**Resolution:** fixed 2026-11-27 by fix `drop-duplicate-detail-table-columns`. `parseDetailsTable` now keeps only the first heading per key (first label and type win, order preserved), so column keys are unique and `DetailsTable`'s `column.key` React keys can no longer collide. Added 3 tests in `lib/report/audit-details.test.ts`: first-wins with aligned cells, unique keys, and repeats next to an empty key. They fail against the previous parser. Awaiting `/audit` to close.

### F-06 [P3] fixed - Priority-key precedence is not pinned by tests

**File:** lib/report/recommendations.test.ts:54
**Found:** 2026-11-26 by /audit independent (scope: current; lens: tests)
**Why it matters:** The tier, rating, savings and title tests each vary one key while the others are equal, as the spec asks. No test makes two keys disagree. So a regression that reorders the comparator in `lib/report/recommendations.ts:36-43` would still pass, for example rating before tier (an SEO "poor" audit ranked above a performance "needs improvement" one) or savings before rating. The current code is correct: a reviewer probe ranked perf-poor-with-savings, perf-poor-no-savings, perf-ni, then seo-poor. Only the regression guard is missing.
**Suggested fix:** Add one precedence test with conflicting keys, for example `seo` poor, performance needs-improvement with large savings, performance poor without savings, and performance poor with small savings. Assert the full order `[perf-poor-small, perf-poor-none, perf-ni-big, seo-poor]`. No current requirement is lost.
**Resolution:** fixed 2026-11-27 by fix `recommendation-priority-precedence-tests`. Added 4 conflicting-key tests to `lib/report/recommendations.test.ts`: the full order `[perf-poor-small, perf-poor-none, perf-ni-big, seo-poor]`, tier before rating, rating before savings, and savings before title. Mutation checks pass: rating-before-tier fails 2 tests, savings-before-rating fails 2, and title-before-savings fails 3. The comparator was restored each time, with an empty diff. Awaiting `/audit` to close.

### F-07 [P3] open - `isSafeHttpsUrl` is now a test-only export

**File:** lib/report/markdown.ts:21
**Found:** 2026-11-26 by /audit independent (scope: current; lens: quality)
**Why it matters:** After the F-04 repair, `parseInlineMarkdown` calls `parseSafeHttpsUrl` directly. `isSafeHttpsUrl` is referenced only by `lib/report/markdown.test.ts`. That leaves two public entry points for the same rule, and only one of them is used in production.
**Suggested fix:** Delete `isSafeHttpsUrl` and point its table test at `parseSafeHttpsUrl(href) !== null`, or keep it and say it is kept on purpose. No current requirement is lost.
**Resolution:**

### F-09 [P3] unverified - Dev `'use cache'` fill timeout (54 s) is shorter than the PSI client's 60 s timeout

**File:** lib/pagespeed/cached.ts:19
**Found:** 2026-11-26 by /audit independent (scope: current; lens: performance, quality)
**Why it matters:** `experimental.useCacheTimeout` defaults to `staticPageGenerationTimeout * 0.9` = 54 s (`node_modules/next/dist/server/config.js:1113-1114`), and `next.config.ts` does not set it. On the dev server, a `'request'` render whose cache read starts before the Dynamic stage arms that fill timeout (`use-cache-wrapper.js:1016-1081`, `getUseCacheFillTimeoutMs` at :587-591), and the same limit applies to `prerender`/`prerender-runtime` fills. `runPageSpeed` waits up to 60 s (`lib/pagespeed/client.ts:29`). A PSI call that takes 54-60 s would then end as a `'use cache'` timeout error, rethrown to `app/report/error.tsx`, instead of the classified `timeout` card. It is unverified because it is not known whether `/report`'s read starts before the Dynamic stage after `searchParams` is awaited, and production `'request'` renders do not arm this timer.
**Suggested fix:** Confirm with a slow PSI run on the dev server. If it reproduces, set `experimental.useCacheTimeout` above the PSI timeout (for example 70) in `next.config.ts`, which keeps the spec's unchanged PSI timeout. No current requirement is lost.
**Resolution:**

### F-10 [P3] open - Verified spec no longer describes the shipped cache lifetime, age rendering and failure transport

**File:** blueprint/context/current-feature.md:26
**Found:** 2026-11-26 by /audit independent (scope: current; lens: quality)
**Why it matters:** The verified spec still says `cacheLife({ revalidate: 600, expire: 600 })` (line 26) and "Lifetime: revalidate and expire at 600 s" (line 201). The code uses `{ stale: 300, revalidate: 540, expire: 600 }` (`lib/pagespeed/cached.ts:21`). The spec says `now` is read at request time on the server (lines 40-41), but the age is computed in the browser by `components/report/AnalysisAge.tsx` with a `react-hooks/set-state-in-effect` lint exception. In-scope (lines 28-30) and Notes (line 224) still prescribe `PageSpeedFailure`, which step 4 removed. These deviations are recorded only in code comments. The stated reason for the cache lifetime is also inexact: Next's validator throws only when `revalidate > expire` (`node_modules/next/dist/server/use-cache/cache-life-profile.js:54`), so 600/600 is accepted at runtime, although `cacheLife.md:128` says expire "must be longer". The 540 s revalidate adds a 540-600 s stale-while-revalidate window in which a visit serves the cached report and starts a background PSI call. `/complete` would archive a spec that does not match the code.
**Suggested fix:** Record the deviations and their reasons in the spec through the normal spec-revision path: In scope, Data / contracts, Notes, and the superseded `PageSpeedFailure` text. Alternatively revert to `{ revalidate: 600, expire: 600 }` if the background-refresh window is unwanted. Either choice needs the user's explicit decision. No current requirement is lost.
**Resolution:**

### F-11 [P3] fixed - `getPageSpeedReport` failure mapping has no regression test

**File:** lib/pagespeed/cached.ts:34
**Found:** 2026-11-26 by /audit independent (scope: current; lens: tests)
**Why it matters:** F-08 was a defect in exactly this mapping, and it passed tests, lint and build. Step 4 tests the digest codec only. Nothing pins `getPageSpeedReport`'s contract: success becomes `{ ok: true, data }`, a thrown error carrying a valid failure digest becomes `{ ok: false, error }`, and a foreign digest, a missing digest or a non-object throw is rethrown. A regression such as returning `ok: false` for unknown errors, which would hide Next's internal digests (prerender-interrupted, dynamic-usage) and break PPR, or checking `instanceof` again, would still pass `npm test`. Under Vitest, `'use cache: remote'` is an inert string and `server-only` is already stubbed (`vitest.config.ts`), so the outer mapping can be unit-tested by mocking `next/cache` (`cacheLife`, `cacheTag`) and `./client` (`runPageSpeed`). The Flight boundary itself remains a runtime check.
**Suggested fix:** Add `lib/pagespeed/cached.test.ts` with `vi.mock("next/cache")` and `vi.mock("./client")`, covering: success; each failure kind becomes `ok: false` with the right kind and status; an error with a foreign digest is rethrown; a plain `Error` is rethrown; a thrown string is rethrown. No current requirement is lost.
**Resolution:** fixed 2026-11-27 by fix `getpagespeedreport-failure-mapping-tests`. Added `lib/pagespeed/cached.test.ts` (22 cases), mocking `next/cache` and `./client` and using the real digest codec. It covers success and the cache tag, all 7 failure kinds with and without a status, a digest on a plain Error, a foreign digest rethrown (Next internals and an unknown PAGESPEED kind), a no-digest Error rethrown, and a thrown string rethrown. A mutation check (rethrow replaced by `ok: false`) failed exactly the 5 rethrow cases. Awaiting `/audit` to close.
