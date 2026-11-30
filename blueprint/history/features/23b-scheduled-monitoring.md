# Feature: Scheduled Monitoring

**From build-plan:** feature 23b
**Build attempt:** 1
**Status:** verified
**Branch:** feature/scheduled-monitoring

## Goal

Signed-in people can pick up to three websites to monitor. WebPulse re-checks
each one on the server once a day, on the chosen device (or both), and saves
each result to their account. The runs show up in History and feed the
existing performance trends (23a), so a site's scores build a daily history
without anyone clicking "Re-check".

Decisions made with the user on 2026-11-30:

- **Frequency:** daily. Vercel Hobby allows scheduled jobs at most once a day.
- **Limit:** up to **3 websites** per account. Each is checked on mobile,
  desktop or both, so an account makes at most 6 checks a day.
- **Retention:** automatic runs are marked as such. They keep their own
  newest **30 per website and device**, separate from the newest 50 manual
  analyses, which they never push out.
- **Alerts:** none in this feature. Each monitor shows when it was last
  checked and whether that check worked. Email alerts are a possible later
  feature.

## In scope

- **Data:**
  - A `Monitor` model: one row per user, website and device.
  - A `source` on `SavedAnalysis` (`manual` or `monitor`). Existing rows
    become `manual`.
  - One migration. It's applied with your approval: it changes the single
    shared Neon database the live site uses.
- **Managing monitors on `/account`** (already protected). A "Monitored
  websites" section has:
  - **List:** each monitor's website, its device(s), the last check time, and
    the last result (checked, failed with a plain reason, or "not checked yet").
  - **Add form:** a website URL plus a device choice (Mobile, Desktop or Both),
    validated with the existing `parseWebsiteUrl`.
  - **Remove:** removes the website's monitor rows. Runs already saved stay in
    History, where they can be deleted as usual.
  - **Errors, shown inline:** an invalid URL, the 3-site limit, an
    already-monitored site and device, and an unexpected failure. Each uses the
    existing form-error patterns: a labelled input, `aria-describedby`, focus
    on the error, and an `aria-live` status.
- **Server actions** in `app/account/actions.ts`:
  - `addMonitor(formData)`, `removeMonitor(url)`
  - The list is read by the `/account` server component through
    `lib/workspace/monitors.ts` with the session user (changed during
    `/implement`: no list action is needed)
  - The user comes only from `auth()`. Every query is scoped to that user, and
    all input is validated on the server.
  - The 3-site limit counts distinct URLs and is enforced on the server.
- **The daily job:** `vercel.json` registers a Vercel cron that calls
  `GET /api/cron/monitor` once a day at 06:00 UTC.
  - The route accepts only `Authorization: Bearer <CRON_SECRET>`, compared in
    constant time. A missing `CRON_SECRET` refuses every request, and a wrong
    one gets 401 with no other detail.
  - It picks the monitors that are due (never checked, or last checked more
    than 20 hours ago), oldest first.
  - It runs fresh PageSpeed analyses with the existing `runPageSpeed`, a few
    at a time, until a time budget below the route's `maxDuration` runs out.
    Monitors left over are first in line on the next day's run.
  - A `rate_limited` (HTTP 429, which includes quota) or `not_configured` (bad
    key) error stops the batch early, so it doesn't spend the rest of the quota
    on failures. The PageSpeed client has no separate `quota` kind.
  - It returns a small JSON summary (counts only).
  - Logs carry counts and error kinds only: no URLs, user ids or keys.
- **Saving a run:**
  - **Success:** save the analysis with `source: monitor` through the existing
    `toHistorySnapshot`, and trim that user's `monitor` runs for that website
    and device to the newest 30. Record `lastRunAt` and `lastStatus: ok`.
  - **Failure:** record `lastRunAt`, `lastStatus: failed` and the PageSpeed
    error kind. Nothing is saved to History.
