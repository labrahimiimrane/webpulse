# Feature: Audit Results Overview

**From build-plan:** feature 9
**Build attempt:** 1
**Branch:** feature/audit-results-overview
**Status:** verified

## Goal

Replace the temporary "Analysis received" card on `/report` with the real
report overview:
- a header with the analyzed URL, analysis date, device and Lighthouse version
- four category score cards with dials
- a plain-language overall summary built only from the four ratings

Also resolve F-03, so every `/report` error message comes from
`getErrorCopy`.

## Design reference

- [prototypes/report.html](../../prototypes/report.html):
  - the report head: URL as `h1`, meta row with URL, date and Lighthouse
  - the accent summary banner
  - the four score cards with conic dials, a rating badge, and the dashed
    "Unavailable" dial with its note
- Skip:
  - the mockup's Mobile/Desktop switch in the head (feature 14 switches
    device; this feature shows the device as a label)
  - its "New analysis" header search (feature 15)
- Tokens: `good`, `ni`, `poor`, `na`, `track`, and `accent` /
  `accent-foreground` for the summary banner.

## In scope

- **Summary logic** in `lib/report/summary.ts`, pure and client-safe:
  `summarizeScores(scores: CategoryScores): ReportSummary`, following the rules
  under Data / contracts. It is built only from the ratings feature 6 produces,
  and invents no numbers.
- **Date formatting** in `lib/report/format.ts`:
  `formatAnalysisDate(iso: string): string | null`, an `en-US` date and time in
  UTC with a "UTC" suffix (for example `Nov 26, 2026, 2:32 PM UTC`). An
  invalid input gives `null`.
- **Report header** (`components/report/ReportHeader.tsx`):
  - `h1` with the final URL as text
  - a "Redirected from <requested URL>" line when the final and requested URLs
    differ
  - a meta row: analysis date (`<time dateTime=…>`, or "Date unavailable"),
    device label, and "Lighthouse <version>"
  - the existing "Analyze another website" link
- **Summary banner** under the header: the summary sentences in an accent card.
  Plain text, no `role="alert"`.
- **Score cards** (`components/report/ScoreCards.tsx`): four cards in
  `CATEGORY_ORDER`, each with:
  - a conic dial colored by rating
  - the number in the center
  - the category label
  - a rating badge with the rating word as text
  - unavailable categories get a dashed empty dial with "—", an "Unavailable"
    badge, and the note "Google didn't return a score for this category."
  - layout: 1 → 2 → 4 columns
  - for screen readers, the dial is `aria-hidden` and the card text reads
    "Performance: 47, Poor"
- **Remove** the temporary success card, its `ScoreList`, and the "full report
  is coming" line. Lab metrics and field data stay below, unchanged.
- **F-03, user decision "keep page wording":**
  - change `ERROR_COPY.invalid_url` to title "This report link doesn't contain a
    valid website address", body "Go back to the homepage and enter the website
    you want to analyze."
  - render the page's invalid-link branch with `getErrorCopy("invalid_url")`
    instead of inline strings
  - mark F-03 `fixed`
- Unit tests for the summary rules, the date formatting and the updated error
  copy.

## Out of scope

- Switching device on the report (feature 14) and the "run another analysis"
  header search (feature 15).
- Detailed audits, category navigation and recommendations (features 10-13).
- A combined "overall score" number. The user chose plain-language text only.
- Converting to the visitor's local timezone. UTC is deterministic on the
  server; revisit in feature 16 or 19 if wanted.
- Recharts. The dials are CSS conic gradients, as on the landing page.

## Build loop

- `workflow.stepReview` is `feature`: implement all steps, then review once at
  the end.
- `workflow.checkpointCommits` is `disabled`: no per-step commits. `/complete`
  makes the single feature commit.
- Not sensitive: presentation of already-validated data, plus a copy change.
  Independent review is not selected under `when-sensitive`.

## Build steps

- [x] **1. Summary and date logic, with tests**
  - `lib/report/summary.ts` and `lib/report/format.ts` per the contracts.
  - `lib/report/summary.test.ts` covers:
    - all four good
    - mixed (2 good, 1 needs improvement, 1 poor)
    - several needing attention, ordered by score with ties broken by
      `CATEGORY_ORDER`
    - one unavailable
    - all unavailable
    - none good
    - the list grammar for 1, 2 and 3 items
    - the `tone` value for each case
  - `lib/report/format.test.ts` covers a valid ISO string →
    `Nov 26, 2026, 2:32 PM UTC`, a midnight edge, and invalid or empty input →
    `null`.
  - **Done when:** `npm test` passes with the new tests, and lint passes.

- [x] **2. Error copy for invalid links (F-03)**
  - Update `ERROR_COPY.invalid_url`, and render the page's `!parsed.ok` branch
    through `getErrorCopy("invalid_url")` and the existing `ErrorCard`, with no
    retry button.
  - Add an assertion to `lib/pagespeed/error-copy.test.ts` for the new title.
  - Set F-03 to `fixed` in `blueprint/context/findings.md`, changing only the
    status and the Resolution line.
  - **Done when:** `npm test` passes; `grep -n "doesn't contain a valid website
    address" app/report/page.tsx` finds nothing (the copy lives only in
    `error-copy.ts`); and `/report?url=localhost` shows the same wording as
    before (dev server).

