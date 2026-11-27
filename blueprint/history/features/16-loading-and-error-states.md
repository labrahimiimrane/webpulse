# Feature: Loading and Error States

**From build-plan:** feature 16
**Build attempt:** 1
**Branch:** feature/loading-and-error-states
**Status:** verified

## Goal

Polish the states a visitor sees while a report loads or when it can't be
shown. This finishes what feature 5 deliberately left functional:
- a report skeleton that matches the real report layout
- error cards that tell people what to try next
- a styled page for unknown routes instead of Next's default 404

## Design reference

- [prototypes/loading.html](../../prototypes/loading.html): the progress card,
  then skeletons for the header, the summary banner, the four score cards, the
  five metric cards and the audit rows.
- [prototypes/error.html](../../prototypes/error.html): the failure cards, each
  with a tinted icon, a title, a body, a context line, an optional hint list
  and actions.
- Tokens already exist in `app/globals.css`: `bg-skeleton`, `bg-track`,
  `text-poor`/`bg-poor-soft`, `text-ni`/`bg-ni-soft`.

## Already built (do not rebuild)

- **Feature 5:**
  - the Suspense fallback `AnalysisLoading`, with an indeterminate bar,
    `ElapsedTime` and `role="status"`
  - per-kind `ERROR_COPY`, the page's error cards with Retry and device switch
    on retryable kinds, and `app/report/error.tsx` for unexpected errors
- **Empty states:**
  - no audits in a category, and no failed audits (feature 10)
  - no recommendations (feature 13)
  - no field data (feature 8)
  - unavailable scores and metrics (features 6 and 7)
- **Feature 15b:** pending feedback on the landing and header forms.

## In scope

- **Layout-accurate skeleton** in `components/report/AnalysisLoading.tsx`:
  - Keep the current progress card unchanged: copy, bar, `ElapsedTime` and
    `role="status"`.
  - Below it, add `aria-hidden` skeletons that mirror the real report's grids
    and spacing, so the page doesn't jump when the result streams in:
    - the header: label, URL line and meta line on the left, a device-switch
      block on the right
    - the summary banner
    - four score cards (circle, label, pill) in the `ScoreCards` grid
    - a "Performance metrics" section heading and five metric cards in the
      `LabMetrics` grid
    - an "Audit results" heading and a card with four rows
  - Use the shadcn `Skeleton` with `bg-skeleton`, and switch the pulse off
    under `prefers-reduced-motion` (`motion-reduce:animate-none`).
  - Headings in the skeleton are visual text only (`aria-hidden`), so screen
    readers hear just the status card.
- **Clearer error cards:**
  - Move `ErrorCard` out of `app/report/page.tsx` into
    `components/report/ErrorCard.tsx`. It's shared by the page's known-failure
    cards and `app/report/error.tsx`, so both look the same.
  - Each card gets a tinted icon by kind:
    - `timeout`: clock, poor
    - `rate_limited`: gauge or hourglass, needs-improvement
    - `unreachable`: globe, poor
    - `not_configured`: plug or server, needs-improvement
    - `upstream`, `invalid_response`, `invalid_url` and unexpected errors:
      alert, poor
  - Add an optional `hints: string[]` to each `ErrorCopy`. The copy is
    app-authored, short, plain text, at most 3 per kind, rendered as a list:
    - `timeout`: check the site loads in your browser, and try the other device
      since desktop runs are often faster
    - `unreachable`: check the address is right and public, with no login,
      VPN or firewall in front of it
    - `rate_limited`: wait a minute before retrying
    - `upstream` and `invalid_response`: try again in a moment
    - `not_configured`: none
    - `invalid_url`: none
  - Keep the existing context line (URL plus device), actions and visibility
    rules. Retry and device switch still appear only for retryable kinds.
- **Not-found page:** add `app/not-found.tsx` inside the root layout, with
  heading "Page not found", one sentence, and a primary "Analyze a website"
  link to `/`. This handles unknown routes, which today show Next's unstyled
  default.
- Unit tests for the new copy rules.

## Out of scope

- A fake multi-step progress list ("Validating URL → Fetching page → …").
  PSI sends no progress events (feature 5 decision), so the prototype's steps
  stay out.
- A rate-limit countdown. Our PSI client gets no `Retry-After` value, so any
  countdown would be invented.
- Toasts. The coding standards mention them generically, but every error here
  belongs inline where the failure happened.
- A root `app/error.tsx` or `global-error.tsx`. The landing page is static and
  `/report` already has its boundary. Revisit if a later feature adds dynamic
  routes.
- Responsive refinements (feature 17) and broader accessibility audits
  (feature 18).
- Changing error classification, PSI calls, caching or any server behavior.

## Build loop

- `workflow.stepReview` is `feature`: implement all steps, then review once at
  the end.
- `workflow.checkpointCommits` is `disabled`: no per-step commits. `/complete`
  makes the single feature commit.
- Not sensitive: presentation and static copy only, with no server, secret,
  storage or input-handling change. Independent review isn't selected under
  `when-sensitive`.

## Build steps