- **Manual retention unchanged in meaning:** the existing trim to 50 now
  counts only `manual` rows.
- **History:**
  - The list shows manual analyses plus only the newest automatic run per
    website and device, marked with an "Automatic" badge.
  - Trends and the "Trend (N)" count use every run, manual and automatic.
  - When the account has automatic runs, a note above the list says: "Daily
    checks for monitored websites show their latest run here. Open Trend to see
    every run." This replaces the planned intro-copy change, because the intro
    doesn't know the entries.
  - The account list returns up to 50 manual and 180 automatic summaries,
    about 1.4 KB each.
- **Config and docs:**
  - **`.env.example`:** add `CRON_SECRET=` with no value.
  - **README:** cover the cron, `CRON_SECRET`, the Hobby once-a-day limit, and
    how to trigger a run by hand with `curl` and the secret.
  - **Vercel (your approval in the moment):** add `CRON_SECRET` to Production
    and Preview. The value is generated locally and piped in, never printed.

## Out of scope

- Email or other alerts, and "score dropped" rules.
- Choosing the frequency or time per monitor, and anything more often than
  daily.
- Removing monitors and runs when a Clerk account is deleted (needs a Clerk
  webhook). It's already listed as a follow-up from 26b. Until then, a deleted
  user's monitors keep using up to 6 checks a day.
- Projects (24), sharing (25) and plans or tiers.
- Monitoring for signed-out users.

## Build loop

`workflow.stepReview` is `feature`: build all steps, then one review packet.
`workflow.checkpointCommits` is `disabled`, so no per-step commits. Independent
review is required (authentication, user data, a database migration, a secret,
external API calls on a schedule), so `/implement` asks you to approve a review
checkpoint commit before it starts. `/complete` makes the final feature commit.

## Build steps

- [x] **1. Schema and migration**
  - Add `Monitor` and `SavedAnalysis.source` (see Data / contracts).
  - Create the migration with `prisma migrate dev --create-only`, review its
    SQL, then apply it after your approval.
  - **Done when:**
    - `prisma migrate status` is up to date
    - existing rows read as `manual`
    - `npm run build` passes with an unchanged route table

- [x] **2. Monitor data layer**
  - `lib/workspace/monitors.ts` (`server-only`): list, add (with the 3-site
    limit), remove, `listDueMonitors(now, limit)`, `recordRun`, every function
    scoped by `clerkUserId`.
  - Change `saveAnalysis` to take a `source`. The manual trim counts only
    `manual` rows; a new monitor trim keeps the newest 30 `monitor` rows per
    user, website and device.
  - **Done when:** Vitest (Prisma mocked) covers:
    - the limit counting distinct URLs, including adding a second device to an
      existing site
    - duplicate handling
    - due selection (null or older than 20 h, oldest first)
    - both trims keeping to their own `source`
    - user scoping on every query
    - and `npm test` passes

- [x] **3. The daily run**
  - `lib/workspace/run-monitors.ts`: the batch runner with injected PSI, clock
    and save functions, a concurrency of 3, a time budget, and stopping on
    `rate_limited` or `quota`.
  - `app/api/cron/monitor/route.ts`: secret check, `maxDuration` 300, budget
    about 240 s, summary response.
  - The cron entry in `vercel.json`.
  - **Done when:**
    - Vitest covers success saves plus `recordRun(ok)`, failure records the
      error kind without saving, a rate limit stops the batch, the budget stops
      new work, and the route returns 401 for a missing or wrong secret and
      refuses without `CRON_SECRET`
    - with the dev server running, a local `curl` with the secret against a
      throwaway user's single monitor saves one automatic run (user and rows
      deleted afterwards)

