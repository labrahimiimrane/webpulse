# Fix: Audit cleanup of dead code, stale comments and README characters

**Type:** Fix
**Status:** verified
**Branch:** fix/audit-cleanup-dead-code-stale-comments-readme
**Fixes:** F-12, F-13, F-14

## The problem

The 2026-11-27 full-project audit raised three P3 quality findings:

- **F-12, dead code and an unused dependency:**
  - Nothing in `app/`, `components/` or `lib/` imports
    `components/ui/accordion.tsx`, `progress.tsx`, `separator.tsx` or
    `tooltip.tsx`.
  - `recharts` is a runtime dependency (`package.json`) that no file imports.
- **F-13, stale comments:**
  - `lib/report/audits.ts:19` says `description` is "Kept for feature 12; not
    rendered yet." It is rendered.
  - `lib/report/audits.ts:30` says `details` is "Passed through untouched for
    feature 12." It is parsed by `parseDetailsTable`.
  - `lib/pagespeed/schema.ts:4` refers to "features 6-8", which is outdated
    planning text.
- **F-14, a disallowed character:** `README.md:39` and `README.md:84` use the
  ellipsis character (U+2026) in `AIza…`. The Writing standard disallows it in
  READMEs.

## The fix

- **F-12:**
  - Delete the four unused component files.
  - Remove `recharts` with `npm uninstall recharts`, which updates
    `package.json` and `package-lock.json` together. This may need network
    access. If npm can't reach the registry, stop and report it rather than
    hand-editing the lockfile.
  - Don't touch the other `components/ui/*` files or any other dependency.
- **F-13:**
  - Reword the two `AuditResult` field comments to describe what each field
    holds, for example "Lighthouse's description, inline Markdown" and "Raw
    `details`, parsed for display by `parseDetailsTable`".
  - Make the `schema.ts` header say the schema is a loose envelope and the
    report modules validate the parts they read, with no feature numbers.
  - Comments only: no code changes.
- **F-14:** in `README.md`, replace each `AIza…` with a wording that has no
  ellipsis character, for example "a key starting with `AIza`". Check the
  README has no other U+2026, U+2014 or U+2013 characters.

Mark F-12, F-13 and F-14 `fixed` in `blueprint/context/findings.md`, with
resolution notes. The ledger already has uncommitted audit updates on `main`,
which carry into this branch and its commit.

Must not break: the 484 tests, lint, the build, or any rendered UI. None of the
deleted files are imported.

## Build steps

- [x] **1. Remove dead code, fix comments and README characters**
  - Apply the three changes above and mark the findings `fixed`.
  - **Done when:**
    - the four component files are gone, and no import of them remains
    - `recharts` is absent from `package.json` and from the lockfile's
      top-level `packages` entries
    - the `audits.ts` and `schema.ts` comments no longer mention feature
      numbers or "not rendered yet" / "untouched"
    - `grep -P "\x{2026}|\x{2014}|\x{2013}" README.md` prints nothing
    - lint, `npm test` and `npm run build` pass
    - F-12, F-13 and F-14 are `fixed`

## Verify

- `npm run lint`, `npm test`, `npm run build`.
- The greps from the done-when.
- Optional: `npm run dev` and open `/` and `/report/preview`. Both look as
  before, since nothing visible changes.

## Verification record

- 2026-11-27: the four component files are deleted, and no imports of them
  remain in `app/`, `components/` or `lib/`.
- `npm uninstall recharts` worked with the network available. `package.json`
  loses only `recharts`. The lockfile drops 35 entries (recharts and its own
  dependency tree) and adds two `"dev": true` flags on packages now only
  reachable from dev dependencies.
- The comment greps for feature numbers, "not rendered yet" and "untouched"
  find nothing. The README has no U+2026, U+2014 or U+2013.
- Lint, `npm test` and `npm run build` pass (see the final gate).
- F-12, F-13 and F-14 are marked `fixed` and await `/audit` to close.

## Files / areas

- Deleted: `components/ui/accordion.tsx`, `components/ui/progress.tsx`,
  `components/ui/separator.tsx`, `components/ui/tooltip.tsx`
- Edited: `package.json`, `package-lock.json`, `lib/report/audits.ts`,
  `lib/pagespeed/schema.ts`, `README.md`, `blueprint/context/findings.md`


<!-- blueprint:completion {"schemaVersion":2,"specBytes":4217,"specSha256":"b4ac8c9b5361f1d15d9277af27e61d25c3499106ade1637e3a8b5bd2f1922116","branch":"refs/heads/fix/audit-cleanup-dead-code-stale-comments-readme","head":"324a27c53eeee7a29e2499b7b2e030cec55d0f82","baseRef":"refs/heads/main","baseCommit":"324a27c53eeee7a29e2499b7b2e030cec55d0f82","sourceTree":"b6344bf6c935fd5d0cc2a8b43ec4d08cf88caf1f","landing":"local-merge","absentOptional":[]} -->

## Findings

### audit-cleanup-dead-code-stale-comments-readme/F-05 [P3] closed - Duplicate heading keys produce duplicate React keys in the details table

