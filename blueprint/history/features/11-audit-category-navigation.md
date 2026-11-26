# Feature: Audit Category Navigation

**From build-plan:** feature 11
**Build attempt:** 1
**Branch:** feature/audit-category-navigation
**Status:** verified

## Goal

Organize the feature 10 audit results into four category tabs: Performance,
Accessibility, Best Practices and SEO, using the installed shadcn/Radix `Tabs`.
- Each tab shows that category's opportunities, failed audits and collapsed
  passed audits.
- Each tab trigger shows how many issues the category has.
- Performance is selected by default.
- The selection isn't saved in the URL (user decision).

## Design reference

- [prototypes/report.html](../../prototypes/report.html):
  - the category tab row above the audit groups: label plus a small count
    badge, an underline on the active tab
  - the groups underneath, as built in feature 10
- Tokens: `primary` for the active underline, and `poor-soft` / `ni-soft` /
  `good-soft` for the count badges.

## In scope

- **Pure grouping logic** in `lib/report/audits.ts`:
  `groupAuditsByCategory(results: AuditResults): Record<CategoryKey, CategoryAudits>`.
  - It filters the three lists by `category` and keeps feature 10's sort order.
  - Every category key is always present, even when it has no audits.
- **Tabs UI:** `AuditResults` keeps its `h2` and global count line, then
  renders `Tabs` (client, from `components/ui/tabs.tsx`) with:
  - `TabsList` with four `TabsTrigger`s in `CATEGORY_ORDER`; the default is
    `performance`
  - each trigger: the `CATEGORY_LABEL`, plus a count badge of issues
    (opportunities + failed)
    - the badge is `poor-soft` when there are issues, `good-soft` with "0"
      when the category has audits but no issues, and absent when the category
      has no audits at all
    - visually hidden text reads ", 3 issues" or ", no audits"
  - each `TabsContent` renders feature 10's groups for that category: the
    opportunities group, the failed group, "No failed audits in this category."
    when both are empty but passed exist, and the collapsed passed
    `<details>`
  - a category with no audits: "No audits were returned for this category."
- **Rows** no longer show the category badge, because the active tab already
  names the category. Everything else stays: status shape, sr-only status
  word, title, display value and savings.
- The global "No audit details were returned for this analysis." empty state
  still replaces the whole tab block when every list is empty.
- The hidden-count line stays global, below the tabs.
- **Responsive:** the `TabsList` scrolls horizontally inside its own container
  at narrow widths (`overflow-x-auto`, `w-full`), so the page never scrolls
  sideways at 375 px.
- Unit tests for `groupAuditsByCategory`.

## Out of scope

- Saving the active tab in the URL or hash, and remembering it across visits
  (the user chose tabs without URL state).
- Expanding rows for descriptions and details (feature 12), and
  recommendations (feature 13).
- Per-category hidden counts. The hidden total stays global.
- Changing `extractAudits` classification or sort rules.

## Build loop

- `workflow.stepReview` is `feature`: implement all steps, then review once at
  the end.
- `workflow.checkpointCommits` is `disabled`: no per-step commits. `/complete`
  makes the single feature commit.
- Not sensitive: client-side presentation of already-extracted data.
  Independent review is not selected under `when-sensitive`.

## Build steps

- [x] **1. Category grouping, with tests**
  - Add `CategoryAudits` and `groupAuditsByCategory` to `lib/report/audits.ts`.
  - Extend `lib/report/audits.test.ts`:
    - all four keys are present for empty results
    - audits split into the right categories
    - feature 10's sort order is preserved within each category
    - a category with only passed audits has empty `opportunities` and
      `failed`
    - the input lists aren't mutated
  - **Done when:** `npm test` passes with the new tests, and lint passes.

