# Feature: Responsive Application Layout

**From build-plan:** feature 3
**Build attempt:** 1
**Branch:** feature/responsive-application-layout
**Status:** verified

## Goal

Give every route one shared, responsive shell: header with navigation, a single
`<main>` landmark, and footer, rendered once by the root layout instead of by
each page. Add one reusable width container, so pages stop repeating layout
markup and later pages (report, errors, 404) get the shell for free.

## In scope

- Move `SiteHeader` and `SiteFooter` from `components/landing/` to
  `components/layout/`, and render them from `app/layout.tsx` around a single
  `<main id="main-content">`.
- Navigation that works from any route: "How it works" → `/#how-it-works`,
  "Features" → `/#features`, brand → `/`. This fixes the current bug where the
  anchors break on `/report`.
- A "Skip to content" link, hidden until it gets keyboard focus, targeting
  `#main-content`.
- A `Container` component (`mx-auto w-full max-w-280 px-4 sm:px-6`) used by the
  header, footer, landing sections and report page.
- Responsive shell behavior:
  - the footer sits at the bottom on short pages
  - header and footer fit with no horizontal scroll from 320 px up
  - the footer's two lines stack on narrow screens

## Out of scope

- The report header's compact "Analyze another website…" field and "New
  analysis" button from the prototype (feature 15, run another analysis).
- Audit category navigation (feature 11).
- A hamburger menu or mobile drawer. Two links fit at 320 px; revisit in feature
  17 if more links arrive.
- Active-link styling, page metadata (feature 19), and a custom 404 design. The
  default 404 simply inherits the new shell.

## Build loop

- `workflow.stepReview` is `feature`: implement all steps, then review once at
  the end.
- `workflow.checkpointCommits` is `disabled`: no per-step commits. `/complete`
  makes the single feature commit.

## Build steps

- [x] **1. Shared shell in the root layout**
  - Create `components/layout/Container.tsx`: a server component that takes
    `React.ComponentProps<"div">` and merges `className` with `cn`.
  - Move `SiteHeader.tsx` and `SiteFooter.tsx` into `components/layout/` with
    `git mv`, wrap their inner rows in `Container`, and change the anchor hrefs
    to `/#how-it-works` and `/#features`. Use `next/link` for all three header
    links.
  - Footer row: stack on mobile (`flex-col sm:flex-row`).
  - `app/layout.tsx` body renders: skip link → `SiteHeader` →
    `<main id="main-content" tabIndex={-1} className="flex flex-1 flex-col outline-none">{children}</main>`
    → `SiteFooter`.
  - Remove `SiteHeader`, `SiteFooter` and the page-level `<main>` from
    `app/page.tsx` and `app/report/page.tsx`. Pages return only their content.
  - **Done when:** lint, `npm test` and build pass; `grep -r "components/landing/Site"`
    finds nothing; both routes render exactly one `header`, `main` and `footer`
    (check the dev-server DOM); and from `/report`, clicking "Features" goes to
    the landing Features section.

- [x] **2. Adopt `Container` across pages**
  - Replace the repeated `mx-auto max-w-280` wrappers in `Hero`, `HowItWorks`,
    `Features`, `CallToAction` and the report page with `Container`. Drop the
    now-duplicated `px-4 sm:px-6` from the parent `<section>`s. Keep each
    section's full-width `border-t` and vertical padding on the `<section>`.
  - **Done when:** `grep -rn "max-w-280" app components` matches only
    `Container.tsx`; lint and build pass; at 1280 px the landing page looks
    unchanged from feature 1 (same widths and gutters).

- [x] **3. Responsive and keyboard pass on the shell**
  - Check 320, 375, 768 and 1280 px on `/` and `/report?url=example.com`, fixing
    only shell issues (header, footer, main, container gutters).
  - **Done when:**
    - no horizontal scroll and no wrapped or clipped nav at any of those widths
    - on a short page (`/report`) the footer sits at the bottom of the viewport
    - pressing Tab once from the top of the page reveals "Skip to content";
      Enter moves focus into `<main>`, and the next Tab lands on the first
      interactive element in the content
    - dev-server screenshots taken in light and dark

## Files / areas

- New: `components/layout/Container.tsx`
- Moved and edited: `components/landing/SiteHeader.tsx` →
  `components/layout/SiteHeader.tsx`, and `components/landing/SiteFooter.tsx` →
  `components/layout/SiteFooter.tsx`
- Edited:
  - `app/layout.tsx` (shell)
  - `app/page.tsx` (no header, footer or `<main>`)
  - `app/report/page.tsx` (no header, footer or `<main>`; use `Container`)
  - `components/landing/{Hero,HowItWorks,Features,CallToAction}.tsx` (use
    `Container`)
- Untouched: `components/landing/AnalyzeForm.tsx`, `lib/*`, `app/globals.css`
  unless step 3 finds a shell-level fix

## Data / contracts

- No data or API.
- Layout contract for later features: pages render only their content inside
  the root layout's `<main>`, never their own `<main>`, header or footer. Use
  `Container` for page width.

## Testing

- No new logic, so no new unit tests. `npm test` must stay green (20 tests).
- Evidence: `npm run lint`, `npm test`, `npm run build`, the grep checks in steps
  1 and 2, and dev-server checks and screenshots for step 3. No browser harness
  is declared.

## Notes for the AI

- `app/layout.tsx` stays a server component. The fonts, `<html>` classes and
  `metadata` stay as they are.
- Skip link classes: `sr-only focus:not-sr-only` plus a fixed, top-left position
  on focus, `bg-background`, a ring, and `z-20` (above the sticky `z-10`
  header).
- `<main tabIndex={-1}>` is there so the skip link moves focus reliably; give it
  `outline-none` so a mouse click doesn't show a focus outline.
- `/#how-it-works` from `/` is a same-page hash link. Keep the sections'
  `scroll-mt-16` so the sticky header doesn't cover their headings.
- The report page's `Suspense` and `searchParams` structure from feature 2 must
  keep working. The build should still show `/report` as partial prerender (◐).
- Use `git mv` so history follows the moved files.

<!-- blueprint:completion {"schemaVersion":2,"specBytes":6160,"specSha256":"6708123000e1a5edc3789ab4663cf3e2123801f68315c4cfe1fd4b6dc7bd0c71","branch":"refs/heads/feature/responsive-application-layout","head":"7b871a7b313438e7b1b3a9ba760be63416f64e30","baseRef":"refs/heads/main","baseCommit":"7b871a7b313438e7b1b3a9ba760be63416f64e30","sourceTree":"2cb9924128a7c5b6ab5e03701924c45422302c9c","landing":"local-merge","absentOptional":[]} -->

## Try it now

Run or do:

`npm run dev`, open http://localhost:3000/report?url=example.com, then click **Features** in the header. Go back, reload, and press Tab once.

Expected:

"Features" takes you to the landing page, scrolled to "Everything you need to understand site quality". After the reload, the first Tab shows a "Skip to content" button in the top-left corner. Pressing Enter moves focus into the page content, and the next Tab lands on "Analyze another website".

This proves:

The shared header works from any route, and the layout's skip link and main landmark are wired up.
