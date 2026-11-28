# Feature: Accounts and Sign-in

**From build-plan:** feature 26a
**Build attempt:** 1
**Branch:** feature/accounts-and-sign-in
**Status:** verified

## Goal

Let a visitor optionally create an account and sign in or out with **Clerk**.
The site shows who is signed in and offers a private **Account** page. Every
analysis feature keeps working exactly as before for anonymous visitors.

This is the first half of feature 26. Saving analyses to the account (the
private workspace in Postgres with Prisma) is **26b**.

Decided on 2026-11-27, and recorded in `project-plan.md` sections 4, 5, 8 and
9 and in the build plan:

- **Auth:** Clerk.
- **Database:** Postgres with Prisma, from 26b. 26a adds **no database**.
- **Split:** 26a (accounts and sign-in) now, 26b (private workspace) next.

## Prerequisite (your action, outside the code)

- Create a Clerk application (development instance) at clerk.com. Enable
  **Email** and, if you like, **Google**.
- Put `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` in
  `.env.local`.
- **Before this feature's push to `main`:** add the same two variables in
  Vercel (Production and Preview). Use a Clerk **production** instance for
  Production when you're ready. Otherwise the deploy that the push triggers
  will fail.

Steps 1 and 2 can be built and unit-tested without keys. The build and browser
checks need the keys in `.env.local`.

## In scope

- **Dependency:** install `@clerk/nextjs`, the current major version that
  supports Next 16. This is the only new runtime dependency.
- **Provider:** wrap the app in `ClerkProvider` in `app/layout.tsx`, in a way
  that works with `cacheComponents: true`. Follow Clerk's documented setup for
  Cache Components, for example its dynamic and Suspense guidance. Static
  pages (`/`, `/report/preview` and the metadata routes) must stay static or
  partially prerendered, as now, and the `/report` streaming must be unchanged.
- **Route protection:** add `proxy.ts` (Next 16's name for middleware) with
  `clerkMiddleware`.
  - Protect `/account` only: signed-out visitors are redirected to sign-in,
    then sent back.
  - Every other route stays public. In particular `/`, `/report`, `/history`,
    `/api/health`, `robots.txt` and `sitemap.xml` must never require auth.
  - The matcher skips static assets and `_next`.
- **Sign-in and sign-up pages:** `app/sign-in/[[...sign-in]]/page.tsx` and
  `app/sign-up/[[...sign-up]]/page.tsx`, using Clerk's `<SignIn />` and
  `<SignUp />` inside the site layout (`Container`). Both have `noindex`
  metadata.
- **Header** (`SiteHeader`):
  - Signed out: a **Sign in** link to `/sign-in`.
  - Signed in: Clerk's `<UserButton />`, whose menu includes an **Account**
    link to `/account` and sign-out.
  - It's keyboard-accessible, and the existing nav keeps working at mobile
    widths.
  - Hidden in print, like the rest of the header.
- **`/account` page** (server component):
  - It reads the user with Clerk's server helpers (`auth()` and
    `currentUser()`), never from client input.
  - It shows the name or primary email, the "Member since" date (UTC, with the
    existing date formatting style), and a note: "Your saved analyses are still
    stored in this browser. Saving them to your account is coming next." with
    a link to `/history`.
  - It's `noindex`. As defense in depth, if `auth()` has no user despite the
    proxy, redirect to sign-in.
- **`robots.ts`:** add `/account`, `/sign-in` and `/sign-up` to the disallow
  list.
- **Docs:**
  - `.env.example` gets both Clerk variables with empty values and a comment on
    where to get them.
  - README Environment and Deploy sections: the two variables, a note that
    they're required for the build, and setting them in Vercel before
    deploying.
- **Security and privacy:**
  - The secret key stays server-only.
  - WebPulse stores no user data in 26a. Clerk holds the account.
  - Logs never include user ids, emails or tokens.
  - The trusted identity comes only from Clerk's server session. Nothing reads
    a client-supplied user id.