- [x] **4. Monitors on `/account`**
  - The "Monitored websites" section, the add form, remove, and the
    server-action error handling described under In scope.
  - **Done when**, in the dev browser with a throwaway `+clerk_test` user:
    - adding a site with Both shows two devices and "not checked yet"
    - a 4th site shows the limit error inline with focus on it
    - an invalid URL shows the existing URL message
    - remove deletes it
    - signed out, `/account` still redirects to sign-in
    - Vitest covers the actions' validation, limit and signed-out results

- [x] **5. History shows automatic runs**
  - In `HistoryList`, collapse automatic runs to the newest one per website
    and device, with an "Automatic" badge.
  - Update the intro copy. The trend page and its counts include every run.
  - The account list returns both sources (summaries only).
  - **Done when:**
    - Vitest covers the collapse helper
    - in the dev browser, after the step 3 run, History shows one automatic
      entry and the trend counts every run

- [x] **6. Config, docs and Vercel**
  - `.env.example`, README, and `CRON_SECRET` on Vercel (with your approval).
  - **Done when:**
    - lint, `npm test` and `npm run build` pass
    - `vercel env ls` lists `CRON_SECRET` for Production and Preview
    - the build output includes `/api/cron/monitor` as a dynamic route

- [x] **7. Review repairs (F-22, F-23, F-24)**
  - **F-22:** the review checkpoint picked up Playwright console logs. The
    unpushed checkpoint was uncommitted, the logs deleted, and
    `/.playwright-mcp/` added to `.gitignore`. Checkpoints stage named paths
    only.
  - **F-23:** after inserting, `addMonitor` counts the user's distinct
    websites again. If a concurrent add pushed the count past the limit, it
    removes the website it just added and returns `limit`. Both racing adds may
    then fail, which is safe.
  - **F-24**, the user's decision on 2026-11-30: each automatic save also keeps
    only the account's newest 180 automatic runs overall (3 websites x 2
    devices x 30). Runs from removed monitors age out and can't crowd the
    History list.
  - **Done when:**
    - Vitest covers the race rollback and the account-wide automatic cap
    - lint, `npm test` and `npm run build` pass
    - no `.playwright-mcp` path is staged

## Files / areas

- **New:**
  - `prisma/migrations/<timestamp>_monitors/`
  - `lib/workspace/monitors.ts` and `lib/workspace/run-monitors.ts`, each with a test
  - `app/api/cron/monitor/route.ts` (+ test)
  - `app/account/actions.ts` (+ test)
  - `components/account/MonitorsSection.tsx`, plus the add form as a client component
  - `vercel.json`
- **Edited:**
  - `prisma/schema.prisma`
  - `lib/workspace/saved-analyses.ts` (+ test)
  - `lib/workspace/save-report.ts` (passes `manual`)
  - `app/account/page.tsx`
  - `components/history/HistoryList.tsx`, `HistoryView.tsx`
  - `lib/report/history.ts`: an optional `source` on `HistoryEntry`, with
    browser entries treated as manual
  - `.env.example`, `README.md`
- **Unchanged:**
  - `proxy.ts`: `/api/cron/monitor` is left out of `auth.protect()` because it
    authenticates with the cron secret
  - `lib/pagespeed/*` (reused as is)
  - the browser history store

## Data / contracts

```prisma
enum AnalysisSource {
  manual
  monitor
}

model SavedAnalysis {
  // existing fields unchanged
  source AnalysisSource @default(manual)

  @@index([clerkUserId, source, savedAt(sort: Desc)])
}

model Monitor {
  id            String    @id @default(uuid()) @db.Uuid
  clerkUserId   String
  url           String    // normalized by parseWebsiteUrl
  strategy      Strategy
  createdAt     DateTime  @default(now())
  lastRunAt     DateTime?
  lastStatus    MonitorStatus?
  lastErrorKind String?   // a PageSpeedErrorKind, never a raw message

  @@unique([clerkUserId, url, strategy])
  @@index([lastRunAt])
}

enum MonitorStatus {
  ok
  failed
}
```

