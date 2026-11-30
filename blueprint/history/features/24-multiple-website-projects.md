# Feature: Multiple Website Projects

**From build-plan:** feature 24
**Build attempt:** 1
**Status:** verified
**Branch:** feature/multiple-website-projects

## Goal

Signed-in people can group the websites they care about into named projects
(for example, one per client). They see each website's latest saved scores at
a glance and can jump to its report, trend or a fresh analysis.

Decisions made with the user on 2026-11-30:

- **What a project is:** a named group of websites. A project page shows each
  website's latest saved scores (mobile and desktop) with links to the saved
  report, the trend and "Analyze now". It reads the account's saved history,
  so it makes no extra PageSpeed calls.
- **Limits:**
  - up to **5 projects** per account
  - up to **10 websites** per project
  - a website can be in more than one project
- **Monitoring:**
  - the project page only shows whether each website is monitored, and links
    to `/account` to manage it
  - the 3-site monitor limit and the cron job don't change
- **Pages:**
  - `/projects` lists projects, with create, rename and delete
  - `/projects/<id>` shows one project
  - both pages need sign-in
  - "Projects" appears in the header and in the account menu while signed in

## In scope

- **Data:**
  - `Project` and `ProjectSite` models (see Data / contracts) in one migration.
    It's purely additive and applied with your approval, because it changes the
    shared Neon database the live site uses.
  - Deleting a project deletes its website rows (cascade).
  - Deleting a project never deletes saved analyses or monitors.
- **Access:**
  - `proxy.ts` protects `/projects(.*)` like `/account`.
  - Every page and action reads the user from `auth()`.
  - Each project query is scoped `where: { id, clerkUserId }`.
  - Website rows are reached only through a project the user owns.
  - A made-up, malformed (non-UUID) or someone else's project id shows "This
    project isn't in your account" with a link back to `/projects`. It never
    shows an error or the project's existence.
- **`/projects`:**
  - **List:** each project's name, website count and a link to it.
  - **Create form:** a name of 1 to 60 characters after trimming. Errors are
    shown next to the field for an empty name, a name that's too long, the
    5-project limit, and an unexpected failure.
  - **Rename:** inline on the list. Same name validation as create.
  - **Delete:** a confirmation that says saved analyses aren't deleted.
  - **Empty state:** "No projects yet" with the create form.
- **`/projects/<id>`:**
  - **Header:** the project name and its website count out of 10.
  - **Add-website form:** uses `parseWebsiteUrl`. Errors are shown next to the
    field for an invalid URL, a website already in the project, the
    10-website limit, and an unexpected failure.
  - **One card per website:**
    - its URL
    - for **Mobile** and **Desktop** each: the latest saved category scores and
      date from the account's history (manual or automatic, newest
      `analyzedAt`), or "Not analyzed yet"
    - links to the latest saved report (`/history?id=`), the trend
      (`/history?site=&strategy=`, when at least two runs exist), and "Analyze
      now" (`buildReportHref`, with `prefetch={false}`)
    - a "Monitored daily" badge with the device(s) when a monitor exists,
      otherwise a "Monitor on Account" link to `/account`
    - Remove (from this project only)
  - **Empty state:** "No websites in this project yet" with the form.
- **Server actions** in `app/projects/actions.ts`:
  - `createProject`, `renameProject`, `deleteProject`, `addProjectSite` and
    `removeProjectSite`
  - Each validates on the server and returns `{ ok } | { ok: false, field?, message }`.
  - Each logs only an error code.
  - Each revalidates the affected page.
  - Limits are checked again after the insert, with rollback when exceeded
    (the same pattern as F-23 in 23b).
- **Header and menu:**
  - `AuthControls` adds a "Projects" link while signed in, using the same
    client-side `Show` as now, so static pages stay static.
  - The `UserButton` menu gets a "Projects" item.
- **Rendering:**
  - Project names and URLs are plain React text. No HTML from the user is
    ever rendered.
  - Both pages are dynamic inside a Suspense boundary with a loading line, and
    show a "couldn't be loaded" state if the database fails.
  - `robots.ts` disallows `/projects`, and both pages are `noindex`.

## Out of scope

- Sharing projects or reports with clients or team members (feature 25).
- Monitoring from the project page, and any change to the monitor limit or
  cron job.
