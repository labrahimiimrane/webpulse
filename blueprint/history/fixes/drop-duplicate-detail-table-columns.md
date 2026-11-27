# Fix: Drop duplicate detail table columns

**Type:** Fix
**Status:** verified
**Branch:** fix/drop-duplicate-detail-table-columns
**Fixes:** F-05

## The problem

`parseDetailsTable` (`lib/report/audit-details.ts`) keeps every heading with a
non-empty string `key`, including repeated keys. For example, headings
`[{ key: "a" }, { key: "a" }]` produce two columns named `a`, each holding the
same cell values.

`DetailsTable` (`components/report/DetailsTable.tsx`) uses `column.key` as the
React key for `<th>` and for each row's `<td>`. Malformed or unusual PSI audit
details therefore trigger React duplicate-key warnings, children can be dropped
or mismatched on reconciliation, and the user sees a pointless duplicate
column.

This is finding F-05, P3, from the 2026-11-26 independent review. The impact
is low: the table still renders on the server.

## The fix

Repair it at the source, in `parseDetailsTable`: **keep only the first heading
for each key**. The headings are already filtered to non-empty string keys;
after that filter, drop any heading whose key was seen earlier. Then build
`columns` and each row's cells from this de-duplicated list, so columns and
cells stay aligned.

- The first occurrence wins, so its label and `valueType`/`itemType` are used.
  Order is otherwise preserved.
- Column keys are then unique by construction, so `DetailsTable` can keep
  `column.key` as its React key. No component change is needed.
- Everything else is unchanged: the empty-key filter, the "no headings or no
  items → null" rule, `MAX_DETAIL_ROWS`, `hiddenRowCount`, and cell
  normalization.

Must not break: the existing `audit-details.test.ts` cases (opportunity and
table shapes), the 477 tests, lint and the build.

## Build steps

- [x] **1. De-duplicate heading keys in `parseDetailsTable`**
  - Add the first-key-wins filter. Add tests in
    `lib/report/audit-details.test.ts`:
    - headings `[{ key: "a", label: "First" }, { key: "b" }, { key: "a",
      label: "Second" }]` with an item `{ a: "x", b: "y" }` give columns
      `a` ("First") and `b`, and rows of exactly 2 cells (`x`, `y`)
    - every returned column key is unique
    - repeated keys whose only other heading is an empty key still give 1
      column, not `null`
  - Mark F-05 `fixed` in `blueprint/context/findings.md`, with a resolution
    note.
  - **Done when:**
    - the new tests pass
    - the existing `parseDetailsTable` tests are unchanged and pass
    - `npm test`, lint and build pass
    - F-05 is `fixed`

## Verify

- `npx vitest run lib/report/audit-details.test.ts`, then `npm test`,
  `npm run lint` and `npm run build`.
- Optional manual check: run `npm run dev` and open `/report/preview`, which
  renders the fixture report in development only. Expand a few audits with
  detail tables: columns and rows look as before, and the browser console has
  no "Encountered two children with the same key" warning.

## Verification record

- 2026-11-27: `npx vitest run lib/report/audit-details.test.ts` gives 28 of
  28 (25 existing, unchanged, plus 3 new).
- With the previous `audit-details.ts` restored temporarily, the 3 new tests
  fail. The fixed file was put back, and 28 of 28 pass again.
- Full `npm test` gives 480 of 480 across 21 files. Lint is clean and the
  build passes.
- F-05 is marked `fixed` with a resolution note and awaits `/audit` to close.
- The optional manual `/report/preview` console check was not run.

## Files / areas

- Edited: `lib/report/audit-details.ts`, `lib/report/audit-details.test.ts`,
  `blueprint/context/findings.md` (F-05 status)
- Unchanged: `components/report/DetailsTable.tsx`


<!-- blueprint:completion {"schemaVersion":2,"specBytes":3637,"specSha256":"9eb1d9bc6e1b85c3fa52693748de5d3633cc30c5e21e871f064e724f276415d3","branch":"refs/heads/fix/drop-duplicate-detail-table-columns","head":"60a3ef5c4d73f1dee761bbbbe5cb416717b1b151","baseRef":"refs/heads/main","baseCommit":"60a3ef5c4d73f1dee761bbbbe5cb416717b1b151","sourceTree":"c35b1aed6f5b481932ae28687fff47740ea0288a","landing":"local-merge","absentOptional":[]} -->

## Try it now

1. Run `npm run dev` and open http://localhost:3000/report/preview (development
   only).
2. Expand a few failed audits with a details table. Columns and rows look as
   before.
3. In the browser console there is no "Encountered two children with the same
   key" warning.
