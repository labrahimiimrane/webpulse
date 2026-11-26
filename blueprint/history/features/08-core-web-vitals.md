# Feature: Core Web Vitals

**From build-plan:** feature 8
**Build attempt:** 1
**Branch:** feature/core-web-vitals
**Status:** verified

## Goal

Show the real-user **field data** PSI returns from the Chrome UX Report: the
Core Web Vitals assessment (passed, failed or not assessed), the 75th-percentile
values, and the good / needs-improvement / poor distribution for each field
metric. Keep it visibly and structurally separate from the feature 7 lab
metrics.
- When PSI only has whole-site (origin) data, show it with a clear label.
- When there is no field data at all, say so plainly.

## Design reference

- [prototypes/report.html](../../prototypes/report.html), section "Core Web
  Vitals":
  - the `Field data` badge (people icon)
  - an assessment row with a Passed or Failed badge
  - per-metric 75th-percentile value, colored by rating
  - "Core" tag on LCP, INP and CLS
  - a three-segment distribution bar with percentages
  - the "No field data" empty state
- Don't copy the mockup's threshold sub-lines ("Good ≤ 2.5 s · Poor > 4 s").
  Ratings come from PSI's own categories; see Notes.
- Tokens: `field`, `field-soft`, `good`, `ni`, `poor`, `na`.

## In scope

- **Pure field-data logic** in `lib/report/field.ts`, client-safe with no
  `server-only` import:
  - `extractFieldData(psi): FieldData | null`
  - `FIELD_METRIC_ORDER` and `FIELD_METRIC_INFO`
  - it parses `loadingExperience` with its own Zod schema; a malformed or
    empty value gives `null`, never an error
- **Scope labelling (user decision):**
  - Data for the page itself is `scope: "url"`.
  - When PSI marks `origin_fallback: true`, the result is `scope: "origin"`, and
    the UI says "Showing data for the whole site, because this page doesn't
    have enough real-user traffic."
- **Assessment**, from PSI categories only:
  - `passed`: LCP and CLS are both present and both good, and INP, when
    present, is good
  - `failed`: any present core metric is needs-improvement or poor
  - `not-assessed`: LCP or CLS is missing and nothing failed
- **Field metrics:** LCP, INP and CLS (core), plus FCP and TTFB (other). Each
  one is:
  - a `Metric` with `source: "field"`, plus a three-part distribution
  - left out when PSI doesn't return it (shown as "Not available")
  - never shown as `0`
- **Core Web Vitals section** on `/report`, after the lab section:
  - `h2` "Core Web Vitals", the `Field data` badge, and one line saying these
    are real Chrome users over the previous 28 days at the 75th percentile
  - the scope note when `origin`
  - the assessment badge (Passed / Failed / Not enough data)
  - five metric rows; core rows marked "Core"
  - a distribution bar with visible percentages
  - empty state when `null`: "No real-user data is available for this page or
    site yet. The lab metrics above still apply."
- **Lab vs field never look equivalent:**
  - different badges (lab = flask on `lab-soft`, field = people icon on
    `field-soft`)
  - separate sections and headings
  - one sentence in the field section: "Field and lab values are measured
    differently, so they won't match exactly."
- Make `MetricUnit` and `formatMetricValue` from `lib/report/metrics.ts`
  exportable for reuse. Don't duplicate the formatters.
- Unit tests for parsing, every scope, every assessment branch, category
  mapping, CLS scaling, distributions and every unavailable path.

## Out of scope

- Showing page and site data side by side, or fetching `originLoadingExperience`
  separately. The user chose the labelled fallback only.
- Threshold text, scale bars or charts for field metrics.
- The report overview layout and score dials (feature 9).
- Mobile/desktop switching on the report (feature 14). Field data follows the
  request's strategy as PSI returns it.
- F-03, the open P3 about invalid-link copy. It still needs the user's wording
  decision.

## Build loop

- `workflow.stepReview` is `feature`: implement all steps, then review once at
  the end.
- `workflow.checkpointCommits` is `disabled`: no per-step commits. `/complete`
  makes the single feature commit.
