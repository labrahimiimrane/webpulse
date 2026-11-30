# Fix: Account history requests that fail outright

**Type:** Fix
**Status:** verified
**Branch:** fix/account-history-requests-that-fail-outright
**Fixes:** F-20

## The problem

Signed in, the History components (`HistoryList`, `SavedReport`, `SiteTrend`)
call the account server actions through `useHistorySource`. They rely on the
`StoreResult` contract that every call resolves to `{ ok: true, value }` or
`{ ok: false }` and never throws. That's what `lib/report/history-store.ts`
guarantees for the browser source.

The account source passes the server actions through unwrapped, and a server
action call can reject:

- a network failure or offline tab
- a stale action id after a new Vercel deployment
- `auth()` throwing, since `asUser` calls it outside its `try`
  (`app/history/actions.ts`)

When that happens:

- the page stays on "Loading history", "Loading saved analysis" or "Loading
  trend" forever, with an unhandled rejection
- Delete and Clear throw from the click handler

This should show the existing "Your saved analyses couldn't be loaded" state
instead. Database errors are already handled correctly.

Found by the 26b independent review as F-20 (P2).

## The fix

Make the account source keep the same never-throws contract as the browser
source, at the two places that break it:

- **`components/history/useHistorySource.ts`:** wrap each account action (list,
  get, remove, clear) so a rejected call resolves to `{ ok: false }`. The
  components and their states stay unchanged.
- **`app/history/actions.ts`:** move `await auth()` inside `asUser`'s `try`, so a
  throwing session check returns `{ ok: false }` and logs only the error code,
  like database errors. Signed out stays `{ ok: false }` with no database call.

Must not break:

- signed-out behavior (the browser source is untouched)
- ownership scoping (the user still comes only from `auth()`)
- the existing History states and copy
- lint, tests and build

No new dependency or abstraction beyond a small wrapper function in the hook
file.

## Build steps

- [x] **1. Never-throwing account source**
  - Make the two changes above.
  - Add Vitest cases:
    - `actions.test.ts`: `auth()` rejecting resolves every action to
      `{ ok: false }`, logs only the code, and never calls the repository
    - a new `useHistorySource.test.ts`: the account wrapper turns a rejected
      action into `{ ok: false }` and passes a resolved result through
      unchanged (actions mocked)
  - **Done when:**
    - `npm test` passes with the new cases
    - lint and `npm run build` pass with an unchanged route table
    - in the dev browser, signed in with a throwaway `+clerk_test` user
      (deleted afterwards), History shows "Your saved analyses couldn't be
      loaded" instead of hanging when the server action request is made to
      fail (blocked with Playwright request routing), and Delete shows the
      same state instead of throwing

## Verify

- `npm run lint`, `npm test`, `npm run build`.
- Browser (dev): the done-when above. Signed out, History still lists this
  browser's analyses.
- Independent review is required (it touches the authenticated server actions).
  `/implement` will ask you to approve a checkpoint commit first.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":3234,"specSha256":"dc841e4a267ca984f58e916bdd63bcb91eb4d1e5e8e554469b7c286d728eac15","branch":"refs/heads/fix/account-history-requests-that-fail-outright","head":"2104ee86df4b82dcfc0200d4a7e9ed360fb69821","baseRef":"refs/heads/main","baseCommit":"7592b9690125c4d4367efaa06eb25b688c3723d5","sourceTree":"40d3f4e61b215ac742fd67b871d9fdb9e230dcc0","landing":"local-merge","absentOptional":[]} -->

## Findings

### account-history-requests-that-fail-outright/F-20 [P2] closed - Account history actions can reject, leaving History stuck on its loading state