- [x] **3. Report header, summary banner and score cards**
  - Add `components/report/ReportHeader.tsx` and
    `components/report/ScoreCards.tsx`. Replace the temporary card in
    `app/report/page.tsx` with header → summary banner → score cards, then the
    existing `LabMetrics` and `FieldData`.
  - Remove `ScoreList`, and any imports and helpers that become unused.
  - **Done when:**
    - lint, tests and build pass, and `/report` still builds as partial
      prerender (◐)
    - the page has exactly one `h1`
    - with the dev server and a live PSI call (ask first),
      `/report?url=example.com&strategy=mobile` shows the URL header with the
      date in UTC, the device and the Lighthouse version, then a summary
      sentence, then four dials whose colors and rating words match the
      numbers
    - a category without a score shows the dashed "Unavailable" card
    - at 375 px the cards stack without horizontal scroll

## Files / areas

- New:
  - `lib/report/summary.ts`, `lib/report/summary.test.ts`
  - `lib/report/format.ts`, `lib/report/format.test.ts`
  - `components/report/ReportHeader.tsx`, `components/report/ScoreCards.tsx`
- Edited:
  - `app/report/page.tsx` (new overview, invalid branch through
    `getErrorCopy`, `ScoreList` removed)
  - `lib/pagespeed/error-copy.ts`, `lib/pagespeed/error-copy.test.ts`
  - `blueprint/context/findings.md` (F-03 → fixed)
- Reused:
  - `CATEGORY_ORDER`, `CATEGORY_LABEL`, `scoreRating` and `extractCategoryScores`
  - `RatingIndicator` / `RATING_LABEL`
  - `DeviceLabel` (move it into `ReportHeader` if only the header and error
    card use it; otherwise keep it in the page)

## Data / contracts

```ts
type ReportSummary = {
  sentences: string[]; // 1-3 sentences, rendered in order
  tone: Rating;        // rating of the lowest available score; "unavailable" when none
};
```

### Summary rules

These apply to the available categories, those whose score isn't `null`.

1. **None available:** `["We couldn't get category scores for this analysis."]`,
   tone `unavailable`.
2. **All available are good:** "All measured categories are in good shape."
   Otherwise, when some are good: "<good list> <is|are> in good shape."
3. **Attention list:** the available non-good categories, sorted by score
   ascending, with ties broken by `CATEGORY_ORDER`. When it isn't empty:
   - "<first> needs the most attention."
   - when more remain: "<rest list> could also be improved."
4. **Unavailable categories:** when any exist, append "<list> couldn't be
   measured in this run."
5. **List grammar:** `A`, `A and B`, `A, B and C`, using `CATEGORY_LABEL`.
6. **Tone:** `scoreRating` of the minimum available score.

Example: `{ performance: 47, accessibility: 94, bestPractices: 78, seo: null }`
gives:
- "Accessibility is in good shape."
- "Performance needs the most attention."
- "Best Practices could also be improved."
- "SEO couldn't be measured in this run."

Tone `poor`.

### Header data

- **Final URL:** `finalDisplayedUrl ?? finalUrl ?? requestedUrl`, rendered as
  text.
- **Redirect line:** shown only when the final URL differs from the parsed
  requested URL.
- **Date:** `formatAnalysisDate(lighthouseResult.fetchTime)`; `dateTime` gets
  the raw ISO only when it parses.

## Testing

- Vitest (`npm test`): `summary.test.ts`, `format.test.ts` and the updated
  `error-copy.test.ts`. The existing 135 tests stay green, apart from the
  intended `invalid_url` copy change.
- UI: lint plus build, and dev-server checks with a live PSI call that needs
  approval. No browser harness is declared.

## Notes for the AI

- The summary must use only `CategoryScores` and `scoreRating`. Don't re-derive
  thresholds, don't average scores, and don't mention numbers in the sentences.
- Dial fill uses one CSS variable for the percentage (`--p`), set per card, the
  same allowed exception as the field distribution bars. Dial colors come from a
  static class map (`[--c:var(--color-good)]`, …) so Tailwind can see them.
- Keep exactly one `h1` on `/report`: the header's URL. Section headings below
  stay `h2`. The error cards keep their own `h1`, because they replace the
  header.
- PSI's `fetchTime` and URLs are third-party strings. Render them as text only,
  and never `new URL()` them for display.
- `ReportHeader` and `ScoreCards` are server components; no `'use client'` is
  needed.
- When marking F-03 `fixed`, keep its ID, heading and history.

<!-- blueprint:completion {"schemaVersion":2,"specBytes":9861,"specSha256":"c5459f6b10eb6b1acbe15239cfdc968bb1ca97f5b98274683865831acf01b892","branch":"refs/heads/feature/audit-results-overview","head":"8e421a1d02d099c3bec18d443fcd7106b52594d9","baseRef":"refs/heads/main","baseCommit":"8e421a1d02d099c3bec18d443fcd7106b52594d9","sourceTree":"662e91bd4f533862766a724b9259eb0e85d9809c","landing":"local-merge","absentOptional":[]} -->

## Try it now

Run or do:

`npm run dev`, open http://localhost:3000/report?url=https%3A%2F%2Fexample.com%2F&strategy=mobile and wait for the analysis. Then open http://localhost:3000/report?url=localhost.

Expected:

The first page starts with "Audit report" and the analyzed URL in large monospace. Under it is a line with the date (for example `Nov 26, 2026, 2:32 PM UTC`), the device and "Lighthouse" plus a version number, and an "Analyze another website" button on the right. Next comes a tinted **Summary:** banner such as "All measured categories are in good shape." Then four round dials (Performance, Accessibility, Best Practices, SEO), each with a number and a Good / Needs improvement / Poor badge in the matching color. The lab metrics and Core Web Vitals sections follow. The second URL shows "This report link doesn't contain a valid website address", the same wording as before.

This proves:

The report now opens with a real header, a summary built only from the ratings, and four score dials, and the invalid-link message comes from the single shared error-copy table.
