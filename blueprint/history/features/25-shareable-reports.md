# Feature: Shareable Reports

**From build-plan:** feature 25
**Build attempt:** 1
**Status:** verified
**Branch:** feature/shareable-reports

## Goal

Signed-in people can create a link to one of their saved reports and send it to
a client or teammate. Anyone with the link sees that exact report, read-only,
for 30 days unless the owner revokes it sooner. Viewing a link never runs
PageSpeed and never shows who shared it.

Decisions made with the user on 2026-11-30:

- **What is shared:** one saved analysis from the account. The page renders the
  saved copy and makes no PageSpeed calls.
- **Lifetime:** each link expires 30 days after it's created. The owner can
  revoke it at any time.
- **Who and how many:** only signed-in users, only for their own saved
  analyses, with up to **20 active** (unexpired) links per account. Analyses
  kept only in the browser can't be shared, because the server doesn't have
  them.
- **What viewers see:** the full read-only report (scores, metrics, audits,
  recommendations and PDF export), labeled "Shared report" with the analysis
  date and the link's expiry date. It never shows who shared it, it links to
  "Analyze your own website", and it's hidden from search engines.

## In scope

- **Data:**
  - A `SharedReport` model with one migration that only adds a table. It's
    applied with your approval, because it changes the shared Neon database.
  - **The report is copied when the link is created.** Each link stores its own
    copy of the saved snapshot (about 200 KB). Trimming or deleting History
    doesn't break a live link early; revoking does.
- **Tokens:**
  - **Generation:** 32 random bytes from `node:crypto`, written as 43-character
    base64url (256 bits).
  - **Storage:** the token is stored as is, with a unique index, so the owner
    can copy the link again from `/account`. It's a capability URL, not a
    password.
  - **Lookup:** only a 43-character `[A-Za-z0-9_-]` value is looked up.
    Anything else counts as not found, without a query.
- **Creating a link** (`createShareLink(analysisId)` server action):
  - The user comes from `auth()`, and the analysis is loaded with the existing
    owner-scoped `getAnalysis`. The browser never supplies report data.
  - It first deletes the user's own expired links.
  - The 20-link limit is checked, then counted again after the insert, with
    rollback (the same pattern as F-23).
  - It returns the relative path `/shared/<token>` and the expiry date.
  - Errors:
    - signed out
    - the analysis is missing or isn't yours
    - the 20-link limit is reached
    - an unexpected failure
- **Share button:** on a saved report opened from the account (History
  `?id=`). It isn't shown for browser-only history.
  - The button creates the link and shows it in a read-only field with
    **Copy**, using `navigator.clipboard` and falling back to selecting the
    text.
  - It shows the expiry date and announces the result through `aria-live`.
  - Errors appear inline and take focus.
  - Each click creates a new link. Existing ones are managed on `/account`.
- **Public page `/shared/<token>`:**
  - Not protected by `proxy.ts`.
  - Dynamic: it calls `await connection()` before reading the clock.
  - It looks up the link where `expiresAt > now`.
  - If the link is missing, expired, revoked or malformed, the page shows "This
    shared report isn't available. The link may have expired or been revoked."
    with a link to `/`, and returns HTTP 404 through `notFound()`.
  - Otherwise it shows a "Shared report" banner with the analysis date and
    "Link expires <date>", then the existing
    `ReportView variant="saved"` (Run a fresh analysis, PDF export, device
    switch and the analyze-another form are all already public features), then
    an "Analyze your own website" link.
  - It never reads or shows the owner's identity.
- **Headers and indexing for `/shared/<token>`:**
  - `robots: noindex, nofollow`
  - `referrer: no-referrer`, so the token doesn't leak to the documentation
    sites the report links to
  - `robots.ts` disallows `/shared`
  - Not added to the sitemap
- **`/account` "Shared links" section:**
  - Lists the user's active links (website, device, analysis date, created and
    expiry dates).
  - Each link has **Copy** and **Revoke**. Revoke deletes the user's own row
    and asks for confirmation first.
  - Shows an empty state, and a "couldn't be loaded" state if the database
    fails.
- **Logging:** error codes only. Never tokens, URLs or user ids.
- **README:** a short "Shareable reports" section.

## Out of scope

- Sharing whole projects, live or updating pages, or the browser-only history.
- Passwords, choosing an expiry, view counts or analytics, and editing a shared
  report.
- Sharing a live `/report` page directly, since its saved id isn't known in the
  browser. Share from History instead.
- Per-visitor rate limiting on the public page. A 256-bit token makes guessing
  infeasible, and the page makes no PageSpeed calls.