- **Limits:**
  - `MONITOR_SITE_LIMIT = 3`, counting distinct `url` values per user
  - `MONITOR_RUNS_KEPT = 30`, per user, `url` and `strategy` with
    `source = monitor`
  - `ACCOUNT_HISTORY_LIMIT = 50`, now counting `source = manual` only
- **Due rule:** `lastRunAt IS NULL OR lastRunAt < now - 20 hours`, ordered by
  `lastRunAt` with nulls first, then `createdAt`.
- **`HistoryEntry`:** gains an optional `source: "manual" | "monitor"`. Browser
  entries have none and count as manual. `parseHistoryEntry` accepts only
  those two values.
- **`addMonitor(formData)`:**
  - fields `url` and `device` (`mobile`, `desktop` or `both`)
  - returns `{ ok: true } | { ok: false, field?: "url" | "device", message }`
  - messages:
    - "Enter a valid public website address." (from `URL_MESSAGES`)
    - "You can monitor up to 3 websites. Remove one to add another."
    - "This website is already monitored on that device."
    - "Something went wrong. Try again."
- **`removeMonitor(url)`:** deletes the caller's rows for that URL. Unknown or
  someone else's URLs are a no-op.
- **Cron route:**
  - `200 { checked, saved, failed, skipped, stoppedEarly }`
  - `401 {}` on a wrong or missing secret
  - `503 {}` when `CRON_SECRET` isn't configured
  - Always `Cache-Control: no-store`.
- **Env:** `CRON_SECRET` is server-only, at least 32 random characters,
  generated with `openssl rand -hex 32`, and never logged.

## Testing

- **Vitest (`npm test`):**
  - the monitor data layer and both trims (Prisma mocked)
  - the batch runner (PSI, clock and save injected)
  - the cron route's auth
  - the account actions' validation and limit (`auth` mocked)
  - the History collapse helper
  - `parseHistoryEntry` with `source`
- **Dev, with a server you start:** the step 3 `curl` run and the step 4 and 5
  browser checks, using a throwaway `+clerk_test` user. The user, their
  monitors and their rows are deleted afterwards.
- **Not covered:**
  - Vercel actually firing the cron on schedule (check the Vercel Cron Jobs
    tab after deploying)
  - long runs at scale

## Implementation notes (2026-11-30)

- **Secret check:** the constant-time check lives in `lib/workspace/cron-auth.ts`,
  because Next.js route files may only export route fields.
- **Time budget:** 200 s against `maxDuration` 300, which leaves room for one
  60 s PageSpeed timeout.
- **Device guard:** `addMonitor` checks the device with `Object.hasOwn`, so
  `constructor` or `__proto__` can't pick an inherited value.
- **The add form:** it submits through `onSubmit` with `startTransition`, so a
  failed add keeps the typed URL. React resets forms after a form action.
- **PageSpeed's own cache:** PageSpeed may return its cached result for a
  minute or two. A manual report opened right after a monitor run can then
  share that run's fetch time, so it's stored once, as the monitor run (the
  unique key is user, URL, device and fetch time).

## Notes for the AI

- Never print or log `CRON_SECRET`, `DATABASE_URL` or the PageSpeed key.
  Generate the secret locally, pipe it to `vercel env add`, and append it to
  `.env.local` without echoing it.
- The migration, the Vercel env change and anything that touches the shared
  database need the user's approval in the moment.
- Avoid Prisma interactive transactions, which hit the 5 s timeout from this
  machine in 26b. Use single statements, or `$transaction([...])` batches only
  when they're short.
- From this machine, Neon is slow (about 25 KB/s). Use long waits in browser
  checks, and don't treat slowness as a failure.
- The cron route must not depend on `auth()`. It acts on stored `clerkUserId`
  values from the `Monitor` table, which is the trusted source for that job.
- Keep `/` and other static routes static. `/account` is already partially
  prerendered.
- Writing standard: no em dash, en dash or ellipsis characters in new docs,
  comments or copy.
