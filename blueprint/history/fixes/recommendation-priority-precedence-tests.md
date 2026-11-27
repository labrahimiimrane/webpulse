# Fix: Recommendation priority precedence tests

**Type:** Fix
**Status:** verified
**Branch:** fix/recommendation-priority-precedence-tests
**Fixes:** F-06

## The problem

`buildRecommendations` (`lib/report/recommendations.ts`) ranks failing audits
with a comparator that checks these keys in order:

1. **Tier:** performance and accessibility before best practices and SEO.
2. **Rating:** poor before needs improvement.
3. **Savings:** larger `savingsMs` first, missing last.
4. **Title:** alphabetical.

The existing tests in `lib/report/recommendations.test.ts` vary **one key at a
time** with the others equal. No test makes two keys disagree, so a regression
that **reorders** the comparator would still pass. For example:

- rating before tier would rank an SEO "poor" audit above a performance
  "needs improvement" one
- savings before rating would rank a needs-improvement audit with big savings
  above a poor one

The current code is correct. Only the guard is missing.

This is finding F-06, P3, from the 2026-11-26 independent review.

## The fix

**Test-only.** Add precedence tests to `recommendations.test.ts`, in the
existing `"buildRecommendations - priority"` block, using its `audit()` and
`results()` helpers. Each test pits adjacent keys against each other:

1. **Full precedence (the finding's case):** `seo-poor` (seo, poor),
   `perf-ni-big` (performance, needs improvement, savings 5000),
   `perf-poor-none` (performance, poor, no savings) and `perf-poor-small`
   (performance, poor, savings 100). Expect exactly
   `[perf-poor-small, perf-poor-none, perf-ni-big, seo-poor]`.
2. **Tier beats rating:** `seo` poor vs. `accessibility` needs improvement.
   The accessibility audit ranks first.
3. **Rating beats savings:** needs improvement with savings 9000 vs. poor
   with no savings. The poor audit ranks first.
4. **Savings beats title:** title "A" with savings 100 vs. title "Z" with
   savings 2000. "Z" ranks first.

Put audits in the input in an order that differs from the expected output, so
sorting has to do the work.

No production code changes. If a case exposes a real defect, stop and record
it rather than patching the comparator under this fix.

Must not break: the existing priority tests, the 480 tests, lint and build.

## Build steps

- [x] **1. Add precedence tests**
  - Add cases 1 to 4 above. Mark F-06 `fixed` in
    `blueprint/context/findings.md`, with a resolution note.
  - **Done when:**
    - `npx vitest run lib/report/recommendations.test.ts` passes
    - a mutation check is caught and then reverted, leaving
      `git diff lib/report/recommendations.ts` empty. Each of these
      comparator reorderings must fail at least one new test:
      - rating before tier
      - savings before rating
      - title before savings
    - `npm test`, lint and build pass
    - F-06 is `fixed`

## Verify

- `npx vitest run lib/report/recommendations.test.ts`, then `npm test`,
  `npm run lint` and `npm run build`.
- The three mutation checks, each reverted.
- `/audit` closes F-06 later.

## Verification record

- 2026-11-27: `npx vitest run lib/report/recommendations.test.ts` gives 38 of
  38 (34 existing plus 4 new).
- Mutation checks, each reverted: rating before tier fails 2 tests (full
  precedence, tier before rating); savings before rating fails 2 (full
  precedence, rating before savings); title before savings fails 3 (existing
  savings, full precedence, savings before title).
  `git diff lib/report/recommendations.ts` is empty afterwards.
- Full `npm test`, lint and build pass (see the final gate).
- F-06 is marked `fixed` and awaits `/audit` to close.

## Files / areas

- Edited: `lib/report/recommendations.test.ts`, `blueprint/context/findings.md`
  (F-06 status)
- Unchanged: `lib/report/recommendations.ts`


<!-- blueprint:completion {"schemaVersion":2,"specBytes":3793,"specSha256":"6036cbed3f7645eeb171204c9fb3b50e939016908a0d9e53363a2fcff93ef9e1","branch":"refs/heads/fix/recommendation-priority-precedence-tests","head":"0f8fd86b4cf92000fb3520a43d691ad4cfb97ec8","baseRef":"refs/heads/main","baseCommit":"0f8fd86b4cf92000fb3520a43d691ad4cfb97ec8","sourceTree":"3f7c3210586bd0400b659e084dfab8f9a1c5e237","landing":"local-merge","absentOptional":[]} -->

## Try it now

Skipped: this fix adds tests only and changes no observable behavior.
Run `npx vitest run lib/report/recommendations.test.ts` to see the 38 cases pass.