- Removing links when a Clerk account is deleted. That's still the Clerk
  webhook follow-up, and until then, links last at most 30 days.

## Build loop

`workflow.stepReview` is `feature`: build all steps, then one review packet.
`workflow.checkpointCommits` is `disabled`, so there are no per-step commits.

An independent review is required, because this makes user data public by
capability link and adds a migration and new actions. `/implement` asks you to
approve a review checkpoint commit first. It stages named paths only.
`/complete` makes the final feature commit.

## Build steps

- [x] **1. Schema and migration**
  - Add `SharedReport`.
  - Create the migration with `--create-only` and review its SQL. After your
    approval, apply it with `prisma migrate deploy`, then run
    `prisma generate`.
  - The dev server needs a restart afterwards.
  - **Done when:** `prisma migrate status` is up to date, and `npm run build`
    passes with an unchanged route table.

- [x] **2. Shares data layer**
  - `lib/workspace/shares.ts` (`server-only`):
    - `createShare(userId, analysisId, { now, token })` with the limit and
      rollback, and the cleanup of the user's expired links
    - `getActiveShare(token, now)` (public lookup)
    - `listShares(userId, now)` (no snapshot)
    - `revokeShare(userId, id)`
  - A client-safe `lib/workspace/share-view.ts` with `SHARE_LIMIT = 20`,
    `SHARE_DAYS = 30`, `isShareToken`, `newShareToken()` and the messages.
  - **Done when:**
    - Vitest (Prisma mocked, clock and token injected) covers the snapshot
      copied from the owner's analysis only, the 30-day expiry, the limit and
      race rollback, expired cleanup scoped to the user, `getActiveShare`
      rejecting expired and malformed tokens without a query, list and revoke
      ownership, and token format and uniqueness
    - `npm test` passes

- [x] **3. Create action and the Share button**
  - `app/history/share-actions.ts` with `createShareLink`, plus the
    `ShareReportButton` client component, shown on `SavedReport` when the
    source is the account.
  - **Done when:**
    - Vitest covers the action's validation, the limit, signed-out results and
      code-only logging
    - in the dev browser, with a throwaway `+clerk_test` user, Share on a saved
      report shows a copyable `/shared/` link and its expiry, and a 21st active
      link shows the limit error

- [x] **4. Public `/shared/<token>` page**
  - The page, its metadata (`noindex`, `no-referrer`), the banner and the
    unavailable state with 404, plus the `robots.ts` change.
  - **Done when**, in a signed-out browser:
    - the link from step 3 renders the full report with the "Shared report"
      banner and expiry, and no owner name or email anywhere in the HTML
    - the response has the no-referrer meta and noindex
    - a made-up, malformed, revoked or expired token (expiry set in the past
      in the database for a test row) shows the unavailable state with
      status 404
    - viewing makes no PageSpeed request

- [x] **5. Shared links on `/account`, plus docs**
  - The "Shared links" section with Copy and Revoke (with confirmation), and
    the README section.
  - **Done when:**
    - in the dev browser, the section lists the active link, Copy works, and
      Revoke removes it, after which the old link shows the unavailable state
    - lint, `npm test` and `npm run build` pass, and `/` and `/history` stay
      static
    - the throwaway user and their rows are deleted

## Files / areas

- **New:**
  - `prisma/migrations/<timestamp>_shared_reports/`
  - `lib/workspace/shares.ts` (+ test)
  - `lib/workspace/share-view.ts` (+ test)
  - `app/history/share-actions.ts` (+ test)
  - `app/account/share-actions.ts`: list and revoke (+ test)
  - `app/shared/[token]/page.tsx`
  - `components/history/ShareReportButton.tsx`
  - `components/account/SharedLinksSection.tsx`, plus its client row component
- **Edited:**
  - `prisma/schema.prisma`
  - `components/history/SavedReport.tsx`: the Share button for account entries
  - `app/account/page.tsx`
  - `app/robots.ts`
  - `README.md`
- **Unchanged:**
  - `proxy.ts` (`/shared` stays public)
  - `ReportView` and `ReportHeader` (the `saved` variant is reused)
  - `lib/pagespeed/*`

## Data / contracts

```prisma
model SharedReport {
  id          String   @id @default(uuid()) @db.Uuid
  /// 43-character base64url, 32 random bytes; the capability in /shared/<token>.
  token       String   @unique
  clerkUserId String
  url         String
  strategy    Strategy
  analyzedAt  String
  /// Copy of the saved analysis snapshot at share time; links never depend on History.
  snapshot    Json
  createdAt   DateTime @default(now())
  expiresAt   DateTime

  @@index([clerkUserId, expiresAt])
}
```