- Verify baseline: `npm run lint`, `npm test` (557 tests) and `npm run build`
  passed on `main` at `0b8c13b` during the previous `/complete`.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":15903,"specSha256":"9ce47e1f807dbc5b4f08560df59b78ea1aaf9b90f14551db0341baabc15940e5","branch":"refs/heads/feature/scheduled-monitoring","head":"0a43ae3fbfda351dfd02b6ce371d166ef9179183","baseRef":"refs/heads/main","baseCommit":"0b8c13bacccaace610d6eecb6700dbbd53efea0b","sourceTree":"bbe4e679390752ba46b0c98a16d3053d96d085b1","landing":"local-merge","absentOptional":[]} -->

## Findings

### 23b/F-22 [P1] closed - Personal browser console logs are committed in the review checkpoint

**File:** .playwright-mcp/console-2026-11-30T09-08-42-092Z.log:1
**Found:** 2026-11-30 by /audit independent (scope: current; lens: security, quality)
**Why it matters:** Checkpoint `4c128f8` adds two Playwright MCP console logs (`.playwright-mcp/console-2026-11-30T09-08-42-092Z.log` and `console-2026-11-30T09-19-41-057Z.log`). They are unrelated to Scheduled Monitoring. The first one records a personal Google browsing session: Google sign-in and password-challenge URLs with session parameters, Google account settings pages (personal info, security, home address) and an AdSense onboarding URL that carries the account's publisher id. Nothing in `.gitignore` excludes `.playwright-mcp/`. `/complete` would merge this into `main`, after which removing it means rewriting history. Values are deliberately not reproduced here.
**Suggested fix:** Remove both files from the checkpoint (`git rm --cached`, then a new approved review checkpoint that does not contain them) and add `/.playwright-mcp/` to `.gitignore`. No current requirement is lost.
**Resolution:** Fixed 2026-11-30 in /implement: the unpushed checkpoint 4c128f8 was uncommitted with `git reset --soft`, both `.playwright-mcp` logs were unstaged and deleted from disk (contents not read), `/.playwright-mcp/` was added to `.gitignore`, and the new checkpoint stages named paths only. Awaiting `/audit` re-review. Closed 2026-11-30 by /audit independent (scope: current, target 0a43ae3): `git ls-tree -r --name-only 0a43ae3` has no `.playwright-mcp` path, no log file and no `.env` file other than `.env.example`; `0b8c13b..0a43ae3` is a single commit whose 26 changed paths all belong to the feature; `.gitignore:48` (at HEAD and at the target) excludes `/.playwright-mcp/`; no `.playwright-mcp` directory exists in the working tree. No new defect from the repair.

### 23b/F-23 [P2] closed - The 3-site monitor limit can be exceeded by concurrent adds

**File:** lib/workspace/monitors.ts:50
**Found:** 2026-11-30 by /audit independent (scope: current; lens: security, performance)
**Why it matters:** `addMonitor` reads the user's rows with `findMany` (line 48), checks the distinct-site count (line 50), and inserts with a separate `createMany` (line 55). Nothing makes the check and insert atomic, and the unique key is per user, URL and device, so it does not bound the site count. Parallel `addMonitor` server-action calls for different URLs all read the same count and all insert, so one signed-in account can hold more than 3 websites. The spec requires the limit to be "enforced on the server", and each extra monitor spends the app's single PageSpeed quota and the cron run's shared daily capacity (about 200 s at concurrency 3 for every account), which pushes other users' monitors to later days.
**Suggested fix:** After `createMany`, re-count the user's distinct URLs; if it now exceeds `MONITOR_SITE_LIMIT` and the URL was new, delete the rows just inserted for that URL and return `limit`. Alternatively run a short `$transaction([...])` batch that takes `pg_advisory_xact_lock(hashtext(clerkUserId))` before a conditional `INSERT ... SELECT ... WHERE (SELECT count(DISTINCT url) ...) < 3`. Add a test for the over-limit outcome. No current requirement is lost.
**Resolution:** Fixed 2026-11-30 in /implement: `addMonitor` recounts distinct websites after inserting a new one and removes it again (returning `limit`) when a concurrent add pushed the account past `MONITOR_SITE_LIMIT`. Covered by Vitest (race rollback and within-limit cases). Awaiting `/audit` re-review. Closed 2026-11-30 by /audit independent (scope: current, target 0a43ae3): `lib/workspace/monitors.ts:60-69` recounts distinct URLs after `createMany` only when the website was new, and deletes that website's rows and returns `limit` when the count exceeds `MONITOR_SITE_LIMIT`, so concurrent adds can no longer leave more than 3 websites (both racing adds may roll back, as the spec step 7 accepts). Tests at `lib/workspace/monitors.test.ts:54-67` cover rollback and the within-limit case. No new defect found.

