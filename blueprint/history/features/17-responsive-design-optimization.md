# Feature: Responsive Design Optimization

**From build-plan:** feature 17
**Build attempt:** 1
**Branch:** feature/responsive-design-optimization
**Status:** verified

## Goal

Make every page read well on phones, tablets and desktops:
- denser report cards on phones
- mobile-friendly report controls
- no horizontal page scroll at any common width

To check layouts without spending PageSpeed calls, add a **development-only
report preview** that renders the full report from a rich local fixture. Both
are user decisions from this feature's planning.

## Design reference

- [prototypes/report.html](../../prototypes/report.html) and
  [prototypes/landing.html](../../prototypes/landing.html) for the intended
  look. They're desktop-first, so phone and tablet layouts follow this spec.
- The current report grids, as starting points:
  - `ScoreCards`: `sm:grid-cols-2 lg:grid-cols-4`
  - `LabMetrics`: `sm:grid-cols-2 lg:grid-cols-5`
  - `FieldData`: `sm:grid-cols-2 lg:grid-cols-3`

## Already responsive (keep)

- the landing form, which stacks under `sm`
- the header nav, which fits at 320 px (feature 3)
- report URLs that wrap with `break-all`
- audit tabs and the details table, which scroll sideways inside their own
  container
- the compact header form, which is full width under `sm`
- inputs at 16 px under `md`, so iOS doesn't zoom on focus

## In scope

- **Dev-only report preview at `/report/preview`:**
  - A hand-written fixture, `lib/pagespeed/fixtures/psi-preview.json`, with
    only example domains (`example.com` and its subdomains). It's a valid
    `psiResponseSchema` response containing:
    - all four category scores, with a mix of good, needs-improvement and poor
    - all five lab metrics
    - origin-level field data (`scope: "origin"`) for the CWV metrics
    - at least 2 opportunities, 2 failed audits and 3 passed audits
    - at least one audit with a details table that has a long URL column and
      more rows than the table's visible limit
    - Markdown links in descriptions
    - enough failing audits that Recommendations shows "show all", with more
      than 5 recommendations
  - Extract the success rendering from `app/report/page.tsx` into
    `components/report/ReportView.tsx`, a server component with props
    `{ data: PsiResponse; url: string; strategy: Strategy }`:
    - it renders ReportHeader, SummaryBanner, ScoreCards, LabMetrics,
      FieldData, AuditResults and Recommendations, exactly as today
    - `page.tsx` keeps `RecordAnalysis` and renders `<ReportView>`
  - `app/report/preview/page.tsx`:
    - outside development, `process.env.NODE_ENV !== "development"`, it calls
      `notFound()`
    - otherwise it parses the fixture with `psiResponseSchema` and renders
      `ReportView`, with `strategy` from `?strategy=` (via `parseStrategy`),
      under a small "Preview data" notice
    - it never mounts `RecordAnalysis` and never calls PageSpeed
  - The notice says the header controls (Re-run, device switch, Analyze) open
    real analyses.
- **Report on phones (under `sm`):**
  - **Score cards:**
    - 2 columns, with a smaller ring (`size-20`, inner `size-16`, `text-2xl`)
      and `p-4`
    - from `sm` up, the current size and `p-6`
    - the card description stays, at `text-xs`
  - **Lab metrics:**
    - 2 columns on phones, 3 from `md`, 5 from `lg`
    - on phones the fifth card spans both columns, so no single card sits
      alone
  - **Recommendation cards:** `p-4` and `gap-x-3` on phones, the current
    `p-5`/`gap-x-4` from `sm`.
  - **Report header:** the right-hand control column takes full width on phones
    (`w-full sm:w-auto`), so the device switch and the compact form stack
    cleanly.
  - **Page padding:** the report's vertical padding is `py-8 sm:py-12`, and the
    same applies to `app/report/error.tsx`.
- **Skeleton parity:** `AnalysisLoading` mirrors the new score and metric grid
  classes, ring size and padding, so loading doesn't jump on phones.
- **Sweep:**
  - With the preview at **320, 375, 768, 1024 and 1280 px**, check the landing
    page, the report preview, `/report?url=localhost` (an error card) and
    `/does-not-exist`.
  - Fix horizontal page overflow, clipped or overlapping controls, and text
    that collides, using Tailwind class changes in existing components only.
  - Record each fix in the final packet.

## Out of scope

- Touch-target sizing, focus order and other accessibility work (feature 18).
- Image optimization and performance work (feature 18).
- Charts. The app has none beyond score rings and distribution bars, both
  already fluid.
- A mobile nav drawer. Two links still fit (feature 3 decision).
- Changing report content, copy, data rules or PageSpeed behavior.
- A browser test harness. None is declared.

## Build loop

- `workflow.stepReview` is `feature`: implement all steps, then review once at
  the end.
- `workflow.checkpointCommits` is `disabled`: no per-step commits. `/complete`
  makes the single feature commit.
- Not sensitive:
  - layout classes, plus a dev-only route serving static fixture data
  - no secret, PageSpeed, storage or input change
  - in production the route is a 404
  - independent review isn't selected under `when-sensitive`

## Build steps