- **Limits:** `SHARE_LIMIT = 20` links with `expiresAt > now` per user.
  `SHARE_DAYS = 30`, so `expiresAt = createdAt + 30 days`.
- **Token pattern:** `^[A-Za-z0-9_-]{43}$`.
- **`createShareLink(analysisId)`** returns one of:
  - `{ ok: true, path: "/shared/<token>", expiresAt: ISO string }`
  - `{ ok: false, message }`

  The messages are:
  - "Sign in again to share reports."
  - "This saved analysis isn't in your account."
  - "You can have up to 20 active share links. Revoke one on your Account page
    to create another."
  - "Something went wrong. Try again."
- **List and revoke:**
  - `listShareLinks()` returns
    `{ id, path, url, strategy, analyzedAt, createdAt, expiresAt }[]`.
  - `revokeShareLink(id)` returns `{ ok }`. A UUID id is required, and an id
    that isn't yours is a no-op.
- **Public page:** it reads only `url`, `strategy`, `analyzedAt`, `snapshot`
  and `expiresAt`, and validates the snapshot through `psiResponseSchema`
  (`parseHistoryEntry`) before rendering.

## Testing

- **Vitest (`npm test`):**
  - the shares data layer (Prisma mocked, clock and token injected)
  - the share-view helpers
  - the create, list and revoke actions (`auth` and the repository mocked)
- **Dev, with a server you start:** the done-whens for steps 3 to 5, using a
  throwaway `+clerk_test` user created through the Clerk API. The user and
  their rows are deleted afterwards. A signed-out browser context covers the
  public page.
- **Not covered:**
  - expiry at its natural time (tested with a past `expiresAt` instead)
  - real clipboard permissions across browsers

## Implementation notes (2026-11-30)

- **Unavailable links return HTTP 200, not 404.** `/shared/<token>` must look
  the link up inside a Suspense boundary (Cache Components, a dynamic param,
  and the clock), so the response has already streamed when `notFound()`
  runs. The page still shows the unavailable state from the route's
  `not-found.tsx`, and keeps `noindex` and `no-referrer`. Verified in the dev
  browser for made-up, malformed, expired and revoked tokens.
- **No `listShareLinks` action.** `/account` reads the list in a server
  component, through `listShares` with the session user, like the monitors
  section.
- **Share-view tests:** the checks for `isShareToken` and the token format are
  in `lib/workspace/shares.test.ts`, not a separate `share-view.test.ts`.
- **`connection()` before the clock:** `SharedLinksSection` calls
  `await connection()` before `new Date()`, the same Next 16 rule as
  `/report` in 26b.
- **`CopyLinkField`:** one client component shared by the Share button and
  `/account`. It reads the origin with `useSyncExternalStore`, so the server
  and browser HTML match.
- **The 21st-link check:** PageSpeed returned 429 (daily quota used up) during
  the browser check. So the test user's saved analysis was seeded from the
  PageSpeed fixture, and the 20 active links for the limit check were
  inserted directly. All test data was deleted afterwards.

## Notes for the AI

- Stage named paths only, never `git add -A`. `.playwright-mcp/` is ignored,
  but keep checking.
- The migration and anything that touches the shared database need the
  user's approval in the moment.
- Never log or print tokens, `DATABASE_URL`, `CRON_SECRET` or keys. Test
  output may show a token only as a length or pattern.
- Avoid Prisma interactive transactions. Neon is slow from here, so use long
  waits in browser checks, and ask for a dev server restart after
  `prisma generate`.
- Writing standard: no em dash, en dash or ellipsis characters in new docs,
  comments or copy.
- Verify baseline: `npm run lint`, `npm test` (629 tests) and `npm run build`
  passed on `main` at `56839d9` during the previous `/complete`.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":13550,"specSha256":"e9d0ee42454e0690803b8593093d0decefdace3a92fcf9a883f0b5ee4513b080","branch":"refs/heads/feature/shareable-reports","head":"812f0bd1faf7a515a7de7c89e5d4b64b17d6b741","baseRef":"refs/heads/main","baseCommit":"56839d93776b351bfd3db15a8e11c5cc655c2486","sourceTree":"ff7d779013b2d909d0dc1e01526b7c06bb265eb7","landing":"local-merge","absentOptional":[]} -->

## Findings

- None resolved by this feature. The review added F-29 (P2, unverified) and F-30 (P3, open); they stay in the live ledger.

## Independent review

