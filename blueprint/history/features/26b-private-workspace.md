# Feature: Private Workspace

**From build-plan:** feature 26b
**Build attempt:** 1
**Status:** verified
**Branch:** feature/private-workspace

## Goal

Signed-in people get their analyses saved to their account in Postgres (Prisma), so
History, saved reports and trends follow them across browsers and devices.
Signed out, everything keeps working exactly as today with this browser's
history. Identity comes only from the Clerk session (`clerkUserId`), never from
anything the browser sends.

Decisions made with the user on 2026-11-30:

- **Saving:** automatic. Every successful report is saved to the account while
  signed in.
- **History when signed in:** account only. History, saved reports
  (`?id=`) and trends (`?site=&strategy=`) read from the account. Signed out they
  read this browser's IndexedDB history, as now.
- **Limit:** the newest **50** analyses per account. Saving a 51st drops the
  oldest (by `savedAt`).
- **Import of existing browser history:** not in this feature.

## In scope

- **Database setup:** Prisma (latest stable 7.x, checked 2026-11-30: `prisma`
  7.10.1; 8.x is still a release candidate) with the Neon driver adapter
  (`@prisma/adapter-neon` 7.10.1), since `DATABASE_URL` points at a Neon
  Postgres database. One model and one migration. A server-only Prisma client
  singleton. `prisma generate` runs on install so Vercel builds have the client.
- **Saving on the server, not from the browser.** The `/report` server
  component already holds the analysis from the cached PageSpeed call. When the
  request has a signed-in Clerk user, it schedules the save with Next's
  `after()` so the response isn't delayed. The browser never uploads report
  data to the account, so a person can't store a fabricated report, and saving
  costs no extra PageSpeed call. A database failure is logged without user ids
  or URLs and never breaks the report.
- **Idempotent saves:** the same analysis (user + URL + device + PSI
  `fetchTime`) is stored once. Reloading a cached report doesn't create a
  duplicate, and the original row keeps its id and `savedAt`, which matches
  `addHistoryEntry`.
- **Limit of 50:** after the insert, one parameterized `DELETE` keeps only the
  user's newest 50. These are two statements, each atomic on its own, not one
  transaction.
  - **Why (changed during `/implement`, 2026-11-30):** from this machine the
    transaction's extra round trips passed Prisma's 5 s transaction timeout
    (`P2028`) and rolled every save back.
  - **If the trim fails:** the list still shows only the newest 50, and the next
    save trims again.
- **Browser save when signed in:** `SaveToHistory` skips the IndexedDB save
  while a user is signed in and saves as now when signed out. It waits until
  Clerk has loaded, so a signed-in person's analyses don't land in a shared
  browser's local history.
- **Account history API (server actions)** in `app/history/actions.ts`:
  - `listAccountHistory()`: the newest 50, newest first, as summaries
  - `getAccountHistoryEntry(id)`: one full saved analysis
  - `deleteAccountHistoryEntry(id)` and `clearAccountHistory()`
  - Each reads `auth().userId` and scopes every query by it. Signed out, each
    returns `{ ok: false }`.
  - `id` is untrusted and must be a UUID, otherwise the result is `missing`.
  - Another user's id behaves exactly like a missing one.
  - Results use the existing `StoreResult` shape (`{ ok: true, value } | { ok: false }`),
    so the History components keep their states.
- **Validated reads:** rows are rebuilt as `HistoryEntry` through the existing
  `parseHistoryEntry` (Zod `psiResponseSchema`), so a bad row is skipped instead
  of rendered.
- **Small list payload:** a list of 50 full snapshots would be several MB. Each
  row therefore also stores a `summary`: a reduced snapshot holding only the
  category scores and the lab-metric audits that `HistoryList` and `SiteTrend`
  read (`extractCategoryScores`, `extractLabMetrics`). It's built at save time,
  and the list selects `summary` only. The full `snapshot` is read only by
  `getAccountHistoryEntry`.