### 23b/F-24 [P3] closed - Runs from removed monitors are never trimmed and can crowd the monitor list cap

**File:** lib/workspace/saved-analyses.ts:20
**Found:** 2026-11-30 by /audit independent (scope: current; lens: performance, quality)
**Why it matters:** `trimMonitorRuns` runs only when a new monitor run is saved for the same user, URL and device. Removing a monitor keeps its runs by design, but they are then never trimmed, so each website a user has ever monitored can keep up to 30 runs per device. `listAnalyses` caps monitor summaries at `MONITOR_LIST_LIMIT` (180 = 30 x 3 sites x 2 devices), which assumes only the current 3 sites have runs. Once leftovers from removed sites exist, the newest 180 can push older runs of current monitors out of the list and out of the Trend counts the spec says use every run, and the oldest leftovers become invisible in History (deletable only through Clear all).
**Suggested fix:** Either accept this as the documented consequence of keeping runs after Remove, or cap all `monitor` rows per user (for example a second trim to `MONITOR_LIST_LIMIT` on each monitor save, matching the list query). Needs the user's decision because it changes how long runs from removed sites are kept.
**Resolution:** Fixed 2026-11-30 in /implement, by the user's decision (cap all automatic runs): each monitor save also runs `trimMonitorAccount`, keeping the account's newest 180 automatic runs (3 x 2 x 30) across every website, so runs of removed monitors age out. Covered by Vitest. Awaiting `/audit` re-review. Closed 2026-11-30 by /audit independent (scope: current, target 0a43ae3): `lib/workspace/saved-analyses.ts:81-86` runs `trimMonitorRuns` then `trimMonitorAccount` on every monitor save; `trimMonitorAccount` (lines 91-102) is parameterized, user-scoped, touches only `source = 'monitor'`, and keeps `MONITOR_ACCOUNT_LIMIT` (180), the same value `listAnalyses` takes for monitor rows (line 150), so list cap and retention agree. Tests at `lib/workspace/saved-analyses.test.ts` ("monitor account cap") cover it. Manual rows are untouched. No new defect found.

## Independent review

**Status:** passed
**Target commit:** 0a43ae3fbfda351dfd02b6ce371d166ef9179183
**Base commit:** 0b8c13bacccaace610d6eecb6700dbbd53efea0b
**Base ref:** main
**Spec hash:** 9ce47e1f807dbc5b4f08560df59b78ea1aaf9b90f14551db0341baabc15940e5
**Prepared by:** claude
**Builder model:** claude-opus-5-5
**Requested reviewer:** claude
**Requested model:** claude-opus-5-5
**Requested execution:** automatic
**Requested at:** 2026-11-30T16:25:02Z
**Workflow:** regular
**Check required:** no
**Reviewer adapter:** claude
**Reviewer model:** claude-opus-5-5
**Reviewer context:** fresh subagent
**Actual execution:** automatic
**Reviewed at:** 2026-11-30T16:29:00Z
**Scope:** current
**Lenses:** quality, security, performance, tests
**Verdict:** passed
**Check result:** not-required

