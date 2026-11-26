# Feature: Mobile and Desktop Reports

**From build-plan:** feature 14
**Build attempt:** 1
**Branch:** feature/mobile-and-desktop-reports
**Status:** verified

## Goal

Let users switch an open report between **Mobile** and **Desktop** from the
report page itself.
- The switch is a pair of links to the same URL with the other `strategy`,
  using the existing `/report?url=…&strategy=…` contract from feature 5.
- While the other analysis runs, the clicked option shows a pending state
  that is announced to screen readers, so users aren't left looking at the
  old report with no feedback.
- The switch also appears on retryable error cards, so a failed device can be
  swapped for the other one.

## Design reference

- [prototypes/report.html](../../prototypes/report.html): the Mobile/Desktop
  segmented control on the right of the report head, with phone and monitor
  icons and the active pill raised.
- Matches the landing form's segmented style from feature 5 (`bg-muted`
  track, `bg-card` + `shadow-sm` active pill).

## In scope

- **Pure link helper** in `lib/website-url.ts`:
  `deviceOptions(url, current): { strategy, label, href, current }[]`, in the
  order Mobile then Desktop. Hrefs come from `buildReportHref`.
- **`components/report/DeviceSwitch.tsx`** (`'use client'`):
  - `role="group"` with `aria-label="Device"`
  - two `next/link` links, each with `prefetch={false}` (see Notes)
  - the current option has `aria-current="page"`, the raised pill, and is not
    a navigation target (rendered as a non-link `span`)
  - the other option is a link to its `href`
  - a child component uses `useLinkStatus()`: while pending, it shows a
    spinner and changes the visible text to "Analyzing…"
  - a `role="status"` polite live region outside the links announces
    "Loading the desktop report…" (or mobile) while pending, and is empty
    otherwise
- **Report header:** the device label in `ReportHeader`'s meta row is
  replaced by `DeviceSwitch`, placed where the mockup has it. The meta row
  keeps the date and the Lighthouse version. The `h1` and "Analyze another
  website" stay.
- **Retryable error cards** (`app/report/page.tsx`) show `DeviceSwitch` next to
  Try again, so users can switch to the other device. Non-retryable cards
  (`invalid_url`, `not_configured`) don't show it.
- Unit tests for `deviceOptions`.

## Out of scope

- Keeping both reports and switching instantly without re-analyzing (feature
  15, session management). Every switch runs a fresh analysis.
- Showing mobile and desktop side by side or as a comparison.
- Caching or deduplicating PSI calls.
- Changing the landing form's device selector.
- A new loading layout. The existing Suspense fallback and the pending switch
  are the feedback.

## Build loop

- `workflow.stepReview` is `feature`: implement all steps, then review once at
  the end.
- `workflow.checkpointCommits` is `disabled`: no per-step commits. `/complete`
  makes the single feature commit.
- Not sensitive: navigation links to the app's own route, built from
  server-validated `url` and `strategy` with no new input boundary. The
  `prefetch={false}` guard against accidental PSI calls is a cost concern;
  record it in the handoff. Independent review is not selected under
  `when-sensitive`.

## Build steps

- [x] **1. Device options helper, with tests**
  - Add `deviceOptions` to `lib/website-url.ts`.
  - Extend `lib/website-url.test.ts`:
    - both strategies as current
    - the order is mobile then desktop
    - exactly one option is `current`
    - each `href` equals `buildReportHref(url, strategy)`
    - a URL with its own query string round-trips
  - **Done when:** `npm test` passes, and lint passes.