## Out of scope

- The database, Prisma, saving or syncing analyses to the account, and moving
  browser history to the account (26b).
- Gating any feature behind sign-in, plans or limits.
- Custom auth UI beyond Clerk's components, organizations or teams, roles,
  account deletion flows (Clerk's UserButton already handles profile
  management), and webhooks.
- The PDF badge bug and other open findings.

## Build loop

- `workflow.stepReview` is `feature`: build all steps, then present one review.
- `workflow.checkpointCommits` is `disabled`: there are no per-step commits.
  `/complete` makes the single feature commit.
- **Sensitive (authentication):** `qualityGates.regular.independentReview` is
  `when-sensitive`, so **independent review is required**.
  - After verification, `/implement` shows an exact checkpoint commit and asks
    for your approval.
  - Then a fresh isolated reviewer runs `/audit independent current`
    (`review.independentExecution: automatic`).
  - `/complete` needs its passing receipt.

## Build steps

- [x] **1. Install Clerk, provider and proxy**
  - Install `@clerk/nextjs`. Add `ClerkProvider` to `app/layout.tsx` per
    Clerk's Cache Components guidance.
  - Add `proxy.ts` that protects `/account` only.
  - Add the env vars to `.env.example`.
  - **Done when:**
    - with keys in `.env.local`, `npm run build` passes, and the route table
      still shows `/` as static (○) and `/report` as partial prerender (◐)
    - `/`, `/report?url=example.com`, `/history` and `/api/health` load signed
      out with no redirect
    - lint and tests pass

- [x] **2. Sign-in pages, header and account page**
  - Add the sign-in and sign-up routes, the header state, the `/account` page,
    and the `robots.ts` disallows.
  - **Done when**, in the dev browser:
    - signed out, the header shows **Sign in**
    - `/account` redirects to sign-in with a return URL
    - `/sign-in` and `/sign-up` render Clerk's forms inside the site layout
    - `/robots.txt` disallows `/account`, `/sign-in` and `/sign-up`
    - **signed in** (you complete a sign-in by hand, since no real credentials
      are typed by the agent): the header shows the user button with
      **Account**; `/account` shows the name or email, member-since and the
      history note; sign-out returns to signed out
    - lint, tests and build pass

- [x] **3. Docs**
  - Update the README Environment, Deploy and Troubleshooting sections with
    the Clerk variables, including a "build fails without Clerk keys" row.
  - **Done when:**
    - the README lists both variables, and they match `.env.example`
    - `.env.example` has empty values only, and the `git check-ignore` rules
      still hold

## Verification record

- 2026-11-28, automated: lint is clean; `npm test` gives 523 of 523; a clean build
  passes. The route table keeps `/`, `/history`, `/report/preview` and
  `/_not-found` static (○) and `/report` as partial prerender (◐). `/account` and
  the sign-in/up catch-alls are ◐. `Proxy (Middleware)` is present.
- Setup: `npx clerk init --app app_3MhvuXN97KP4tXXHYlJNCR2FFkD --no-skills` installed
  `@clerk/nextjs` 7.10.10 and wrote keys to `.env.local` (not read by the agent).
  The Clerk plugin was installed for Claude Code and VS Code at the user's request.
- Deviation from the first draft: a server-side `<Show>` in the header made every
  page partial prerender. The header controls moved to a client component
  (`AuthControls.tsx`), which restored the static routes.
- Found while verifying: in a real browser, `auth.protect()` redirected to Clerk's
  hosted sign-in. Fixed by passing `signInUrl`/`signUpUrl` to `clerkMiddleware`;
  a signed-out `/account` now lands on local `/sign-in?redirect_url=…/account`.
