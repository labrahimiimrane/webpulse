# Findings

> **Generated file.** The findings ledger: review findings raised by `/audit`
> against the work in progress, each with a durable ID, severity (P0-P3), and
> status. `/implement` marks repaired findings `fixed`, a later `/audit` pass
> moves them to `closed`, and `/complete` refuses to land while any P0 or P1
> finding is `open` or `fixed`, then archives resolved findings with the work
> and resets this file.

### F-07 [P3] open - `isSafeHttpsUrl` is now a test-only export

**File:** lib/report/markdown.ts:21
**Found:** 2026-11-26 by /audit independent (scope: current; lens: quality)
**Why it matters:** After the F-04 repair, `parseInlineMarkdown` calls `parseSafeHttpsUrl` directly. `isSafeHttpsUrl` is referenced only by `lib/report/markdown.test.ts`. That leaves two public entry points for the same rule, and only one of them is used in production.
**Suggested fix:** Delete `isSafeHttpsUrl` and point its table test at `parseSafeHttpsUrl(href) !== null`, or keep it and say it is kept on purpose. No current requirement is lost.
**Resolution:** Re-examined 2026-11-27 by /audit (scope: full): still present. `isSafeHttpsUrl` is referenced only by `lib/report/markdown.test.ts:2,131,141`. Remains open.

### F-09 [P3] unverified - Dev `'use cache'` fill timeout (54 s) is shorter than the PSI client's 60 s timeout

**File:** lib/pagespeed/cached.ts:19
**Found:** 2026-11-26 by /audit independent (scope: current; lens: performance, quality)
**Why it matters:** `experimental.useCacheTimeout` defaults to `staticPageGenerationTimeout * 0.9` = 54 s (`node_modules/next/dist/server/config.js:1113-1114`), and `next.config.ts` does not set it. On the dev server, a `'request'` render whose cache read starts before the Dynamic stage arms that fill timeout (`use-cache-wrapper.js:1016-1081`, `getUseCacheFillTimeoutMs` at :587-591), and the same limit applies to `prerender`/`prerender-runtime` fills. `runPageSpeed` waits up to 60 s (`lib/pagespeed/client.ts:29`). A PSI call that takes 54-60 s would then end as a `'use cache'` timeout error, rethrown to `app/report/error.tsx`, instead of the classified `timeout` card. It is unverified because it is not known whether `/report`'s read starts before the Dynamic stage after `searchParams` is awaited, and production `'request'` renders do not arm this timer.
**Suggested fix:** Confirm with a slow PSI run on the dev server. If it reproduces, set `experimental.useCacheTimeout` above the PSI timeout (for example 70) in `next.config.ts`, which keeps the spec's unchanged PSI timeout. No current requirement is lost.
**Resolution:** Re-examined 2026-11-27 by /audit (scope: full): `next.config.ts` still does not set `experimental.useCacheTimeout`. Not reproduced, because no slow dev-server PSI run was available. Remains unverified.

### F-10 [P3] open - Verified spec no longer describes the shipped cache lifetime, age rendering and failure transport

**File:** blueprint/context/current-feature.md:26
**Found:** 2026-11-26 by /audit independent (scope: current; lens: quality)
**Why it matters:** The verified spec still says `cacheLife({ revalidate: 600, expire: 600 })` (line 26) and "Lifetime: revalidate and expire at 600 s" (line 201). The code uses `{ stale: 300, revalidate: 540, expire: 600 }` (`lib/pagespeed/cached.ts:21`). The spec says `now` is read at request time on the server (lines 40-41), but the age is computed in the browser by `components/report/AnalysisAge.tsx` with a `react-hooks/set-state-in-effect` lint exception. In-scope (lines 28-30) and Notes (line 224) still prescribe `PageSpeedFailure`, which step 4 removed. These deviations are recorded only in code comments. The stated reason for the cache lifetime is also inexact: Next's validator throws only when `revalidate > expire` (`node_modules/next/dist/server/use-cache/cache-life-profile.js:54`), so 600/600 is accepted at runtime, although `cacheLife.md:128` says expire "must be longer". The 540 s revalidate adds a 540-600 s stale-while-revalidate window in which a visit serves the cached report and starts a background PSI call. `/complete` would archive a spec that does not match the code.
**Suggested fix:** Record the deviations and their reasons in the spec through the normal spec-revision path: In scope, Data / contracts, Notes, and the superseded `PageSpeedFailure` text. Alternatively revert to `{ revalidate: 600, expire: 600 }` if the background-refresh window is unwanted. Either choice needs the user's explicit decision. No current requirement is lost.
**Resolution:** Re-examined 2026-11-27 by /audit (scope: full): the spec is now archived at `blueprint/history/features/15a-report-caching-and-re-run.md` (lines 26-30 still say `revalidate: 600, expire: 600` and `PageSpeedFailure`). Archives are history and are not rewritten, so the spec-revision fix no longer applies. Remaining options need the user's decision: accept the documented deviation (code comments in `lib/pagespeed/cached.ts` record the reasons), or revert to `{ revalidate: 600, expire: 600 }` through `/fix`. Remains open.

