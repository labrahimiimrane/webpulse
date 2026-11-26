# Feature: Detailed Audit Results

**From build-plan:** feature 10
**Build attempt:** 1
**Branch:** feature/detailed-audit-results
**Status:** verified

## Goal

Turn the PSI response's Lighthouse audits into the `AuditResult` model and show
them on `/report` in three status groups:
- **Opportunities**: failed audits with estimated time savings
- **Failed audits**
- **Passed audits**: collapsed by default

Each item shows its title, PSI display value and category label. Grouping by
category (feature 11) and expanding an item for its description and details
(feature 12) come later.

## Design reference

- [prototypes/report.html](../../prototypes/report.html), section "Audit
  results":
  - group titles with a status marker ("Opportunities · estimated savings",
    "Diagnostics · failed", "Passed audits")
  - compact rows: status shape, title, display value, savings
  - the collapsed "N audits passed · Show passed" row
- Skip the mockup's category tabs (feature 11), its expandable rows with a
  description and details table (feature 12), and its "audit id" footer.
- Status shapes stay distinguishable without color: triangle = poor, square =
  needs improvement, circle = good. Tokens: `good`, `ni`, `poor`, `na`.

## In scope

- **Pure audit logic** in `lib/report/audits.ts`, client-safe:
  - `extractAudits(psi): AuditResults`, following the rules under Data /
    contracts
  - it parses `categories[*].auditRefs` with its own loose Zod schema, so a
    malformed `auditRefs` leaves that category's audits out, never an error
- **Category membership** comes from `auditRefs`:
  - an audit belongs to the first category in `CATEGORY_ORDER` that references
    it
  - refs in the `metrics` group are excluded (already shown by features 7 and
    8), and so are refs in the `hidden` group
  - each audit appears once (deduplicated by id)
- **Status classification** follows Lighthouse's own score semantics; see the
  rules