- Not sensitive: it parses and displays third-party data already fetched by the
  reviewed client, with no secret, input-boundary or external-call change. So
  independent review is not selected under `when-sensitive`.

## Build steps

- [x] **1. Field-data parsing, assessment and formatting, with tests**
  - In `lib/report/metrics.ts`, export `MetricUnit`. `formatMetricValue` is
    already exported.
  - `lib/report/field.ts` implements the contract below.
  - `lib/report/field.test.ts` covers:
    - the fixture (`metrics: {}`) → `null`
    - missing `loadingExperience` → `null`
    - a malformed `loadingExperience` (for example `metrics` is a string) →
      `null`
    - a full URL-scope sample: values, ratings and distributions for all five
      metrics
    - `origin_fallback: true` → `scope "origin"`
    - CLS percentile `8` → value `0.08`, display `0.080`
    - category mapping `FAST`/`AVERAGE`/`SLOW` → `good`/`needs-improvement`/`poor`
    - an unknown category → `unavailable`
    - assessment: all good → `passed`; INP absent with LCP and CLS good →
      `passed`; one core metric poor → `failed`; CLS missing → `not-assessed`;
      CLS missing and LCP poor → `failed`
    - a metric missing its percentile is omitted
    - distributions that don't have exactly 3 buckets → `distribution: null`,
      metric kept
  - **Done when:** `npm test` passes with the new tests, and lint passes.

- [x] **2. Core Web Vitals section on `/report`**
  - `components/report/FieldData.tsx`: receives `FieldData | null` and renders:
    - the section, heading and badge
    - the explanation line and the lab-vs-field sentence
    - the scope note when scope is `origin`
    - the assessment badge
    - five rows in `FIELD_METRIC_ORDER`, with "Not available" for missing ones
    - a distribution bar with each segment's percentage as text; the bar is
      `aria-hidden` and the percentages are readable text
    - the empty state for `null`
  - `app/report/page.tsx`: compute `extractFieldData(result.data)` and render it
    after `LabMetrics`, inside the same Suspense child.
  - **Done when:** lint, tests and build pass, and `/report` still builds as
    partial prerender (◐). With the dev server and a live PSI call (ask first):
    - a high-traffic URL (for example `https://www.google.com/`) shows the
      assessment plus five rows
    - a tiny site shows either the origin note or the empty state
    - in both cases the field section is visually distinct from the Lab data
      section

## Files / areas

- New:
  - `lib/report/field.ts`, `lib/report/field.test.ts`
  - `components/report/FieldData.tsx`
- Edited:
  - `lib/report/metrics.ts` (export `MetricUnit` only)
  - `app/report/page.tsx` (render `FieldData`)
- Reused:
  - `Metric` and `formatMetricValue` from `lib/report/metrics.ts`
  - `Rating` from `lib/report/scores.ts`
  - `RatingIndicator`
  - the `PsiResponse` type
  - the fixture (unchanged)

## Data / contracts

### PSI input (`loadingExperience`, parsed loosely)

```text
{ id?: string, origin_fallback?: boolean, overall_category?: string,
  metrics: { [PSI_KEY]: { percentile: number, category?: string,
                          distributions?: { min: number, max?: number, proportion: number }[] } } }
```

### Output

```ts
type FieldMetricKey = "lcp" | "inp" | "cls" | "fcp" | "ttfb";
type Distribution = { good: number; needsImprovement: number; poor: number }; // 0-1 proportions
type FieldMetric = Metric & { source: "field"; distribution: Distribution | null };
type FieldData = {
  scope: "url" | "origin";
  assessment: "passed" | "failed" | "not-assessed";
  metrics: Partial<Record<FieldMetricKey, FieldMetric>>; // only metrics PSI returned
};
```