### Commands

- `git rev-parse HEAD`, `git merge-base main HEAD`, `shasum -a 256 blueprint/context/current-feature.md`, `git status --porcelain --untracked-files=all`: pass (HEAD equals Target commit, merge base equals Base commit, spec hash matches, only review.md and findings.md differ)
- `git ls-tree -r --name-only 0a43ae3fbfda351dfd02b6ce371d166ef9179183`: pass (no `.playwright-mcp`, log or real `.env` path)
- `npm run lint`: pass
- `npm test`: pass (32 files, 603 tests)
- `npm run build`: pass (`/api/cron/monitor` dynamic, `/account` and `/report` partial prerender, other routes static)

### Evidence

- Reviewed the full `0b8c13b..0a43ae3` delta (one commit, 26 paths) against the 23b spec including step 7; the git-ignored generated Prisma client was excluded.
- Security: the cron route refuses without `CRON_SECRET` (503), compares the bearer header in constant time over SHA-256 digests (`lib/workspace/cron-auth.ts`), returns `{}` with `no-store`, and logs counts only; `proxy.ts` protects only `/account(.*)`, so the cron path is not behind `auth.protect()`. Server actions take the user only from `auth()`, validate URL with `parseWebsiteUrl` and device with `Object.hasOwn`; every monitor and trim query is scoped by `clerkUserId`; raw trims use `Prisma.sql` parameters.
- Data: migration adds `source` with default `manual`, the `Monitor` table, its unique key and both indexes, matching the spec schema.
- Performance: concurrency 3, 200 s budget against `maxDuration` 300, early stop on `rate_limited` or `not_configured`; list queries are bounded (50 manual plus 180 automatic) and use the new `(clerkUserId, source, savedAt)` index.
- Tests: new Vitest suites cover the data layer (limit, duplicate, race rollback, due rule, scoping), runner (save, failure, stop kinds, budget, save failure), route auth, actions (validation, prototype keys, limit, signed out, code-only logging), trims and the account cap, and `parseHistoryEntry` with `source`; no focused or skipped tests found.
- F-22, F-23 and F-24 re-examined against the repaired code and closed (see findings ledger).

### Findings

- F-22 [P1] closed, F-23 [P2] closed, F-24 [P3] closed
- F-25 [P3] open: `components/account/MonitorsSection.tsx:12` duplicates the PageSpeed error kinds
- F-26 [P3] open: `blueprint/context/current-feature.md:273` action contracts differ from the shipped signatures

### Remaining risk

- Browser and dev-server behavior (the /account form, focus handling, History badge and note) was not observed; no dev server was started by instruction.
- The database was not contacted: migration application, real trim SQL behavior on Postgres and the concurrent-add rollback were verified by code reading and mocked tests only.
- Vercel firing the cron on schedule and the presence of `CRON_SECRET` in Vercel environments were not observed (no Vercel CLI or network by instruction).
- If `listDueMonitors` throws, the route returns an unhandled 500 and the framework logs the raw error (for example a Prisma message that may name the database host); not reproduced.
- The run-state dashboard helper was not run because this reviewer may write only findings.md and review.md.

## Try it now

1. With `npm run dev` running, sign in and open `/account`. Under **Monitored websites**, add `example.com` with **Both**. It shows Mobile and Desktop as "Not checked yet".
2. Trigger the job by hand from the project folder: `curl -H "Authorization: Bearer <CRON_SECRET from .env.local>" http://localhost:3000/api/cron/monitor`. It answers with counts, like `{"checked":2,"saved":2,...}`.
3. Reload `/account`: both devices show "Checked" with a time. Open **History**: example.com appears with an **Automatic** badge.
4. After deploying, check **Settings, Cron Jobs** in Vercel, then `/account` after the next 06:00 UTC run.