**Status:** passed
**Target commit:** 812f0bd1faf7a515a7de7c89e5d4b64b17d6b741
**Base commit:** 56839d93776b351bfd3db15a8e11c5cc655c2486
**Base ref:** main
**Spec hash:** e9d0ee42454e0690803b8593093d0decefdace3a92fcf9a883f0b5ee4513b080
**Prepared by:** claude
**Builder model:** claude-opus-5-5
**Requested reviewer:** claude
**Requested model:** claude-opus-5-5
**Requested execution:** automatic
**Requested at:** 2026-11-30T17:09:45Z
**Workflow:** regular
**Check required:** no
**Reviewer adapter:** claude
**Reviewer model:** claude-opus-5-5
**Reviewer context:** fresh subagent
**Actual execution:** automatic
**Reviewed at:** 2026-11-30T17:12:36Z
**Scope:** current
**Lenses:** quality, security, performance, tests
**Verdict:** passed
**Check result:** not-required

### Commands

- `git rev-parse HEAD`, `git merge-base main HEAD`, `shasum -a 256 blueprint/context/current-feature.md`, `git status --porcelain --untracked-files=all`: pass (HEAD, merge base and spec hash match; only blueprint/context/review.md differed)
- `npm run lint`: pass
- `npm test`: pass (38 files, 650 tests)
- `npm run build`: pass (`/` and `/history` static; `/shared/[token]` built as a partial-prerender shell)

### Evidence

- Reviewed the full `56839d9..812f0bd` delta (20 files) against the active spec, excluding the git-ignored generated Prisma client in lib/workspace/generated.
- Tokens: `randomBytes(32).toString("base64url")` in server-only `lib/workspace/shares.ts:13`; `isShareToken` enforces `^[A-Za-z0-9_-]{43}$` and `getActiveShare` returns null without a query otherwise (tested).
- Owner privacy: `getActiveShare` selects only url, strategy, analyzedAt, snapshot and expiresAt; the page never reads clerkUserId; `ReportView` is a server component that passes extracted report data to client parts; page title is the constant "Shared report".
- Ownership: `createShare` loads the snapshot through owner-scoped `getAnalysis(userId, id)`; the action takes only an analysis id; list and revoke filter by the session `clerkUserId`; revoke requires a UUID.
- Expiry: every public read filters `expiresAt > now` after `connection()`; list filters the same way; creation deletes only the user's expired rows.
- Limit: count before insert, recount after insert with an owner-scoped delete of the new row on overflow (tested); concurrent creates can both roll back, which fails safe.
- Logging: all new catch blocks log a fixed message plus an error code only; no token, URL or user id.
- Indexing and referrer: metadata `robots: noindex, nofollow` and `referrer: no-referrer`, `robots.ts` disallows `/shared`, sitemap unchanged, `proxy.ts` unchanged so `/shared` stays public; see F-29 for production placement.
- Target tree (`git ls-tree -r --name-only 812f0bd`): no browser logs, screenshots, env files or personal files; only `.env.example`.
- Migration adds one table, a unique token index and a `(clerkUserId, expiresAt)` index only.

### Findings

- F-29 [P2] unverified: production `/shared/<token>` shell has no noindex or no-referrer tags; they depend on the streamed resume (app/shared/[token]/page.tsx:18)
- F-30 [P3] open: spec places `newShareToken()` in share-view.ts, shipped in server-only shares.ts (blueprint/context/current-feature.md:136)

### Remaining risk

- Check was not required and was not run; no dev or production server was started, so the rendered `/shared/<token>` HTML, its RSC payload, HTTP status and head tags were not observed at request time (F-29).
- The database was not contacted; the migration, unique index and real Prisma queries were reviewed from source only, and data-layer tests mock Prisma.
- Capability URLs reach hosting request logs and, under Clerk development keys, may be passed to Clerk's handshake redirect as part of the current URL; this is site-wide platform behavior and was not observed.
- Expired share rows (snapshot copies) persist until the owner creates another link; account deletion cleanup remains the documented Clerk webhook follow-up.
- The public page's snapshot validation and unavailable branches have no unit test; they rely on the builder's recorded dev-browser checks.
- The dashboard run-state helper was not invoked because this reviewer may write only the review and findings files.

## Try it now

1. With `npm run dev` running, sign in, open **History**, open a saved report, and click **Share**. Copy the link.
2. Open the link in a private window: the full report appears with a "Shared report" banner and its expiry date, and no name or email.
3. On `/account`, under **Shared links**, click **Revoke**. Reload the private window: it says "This shared report isn't available".