- Running analyses in bulk, or analyzing every website in a project at once.
- Reordering, notes, tags, colors or client details on projects.
- Signed-out (browser-only) projects.
- Plans, tiers or quotas beyond the two fixed limits.

## Build loop

`workflow.stepReview` is `feature`: build all steps, then one review packet.
`workflow.checkpointCommits` is `disabled`, so there are no per-step commits.

An independent review is required, because this adds user data, a migration,
new authenticated routes and destructive actions. `/implement` asks you to
approve a review checkpoint commit first. It stages named paths only, never
`git add -A`. `/complete` makes the final feature commit.

## Build steps

- [x] **1. Schema and migration**
  - Add `Project` and `ProjectSite`.
  - Create the migration with `prisma migrate dev --create-only` and review
    its SQL. After your approval, apply it with `prisma migrate deploy`, then
    run `prisma generate`.
  - Restart the dev server afterwards: its cached Prisma client won't know the
    new models.
  - **Done when:** `prisma migrate status` is up to date, and `npm run build`
    passes with an unchanged route table.

- [x] **2. Projects data layer**
  - `lib/workspace/projects.ts` (`server-only`):
    - `listProjects`
    - `getProject(id)`, which returns the project with its sites or null
    - `createProject` and `renameProject`
    - `deleteProject`
    - `addSite` and `removeSite`, each through an owned project only
  - Limits are checked before the insert and again after it, with rollback.
  - A pure `latestBySite(entries, urls)` helper builds the per-website view:
    the latest entry per device, run counts and the summary scores, from
    `listAnalyses` output.
  - **Done when:**
    - Vitest (Prisma mocked) covers ownership scoping on every query, both
      limits including the race rollback, duplicate sites, cascade use on
      delete, and `latestBySite`, including mixed sources and missing devices
    - `npm test` passes

- [x] **3. Actions and `/projects`**
  - `app/projects/actions.ts`, the `/projects` page, and its create, rename
    and delete client components.
  - Add `/projects(.*)` to `proxy.ts`, and add `robots.ts` and noindex
    metadata.
  - **Done when:**
    - Vitest covers each action's validation, limits, signed-out results and
      code-only logging (`auth` and the repository mocked)
    - in the dev browser, with a throwaway `+clerk_test` user:
      - create, rename and delete work
      - a 6th project shows the limit error with focus on it
      - an empty or 61-character name shows the field error
      - signed out, `/projects` redirects to sign-in

- [x] **4. `/projects/<id>`**
  - The project page with the add-site form, the website cards (latest scores
    per device, links, monitored status) and Remove.
  - **Done when**, in the dev browser:
    - a site with saved analyses shows its latest mobile and desktop scores
      and working links
    - a site with none shows "Not analyzed yet" and "Analyze now"
    - a monitored site shows the badge
    - an 11th site shows the limit error
    - a made-up or other user's id shows "This project isn't in your account"

- [x] **5. Header, menu, docs**
  - The "Projects" link in `AuthControls` and in the `UserButton` menu.
  - The README gets a short Projects section.
  - **Done when:**
    - signed in, the header shows Projects; signed out, it doesn't
    - `/` and `/history` stay static (○) in the build
    - lint, `npm test` and `npm run build` pass
    - the throwaway user and their rows are deleted

## Files / areas

- **New:**
  - `prisma/migrations/<timestamp>_projects/`
  - `lib/workspace/projects.ts` (+ test)
  - `app/projects/page.tsx`, `app/projects/[id]/page.tsx`
  - `app/projects/actions.ts` (+ test)
  - `components/projects/*`: list, create, rename, delete, add-site, site card
    and remove-site
- **Edited:**
  - `prisma/schema.prisma`
  - `proxy.ts`
  - `app/robots.ts`
  - `components/layout/AuthControls.tsx`
  - `README.md`
- **Reused unchanged:**
  - `listAnalyses` and `listMonitors`
  - `parseWebsiteUrl` and `buildReportHref`
  - `extractCategoryScores`
  - `formatAnalysisDate`
  - `DeviceLabel`
  - the form-error patterns from `AddMonitorForm`

## Data / contracts