- [x] **2. Category tabs in the audit section**
  - Rework `components/report/AuditResults.tsx`: tabs, trigger count badges,
    per-tab content, the per-category empty state, and rows without the
    category badge.
  - It stays a server component that renders the client `Tabs` primitives with
    server-rendered children.
  - **Done when:**
    - lint, tests and build pass, and `/report` still builds as partial
      prerender (◐)
    - with the dev server and a live PSI call (ask first):
      - Performance is selected on load
      - clicking each tab shows only that category's audits
      - Tab moves focus into the tab list, ←/→ switch tabs, and Tab again
        moves into the panel
      - each trigger's count matches the issues in its panel
      - at 375 px the tab row scrolls inside itself with no page-level
        horizontal scroll

## Files / areas

- Edited:
  - `lib/report/audits.ts`, `lib/report/audits.test.ts`
  - `components/report/AuditResults.tsx`
- Reused:
  - `components/ui/tabs.tsx` (`Tabs`, `TabsList`, `TabsTrigger`, `TabsContent`)
  - `CATEGORY_ORDER` and `CATEGORY_LABEL`
- Untouched: `app/report/page.tsx` (it already renders
  `<AuditResults results={extractAudits(...)} />`)

## Data / contracts

```ts
type CategoryAudits = Pick<AuditResults, "opportunities" | "failed" | "passed">;
function groupAuditsByCategory(results: AuditResults): Record<CategoryKey, CategoryAudits>;
```

- Each list is `results.<list>.filter((a) => a.category === key)`, so the order
  is inherited.
- **Issue count** for a trigger: `opportunities.length + failed.length`.
- **Audit total** for a trigger: issues + `passed.length`. When it is 0, there
  is no badge and the sr-only text reads ", no audits".
- **Tab values:** the `CategoryKey` strings. The default value is
  `"performance"`.

## Testing

- Vitest (`npm test`): the new `groupAuditsByCategory` cases. The existing 185
  tests stay green.
- UI: lint plus build, and dev-server keyboard and resize checks with a live PSI
  call that needs approval. No browser harness is declared.

## Notes for the AI

- Use the existing `components/ui/tabs.tsx`; don't add a dependency. Radix
  Tabs gives `role="tablist"`/`tab`/`tabpanel`, `aria-selected`,
  `aria-controls` and arrow-key roving focus. Don't reimplement them.
- Tabs needs `'use client'`, which `tabs.tsx` already has. `AuditResults` stays
  a server component, and passes server-rendered rows as `TabsContent`
  children. Don't move the extraction logic client-side.
- Inactive `TabsContent` unmounts by default, which is fine. The passed
  `<details>` open state resets when switching tabs; that's acceptable.
- Keep the group headings as `h3` under the section `h2`. Don't add headings
  inside the tab triggers.
- PSI strings remain text-only.

<!-- blueprint:completion {"schemaVersion":2,"specBytes":6757,"specSha256":"db47f6f071ff1d777e9b3ae5750fbf02357d905c8dbc42eb7c1b04c160849ee5","branch":"refs/heads/feature/audit-category-navigation","head":"c4a67d028a66a2007fa68f2aa1ee71cb1bc003e0","baseRef":"refs/heads/main","baseCommit":"c4a67d028a66a2007fa68f2aa1ee71cb1bc003e0","sourceTree":"5673c5895e285e6e1603551fa758020de55c5f99","landing":"local-merge","absentOptional":[]} -->

## Try it now

Run or do:

`npm run dev`, open http://localhost:3000/report?url=https%3A%2F%2Fexample.com%2F&strategy=mobile and wait for the analysis. Scroll to **Audit results**, click **Accessibility**, then click **Performance** again and press → three times.

Expected:

Under the counts line is a row of four tabs, Performance, Accessibility, Best Practices and SEO. Each has a small number: red-tinted when that category has issues, a green **0** when it doesn't. Performance is underlined in indigo on load and shows only its opportunities, failed audits and "Show N passed audits" bar. Clicking Accessibility switches the panel to Accessibility's audits only. Pressing → moves the selection one tab at a time to Best Practices and then SEO, and the panel follows. A category with nothing returned says "No audits were returned for this category."

This proves:

The audit results are now organized into four keyboard-navigable category tabs, each showing only its own audits and an issue count.
