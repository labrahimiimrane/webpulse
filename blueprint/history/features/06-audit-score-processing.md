# Feature: Audit Score Processing

**From build-plan:** feature 6
**Build attempt:** 1
**Branch:** feature/audit-score-processing
**Status:** verified

## Goal

Turn the PSI response's four category scores (`0-1` or `null`) into the
`CategoryScores` model: Performance, Accessibility, Best Practices and SEO as
integers `0-100`, or `null` when unavailable, each with a derived rating. Show
them minimally on `/report` so the processing is visible. Feature 9 builds the
real score cards.

## In scope

- **Pure score logic** in `lib/report/scores.ts`, with no `server-only` import
  so client components (feature 9) can use the rating helpers:
  - `extractCategoryScores(psi: PsiResponse): CategoryScores`
  - `scoreRating(score: number | null): Rating`
  - `CATEGORY_ORDER` and `CATEGORY_LABEL` for display order and names
- **Unavailable is never zero.** These all become `null`, rating `unavailable`:
  - a missing category key
  - a `null` score
  - a non-finite or out-of-range score
- **Minimal display:** the `/report` success card gains a four-row list, one
  row per category, showing the label, the value (or "Unavailable"), and the
  rating word with a colored marker from the existing tokens.
- Unit tests for extraction, rounding, rating thresholds and every unavailable
  path.

## Out of scope

- Score dials, cards and charts, and the overall report summary (feature 9).
- Performance metrics, Core Web Vitals and audits (features 7, 8, 10-13).
- Fixing F-03, the invalid-link card copy (open P3 in the findings ledger). It
  needs the user's wording decision; leave it for a `/fix` or feature 16.
- Changing `psiResponseSchema`. Extraction works on the already-validated
  envelope.

## Build loop

- `workflow.stepReview` is `feature`: implement all steps, then review once at
  the end.
- `workflow.checkpointCommits` is `disabled`: no per-step commits. `/complete`
  makes the single feature commit.
- Not sensitive: pure transformation plus display of already-validated data.
  No secret, input boundary or external call changes, so independent review is
  not selected under `when-sensitive`.

## Build steps

- [x] **1. Score extraction and rating logic, with tests**
  - `lib/report/scores.ts` implements the contract below.
  - `lib/report/scores.test.ts` covers:
    - the fixture (`psi-success.json` → `{ performance: 47, accessibility: 94, bestPractices: 78, seo: null }`)
    - the rounding cases
    - every rating boundary (`0, 49, 50, 89, 90, 100, null`)
    - a missing category key
    - `score: null`, `NaN`, `-0.1` and `1.2`, each → `null`
    - that `0` stays `0` (rating `poor`), never `null`
  - **Done when:** `npm test` passes with the new tests, and lint passes.

- [x] **2. Minimal score list on the report success card**
  - In `app/report/page.tsx`, compute `extractCategoryScores(result.data)` and
    render a `<dl>` in `CATEGORY_ORDER`:
    - `<dt>` holds the label
    - `<dd>` holds the value in mono, or "Unavailable"
    - after it, the rating word plus a small marker (`bg-good` / `bg-ni` /
      `bg-poor` / a dashed `border-na` for unavailable)
  - The rating word is visible text, so meaning never depends on color alone.
  - **Done when:** lint, tests and build pass, and `/report` still builds as
    partial prerender (◐). With the dev server and a live PSI call (ask first),
    `/report?url=example.com` shows four rows with numbers between 0 and 100
    and their rating words, and a category PSI omits shows "Unavailable", never
    `0`.

## Files / areas

- New: `lib/report/scores.ts`, `lib/report/scores.test.ts`
- Edited: `app/report/page.tsx` (success card only)
- Reused: `lib/pagespeed/schema.ts` (`PsiResponse` type), the fixture
  `lib/pagespeed/fixtures/psi-success.json`, tokens in `app/globals.css`

## Data / contracts

```ts
type CategoryKey = "performance" | "accessibility" | "bestPractices" | "seo";
type CategoryScores = Record<CategoryKey, number | null>; // integers 0-100, null = unavailable
type Rating = "good" | "needs-improvement" | "poor" | "unavailable";
```

### PSI key mapping

| `CategoryKey` | PSI `lighthouseResult.categories` key | Label |
|---|---|---|
| `performance` | `performance` | Performance |
| `accessibility` | `accessibility` | Accessibility |
| `bestPractices` | `best-practices` | Best Practices |
| `seo` | `seo` | SEO |

`CATEGORY_ORDER = ["performance", "accessibility", "bestPractices", "seo"]`.

### Normalization

- `raw` is `categories[key]?.score`.
- If `raw` is not a finite number, or falls outside `0 ≤ raw ≤ 1`, the result
  is `null`.
- Otherwise the result is `Math.round(raw * 100)`, the same display rounding
  the Lighthouse report uses.
  - Example: `0.475` → `48`. Floating-point artifacts follow `Math.round` as-is,
    and the tests pin `0.47 → 47` and `0.895 → 90`.

### Rating (from the normalized 0-100 value)

So the number shown and its color always agree:

| Value | Rating |
|---|---|
| `null` | `unavailable` |
| `90-100` | `good` |
| `50-89` | `needs-improvement` |
| `0-49` | `poor` |

## Testing

- Vitest (`npm test`): `lib/report/scores.test.ts` as listed in step 1.
- The report display is checked by lint plus build, and a dev-server check with
  a live PSI call that needs user approval. No browser harness is declared.

## Notes for the AI

- The rating is computed from the rounded 0-100 value, not the raw 0-1 score.
  That's a deliberate choice: a displayed "90" must never show orange. Feature
  9 must reuse `scoreRating` rather than re-deriving thresholds.
- Don't coerce `null` to `0` anywhere: not in extraction, sorting or display.
  The project rule is that unavailable values render as unavailable.
- Category titles come from `CATEGORY_LABEL`, not from PSI's `title` field, so
  the display stays stable across Lighthouse versions.
- Keep `lib/report/scores.ts` free of `server-only` and of imports from
  `lib/pagespeed/client.ts`. Import only the `PsiResponse` type from
  `lib/pagespeed/schema.ts`.

<!-- blueprint:completion {"schemaVersion":2,"specBytes":5978,"specSha256":"fb9da30ad6909af710c89071e3e98e09ce0471e61312dae71c48ae8d1b438723","branch":"refs/heads/feature/audit-score-processing","head":"936832c6fb558fc19a0dc91b322f70dcb9aa67c4","baseRef":"refs/heads/main","baseCommit":"936832c6fb558fc19a0dc91b322f70dcb9aa67c4","sourceTree":"a7cb88f52a848427f53c9fe983aa2d158f61f4c9","landing":"local-merge","absentOptional":[]} -->

## Try it now

Run or do:

`npm run dev`, open http://localhost:3000/report?url=https%3A%2F%2Fexample.com%2F&strategy=mobile and wait for the analysis.

Expected:

Under "Analysis received", the card shows four rows: Performance, Accessibility, Best Practices and SEO. Each has a whole number from 0 to 100, a colored dot and a rating word. Green dots mean "Good" for 90 or higher, orange means "Needs improvement" for 50–89, and red means "Poor" below 50. Any category Google didn't score reads "Unavailable" with a dashed dot, never `0`.

This proves:

The four category scores are taken from the real Google response, converted to 0–100, and rated using the same thresholds the report will use from now on.