**File:** components/report/DetailsTable.tsx:22
**Found:** 2026-11-26 by /audit independent (scope: current; lens: quality)
**Why it matters:** `parseDetailsTable` keeps every heading with a string key, including repeated keys (probe: headings `[{key:"a"},{key:"a"}]` give two columns `a`). `DetailsTable` uses `column.key` as the React key for `<th>` (line 22) and `<td>` (line 38). Malformed or unusual PSI details therefore trigger React duplicate-key errors, and children can be dropped or mismatched on reconciliation. The row still renders on the server, so the impact is low.
**Suggested fix:** Use the column index as the key for `<th>`/`<td>` (the column order is fixed per render), or drop repeated keys in `parseDetailsTable` (`lib/report/audit-details.ts:87`). Add a test for repeated keys. No current requirement is lost.
**Resolution:** fixed 2026-11-27 by fix `drop-duplicate-detail-table-columns`. `parseDetailsTable` now keeps only the first heading per key (first label and type win, order preserved), so column keys are unique and `DetailsTable`'s `column.key` React keys can no longer collide. Added 3 tests in `lib/report/audit-details.test.ts`: first-wins with aligned cells, unique keys, and repeats next to an empty key. They fail against the previous parser. Awaiting `/audit` to close. Closed 2026-11-27 by /audit (scope: full; lenses: all). Re-examined `lib/report/audit-details.ts:83-103` and `components/report/DetailsTable.tsx:26-46`. Keys are de-duplicated before columns and cells are built, so `<th>`/`<td>` keys are unique and cells stay aligned. The 3 repeated-key tests pass. No new defect.

### audit-cleanup-dead-code-stale-comments-readme/F-06 [P3] closed - Priority-key precedence is not pinned by tests

**File:** lib/report/recommendations.test.ts:54
**Found:** 2026-11-26 by /audit independent (scope: current; lens: tests)
**Why it matters:** The tier, rating, savings and title tests each vary one key while the others are equal, as the spec asks. No test makes two keys disagree. So a regression that reorders the comparator in `lib/report/recommendations.ts:36-43` would still pass, for example rating before tier (an SEO "poor" audit ranked above a performance "needs improvement" one) or savings before rating. The current code is correct: a reviewer probe ranked perf-poor-with-savings, perf-poor-no-savings, perf-ni, then seo-poor. Only the regression guard is missing.
**Suggested fix:** Add one precedence test with conflicting keys, for example `seo` poor, performance needs-improvement with large savings, performance poor without savings, and performance poor with small savings. Assert the full order `[perf-poor-small, perf-poor-none, perf-ni-big, seo-poor]`. No current requirement is lost.
**Resolution:** fixed 2026-11-27 by fix `recommendation-priority-precedence-tests`. Added 4 conflicting-key tests to `lib/report/recommendations.test.ts`: the full order `[perf-poor-small, perf-poor-none, perf-ni-big, seo-poor]`, tier before rating, rating before savings, and savings before title. Mutation checks pass: rating-before-tier fails 2 tests, savings-before-rating fails 2, and title-before-savings fails 3. The comparator was restored each time, with an empty diff. Awaiting `/audit` to close. Closed 2026-11-27 by /audit (scope: full; lenses: all). Re-examined `lib/report/recommendations.test.ts` against `lib/report/recommendations.ts:36-43`. The 4 conflicting-key cases pin tier > rating > savings > title, and the recorded mutation evidence stands. The comparator is unchanged. No new defect.

### audit-cleanup-dead-code-stale-comments-readme/F-11 [P3] closed - `getPageSpeedReport` failure mapping has no regression test

**File:** lib/pagespeed/cached.ts:34
**Found:** 2026-11-26 by /audit independent (scope: current; lens: tests)
**Why it matters:** F-08 was a defect in exactly this mapping, and it passed tests, lint and build. Step 4 tests the digest codec only. Nothing pins `getPageSpeedReport`'s contract: success becomes `{ ok: true, data }`, a thrown error carrying a valid failure digest becomes `{ ok: false, error }`, and a foreign digest, a missing digest or a non-object throw is rethrown. A regression such as returning `ok: false` for unknown errors, which would hide Next's internal digests (prerender-interrupted, dynamic-usage) and break PPR, or checking `instanceof` again, would still pass `npm test`. Under Vitest, `'use cache: remote'` is an inert string and `server-only` is already stubbed (`vitest.config.ts`), so the outer mapping can be unit-tested by mocking `next/cache` (`cacheLife`, `cacheTag`) and `./client` (`runPageSpeed`). The Flight boundary itself remains a runtime check.
**Suggested fix:** Add `lib/pagespeed/cached.test.ts` with `vi.mock("next/cache")` and `vi.mock("./client")`, covering: success; each failure kind becomes `ok: false` with the right kind and status; an error with a foreign digest is rethrown; a plain `Error` is rethrown; a thrown string is rethrown. No current requirement is lost.
**Resolution:** fixed 2026-11-27 by fix `getpagespeedreport-failure-mapping-tests`. Added `lib/pagespeed/cached.test.ts` (22 cases), mocking `next/cache` and `./client` and using the real digest codec. It covers success and the cache tag, all 7 failure kinds with and without a status, a digest on a plain Error, a foreign digest rethrown (Next internals and an unknown PAGESPEED kind), a no-digest Error rethrown, and a thrown string rethrown. A mutation check (rethrow replaced by `ok: false`) failed exactly the 5 rethrow cases. Awaiting `/audit` to close. Closed 2026-11-27 by /audit (scope: full; lenses: all). Re-examined `lib/pagespeed/cached.ts:34-45` and `lib/pagespeed/cached.test.ts`. The rethrow contract is unchanged and pinned by 22 passing cases. No new defect.

## Try it now

Skipped: this fix removes unused code and edits comments and README text; nothing
visible changes. Optionally run `npm run dev` and confirm `/` and `/report/preview`
look as before.