- **One history source for the UI:** a small client hook picks the account
  actions when signed in, IndexedDB when signed out, and a loading state while
  Clerk loads. `HistoryList`, `SavedReport` and `SiteTrend` use it instead of
  importing `history-store` directly.
- **Copy:**
  - The History intro says "Your last 50 analyses in your account" when signed
    in, and keeps "Your last 20 analyses in this browser" when signed out.
  - The Clear confirm names the account or the browser.
  - The `/account` note changes from "coming next" to saying analyses are saved
    to the account and linking History.
- **Config and docs:**
  - `.env.example` gets `DATABASE_URL=` with an empty value and a comment.
  - The README Environment table and Deploy steps add `DATABASE_URL` and the
    migration step.
  - With your approval during `/implement`:
    - add `DATABASE_URL` to Vercel Production and Preview (value piped from
      `.env.local`, never printed)
    - apply the migration to the database the deployed site uses

## Out of scope

- Importing existing browser history into the account.
- Deleting a person's rows when their Clerk account is deleted (needs a Clerk
  webhook). It's noted as a follow-up.
- Scheduled monitoring (23b), projects (24), shareable links (25).
- Changing the browser history limit (stays 20) or the cache lifetime.
- Plans, tiers or quotas.

## Build loop

`workflow.stepReview` is `feature`: build all steps, then one review packet.
`workflow.checkpointCommits` is `disabled`, so no per-step commits. Independent
review is required (authentication, user data, a database, external side
effects), so `/implement` asks you to approve a review checkpoint commit before
it starts. `/complete` makes the final feature commit.

## Build steps

- [x] **1. Prisma and the database**
  - Install `prisma` (dev) and `@prisma/client` and `@prisma/adapter-neon` (plus
    its peer `@neondatabase/serverless` if npm asks), pinned to the 7.10.x line.
  - Add `prisma/schema.prisma` and `prisma.config.ts`. Confirm against the
    installed version how Prisma 7 loads `DATABASE_URL`: `.env.local` isn't read
    by default, so load it explicitly for local CLI use.
  - Add the generated-client output to `.gitignore` if it's generated into the
    repo.
  - Add `"postinstall": "prisma generate"`.
  - Add `lib/workspace/db.ts`, a `server-only` singleton that reuses one client
    in dev hot reload.
  - Before applying anything, confirm with the user which Neon database or
    branch `.env.local` points at. Then create the first migration with
    `prisma migrate dev` against that development database.
  - **Done when:**
    - the migration exists under `prisma/migrations/` and applies cleanly
    - `npm run build` passes with an unchanged route table
    - no connection string appears in any file, log or output

- [x] **2. Workspace data layer (pure helpers plus repository)**
  - `lib/workspace/summary.ts`: `toSummarySnapshot(snapshot)`, which keeps
    category scores and the metric audits `extractLabMetrics` reads, and still
    passes `psiResponseSchema`.
  - `lib/workspace/saved-analyses.ts` (`server-only`), where every function takes
    `clerkUserId` first:
    - `saveAnalysis`: an idempotent insert, then trimming to 50 (see Limit of
      50 above)
    - `listAnalyses`: summaries, newest 50
    - `getAnalysis(id)`
    - `deleteAnalysis(id)`
    - `clearAnalyses()`
  - Rows map to `HistoryEntry` through `parseHistoryEntry`.
  - **Done when:**
    - Vitest covers `toSummarySnapshot`: scores and lab metrics match the full
      snapshot, and the output is small and passes the schema
    - Vitest covers the row-to-entry mapping (invalid rows dropped) and the
      trim selection, with Prisma mocked: deletes beyond the newest 50, scoped
      to the user
    - `npm test` passes