- Browser evidence (Playwright on the dev server):
  - Signed out: the header shows **Sign in**. `/`, `/history`, `/api/health`,
    `/robots.txt`, `/report?url=localhost` and `/report/preview` load with no
    redirect. `/sign-in` and `/sign-up` render Clerk forms in the site layout.
    `robots.txt` disallows `/account`, `/sign-in` and `/sign-up`.
  - Signed in: with a throwaway `+clerk_test@example.com` user (approved by the
    user, verification code 424242), sign-in returned to `/account`, which showed
    the email, "Member since Nov 27, 2026, 10:10 PM UTC" and the history note.
    The header user button menu lists Manage account, **Account** and Sign out.
    Sign out returned to `/` with **Sign in**, and `/account` redirected to
    sign-in again. The test user was deleted via the Clerk API (`deleted: true`).
  - Console: only Clerk's development-keys warning and the existing Next
    `scroll-behavior` notice.
- Vercel: `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` (Config) and `CLERK_SECRET_KEY`
  (Secret) were added for Production and Preview at the user's request. These
  are development-instance keys.
- Independent review 1 (checkpoint `31a5839`, 2026-11-28) returned changes-requested:
  - F-15 [P0]: real Clerk keys in `.env.example`
  - F-16 [P3]: an ellipsis character
- Remediation:
  - the user rotated the secret key; `.env.local` has the new key
  - Vercel `CLERK_SECRET_KEY` was replaced
  - `.env.example` has empty values only
  - the unpushed checkpoint was undone and replaced, and the branch history was
    checked to contain no `sk_` value
  - F-15 and F-16 are marked `fixed` for re-review

## Files / areas

- New:
  - `proxy.ts`
  - `app/sign-in/[[...sign-in]]/page.tsx`, `app/sign-up/[[...sign-up]]/page.tsx`
  - `app/account/page.tsx`
- Edited:
  - `package.json` and `package-lock.json` (`@clerk/nextjs`)
  - `app/layout.tsx` (`ClerkProvider`)
  - `components/layout/SiteHeader.tsx` (auth state)
  - `app/robots.ts`, `.env.example`, `README.md`
- Unchanged: everything under `lib/pagespeed/` and `lib/report/`, `/report`,
  and `/history`.

## Data / contracts