| Key | PSI metric key | Short / name | Core | Value | Format (`formatMetricValue`) |
|---|---|---|---|---|---|
| `lcp` | `LARGEST_CONTENTFUL_PAINT_MS` | LCP / Largest Contentful Paint | yes | `percentile` ms | seconds |
| `inp` | `INTERACTION_TO_NEXT_PAINT` | INP / Interaction to Next Paint | yes | `percentile` ms | ms |
| `cls` | `CUMULATIVE_LAYOUT_SHIFT_SCORE` | CLS / Cumulative Layout Shift | yes | `percentile / 100` | unitless |
| `fcp` | `FIRST_CONTENTFUL_PAINT_MS` | FCP / First Contentful Paint | no | `percentile` ms | seconds |
| `ttfb` | `EXPERIMENTAL_TIME_TO_FIRST_BYTE` | TTFB / Time to First Byte | no | `percentile` ms | seconds |

`FIELD_METRIC_ORDER = ["lcp", "inp", "cls", "fcp", "ttfb"]`.

### Rules

- **Inclusion:** a metric is included only when `percentile` is a finite number
  ≥ 0.
- **Category:** `FAST` → `good`, `AVERAGE` → `needs-improvement`, `SLOW` →
  `poor`, anything else or missing → `unavailable`.
- **Distribution:** used only when exactly 3 buckets with finite proportions
  exist, read in order as good, needs-improvement, poor. Otherwise it is `null`.
- **Result:** `null` when `loadingExperience` is missing, fails parsing, or has
  no included metrics.
- **Display value:** always formatted by WebPulse with `formatMetricValue`. PSI
  field data has no display text.

## Testing

- Vitest (`npm test`): `lib/report/field.test.ts` as in step 1. The existing
  110 tests must stay green.
- UI: lint plus build, and dev-server checks with live PSI calls that need
  approval. No browser harness is declared.

## Notes for the AI

- Don't hard-code Core Web Vitals thresholds. PSI's per-metric `category` is the
  authority, so WebPulse never re-derives ratings from percentiles.
- Treat `overall_category` as informational only. The assessment is derived
  from the core metrics' categories exactly as listed, so the pass/fail logic is
  explicit and tested.
- "Previous 28 days" describes CrUX's rolling window. Keep the wording
  descriptive, and don't invent dates.
- The distribution bar segments use `bg-good` / `bg-ni` / `bg-poor` with
  percentage widths. Use a CSS custom property or arbitrary-value class,
  following the "no inline styles" rule as feature 1 did. Percentages render
  as `Math.round(p * 100)%` text.
- Keep `lib/report/field.ts` free of `server-only` and of
  `lib/pagespeed/client.ts`.
- Use a separate local Zod schema for `loadingExperience`. Don't tighten the
  shared `psiResponseSchema`, so a malformed field block can never fail the
  whole analysis.

<!-- blueprint:completion {"schemaVersion":2,"specBytes":10357,"specSha256":"f67e51075c5f9cf127c2624b9127d1bfee6460bc024f21f4296b7fcbd8a87acb","branch":"refs/heads/feature/core-web-vitals","head":"b6b2c8ca8069c0c1f2bffacb510fb84059293ec0","baseRef":"refs/heads/main","baseCommit":"b6b2c8ca8069c0c1f2bffacb510fb84059293ec0","sourceTree":"fe0ff0e282a1e8f52c1b5a34d58512fe02535791","landing":"local-merge","absentOptional":[]} -->

## Try it now

Run or do:

`npm run dev`, open http://localhost:3000/report?url=https%3A%2F%2Fwww.google.com%2F&strategy=mobile and wait for the analysis. Then try a small site of your own.

Expected:

Below the lab metrics is a **Core Web Vitals** heading with a teal **Field data** badge (people icon), visibly different from the gray **Lab data** badge above it. For google.com it shows a "Core Web Vitals assessment" with a Passed, Failed or Not enough data badge, then LCP, INP and CLS (each tagged **Core**) plus FCP and TTFB. Each has a colored value, a rating word, and a green/orange/red bar with three percentages. For a small site you'll see either the note "Showing data for the whole site…" or the dashed box "No real-user data is available for this page or site yet."

This proves:

Real-user field data is read from the real Google response, assessed using Google's own categories, labelled honestly when it covers the whole site, and kept separate from the lab data.