- [x] **3. Save reports to the account**
  - In `app/report/page.tsx`, after a successful result:
    `const { userId } = await auth()`, and if signed in,
    `after(() => saveAnalysis(userId, ...))` with `toHistorySnapshot(result.data)`.
    Errors are caught and logged generically.
  - `SaveToHistory` skips the IndexedDB save when `useAuth()` reports a
    signed-in user, and waits for `isLoaded`.
  - **Done when**, in the dev browser with a throwaway `+clerk_test` user
    (deleted afterwards, along with their rows):
    - analyzing a site while signed in creates one row for that user, and
      reloading the report doesn't add a second
    - signed in, IndexedDB gets no new entry
    - signed out, IndexedDB saves as before and no row is written
    - `/report` stays ◐ and `/` stays ○ in the build

- [x] **4. Account-backed History, saved reports and trends**
  - `app/history/actions.ts` server actions (list, get, delete, clear), as
    described under In scope.
  - A `useHistorySource()` hook in `components/history/`.
  - `HistoryList`, `SavedReport` and `SiteTrend` switch to the hook. The
    intro, list limit text and Clear confirm copy follow the source.
  - **Done when**, in the dev browser:
    - signed in, History lists account analyses
    - opening one renders the full saved report with no PageSpeed call
    - the trend for a site and device shows its runs
    - delete and clear change the account rows
    - signed out, the same pages show only browser history
    - a made-up or another user's `?id=` shows the existing "missing" state
    - Vitest covers the actions' input validation and signed-out
      `{ ok: false }`, with `auth` and the repository mocked

- [x] **5. Account copy, config and docs**
  - Update the `/account` note and the `.env.example` comment and empty
    `DATABASE_URL=`.
  - Update the README (Environment table, Deploy steps, the migration command,
    and a troubleshooting row for a missing `DATABASE_URL`).
  - With your approval: set `DATABASE_URL` on Vercel Production and Preview,
    piped from `.env.local` and never printed. Then run `prisma migrate deploy`
    against the database production uses (confirm which one first).
  - **Done when:**
    - lint, `npm test` and `npm run build` pass
    - `vercel env ls` shows `DATABASE_URL` for Production and Preview
    - `prisma migrate status` reports the database up to date

## Files / areas

- **New:**
  - `prisma/schema.prisma`, `prisma/migrations/*`, `prisma.config.ts`
  - `lib/workspace/db.ts`, `lib/workspace/summary.ts` (+ test)
  - `lib/workspace/saved-analyses.ts` (+ test)
  - `app/history/actions.ts` (+ test)
  - `components/history/useHistorySource.ts`
- **Edited:**
  - `package.json`, `package-lock.json`, `.gitignore` (if needed), `.env.example`, `README.md`
  - `app/report/page.tsx`, `components/report/SaveToHistory.tsx`
  - `components/history/HistoryList.tsx`, `SavedReport.tsx`, `SiteTrend.tsx`, `HistoryView.tsx` (intro copy)
  - `app/account/page.tsx`, `app/history/page.tsx` (comment only)
- **Unchanged:**
  - `proxy.ts` (History and Report stay public)
  - `lib/report/history.ts` and `history-store.ts` (reused as is)
  - `lib/pagespeed/*`

## Data / contracts

Prisma model (Postgres):

```prisma
enum Strategy {
  mobile
  desktop
}

model SavedAnalysis {
  id          String   @id @default(uuid()) @db.Uuid
  clerkUserId String
  url         String   // normalized by parseWebsiteUrl
  strategy    Strategy
  analyzedAt  String   // PSI lighthouseResult.fetchTime, stored verbatim so it matches the snapshot exactly
  savedAt     DateTime @default(now())
  snapshot    Json     // toHistorySnapshot(psi): full saved report
  summary     Json     // toSummarySnapshot(snapshot): scores + lab metrics for lists and trends

  @@unique([clerkUserId, url, strategy, analyzedAt])
  @@index([clerkUserId, savedAt(sort: Desc)])
}
```

