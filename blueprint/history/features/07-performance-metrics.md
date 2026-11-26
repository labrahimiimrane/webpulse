# Feature: Performance Metrics

**From build-plan:** feature 7
**Build attempt:** 1
**Branch:** feature/performance-metrics
**Status:** verified

## Goal

Extract the five Lighthouse lab metrics (LCP, FCP, CLS, TBT and Speed Index)
from the validated PSI response into the `LabMetrics` model. Each metric
carries a value, display text, rating and `source: "lab"`, or is `null` when
unavailable. Show them on `/report` as a clearly labelled **Lab data** section.

## Design reference

- [prototypes/report.html](../../prototypes/report.html), section "Performance
  metrics":
  - the "Lab data" badge plus explanatory text
  - five metric cards: short name, colored value, rating marker, full name
- Skip the mockup's threshold scale bar with a marker. Positioning it would need
  per-metric thresholds this feature doesn't define (see Notes).
- Tokens (`good`, `ni`, `poor`, `na`, `lab`, `lab-soft`) already live in
  `app/globals.css`.

## In scope

- **Pure metric logic** in `lib/report/metrics.ts`, with no `server-only`
  import:
  - `extractLabMetrics(psi): LabMetrics`
  - `METRIC_ORDER` and `METRIC_INFO` (short name, full name and unit per metric)
- **Ratings come from Lighthouse's own audit score:**
  `scoreRating(normalizeScore(audit.score))`, reusing feature 6's helpers. A
  missing or `null` score gives `unavailable`, even when a value exists.
- **Unavailable is never zero.** A missing audit, or a missing or non-finite
  `numericValue`, makes the metric `null`. A real `0` (for example CLS `0`)
  stays `0`.
- **Lab report section** on `/report`, below the existing success card:
  - a heading "Performance metrics" with a `Lab data` badge
    (`bg-lab-soft text-lab`)
  - one line of explanation that these come from a simulated Lighthouse run
    for the selected device, not from real visitors
  - five cards in `METRIC_ORDER`
  - a missing metric card shows "Unavailable" with a dashed marker
- **Shared rating display:** move `RATING_LABEL` and `RATING_MARKER` out of
  `app/report/page.tsx` into `components/report/RatingIndicator.tsx`, used by
  both the score list and the metric cards. Meaning never depends on color
  alone, because the rating word is visible text.
- Unit tests for extraction, formatting, the rating source and every
  unavailable path.

## Out of scope

- Field data, the Core Web Vitals assessment, and the lab-vs-field comparison
  UI (feature 8). This feature only labels its own data as lab.
- Score dials and the report overview layout (feature 9).
- Metric threshold scale bars, sparklines or charts (Recharts) for metrics.
- F-03, the open P3 about invalid-link copy. It still needs the user's wording
  decision.

## Build loop

- `workflow.stepReview` is `feature`: implement all steps, then review once at
  the end.
- `workflow.checkpointCommits` is `disabled`: no per-step commits. `/complete`
  makes the single feature commit.
- Not sensitive: a pure transformation plus display of already-validated data.
  Independent review is not selected under `when-sensitive`.

## Build steps

- [x] **1. Lab metric extraction and formatting, with tests**
  - `lib/report/metrics.ts` implements the contract below.
  - `lib/report/metrics.test.ts` covers:
    - the fixture: `lcp` is present (`value 5820`, `displayValue "5.8 s"`,
      rating from score `0.12` → `poor`, `source "lab"`), and the other four
      are `null` because the fixture lacks those audits
    - each metric's audit ID mapping
    - a `null` or missing score with a value present → rating `unavailable`,
      value kept
    - a missing `numericValue` → `null`
    - CLS `0` with score `1` → `{ value: 0, rating: "good" }`
    - a missing or blank `displayValue` falls back to formatting, per the table
  - **Done when:** `npm test` passes with the new tests, and lint passes.

- [x] **2. Shared rating indicator**
  - `components/report/RatingIndicator.tsx` (server component): renders the
    marker plus the rating word for a `Rating`. Exports `RATING_LABEL`.
  - Replace the inline maps in `app/report/page.tsx`'s `ScoreList` with it. The
    score list must look the same.
  - **Done when:** lint, tests and build pass, and `grep -n "RATING_MARKER"
    app/report/page.tsx` finds nothing.

- [x] **3. Lab metrics section on `/report`**
  - `components/report/LabMetrics.tsx`: receives `LabMetrics` and the
    `Strategy`.
    - It renders a `<section aria-labelledby>` with an `h2` "Performance
      metrics", the `Lab data` badge, the one-line explanation naming the
      device, and a responsive grid of five cards (`sm:grid-cols-2
      lg:grid-cols-5`).
    - Each card shows the short name, the value text colored by rating (muted
      when unavailable), a `RatingIndicator`, and the full name.
  - `app/report/page.tsx` computes `extractLabMetrics(result.data)` and
    renders the section after the success card, inside the same Suspense child.
  - **Done when:** lint, tests and build pass, and `/report` still builds as
    partial prerender (◐). With the dev server and a live PSI call (ask first),
    `/report?url=example.com&strategy=mobile` shows five metric cards with real
    values and rating words under a "Lab data" badge. Any audit PSI omits shows
    "Unavailable", never `0`.