### F-12 [P3] fixed - Unused shadcn components and an unused `recharts` dependency

**File:** components/ui/accordion.tsx:1
**Found:** 2026-11-27 by /audit (scope: full; lens: quality)
**Why it matters:** `components/ui/accordion.tsx`, `progress.tsx`, `separator.tsx` and `tooltip.tsx` are imported by no file in `app/`, `components/` or `lib/`. `recharts` (`package.json:21`) is a runtime dependency that no file imports. It's dead code and install weight that readers must assume matters. Nothing is bundled from them today, so the runtime impact is nil.
**Suggested fix:** Delete the four component files and remove `recharts` from `dependencies` (then `npm install` to update the lockfile). Re-add them with the shadcn CLI or npm when a feature needs them. No current requirement is lost.
**Resolution:** fixed 2026-11-27 by fix `audit-cleanup-dead-code-stale-comments-readme`. Deleted `components/ui/accordion.tsx`, `progress.tsx`, `separator.tsx` and `tooltip.tsx` (no imports remained). `npm uninstall recharts` removed it from `package.json` and removed 35 lockfile entries (recharts and its own d3/redux tree). Awaiting `/audit` to close.

### F-13 [P3] fixed - Stale comments say audit descriptions and details are not used yet

**File:** lib/report/audits.ts:19
**Found:** 2026-11-27 by /audit (scope: full; lens: quality)
**Why it matters:** `AuditResult.description` is documented as "Kept for feature 12; not rendered yet." (line 19), and `details` as "Passed through untouched for feature 12." (line 30). Both are now used: descriptions render through `InlineMarkdown` (`components/report/AuditResults.tsx:62`, `lib/report/recommendations.ts:59-61`), and details are parsed by `parseDetailsTable` (`components/report/AuditResults.tsx:37`). `lib/pagespeed/schema.ts:4` similarly says "features 6-8 tighten the parts they read". Wrong comments mislead the next change. The Comments standard asks comments to capture only what the code can't say.
**Suggested fix:** Reword the two `AuditResult` field comments to say what the field holds (for example "Lighthouse's inline-Markdown description" and "Raw `details`, parsed by `parseDetailsTable`"), and drop the feature-number reference in `schema.ts:4`. No current requirement is lost.
**Resolution:** fixed 2026-11-27 by fix `audit-cleanup-dead-code-stale-comments-readme`. `AuditResult.description` and `details` comments now say what each field holds, and `schema.ts:4` no longer names feature numbers. Comments only. Awaiting `/audit` to close.

### F-17 [P3] open - Spec verification record uses the ellipsis character

**File:** blueprint/context/current-feature.md:162
**Found:** 2026-11-28 by /audit independent (scope: current; lens: quality)
**Why it matters:** The verification record says a signed-out `/account` lands on `/sign-in?redirect_url=` followed by U+2026 and `/account`. `blueprint/context/coding-standards.md:177-180` (Writing) covers specs and says to avoid the ellipsis character, and the spec's own Notes for the AI repeat it. It's the same cosmetic drift as F-16, in the doc `/complete` archives.
**Suggested fix:** Replace the character with three periods, or write the example in full (for example `/sign-in?redirect_url=<encoded /account URL>`), through the normal spec-revision path. That changes the spec hash, so it needs a new review request. No current requirement is lost.
**Resolution:** Re-examined 2026-11-28 by /audit independent (scope: current): the 26a spec is now archived at `blueprint/history/features/26a-accounts-and-sign-in.md`, which still has the character at line 162. The live `current-feature.md` is now the custom-forms fix spec, whose line 162 no longer holds that record. Archives are history and are not rewritten, so the spec-revision fix no longer applies to this entry; the user can accept it or mark it resolved. The same drift in the new spec is tracked as F-19. Remains open.

### F-18 [P3] open - Sign-in and sign-up forms duplicate their request-state helpers