- [x] **1. ReportView extraction, preview fixture and dev-only preview route**
  - Add `components/report/ReportView.tsx` and switch the `page.tsx` success
    branch to it, with no visual or behavior change.
  - Add `lib/pagespeed/fixtures/psi-preview.json` and
    `lib/pagespeed/preview-fixture.test.ts`, which asserts:
    - the fixture parses with `psiResponseSchema`
    - `extractCategoryScores` gives four non-null scores, with at least one
      each of good, needs-improvement and poor
    - `extractLabMetrics` gives five available metrics
    - `extractFieldData` gives origin-scope data
    - `extractAudits` gives at least 2 opportunities, 2 failed and 3 passed
    - at least one audit has a details table with `hiddenRowCount > 0` and a
      `url` column
    - `buildRecommendations` gives more than 5 items
    - every URL string in the fixture's JSON has host `example.com` or ends
      with `.example.com`, except Lighthouse documentation links on
      `developer.chrome.com` in descriptions (added during implementation,
      because these exercise the Markdown link rendering)
  - Add `app/report/preview/page.tsx` per In scope.
  - **Done when:**
    - `npm test` (the existing 392 plus the new tests), lint and build pass
    - `/report` is still partial prerender (◐)
    - the production build serves `/report/preview` as a 404: the built output
      for that route contains the not-found page, checked by grep under
      `.next/server/app/report/`
    - with the dev server, `/report/preview` shows the full report with the
      "Preview data" notice, makes no PageSpeed request (no `[pagespeed]` log
      line), and adds nothing to Recent analyses

- [x] **2. Phone and tablet report layout**
  - Apply the ScoreCards, LabMetrics, Recommendations, ReportHeader and padding
    changes, and mirror them in `AnalysisLoading`.
  - **Done when:**
    - lint, tests and build pass
    - the `ScoreCards`/`AnalysisLoading` and `LabMetrics`/`AnalysisLoading`
      grid classes match (checked by grep)
    - with `/report/preview`:
      - at 375 px, scores show 2×2 and metrics show 2-2-1 with the last card
        full width
      - at 768 px, metrics show 3+2
      - at 1280 px, the layout is the same as before

- [x] **3. Width sweep and overflow fixes**
  - Run the sweep from In scope. Fix any issues found, limited to class
    changes.
  - **Done when:**
    - at each of the five widths, on all four pages,
      `document.documentElement.scrollWidth <= window.innerWidth`
    - no control is clipped or overlapping
    - each fix is listed in the final packet
    - lint and build pass
  - **Result:** the user ran the sweep in DevTools on the dev server at all
    five widths and four pages. `scrollWidth <= innerWidth` was true
    everywhere and no elements overflowed, so no fixes were needed.

## Files / areas

- New:
  - `components/report/ReportView.tsx`
  - `app/report/preview/page.tsx`
  - `lib/pagespeed/fixtures/psi-preview.json`
  - `lib/pagespeed/preview-fixture.test.ts`
- Edited:
  - `app/report/page.tsx` (use `ReportView`)
  - `components/report/ScoreCards.tsx`, `LabMetrics.tsx`,
    `Recommendations.tsx`, `ReportHeader.tsx`, `AnalysisLoading.tsx`
  - `app/report/error.tsx` (padding)
  - files touched by the step 3 sweep (class changes only)
- Reused:
  - `psiResponseSchema`, `parseStrategy`, `notFound`
  - the report extractors (`extractCategoryScores`, `extractLabMetrics`,
    `extractFieldData`, `extractAudits`, `buildRecommendations`)

## Data / contracts

```ts
// components/report/ReportView.tsx (server component)
function ReportView(props: { data: PsiResponse; url: string; strategy: Strategy }): JSX.Element;
```

- `/report/preview` exists only when `process.env.NODE_ENV === "development"`.
  Otherwise it's `notFound()`.
- The fixture is static test data. It's never fetched and holds no secrets or
  real third-party sites.

## Testing

- Vitest:
  - `preview-fixture.test.ts` (step 1)
  - all existing tests stay green
  - `ReportView` is a pure move, covered by the existing extractor tests and
    the build
- UI:
  - lint, build and grep checks
  - the production-404 check against the build output
  - dev-server checks with `/report/preview`, which make no PageSpeed calls,
    at the five widths. The browser checks need you to start `npm run dev`,
    unless a browser tool I can drive is available, in which case I'll
    capture the measurements myself.

## Notes for the AI

- Keep `ReportView` a server component. It already composes client children
  (RerunButton, DeviceSwitch, AnalyzeAnotherForm, RecentAnalyses, AuditResults
  tabs).
- The preview must not import `lib/pagespeed/cached.ts` or the client. Import
  the JSON directly (Vitest and Next both support JSON imports) and parse it
  with `psiResponseSchema.parse`.
- The preview route sits under `app/report/`, so `app/report/error.tsx` covers
  it. A schema failure there means the fixture is wrong, and the step 1 test
  catches it first.
- With `cacheComponents`, a page reading `searchParams` must do so inside
  `<Suspense>`. Mirror `/report`'s pattern, with a plain fallback.
- Keep the fixture realistic but small (well under 50 KB). Hand-write it from
  the shapes the existing extractor tests already use. Don't paste a real
  site's PSI response.
- Any `prefetch={false}` links stay as they are. The preview's header controls
  navigate to the real `/report`, which is expected and stated in the notice.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":10718,"specSha256":"3384756390eb9482cfdad3d019fbef71fa6f1d47019f9168b6268613fea618c1","branch":"refs/heads/feature/responsive-design-optimization","head":"f4539afca806e336f4422185023b90047c87bce5","baseRef":"refs/heads/main","baseCommit":"f4539afca806e336f4422185023b90047c87bce5","sourceTree":"971864cc8022b12c8e3bfd90a9bee09830bd8b47","landing":"local-merge","absentOptional":[]} -->

## Try it now

With `npm run dev` running, open `/report/preview` and `/report/preview?strategy=desktop` at phone, tablet and desktop widths. Neither makes a PageSpeed call. Phones show scores 2×2 and metrics 2-2-1 with the last card full width, and tablets show metrics 3+2. The production build serves `/report/preview` as a 404.