- [x] **2. Device switch in the report header and on error cards**
  - Add `components/report/DeviceSwitch.tsx` per In scope.
  - Use it in `ReportHeader` (replacing the device meta item) and in the
    retryable error branch of `app/report/page.tsx`.
  - `DeviceLabel` stays where it is still used: the non-retryable error cards.
  - **Done when:**
    - lint, tests and build pass, and `/report` still builds as partial
      prerender (◐)
    - in the built HTML for `/report`'s shell, no `<link rel="prefetch">` or
      prefetch request targets `/report?` (inspect the dev server network tab
      too)
    - with the dev server and a live PSI call (ask first), on
      `/report?url=example.com&strategy=mobile`:
      - Mobile is shown as current
      - clicking Desktop turns it into "Analyzing…" with a spinner, and a
        screen reader hears "Loading the desktop report…"
      - the URL becomes `&strategy=desktop` and a desktop report renders with
        Desktop current
      - the browser Back button returns to the mobile URL
      - Tab reaches the non-current option, and Enter activates it

## Files / areas

- New: `components/report/DeviceSwitch.tsx`
- Edited:
  - `lib/website-url.ts`, `lib/website-url.test.ts` (`deviceOptions`)
  - `components/report/ReportHeader.tsx` (switch replaces the device meta item)
  - `app/report/page.tsx` (switch on retryable error cards)
- Reused: `buildReportHref`, `STRATEGIES`, `Strategy`, the Lucide `Smartphone`
  and `Monitor` icons, `next/link`'s `useLinkStatus`

## Data / contracts

```ts
type DeviceOption = { strategy: Strategy; label: "Mobile" | "Desktop"; href: string; current: boolean };
function deviceOptions(url: string, current: Strategy): DeviceOption[];
```

- `url` is the already-normalized URL from `parseWebsiteUrl` on the server.
  `deviceOptions` adds no validation of its own.
- The URL contract is unchanged: `/report?url=<encoded>&strategy=<mobile|desktop>`.

## Testing

- Vitest (`npm test`): the `deviceOptions` cases. The existing 285 tests stay
  green.
- UI: lint plus build, a prefetch inspection, and dev-server checks (with a
  live PSI call that needs approval) for the switch, its pending state and
  announcement, Back, and keyboard use. No browser harness is declared.

## Notes for the AI

- **`prefetch={false}` is required on every report link the switch renders.**
  `/report` runs a PSI call per request (partial prerender with a dynamic
  Suspense child), so prefetching on viewport or hover could start real,
  quota-spending analyses. Don't remove it.
- Check `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/use-link-status.md`.
  `useLinkStatus` must be called in a component rendered inside the `<Link>`.
- Render the current option as a `span` with `aria-current="page"`, not as a
  link to itself, so clicking it can't re-run the same analysis.
- Keep `DeviceSwitch` the only new client component. The header and page stay
  server components and pass `url` and `strategy` down as props.
- Pass the parsed `parsed.url` from the page (not the PSI final URL), so the
  switch re-analyzes exactly what the user asked for.

<!-- blueprint:completion {"schemaVersion":2,"specBytes":6868,"specSha256":"3fbbe7d70c6cc8fcdbb5cefb3ef78421a0c16393d4780dfa8dec72a518c1508f","branch":"refs/heads/feature/mobile-and-desktop-reports","head":"0cc358c7aff6b252402bd7cbe42425fe1f5684fc","baseRef":"refs/heads/main","baseCommit":"0cc358c7aff6b252402bd7cbe42425fe1f5684fc","sourceTree":"704fcd251441e548b07165aadec32c7ffd053a87","landing":"local-merge","absentOptional":[]} -->

## Try it now

Run or do:

`npm run dev`, open http://localhost:3000/report?url=https%3A%2F%2Fexample.com%2F&strategy=mobile and wait for the report. In the header, click **Desktop**. When the desktop report appears, press the browser's Back button.

Expected:

Next to "Analyze another website" is a Mobile | Desktop switch with **Mobile** raised as the current device. Clicking **Desktop** turns it into a spinner with "Analyzing…" while the mobile report stays visible. About a minute later the address bar ends in `&strategy=desktop`, the report re-renders, and **Desktop** is raised. Back returns to the `&strategy=mobile` address, which runs a mobile analysis again. If an analysis fails with a retryable error, the error card shows the same switch next to Try again.

This proves:

You can switch an open report between mobile and desktop, each switch runs that device's analysis through the existing report link, and you see clear feedback while it loads.