- **Environment:**
  - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` is public by design.
  - `CLERK_SECRET_KEY` is server-only.
  - Both are required for `npm run build` once Clerk is installed.
- **Identity:** only Clerk's server-side session (`auth()`/`currentUser()` in
  server components, the proxy for route protection). There are no API routes
  or Server Actions that accept a user id.
- **Protected routes:** `/account`. Public routes: everything else, including
  all analysis, history and health routes.
- **Stored data:** none in WebPulse. Clerk is the system of record for
  accounts.
- **Rendering:** user-supplied profile fields (name, email) render as React
  text, never HTML.

## Testing

- **Automated:** lint, `npm test` (the existing 523 stay green), build with
  keys. 26a adds no new pure logic, so there are no new unit tests. Auth is an
  integration surface, verified in the browser.
- **Browser evidence:** with `npm run dev` running (started by you), use
  Playwright for:
  - the signed-out header
  - the `/account` redirect
  - the sign-in and sign-up pages rendering
  - public routes loading without a redirect
  - `robots.txt`
- **Signed-in flow:** you complete it by hand in the Playwright browser or your
  own. The agent never types real credentials. The agent then verifies the
  signed-in header and `/account` content in that session where possible.
- **Independent review:** required (authentication), as in the Build loop.

## Notes for the AI

- Check Clerk's current docs for Next 16, `proxy.ts` and Cache Components
  before wiring. If `ClerkProvider` forces the whole app to be dynamic, or
  breaks `/report`'s partial prerender, stop and report the trade-off instead
  of accepting it silently.
- Keep `prefetch={false}` and all existing PageSpeed-cost protections as they
  are. Auth must not add PageSpeed calls or change `/report` caching.
- Never log Clerk tokens, user ids or emails.
- No em dashes, en dashes or ellipsis characters in new copy, comments or docs.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":11939,"specSha256":"47061e34e04071e78c8a4d7319dbb5bc001f4f42f9e2f32250b0c936f9371c1f","branch":"refs/heads/feature/accounts-and-sign-in","head":"70dddb7c9103bbed2914f006563c4f412162e83f","baseRef":"refs/heads/main","baseCommit":"bb904cc6dd628562c2239ea0c8489b3e89dc8164","sourceTree":"034700594ac2684f702324f22282c9da12733eb3","landing":"local-merge","absentOptional":[]} -->

## Findings

### 26a/F-14 [P3] closed - README uses the ellipsis character the Writing standard disallows

**File:** README.md:39
**Found:** 2026-11-27 by /audit (scope: full; lens: quality)
**Why it matters:** `blueprint/context/coding-standards.md` (Writing) says to avoid the ellipsis character in READMEs. `README.md:39` and `README.md:84` use U+2026 in "AIza" followed by an ellipsis. Both were added by feature 20 and the 403 fix. It's cosmetic standards drift.
**Suggested fix:** Replace the ellipsis with three periods, or reword (for example "a key starting with `AIza`"). No current requirement is lost.
**Resolution:** fixed 2026-11-27 by fix `audit-cleanup-dead-code-stale-comments-readme`. Both README lines now say the key starts with `AIza`, and the README has no U+2026, U+2014 or U+2013 characters. Awaiting `/audit` to close. Closed 2026-11-28 by /audit independent (scope: current; all lenses): `README.md` is in this pass's reviewed set (edited in `bb904cc..70dddb7`); it contains no U+2026, U+2014 or U+2013 characters, and the key prefix reads `AIza` or `AIza...` (three periods) at lines 41, 47 and 52. The repair introduced no new defect.

### 26a/F-15 [P0] closed - Real Clerk keys, including the secret key, are committed in `.env.example`

**File:** .env.example:17
**Found:** 2026-11-28 by /audit independent (scope: current; lens: security)
**Why it matters:** Checkpoint `31a5839` sets non-empty values for `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` (line 17) and `CLERK_SECRET_KEY` (line 18) in the tracked `.env.example` (values redacted here; both are live development-instance keys by their prefixes). The Clerk secret key grants full Backend API access to the Clerk application (read, create and delete users and sessions). The spec requires `.env.example` to have empty values only (In scope: Docs; step 3 Done when), and the verification record does not mention this. The commit is not yet on `origin/main` per local refs, but it is in local Git history, so any push, merge or `/complete` of this checkpoint publishes the secret. The same development keys are also set in Vercel Production and Preview.
**Suggested fix:** Rotate the Clerk secret key in the Clerk Dashboard (API keys), then put the new key in `.env.local` and in Vercel (Production and Preview). Set both values in `.env.example` to empty. Replace checkpoint `31a5839` with a new approved checkpoint whose history never contains the key (do not just add a follow-up commit on top of it), then prepare a new independent-review request. Requires the user's action for rotation and the history rewrite. No current requirement is lost.
**Resolution:** fixed 2026-11-28 by /implement (26a). The user rotated the Clerk development secret key in the Clerk Dashboard; `.env.local` holds the new key (fingerprint differs from the leaked one) and Vercel Production/Preview `CLERK_SECRET_KEY` was replaced with it. `.env.example` now has empty values only. The unpushed checkpoint `31a5839` was undone (`git reset --soft`) and replaced, so no branch history contains the old key. The publishable key is public by design and unchanged. Awaiting `/audit` to close. Closed 2026-11-28 by /audit independent (scope: current; all lenses) against checkpoint `70dddb7`: `.env.example:17-18` assign empty values to both Clerk variables; the `bb904cc..70dddb7` diff has no non-empty `CLERK_*KEY=` assignment; `git log -p bb904cc..HEAD` and the HEAD tree contain no `sk_test_`/`sk_live_`/`pk_test_`/`pk_live_` key-shaped value; `git branch -a --contains 31a5839` and `git tag --contains 31a5839` list no ref; `.env.local` is ignored by `.gitignore:34` and untracked. The repair introduced no new defect. Not verifiable from the repository and kept as remaining risk: the Clerk secret rotation, the Vercel variable replacement, and the unreachable `31a5839` object still in the local object store until reflog expiry and gc (never pushed per the record).

### 26a/F-16 [P3] closed - Account loading fallback uses the ellipsis character

**File:** app/account/page.tsx:44
**Found:** 2026-11-28 by /audit independent (scope: current; lens: quality)
**Why it matters:** The Suspense fallback reads "Loading account" followed by U+2026. `blueprint/context/coding-standards.md` (Writing) and the spec's Notes for the AI ("No em dashes, en dashes or ellipsis characters in new copy") disallow it. Cosmetic standards drift.
**Suggested fix:** Use three periods or "Loading account" with no trailing character. No current requirement is lost.
**Resolution:** fixed 2026-11-28 by /implement (26a). The account loading fallback now reads "Loading account..." (three periods). Awaiting `/audit` to close. Closed 2026-11-28 by /audit independent (scope: current; all lenses): `app/account/page.tsx:44` reads `Loading account...` with three ASCII periods, and no added line in the code delta contains U+2026, U+2014 or U+2013. The repair introduced no new defect.

## Independent review

**Status:** passed
**Target commit:** 70dddb7c9103bbed2914f006563c4f412162e83f
**Base commit:** bb904cc6dd628562c2239ea0c8489b3e89dc8164
**Base ref:** main
**Spec hash:** 47061e34e04071e78c8a4d7319dbb5bc001f4f42f9e2f32250b0c936f9371c1f
**Prepared by:** claude
**Builder model:** claude-opus-5-5
**Requested reviewer:** claude
**Requested model:** claude-opus-5-5
**Requested execution:** automatic
**Requested at:** 2026-11-28T15:05:00Z
**Workflow:** regular
**Check required:** no
**Reviewer adapter:** claude
**Reviewer model:** claude-opus-5-5
**Reviewer context:** fresh subagent
**Actual execution:** automatic
**Reviewed at:** 2026-11-28T14:56:00Z
**Scope:** current
**Lenses:** quality, security, performance, tests
**Verdict:** passed
**Check result:** not-required

## Handoff

Review the active spec and the complete `bb904cc6dd628562c2239ea0c8489b3e89dc8164..70dddb7c9103bbed2914f006563c4f412162e83f` delta in a fresh
session or isolated subagent without the builder conversation. Run all Audit lenses from scratch.
Run Check when required above. Do not edit product code, accept findings, or
reuse the existing findings as the review scope.

## Commands

- `git rev-parse HEAD`: pass (equals Target commit `70dddb7c9103bbed2914f006563c4f412162e83f`)
- `git merge-base main HEAD`: pass (equals Base commit `bb904cc6dd628562c2239ea0c8489b3e89dc8164`)
- `shasum -a 256 blueprint/context/current-feature.md`: pass (equals Spec hash)
- `git status --porcelain=v1 --untracked-files=all`: pass (only `blueprint/context/review.md` differs)
- `npm run lint`: pass (eslint, exit 0, no output)
- `npm test`: pass (23 files, 523 of 523 tests)
- `npm run build`: pass (exit 0, with the existing `.env.local`, not opened by the reviewer)
- `git log -p bb904cc..HEAD` and `git grep HEAD` key-pattern counts (values never printed): pass (0 `sk_`/`pk_` key-shaped values)
- `git branch -a --contains 31a5839`, `git tag --contains 31a5839`: pass (no ref contains the replaced checkpoint)

## Evidence

- Full code delta reviewed: `.env.example`, `README.md`, `app/account/page.tsx`, `app/layout.tsx`, `app/robots.ts`, `app/sign-in/[[...sign-in]]/page.tsx`, `app/sign-up/[[...sign-up]]/page.tsx`, `components/layout/AuthControls.tsx`, `components/layout/SiteHeader.tsx`, `package.json`, `proxy.ts`, plus the blueprint docs in the delta; `package-lock.json` checked only as the `@clerk/nextjs` 7.10.10 install. Nearby code: `lib/report/format.ts` (`formatAnalysisDate`, UTC), `app/api/health/route.ts`, `next.config.ts` (`cacheComponents: true`), existing `prefetch={false}` links (unchanged).
- Security: `proxy.ts:5,11` protects only `/account(.*)` with `auth.protect()`; every other route only passes through `clerkMiddleware`. Matcher skips `_next` and static assets. `app/account/page.tsx:13-18` takes identity only from `auth()`/`currentUser()` and redirects to sign-in when absent; no route, Server Action or component reads a client-supplied user id. Name and email render as React text. No new logging in the delta. `CLERK_SECRET_KEY` is referenced by no client module. `.env.example:17-18` values are empty; `.env*` ignored (`.gitignore:34`), only `.env.example` tracked. Sign-in, sign-up and account pages set `robots: { index: false, follow: false }`; `app/robots.ts:9` disallows `/account`, `/sign-in`, `/sign-up`.
- Performance and cacheComponents: build route table keeps `/`, `/history`, `/report/preview`, `/_not-found`, `/robots.txt`, `/sitemap.xml` and image routes static (○), `/report` partial prerender (◐); `/account` and the sign-in/up catch-alls are ◐; `Proxy (Middleware)` present. Header auth state is a client component (`AuthControls.tsx`) so the layout reads no request data. No new PageSpeed calls or `/report` caching changes.
- Quality: header stays `print:hidden` (`SiteHeader.tsx:11`); Sign in link and UserButton are focusable controls inside the existing nav. No em dash, en dash or ellipsis in added code, README or `.env.example` lines; one ellipsis in the spec record (F-17).
- Tests: 26a adds no pure logic per the spec Testing section; existing 523 tests pass; no skipped or focused tests added. Auth behavior is an integration surface covered only by the builder's recorded browser run.

## Findings

- F-17 [P3] open: ellipsis character in the spec verification record (`blueprint/context/current-feature.md:162`). Non-blocking.
- F-15 [P0] moved `fixed` -> `closed`: no key value in `.env.example`, the delta, or `bb904cc..HEAD` history.
- F-16 [P3] moved `fixed` -> `closed`: `app/account/page.tsx:44` uses three periods.
- F-14 [P3] moved `fixed` -> `closed`: `README.md` (in this delta) has no ellipsis, em dash or en dash.
- No P0 or P1 finding is open or fixed.

## Remaining risk

- Clerk secret rotation and the Vercel `CLERK_SECRET_KEY` replacement are external actions recorded by the builder; the reviewer could not verify them. If the leaked key was not actually revoked, it remains valid wherever it was copied.
- The replaced checkpoint `31a5839` (with the old key) is unreachable from every ref but may remain in the local object store and reflog until expiry and `git gc`; it must never be pushed or recovered.
- Browser verification (Check) was not required and not run by the reviewer: the `/account` redirect, signed-in header, sign-out, and the matcher's effect on public routes rest on the builder's recorded Playwright evidence and the build route table.
- `clerkMiddleware` now runs on every non-asset request, including `/report` and `/api/health`; its per-request overhead and any dev-instance handshake redirect were not measured.
- Vercel deploy with the new variables was not verified; a push without them fails the build (documented in README).
- `Reviewed at` uses the reviewer host's UTC clock, which reads earlier than the request's `Requested at` (2026-11-28T15:05:00Z); the request timestamp likely records local time labeled as UTC.

## Try it now

1. Run `npm run dev` and open http://localhost:3000. The header shows **Sign in**.
2. Click it and sign up or sign in (email or Google).
3. You land back on the site; the header shows your account button. Open it and
   choose **Account**: `/account` shows your name or email, member-since date and a
   note that history stays in this browser.
4. Choose **Sign out** from the same menu; **Sign in** returns, and `/account` now
   sends you to sign-in. Every other page (analysis, reports, History) works signed
   out.