- [x] **1. Error copy hints and shared ErrorCard**
  - Add `hints?: readonly string[]` to `ErrorCopy`, and add the hints above to
    `ERROR_COPY`.
  - Extend `lib/pagespeed/error-copy.test.ts`:
    - every kind has 0-3 hints
    - every hint is a non-empty single sentence with no URL (`/:\/\/|www\./`)
    - `not_configured` and `invalid_url` have none
    - `timeout` mentions the other device
  - Create `components/report/ErrorCard.tsx` with props `{ kind:
    PageSpeedErrorKind | "unexpected"; title; children }`:
    - icon and tint by kind
    - `role="alert"` and the single `h1`, as today
    - the hint list rendered from children or a `hints` prop, as text only
  - Use it in `app/report/page.tsx` (both error branches) and in
    `app/report/error.tsx`. Keep that file's copy, Try again, and home link.
  - **Done when:**
    - `npm test` and lint pass
    - `ErrorCard` is no longer defined in `page.tsx`
    - `grep -n "ErrorCard" app/report/error.tsx` finds the import

- [x] **2. Layout-accurate report skeleton**
  - Extend `AnalysisLoading` as described under In scope, keeping the progress
    card unchanged.
  - **Done when:**
    - lint and build pass, and `/report` still builds as partial prerender (◐)
    - the skeleton grids reuse the same breakpoint classes as `ScoreCards`
      (`sm:grid-cols-2 lg:grid-cols-4`) and `LabMetrics`
      (`sm:grid-cols-2 lg:grid-cols-5`)
    - with the dev server, opening a new report shows the progress card with
      the skeleton below it, and the result replaces it without a large layout
      jump
    - with reduced motion enabled, the skeleton doesn't pulse

- [x] **3. Not-found page**
  - Add `app/not-found.tsx` per In scope, using `Container` and the existing
    `Button`/`Link` pattern.
  - **Done when:**
    - lint, tests and build pass
    - with the dev server, `/does-not-exist` returns 404 and shows "Page not
      found" in the site header and footer layout, and its link goes to `/`

## Files / areas

- New:
  - `components/report/ErrorCard.tsx`
  - `app/not-found.tsx`
- Edited:
  - `lib/pagespeed/error-copy.ts`, `lib/pagespeed/error-copy.test.ts`
  - `app/report/page.tsx` (use the shared `ErrorCard`, pass `hints`)
  - `app/report/error.tsx` (use the shared `ErrorCard`)
  - `components/report/AnalysisLoading.tsx` (skeleton)
- Reused:
  - `components/ui/skeleton.tsx`, `Card`, `Button`, `Container`
  - `BackHome`, `RetryButton`, `DeviceSwitch`

## Data / contracts

```ts
export type ErrorCopy = { title: string; body: string; retryable: boolean; hints?: readonly string[] };
type ErrorCardKind = PageSpeedErrorKind | "unexpected";
// As built: ErrorCard({ kind, title, body, hints?, children? }), where children hold the context line and actions.
```

- The retryable flags and every existing title and body stay unchanged. The
  F-03 wording test stays green.
- Hints are static app copy rendered as React text. Raw upstream messages are
  never shown (feature 4 rule).

## Testing

- Vitest (`npm test`): the `error-copy.test.ts` additions from step 1. The
  existing 381 tests stay green.
- UI:
  - lint plus build, and the grep checks
  - dev-server checks, which need you to start the server:
    - the skeleton on a new report (needs a live PSI call, so ask first)
    - reduced motion
    - an error card: `/report?url=localhost` gives `invalid_url` with no PSI
      call
    - `/does-not-exist`
  - No browser harness is declared.

## Notes for the AI

- The fallback is in the static shell (cacheComponents), so it must not read
  `searchParams` or anything request-specific. That's why the URL isn't shown
  while loading (feature 5 note), and the prototype's URL line stays out.
- Don't let the skeleton duplicate the live region: only the progress card
  carries `role="status"`.
- `app/report/error.tsx` is a client component. `ErrorCard` must stay free of
  server-only imports so both can use it.
- Keep the "Analyze another website" wording of `BackHome` on error cards.
- `not-found.tsx` renders inside `app/layout.tsx`, so the site header and
  footer come for free. Give it its own `<h1>` and `metadata` title "Page not
  found".


<!-- blueprint:completion {"schemaVersion":2,"specBytes":9347,"specSha256":"8f467b5be2f207b4955c28f77bc93d414bb202c72d548607084c1e24081dfc10","branch":"refs/heads/feature/loading-and-error-states","head":"637f20862b03ed1c0c6c3ab5eab8be66e3d5d173","baseRef":"refs/heads/main","baseCommit":"637f20862b03ed1c0c6c3ab5eab8be66e3d5d173","sourceTree":"1a42a3df3ec39a212ba9d591d85bb020904fcc0c","landing":"local-merge","absentOptional":[]} -->

## Try it now

Start `npm run dev` yourself.

1. Open `/report?url=localhost` (no Google call). The "This report link doesn't contain a valid website address" card shows a red alert icon tile and the "Analyze another website" button.
2. Open `/does-not-exist`. "Page not found" appears inside the normal site header and footer, and "Analyze a website" goes to `/`.
3. Open `/report?url=https%3A%2F%2Fexample.com%2F&strategy=desktop` (a real Google call). While it loads, the progress card shows with the report skeleton below it, and the finished report replaces it without a big jump.
4. With "Reduce motion" on in your system settings, repeat step 3 with a URL not analyzed in the last 10 minutes. The skeleton doesn't pulse.