**File:** components/history/useHistorySource.ts:24
**Found:** 2026-11-30 by /audit independent (scope: current; lens: quality, tests)
**Why it matters:** `HistoryList` (`components/history/HistoryList.tsx:39,51,58`), `SavedReport` (`SavedReport.tsx:35`) and `SiteTrend` (`SiteTrend.tsx:170`) call `source.list/get/remove/clear` with `.then` or `await` and no `catch`, because they rely on the `StoreResult` contract that `lib/report/history-store.ts` guarantees ("every call resolves to a result instead of throwing"). The `ACCOUNT` source passes the server actions straight through, and a server action call can reject: a network failure or offline tab, a stale action id after a new Vercel deployment, or `auth()` throwing, since `asUser` calls it outside its `try` (`app/history/actions.ts:13`). In those cases the page stays on "Loading history" (or "Loading saved analysis", "Loading trend") forever with an unhandled rejection, and Delete or Clear throws from the click handler, instead of showing the existing "unavailable" state the spec promises for account failures. Database errors themselves are handled correctly.
**Suggested fix:** Wrap the four account functions in `useHistorySource.ts` so a rejection resolves to `{ ok: false }` (for example `const safe = (fn) => (...args) => fn(...args).catch(() => ({ ok: false }))`), and move `await auth()` inside the `try` in `asUser`. Add a Vitest case where `auth` rejects. No current requirement is lost.
**Resolution:** Fixed 2026-11-30 by fix "Account history requests that fail outright": the account source wraps each server action with `neverThrows` (a rejection resolves to `{ ok: false }`), and `asUser` now calls `auth()` inside its `try`. Covered by Vitest (`useHistorySource.test.ts`, the auth-rejects case in `actions.test.ts`) and a dev-browser check with blocked action requests. Awaiting `/audit` re-review. Closed 2026-11-30 by /audit independent (scope: current; lenses: quality, security, performance, tests; range 7592b96..2104ee8): re-examined `components/history/useHistorySource.ts:29-42` and `app/history/actions.ts:12-23`. All four account methods are wrapped, so a rejected server action call resolves to `{ ok: false }` and `HistoryList` (load, Delete, Clear), `SavedReport` and `SiteTrend` reach their existing unavailable state; `auth()` now runs inside the `try`, signed out still returns before any repository call, the user id still comes only from `auth()`, and the log carries only the error code. The browser source is unchanged. New Vitest cases cover the auth-rejects path and both wrapper branches; `npm run lint`, `npm test` (557 passed) and `npm run build` (route table unchanged) pass. No new defect found.

## Independent review

**Status:** passed
**Target commit:** 2104ee86df4b82dcfc0200d4a7e9ed360fb69821
**Base commit:** 7592b9690125c4d4367efaa06eb25b688c3723d5
**Base ref:** main
**Spec hash:** dc841e4a267ca984f58e916bdd63bcb91eb4d1e5e8e554469b7c286d728eac15
**Prepared by:** claude
**Builder model:** claude-opus-5-5
**Requested reviewer:** claude
**Requested model:** claude-opus-5-5
**Requested execution:** automatic
**Requested at:** 2026-11-30T08:33:04Z
**Workflow:** regular
**Check required:** no
**Reviewer adapter:** claude
**Reviewer model:** claude-opus-5-5
**Reviewer context:** fresh subagent
**Actual execution:** automatic
**Reviewed at:** 2026-11-30T08:34:12Z
**Scope:** current
**Lenses:** quality, security, performance, tests
**Verdict:** passed
**Check result:** not-required

### Handoff

Review the active spec and the complete `7592b9690125c4d4367efaa06eb25b688c3723d5..2104ee86df4b82dcfc0200d4a7e9ed360fb69821` delta in a fresh
session or isolated subagent without the builder conversation. Run all Audit lenses from scratch.
Run Check when required above. Do not edit product code, accept findings, or
reuse the existing findings as the review scope.

### Commands

- `git rev-parse HEAD`, `git merge-base main HEAD`, `shasum -a 256 blueprint/context/current-feature.md`, `git status --porcelain --untracked-files=all`: pass (HEAD, merge base and spec hash match the request; only review.md and findings.md differ)
- `npm run lint`: pass
- `npm test`: pass (28 files, 557 tests)
- `npm run build`: pass (route table unchanged: 16 app routes plus proxy)

### Evidence

- Delta reviewed in full: `app/history/actions.ts`, `app/history/actions.test.ts`, `components/history/useHistorySource.ts`, `components/history/useHistorySource.test.ts`, `blueprint/context/current-feature.md`.
- Callers checked: `components/history/HistoryList.tsx:39,51,58`, `components/history/SavedReport.tsx:35`, `components/history/SiteTrend.tsx:170` consume only `useHistorySource`; no other module imports the account actions.
- `asUser` (`app/history/actions.ts:12-23`) calls `auth()` inside its `try`; signed out returns before any repository call; the user id still comes only from `auth()`; the log carries only the error code.
- `neverThrows` (`components/history/useHistorySource.ts:29-33`) wraps all four account methods; the browser source is untouched.
- Spec and changed files contain no ellipsis, em dash, or en dash characters.

### Findings

- F-20 [P2] closed (re-reviewed against the repaired code; defect gone, no new defect)
- No new findings

### Remaining risk

- The dev-browser verification (blocked server action requests with a throwaway Clerk test user) was not re-run; no dev server, database, or Clerk access was used in this review, so runtime behavior of real Next.js server action rejections was not observed.
- `npm run build` was run with the local environment as configured; production deployment behavior (stale action ids after a Vercel deploy) was not observed.
- Dashboard activity helper (`run-state.mjs`) was not run, because this reviewer was restricted to writing only review.md and findings.md.

## Try it now

1. With `npm run dev` running, sign in and open **History**.
2. In your browser's DevTools, open **Network**, set throttling to **Offline**, then click **Delete** on a saved analysis. You see "Your saved analyses couldn't be loaded" instead of nothing happening.
3. Set throttling back to **No throttling** and reload. The list comes back.