```prisma
model Project {
  id          String        @id @default(uuid()) @db.Uuid
  clerkUserId String
  /// 1-60 characters after trimming; rendered as plain text.
  name        String
  createdAt   DateTime      @default(now())
  sites       ProjectSite[]

  @@index([clerkUserId, createdAt])
}

model ProjectSite {
  id        String   @id @default(uuid()) @db.Uuid
  projectId String   @db.Uuid
  project   Project  @relation(fields: [projectId], references: [id], onDelete: Cascade)
  /// Normalized by parseWebsiteUrl.
  url       String
  addedAt   DateTime @default(now())

  @@unique([projectId, url])
}
```

- **Limits:** `PROJECT_LIMIT = 5` per account and `PROJECT_SITE_LIMIT = 10`
  per project. Both are checked before the insert and recounted after it,
  with the new row removed if a concurrent request pushed the count over.
- **Names:** trimmed, 1 to 60 characters, any text. They don't have to be
  unique.
- **Ids:** route and action ids must be UUIDs. Anything else counts as
  missing, without a query.
- **Order:** projects by `createdAt`, sites by `addedAt`.
- **Action results:**
  - `{ ok: true }` or `{ ok: false; field?: "name" | "url"; message: string }`
  - Messages:
    - "Enter a project name."
    - "Keep the name to 60 characters or fewer."
    - "You can have up to 5 projects. Delete one to add another."
    - "This website is already in the project."
    - "A project can hold up to 10 websites. Remove one to add another."
    - "Something went wrong. Try again."
    - URL errors from `parseWebsiteUrl`
- **Per-website view:** the latest entry per device by `analyzedAt` across
  manual and monitor sources, from the summaries `listAnalyses` returns
  (about 1.4 KB each). Trend links appear when that website and device has at
  least 2 saved runs.

## Testing

- **Vitest (`npm test`):** the projects data layer with Prisma mocked, the
  `latestBySite` helper, and the actions with `auth` and the repository mocked.
- **Dev browser, with a server you start:** the done-whens in steps 3 to 5,
  using a throwaway `+clerk_test` user created through the Clerk API (bot
  protection blocks automated sign-up). The user and their rows are deleted
  afterwards.
- **Not covered:** real Postgres cascade behavior, beyond one manual delete
  in the browser check.

## Implementation notes (2026-11-30)

- **Client-safe module:** the limits, `parseProjectName`, `isProjectId`, the
  messages and `latestBySite` live in `lib/workspace/project-view.ts`, so the
  forms can use them too. The database code is in the `server-only`
  `lib/workspace/projects.ts`.
- **Shared form:** the create, rename and add-website forms share one client
  `TextActionForm`, so their error handling isn't copied three times (the
  lesson from F-18). It submits through `onSubmit`, so a failed save keeps the
  typed text.
- **Page title:** the project page title is "Project", not the project's
  name, so a user-chosen name never ends up in tab titles or browser history.
- **Input length:** the name input allows 80 characters, so a too-long name
  reaches the server and gets the clear 60-character message instead of being
  cut off silently.

## Notes for the AI

- Stage named paths only for every commit, never `git add -A`.
  `.playwright-mcp/` is ignored, but keep checking.
- The migration and anything that touches the shared database need the
  user's approval in the moment.
- Avoid Prisma interactive transactions, because of the 5 s timeout from this
  machine. Neon is slow from here, so use long waits in browser checks.
- After `prisma generate`, ask the user to restart the dev server.
- Never print `DATABASE_URL`, `CRON_SECRET` or keys.
- Writing standard: no em dash, en dash or ellipsis characters in new docs,
  comments or copy.
- Verify baseline: `npm run lint`, `npm test` (603 tests) and `npm run build`
  passed on `main` at `8993da7` during the previous `/complete`.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":12837,"specSha256":"24784a076c13159523ba99bb9dab279b79fbc28b913dc092523391815de8784f","branch":"refs/heads/feature/multiple-website-projects","head":"de75d4561676b964ed405c5679a51e8ddcd527e2","baseRef":"refs/heads/main","baseCommit":"8993da7c67b40aa8dd8cd5cf62d1208a0fa8f5b1","sourceTree":"cfc8464543693ad1e1da854c5302143a8c5cfcce","landing":"local-merge","absentOptional":[]} -->

## Findings

- None resolved by this feature. The review added F-27 and F-28 (both P3, open); they stay in the live ledger.

## Independent review