- **Audit results section** (`components/report/AuditResults.tsx`) on `/report`,
  after Core Web Vitals:
  - `h2` "Audit results" with counts per group
  - each group is an `h3` plus a list
  - rows show the status shape, title (text), display value (mono, text), the
    category label as a small badge, and for opportunities the estimated
    savings
  - the passed group uses a native `<details>`/`<summary>` ("Show N passed
    audits"), closed by default
  - empty states:
    - no audits at all: "No audit details were returned for this analysis."
    - a group with no items isn't rendered, except failed and opportunities
      both empty: "No failed audits. Nice work."
  - a line saying how many informational or not-applicable audits are not
    shown
- Unit tests for parsing, membership, deduplication, every status branch,
  savings, sorting and the empty and malformed paths.

## Out of scope

- Category tabs, filters or navigation (feature 11). Rows carry a category
  badge only.
- Expanding a row to show its description, details tables or metric
  information (feature 12). Descriptions contain Markdown links, so their
  rendering is decided there.
- Recommendations, "why it matters" and documentation links (feature 13).
- Severity or priority beyond the status (passed / needs improvement / poor).
  Feature 12 or 13 decides whether PSI supplies anything more.
- Changing the shared `psiResponseSchema`.

## Build loop

- `workflow.stepReview` is `feature`: implement all steps, then review once at
  the end.
- `workflow.checkpointCommits` is `disabled`: no per-step commits. `/complete`
  makes the single feature commit.
- Not sensitive: it parses and displays already-fetched third-party data, as
  text only. Independent review is not selected under `when-sensitive`.

## Build steps

- [x] **1. Audit extraction and classification, with tests**
  - `lib/report/audits.ts` implements the contract.
  - `lib/report/audits.test.ts` builds inputs by spreading the fixture, without
    editing the shared JSON file. It covers:
    - the fixture (no `auditRefs`) → all groups empty, `hiddenCount 0`
    - membership through `auditRefs`; an audit referenced by two categories is
      assigned to the first in `CATEGORY_ORDER` and appears once
    - `metrics` and `hidden` group refs are excluded
    - a ref to an audit missing from `audits` is skipped
    - status: binary 1 → passed, binary 0 → failed, numeric 0.95 → passed,
      numeric 0.6 → failed, failed with `details.overallSavingsMs` > 0 →
      opportunity, failed with `details.type "opportunity"` → opportunity,
      `informative` / `notApplicable` / `manual` / `error` / null score →
      hidden (counted)
    - savings: `overallSavingsMs` 1340 → `savingsMs 1340`, displayed as
      `1.3 s`; 0, negative or missing → `null`
    - sorting for each group
    - malformed `auditRefs` (not an array) → that category contributes nothing,
      no throw
  - **Done when:** `npm test` passes with the new tests, and lint passes.

- [x] **2. Audit results section on `/report`**
  - `components/report/AuditResults.tsx` (server component) renders the
    groups, rows, the passed `<details>`, the empty states and the hidden-count
    line.
  - Each row's status shape is decorative (`aria-hidden`), with a visually
    hidden status word ("Failed:" / "Opportunity:" / "Passed:") before the
    title.
  - `app/report/page.tsx` renders `<AuditResults results={extractAudits(result.data)} />`
    after `FieldData`.
  - **Done when:**
    - lint, tests and build pass, and `/report` still builds as partial
      prerender (◐)
    - with the dev server and a live PSI call (ask first),
      `/report?url=example.com` shows the audit section with real counts,
      opportunity rows with savings, failed rows, and a closed "Show N passed
      audits" toggle that opens with the keyboard (Enter or Space)
    - no description text or Markdown appears yet

## Files / areas

- New:
  - `lib/report/audits.ts`, `lib/report/audits.test.ts`
  - `components/report/AuditResults.tsx`
- Edited: `app/report/page.tsx` (render the section)
- Reused:
  - `CATEGORY_ORDER`, `CATEGORY_LABEL`, `normalizeScore` and `scoreRating`
    from `lib/report/scores.ts`
  - `formatMetricValue` from `lib/report/metrics.ts`
  - the `PsiAudit` / `PsiResponse` types and the fixture (unchanged)

## Data / contracts

```ts
type AuditStatus = "opportunity" | "failed" | "passed";
type AuditResult = {
  id: string;
  title: string;
  description: string | null; // kept for feature 12; not rendered here
  category: CategoryKey;
  score: number | null;       // normalized 0-100 via normalizeScore
  rating: Rating;             // scoreRating(score)
  status: AuditStatus;
  displayValue: string | null; // trimmed PSI text, or null
  savingsMs: number | null;    // opportunities only
  savingsDisplay: string | null; // formatMetricValue(savingsMs, "seconds")
  details: unknown;            // passed through for feature 12
};
type AuditResults = {
  opportunities: AuditResult[];
  failed: AuditResult[];
  passed: AuditResult[];
  hiddenCount: number; // informative / notApplicable / manual / error / unscored
};
```

The overview's `informative` status is represented by `hiddenCount` rather
than a list, because those audits aren't displayed in this feature.

### Inputs (loose local schema)

`lighthouseResult.categories[psiKey].auditRefs?: { id: string; group?: string; weight?: number }[]`,
using the same PSI category keys as feature 6 (`performance`, `accessibility`,
`best-practices`, `seo`).

### Classification, for each referenced audit

1. `scoreDisplayMode` is `informative`, `notApplicable`, `manual` or `error`,
   or the score isn't a finite number in 0-1: hidden, adding 1 to
   `hiddenCount`.
2. `scoreRating(normalizeScore(score))` is `good`: `passed`.
3. Otherwise, it is an opportunity when `details.overallSavingsMs` is a finite
   number > 0, or `details.type === "opportunity"`. Anything else is `failed`.

### Sorting

| Group | Order |
|---|---|
| Opportunities | `savingsMs` descending (null last), then score ascending, then title |
| Failed | score ascending, then title |
| Passed | title, using `localeCompare` with locale `"en"` |

## Testing

- Vitest (`npm test`): `lib/report/audits.test.ts` as in step 1. The existing
  156 tests stay green.
- UI: lint plus build, and a dev-server check with a live PSI call that needs
  approval. No browser harness is declared.

## Notes for the AI

- The passed threshold is the same "good" boundary as feature 6
  (`scoreRating(normalizeScore(score)) === "good"`, so ≥ 90 after rounding). Don't
  introduce a second threshold.
- Lighthouse versions differ in how opportunities are marked
  (`details.type: "opportunity"` vs `overallSavingsMs` / `metricSavings`).
  Support both rule-3 signals only. Don't sum or combine `metricSavings`. If the
  live check shows another shape, record it in the handoff instead of guessing.
- Titles and display values are third-party strings, rendered as React text
  only. PSI titles may contain backticks (for example
  "Image elements have `[alt]` attributes"). Leave them as text in this feature.
- Keep `lib/report/audits.ts` free of `server-only` and of
  `lib/pagespeed/client.ts`. Use a local Zod schema for `auditRefs`, and don't
  tighten `psiResponseSchema`.
- Keep `details` on the model untouched, typed `unknown`, so feature 12 can
  validate what it renders.

<!-- blueprint:completion {"schemaVersion":2,"specBytes":9415,"specSha256":"ca496c06d6447c18aa523f309058c98ebf63db22edbc9628d8402a1cfb074e02","branch":"refs/heads/feature/detailed-audit-results","head":"239fe75bfd8fdef4a024700f37ec2254f8551c2e","baseRef":"refs/heads/main","baseCommit":"239fe75bfd8fdef4a024700f37ec2254f8551c2e","sourceTree":"aa730dd27d5f7d399bd27d870d569bb473726315","landing":"local-merge","absentOptional":[]} -->

## Try it now

Run or do:

`npm run dev`, open http://localhost:3000/report?url=https%3A%2F%2Fexample.com%2F&strategy=mobile and wait for the analysis. Scroll past Core Web Vitals, then press Tab until "Show … passed audits" is focused and press Enter.

Expected:

An **Audit results** heading with a line like "2 opportunities · 3 failed · 24 passed". Below it, depending on the site, are an "Opportunities · estimated savings" list with savings like `−1.3 s` and a "Failed audits" list. Each row has a shape marker, a title, a category badge such as "Performance" and any Google display value. If nothing failed you see "No failed audits. Nice work." Last comes a closed "Show N passed audits" bar that opens on Enter to list the passed checks alphabetically, plus a small line like "12 informational or not-applicable checks are not shown."

This proves:

Google's audits are read from the real response, sorted into opportunity, failed and passed groups by Lighthouse's own scoring, and shown with category labels while descriptions stay hidden for now.