- **Mapping to `HistoryEntry`:**
  - `v: 1`, `id`, `url`, `strategy`, `analyzedAt`
  - `savedAt` as an ISO string
  - `snapshot` is the full snapshot for `get` and the summary for `list`
  - every row goes through `parseHistoryEntry`
- **Ownership:** every read, delete and trim has `where: { clerkUserId }`.
  Deletes use `deleteMany({ where: { id, clerkUserId } })`, so another user's id
  is a no-op. Nothing accepts a user id from the client.
- **Server actions:**
  - `listAccountHistory(): Promise<StoreResult<HistoryEntry[]>>`
  - `getAccountHistoryEntry(id: string): Promise<StoreResult<HistoryEntry | null>>`
  - `deleteAccountHistoryEntry(id: string): Promise<StoreResult<void>>`
  - `clearAccountHistory(): Promise<StoreResult<void>>`
  - Signed out, or on any database error, they return `{ ok: false }`, which
    the UI shows as the existing "unavailable" state.
- **Limit:** `ACCOUNT_HISTORY_LIMIT = 50`, enforced at save time.
- **Env:** `DATABASE_URL` is server-only and never logged.

## Testing

- **Vitest (`npm test`):**
  - `toSummarySnapshot`
  - row mapping and validation
  - the trim and ownership query shapes (Prisma mocked)
  - server action input validation and signed-out results (`auth` mocked)
- **Browser (dev server you start):** the steps 3 and 4 done-whens with a
  throwaway `+clerk_test` user, deleted afterwards along with their rows.
- **Not covered automatically:** real Postgres behavior in tests (no test
  database), and Google sign-in.

## Notes for the AI

- Never print, log or commit `DATABASE_URL` or other secrets. Check only its
  shape. Pipe values into the Vercel CLI from `.env.local`.
- Migrations, Vercel env changes and anything touching the production database
  need the user's approval in the moment.
- Keep `/` and other static routes static. `auth()` is only called inside the
  existing dynamic `/report` Suspense boundary (after `await connection()`,
  because the cached report can resolve during prerender and Clerk reads the
  clock) and in server actions.
- Reuse `toHistorySnapshot`, `parseHistoryEntry`, `historyKey` and
  `StoreResult`. Don't fork the history types.
- Writing standard: no em dash, en dash or ellipsis characters in new docs,
  comments or copy.
- Verify baseline: `npm run lint`, `npm test` (538 tests) and `npm run build`
  passed on `main` at `96d6e18` during the previous `/complete`.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":14198,"specSha256":"a62f8bd1d87ecbe44c3cd300456746aa31e948a0772616e6812bef9c08ab9844","branch":"refs/heads/feature/private-workspace","head":"5ad58a01c8d51ad8e57016f4fd6a62a544c01d84","baseRef":"refs/heads/main","baseCommit":"96d6e180488bcaa4ce3dc9523fba7dfe6eff681a","sourceTree":"ce125663e4ed44663cfbf8cd8628c05fd53d5f58","landing":"local-merge","absentOptional":[]} -->

## Findings

- None resolved by this feature. The review added F-20 (P2) and F-21 (P3), both open; they stay in the live ledger with F-07, F-09, F-10, F-12, F-13, F-17, F-18 and F-19.

## Independent review

**Status:** passed
**Target commit:** 5ad58a01c8d51ad8e57016f4fd6a62a544c01d84
**Base commit:** 96d6e180488bcaa4ce3dc9523fba7dfe6eff681a
**Base ref:** main
**Spec hash:** a62f8bd1d87ecbe44c3cd300456746aa31e948a0772616e6812bef9c08ab9844
**Prepared by:** claude
**Builder model:** claude-opus-5-5
**Requested reviewer:** claude
**Requested model:** claude-opus-5-5
**Requested execution:** automatic
**Requested at:** 2026-11-30T08:06:26Z
**Workflow:** regular
**Check required:** no
**Reviewer adapter:** claude
**Reviewer model:** claude-opus-5-5
**Reviewer context:** fresh subagent
**Actual execution:** automatic
**Reviewed at:** 2026-11-30T08:10:00Z
**Scope:** current
**Lenses:** quality, security, performance, tests
**Verdict:** passed
**Check result:** not-required