## Files / areas

- New:
  - `lib/report/metrics.ts`, `lib/report/metrics.test.ts`
  - `components/report/RatingIndicator.tsx`, `components/report/LabMetrics.tsx`
- Edited: `app/report/page.tsx` (use `RatingIndicator`, add `LabMetrics`)
- Reused:
  - `normalizeScore` and `scoreRating` from `lib/report/scores.ts`
  - the `PsiResponse` type
  - the fixture `lib/pagespeed/fixtures/psi-success.json`
  - `Strategy` from `lib/website-url.ts`

## Data / contracts

```ts
type MetricKey = "lcp" | "fcp" | "cls" | "tbt" | "speedIndex";
type Metric = {
  value: number;        // native unit: ms, or unitless for CLS
  displayValue: string; // PSI's text, or our fallback formatting
  rating: Rating;       // from feature 6
  source: "lab" | "field";
};
type LabMetrics = Record<MetricKey, Metric | null>; // every Metric here has source "lab"
```

| `MetricKey` | PSI audit ID | Short / full name | Fallback format |
|---|---|---|---|
| `lcp` | `largest-contentful-paint` | LCP / Largest Contentful Paint | seconds, 1 decimal: `5820` → `5.8 s` |
| `fcp` | `first-contentful-paint` | FCP / First Contentful Paint | seconds, 1 decimal |
| `cls` | `cumulative-layout-shift` | CLS / Cumulative Layout Shift | 3 decimals: `0.04` → `0.040` |
| `tbt` | `total-blocking-time` | TBT / Total Blocking Time | whole ms with thousands separator: `1234.6` → `1,235 ms` |
| `speedIndex` | `speed-index` | SI / Speed Index | seconds, 1 decimal |

`METRIC_ORDER = ["lcp", "fcp", "tbt", "cls", "speedIndex"]`, matching the
mockup's card order.

### Rules

- **Value:** `audit.numericValue` must be a finite number, otherwise the metric
  is `null`.
- **Display value:** use `audit.displayValue` when it is a non-empty string after
  trimming. Otherwise use the fallback format, with `en-US` number formatting so
  output stays deterministic.
- **Rating:** `scoreRating(normalizeScore(audit.score))`. Lighthouse's audit
  score already accounts for device-specific thresholds, so WebPulse defines
  none.
- **Source:** always `"lab"` here. Feature 8 produces `"field"` metrics from
  `loadingExperience`.

## Testing

- Vitest (`npm test`): `lib/report/metrics.test.ts` as in step 1. The existing
  88 tests must stay green.
- UI: lint plus build, and a dev-server check with a live PSI call that needs
  approval. No browser harness is declared.

## Notes for the AI

- Don't hard-code metric thresholds such as "LCP good ≤ 2.5 s". Lab ratings come
  from Lighthouse's per-audit score, which varies by device. The mockup's
  threshold text and scale bars stay out until a feature defines them.
- Don't coerce `null` to `0`. A metric with a value but no score shows the
  value with an "Unavailable" rating word, so the rating isn't invented.
- `displayValue` comes from a third party. Render it as React text only.
- Keep `lib/report/metrics.ts` client-safe: no `server-only`, no import of
  `lib/pagespeed/client.ts`. Import only types from `lib/pagespeed/schema.ts`
  and helpers from `lib/report/scores.ts`.
- The fixture has only the LCP audit. Build the other test inputs by spreading
  the fixture's `lighthouseResult.audits`, not by editing the shared JSON file,
  so the feature 4-6 tests stay unchanged.

<!-- blueprint:completion {"schemaVersion":2,"specBytes":8443,"specSha256":"fe9dbc98e31fe24ba0f0c562654cc736fe40696cf73a004dae12c39d07357567","branch":"refs/heads/feature/performance-metrics","head":"375bcc761b810d8801c719f40936a3c024dbc1dc","baseRef":"refs/heads/main","baseCommit":"375bcc761b810d8801c719f40936a3c024dbc1dc","sourceTree":"ac39e10bb13a01a6358306dde1bf9b643db7bd53","landing":"local-merge","absentOptional":[]} -->

## Try it now

Run or do:

`npm run dev`, open http://localhost:3000/report?url=https%3A%2F%2Fexample.com%2F&strategy=mobile and wait for the analysis.

Expected:

Below the "Analysis received" card is a **Performance metrics** heading with a gray **Lab data** badge and a line saying it's a simulated run on mobile. Underneath are five cards in this order: LCP, FCP, TBT, CLS, SI. Each has a value (for example `1.2 s`, `0 ms`, `0.000`) colored green, orange or red, a matching dot, a rating word, and the metric's full name. Any metric Google didn't return reads "Unavailable", never `0`.

This proves:

The five lab metrics are taken from the real Google response, rated by Lighthouse's own scoring, and clearly labelled as lab data.