**File:** components/auth/SignUpForm.tsx:51
**Found:** 2026-11-28 by /audit independent (scope: current; lens: quality)
**Why it matters:** `fail`, `attempt` and `guarded` (plus the `lastError`, `notice`, `pending` and `failures` state and the `busy` derivation) are copied line for line between `components/auth/SignInForm.tsx:50-89` and `components/auth/SignUpForm.tsx:42-79`, and the `UNEXPECTED` message and `Result` type are duplicated too. `components/auth/form-parts.tsx` already exists as the shared home for these forms, and `coding-standards.md` (React) asks to extract reusable logic into custom hooks. A later fix to the double-submit or error-focus behavior would need to be made twice.
**Suggested fix:** Move the shared state and the three helpers into one hook in `form-parts.tsx` (for example `useAuthRequest(fetchStatus)` returning `{ busy, lastError, notice, failures, attempt, guarded, fail, reset }`) and call it from both forms. No current requirement is lost.
**Resolution:**

### F-19 [P3] open - Active spec uses the ellipsis character

**File:** blueprint/context/current-feature.md:80
**Found:** 2026-11-28 by /audit independent (scope: current; lens: quality)
**Why it matters:** The Safe return URL section says "Reject `//` followed by U+2026". `blueprint/context/coding-standards.md:175-180` (Writing) covers specs and says to avoid the ellipsis character. It is cosmetic drift in the doc `/complete` archives.
**Suggested fix:** Replace the character with three periods or write `//host`, through the normal spec-revision path. That changes the spec hash, so it needs a new review request. No current requirement is lost.
**Resolution:** Re-examined 2026-11-30 by /audit independent (scope: current): the custom-forms fix spec has been archived, and the live `current-feature.md` is now the 26b Private Workspace spec, which contains no ellipsis character. Archives are history and are not rewritten, so the spec-revision fix no longer applies; the user can accept it or mark it resolved. Remains open.

### F-21 [P3] open - The server-side save path and the signed-in browser-save skip have no automated test

**File:** lib/workspace/save-report.ts:14
**Found:** 2026-11-30 by /audit independent (scope: current; lens: tests)
**Why it matters:** `saveReportToAccount` carries three contracts from the spec: signed out it writes nothing, signed in it defers the save with `after()`, and a failure is logged with only the error code (no user id, URL or connection string). `SaveToHistory` must skip IndexedDB while signed in and wait for `isLoaded`. None of these has a Vitest case; they rely on the one-time browser verification. The equivalent logging and signed-out contracts for the server actions are covered in `app/history/actions.test.ts`, so a regression in the save path (for example logging `error.message`) would go unnoticed. The spec's Testing list did not require these, so this is a follow-up, not a gap against the spec.
**Suggested fix:** Add `lib/workspace/save-report.test.ts` with `auth`, `connection`, `after` and `saveAnalysis` mocked: signed out (no `after`), signed in (`saveAnalysis` called with the session user), and a rejected save whose log contains the code but not the user id or a `postgres://` string. No current requirement is lost.
**Resolution:**

### F-25 [P3] open - Monitor list keeps its own copy of the PageSpeed error kinds

**File:** components/account/MonitorsSection.tsx:12
**Found:** 2026-11-30 by /audit independent (scope: current; lens: quality)
**Why it matters:** `ERROR_KINDS` hard-codes the seven `PageSpeedErrorKind` values to guard `lastErrorKind` before calling `getErrorCopy`. `lib/pagespeed/error-copy.ts:8-55` already holds `ERROR_COPY`, typed `satisfies Record<PageSpeedErrorKind, ErrorCopy>`, which the existing tests use as the source of kinds. If a kind is added to the client, `ERROR_COPY` must change (the type enforces it) but this set would not, and the monitor would silently show the generic "The check didn't finish" for the new kind.
**Suggested fix:** Delete `ERROR_KINDS` and guard with `Object.hasOwn(ERROR_COPY, monitor.lastErrorKind)`. No current requirement is lost.
**Resolution:**

### F-26 [P3] open - Spec contracts for the monitor actions differ from the shipped signatures

**File:** blueprint/context/current-feature.md:273
**Found:** 2026-11-30 by /audit independent (scope: current; lens: quality)
**Why it matters:** Data / contracts says `addMonitor(formData)` returns `{ ok: true } | { ok: false, field?, message }` with four messages. The shipped action (`app/account/actions.ts:11-14,35`) is `addMonitor(previous, formData)` for `useActionState` and returns `{ status: "idle" | "added" | "error", ... }`, and it adds two messages the spec does not list ("Choose Mobile, Desktop or Both." and "Sign in again to manage monitored websites."). `removeMonitor` returns `{ ok }`, which the spec does not state. Behavior matches the spec's intent; only the recorded contract is out of date, and `/complete` archives the spec as written. The Implementation notes already record other deviations, so this one is easy to miss.
**Suggested fix:** Through the normal spec-revision path, update the `addMonitor` and `removeMonitor` entries to the shipped signatures, return shapes and messages. That changes the spec hash, so it needs a new review request; alternatively the user can accept the drift. No current requirement is lost.
**Resolution:**