**Status:** passed
**Target commit:** de75d4561676b964ed405c5679a51e8ddcd527e2
**Base commit:** 8993da7c67b40aa8dd8cd5cf62d1208a0fa8f5b1
**Base ref:** main
**Spec hash:** 24784a076c13159523ba99bb9dab279b79fbc28b913dc092523391815de8784f
**Prepared by:** claude
**Builder model:** claude-opus-5-5
**Requested reviewer:** claude
**Requested model:** claude-opus-5-5
**Requested execution:** automatic
**Requested at:** 2026-11-30T16:48:15Z
**Workflow:** regular
**Check required:** no
**Reviewer adapter:** claude
**Reviewer model:** claude-opus-5-5
**Reviewer context:** fresh subagent
**Actual execution:** automatic
**Reviewed at:** 2026-11-30T16:49:52Z
**Scope:** current
**Lenses:** quality, security, performance, tests
**Verdict:** passed
**Check result:** not-required

### Handoff

Review the active spec and the complete `8993da7c67b40aa8dd8cd5cf62d1208a0fa8f5b1..de75d4561676b964ed405c5679a51e8ddcd527e2` delta in a fresh
session or isolated subagent without the builder conversation. Run all Audit lenses from scratch.
Run Check when required above. Do not edit product code, accept findings, or
reuse the existing findings as the review scope.

### Commands

- `git rev-parse HEAD`, `git merge-base main HEAD`, `shasum -a 256 blueprint/context/current-feature.md`, `git status --porcelain --untracked-files=all`: pass (HEAD, merge base and spec hash match; only blueprint/context/review.md differed)
- `npm run lint`: pass
- `npm test`: pass (35 files, 629 tests)
- `npm run build`: pass (`/`, `/history` static; `/projects`, `/projects/[id]` partial prerender)

### Evidence

- Full delta reviewed: 21 files (schema, migration, `lib/workspace/projects.ts`, `lib/workspace/project-view.ts`, `app/projects/*`, `components/projects/*`, `AuthControls`, `proxy.ts`, `robots.ts`, README, spec). Generated Prisma client in lib/workspace/generated excluded.
- Ownership: every Project query uses `where: { id, clerkUserId }` or `{ clerkUserId }`; ProjectSite reads and writes run only after `ownsProject`, and `removeSite` also scopes by `project: { clerkUserId }` (lib/workspace/projects.ts:13-80). The user always comes from `auth()` in actions and pages.
- Ids: `isProjectId` UUID check precedes every query; `/projects/[id]` returns the same "isn't in your account" state for malformed, unknown and foreign ids (app/projects/[id]/page.tsx:83-94).
- Limits: both limits checked before insert and recounted after, with rollback of only the new row; `createMany` with `skipDuplicates` plus the unique index covers duplicate races.
- Input: names trimmed and limited to 60 code points; URLs through `parseWebsiteUrl` (idempotent on stored values, so Remove matches); names and URLs render only as React text.
- Logging: catch blocks log only a stringified `code`; test asserts no message leakage.
- Migration: additive only (two new tables, index, unique index, cascade FK from ProjectSite to Project); no existing table touched.
- Tree: `git ls-tree -r --name-only` at target shows no unrelated or personal files; no browser log files present.
- No em dash, en dash or ellipsis characters in added lines.

### Findings

- F-27 [P3] open: unused `hideLabel`/`className` props and `CATEGORY_ORDER` re-export
- F-28 [P3] open: spec action-result contract differs from shipped project actions

### Remaining risk

- Real Postgres behavior (cascade delete, unique index, concurrent limit rollback) not observed; database access was out of bounds for this review and unit tests mock Prisma.
- Browser flows (forms, focus on errors, confirm dialog, header link, signed-out redirect by proxy) not observed; no dev server was started and no browser test harness exists.
- Whether the migration was applied to the shared database, and `prisma migrate status`, not verified.
- Check was not required and was not run.

## Try it now

1. With `npm run dev` running, sign in and click **Projects** in the header. Create a project called "Acme".
2. Open it and add `example.com`. The card shows Mobile and Desktop as "Not analyzed yet", with **Analyze now**.
3. Click **Analyze now** for Mobile, then come back to the project. Once the save lands, the card shows the scores and date with an **Open** link.
4. Try a 6th project or an 11th website to see the limit messages. Delete the project and see that your saved analyses stay in **History**.