### Handoff

Review the active spec and the complete `96d6e180488bcaa4ce3dc9523fba7dfe6eff681a..5ad58a01c8d51ad8e57016f4fd6a62a544c01d84` delta in a fresh
session or isolated subagent without the builder conversation. Run all Audit lenses from scratch.
Run Check when required above. Do not edit product code, accept findings, or
reuse the existing findings as the review scope.

### Commands

- `git rev-parse HEAD`, `git merge-base main HEAD`, `shasum -a 256 blueprint/context/current-feature.md`, `git status --porcelain --untracked-files=all`: pass (target, base and spec hash match; only blueprint/context/review.md differed)
- `npm run lint`: pass
- `npm test`: pass (27 files, 554 tests)
- `npm run build`: pass (`/` and `/history` static, `/report` and `/account` partial prerender)

### Evidence

- Reviewed the full 96d6e18..5ad58a0 delta (29 files) against the 26b spec, excluding package-lock.json contents and the git-ignored generated Prisma client in lib/workspace/generated.
- Ownership: every read, delete, clear and trim in lib/workspace/saved-analyses.ts is scoped by the `clerkUserId` taken from `auth()` in app/history/actions.ts or lib/workspace/save-report.ts; no function accepts a user id from the client; deletes use `deleteMany({ where: { id, clerkUserId } })`.
- The trim in `trimToLimit` uses the `Prisma.sql` tagged template, so the user id and limit are bound parameters (confirmed by the existing test on `query.values`).
- Client ids are validated as UUIDs before any query in `getAnalysis` and `deleteAnalysis`; a non-string or foreign id returns missing or is a no-op.
- Logging: both catch paths log only `error.code`; db.ts never logs the connection string; .env.example and README hold no secret values.
- Rendering: `auth()` runs only after `await connection()` inside the existing `/report` Suspense boundary and in server actions; proxy.ts matcher covers the History server action POSTs; the build route table is unchanged.
- History UI: loading while Clerk loads, account or browser copy, account-specific unavailable and missing states; list payload uses the summary column only.
- The two ellipsis characters in components/history are pre-existing copy moved by the diff, not new copy.

### Findings

- F-20 [P2] open: account history actions can reject (network, deployment skew, `auth()` throw), leaving History stuck on loading
- F-21 [P3] open: no automated test for saveReportToAccount or the signed-in SaveToHistory skip
- F-19 re-examined (no ellipsis in the live 26b spec), remains open
- No P0 or P1 findings

### Remaining risk

- Live Neon/Postgres behavior was not observed: migration application, the unique-index idempotency, the trim DELETE under real data, and Neon driver adapter connectivity (WebSocket availability) on the Vercel Node runtime.
- Browser behavior was not observed: Clerk loading and sign-in or sign-out transitions on History, the IndexedDB skip while signed in, and the missing state for a foreign id. No dev server was started by this review.
- Vercel runtime was not observed: `after()` completion for the deferred save, `DATABASE_URL` presence in Production and Preview, and `postinstall` prisma generate on Vercel builds.
- `/check` was not required and was not run.

## Try it now

1. With `npm run dev` running, sign in, analyze a site, then open **History**. It says "Your last 50 analyses in your account" and lists the report.
2. Open the saved report. It shows "Saved analysis from" with the run date and makes no new PageSpeed call.
3. Sign out and open History. You see only this browser's history, without what you saved while signed in.
4. After deploying, repeat step 1 on https://webpulse-zeta.vercel.app and note how quickly the saved report opens.