### F-27 [P3] open - Shared project form carries unused props and an unused re-export

**File:** components/projects/TextActionForm.tsx:17
**Found:** 2026-11-30 by /audit independent (scope: current; lens: quality)
**Why it matters:** `TextActionForm` declares `hideLabel` (line 17) and `className` (line 27) and wires both into the markup, but none of its three callers (`AddSiteForm`, `CreateProjectForm`, `ProjectRow`) passes either. `lib/workspace/project-view.ts:71` re-exports `CATEGORY_ORDER`, which nothing imports from there (`SiteCard` imports it from `@/lib/report/scores`). Speculative surface that readers must keep in mind for no current use.
**Suggested fix:** Delete the `hideLabel` and `className` props and their uses in `TextActionForm`, and delete the `export { CATEGORY_ORDER }` line in `project-view.ts`. No current requirement is lost.
**Resolution:**

### F-28 [P3] open - Spec action-result contract differs from the shipped project actions

**File:** blueprint/context/current-feature.md:78
**Found:** 2026-11-30 by /audit independent (scope: current; lens: quality)
**Why it matters:** The spec (lines 78 and 234-236) says each project action returns `{ ok: true } | { ok: false; field?; message }`. The shipped form actions (`app/projects/actions.ts:12-15`) take `(previous, formData)` for `useActionState` and return `{ status: "idle" | "done" | "error", field?, message }`, and `deleteProject` and `removeProjectSite` (lines 59 and 97) return `{ ok: boolean }` with no message. A signed-out create also reuses the "This project isn't in your account." message. Behavior matches the spec's intent, and the Implementation notes record other deviations but not this one, so the archived spec will misstate the contract (the same drift as F-26).
**Suggested fix:** Through the normal spec-revision path, record the shipped signatures and return shapes in Data / contracts, or have the user accept the drift. A spec edit changes the spec hash and needs a new review request. No current requirement is lost.
**Resolution:**

### F-29 [P2] unverified - Production `/shared/<token>` shell carries no noindex or no-referrer tags; they arrive only in the streamed resume

**File:** app/shared/[token]/page.tsx:18
**Found:** 2026-11-30 by /audit independent (scope: current; lenses: security, quality)
**Why it matters:** `npm run build` prerenders a static shell for `/shared/[token]` (`.next/server/app/shared/[token].html`, `.meta` status 200) that contains no `<title>`, no `<meta name="robots">` and no `<meta name="referrer">`, because Cache Components defers metadata for a dynamic-param route to the request-time resume (the same happens for `/projects/[id]`, while static `/history` and `/account` shells carry their noindex tags). The spec's noindex and no-referrer guarantees were verified only in the dev browser, and the Implementation notes already accept HTTP 200 for unavailable links, so noindex is the only signal keeping unavailable or valid shared pages out of search indexes. Whether the production response places these tags in `<head>` (or at all for bots) was not observed. Mitigations already present: `robots.txt` disallows `/shared`, and the browser default `strict-origin-when-cross-origin` policy strips the token path from cross-origin Referer headers.
**Suggested fix:** Verify a real `/shared/<token>` response under `next start`, or make both guarantees independent of streaming by returning `X-Robots-Tag: noindex, nofollow` and `Referrer-Policy: no-referrer` for `/shared/:path*` from `headers()` in `next.config.ts`. Keep the metadata export. No current requirement is lost.
**Resolution:**

### F-30 [P3] open - Spec places `newShareToken()` in the client-safe module, but it ships in the server-only data layer

**File:** blueprint/context/current-feature.md:136
**Found:** 2026-11-30 by /audit independent (scope: current; lens: quality)
**Why it matters:** Build step 2 lists `newShareToken()` in `lib/workspace/share-view.ts`, but it is defined in `lib/workspace/shares.ts:13` (`server-only`, `node:crypto`). The shipped placement is the safer one, since tokens are generated only on the server, but the Implementation notes record other deviations and not this one, so the archived spec misstates where the capability token is minted (the same drift pattern as F-26 and F-28).
**Suggested fix:** Through the normal spec-revision path, add one Implementation note that `newShareToken()` lives in `shares.ts`, or have the user accept the drift. A spec edit changes the spec hash and needs a new review request. No current requirement is lost.
**Resolution:**
