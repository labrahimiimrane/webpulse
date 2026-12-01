# Fix: Remove unused project form props

**Type:** Fix
**Status:** verified
**Branch:** fix/remove-unused-project-form-props
**Fixes:** F-27

## The problem

Feature 24 left code that nothing uses:

- `components/projects/TextActionForm.tsx` declares the `hideLabel` and
  `className` props and wires them into the markup. None of its three callers
  passes either one (`AddSiteForm`, `CreateProjectForm`, `ProjectRow`).
- `lib/workspace/project-view.ts` re-exports `CATEGORY_ORDER`, and nothing
  imports it from there. `SiteCard` imports it from `@/lib/report/scores`.

This is surface that readers have to keep in mind for no current use. Found by
the feature 24 independent review as F-27 (P3).

The three related spec-drift findings (F-26, F-28, F-30) were accepted by the
user on 2026-12-01 and archive with this fix. This fix doesn't touch them.

## The fix

- Delete the `hideLabel` and `className` props from `TextActionForm`.
  - The `<form>` keeps its `space-y-2` class.
  - The `<label>` keeps `text-sm font-medium`.
  - Drop `cn` if it's no longer used.
- Delete `export { CATEGORY_ORDER };` from `project-view.ts`. Keep the
  `CATEGORY_ORDER` import only if the file itself still uses it.

Must not break:

- the rendered markup and classes of the three forms
- lint, tests and build

## Build steps

- [x] **1. Remove the unused surface**
  - Make the two deletions above.
  - **Done when:**
    - `rg "hideLabel|props.className" components/projects` returns nothing
    - `rg "export \{ CATEGORY_ORDER \}" lib` returns nothing
    - lint, `npm test` and `npm run build` pass with an unchanged route table

## Verify

- `npm run lint`, `npm test`, `npm run build`.
- **Independent review: not required.** It's a code cleanup with no
  authentication, data or security impact, so the `when-sensitive` gate
  doesn't select it.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":1841,"specSha256":"2abdd2d83d59a7936adcdb1e3f4d8d86fcabdddfeda94c6d0db31aba59e4103c","branch":"refs/heads/fix/remove-unused-project-form-props","head":"e64c2129f0da43826aa0fe8701275b8d546a5c93","baseRef":"refs/heads/main","baseCommit":"e64c2129f0da43826aa0fe8701275b8d546a5c93","sourceTree":"b76ebfd1fb02ceaed574492974cfc0808a109cd3","landing":"local-merge","absentOptional":[]} -->

## Findings

### remove-unused-project-form-props/F-26 [P3] accepted - Spec contracts for the monitor actions differ from the shipped signatures

**File:** blueprint/context/current-feature.md:273
**Found:** 2026-11-30 by /audit independent (scope: current; lens: quality)
**Why it matters:** Data / contracts says `addMonitor(formData)` returns `{ ok: true } | { ok: false, field?, message }` with four messages. The shipped action (`app/account/actions.ts:11-14,35`) is `addMonitor(previous, formData)` for `useActionState` and returns `{ status: "idle" | "added" | "error", ... }`, and it adds two messages the spec does not list ("Choose Mobile, Desktop or Both." and "Sign in again to manage monitored websites."). `removeMonitor` returns `{ ok }`, which the spec does not state. Behavior matches the spec's intent; only the recorded contract is out of date, and `/complete` archives the spec as written. The Implementation notes already record other deviations, so this one is easy to miss.
**Suggested fix:** Through the normal spec-revision path, update the `addMonitor` and `removeMonitor` entries to the shipped signatures, return shapes and messages. That changes the spec hash, so it needs a new review request; alternatively the user can accept the drift. No current requirement is lost.
**Resolution:** Accepted 2026-12-01 by the user's explicit decision in chat. Reason: the shipped code is correct; the archived spec text is history and isn't rewritten.

### remove-unused-project-form-props/F-28 [P3] accepted - Spec action-result contract differs from the shipped project actions

**File:** blueprint/context/current-feature.md:78
**Found:** 2026-11-30 by /audit independent (scope: current; lens: quality)
**Why it matters:** The spec (lines 78 and 234-236) says each project action returns `{ ok: true } | { ok: false; field?; message }`. The shipped form actions (`app/projects/actions.ts:12-15`) take `(previous, formData)` for `useActionState` and return `{ status: "idle" | "done" | "error", field?, message }`, and `deleteProject` and `removeProjectSite` (lines 59 and 97) return `{ ok: boolean }` with no message. A signed-out create also reuses the "This project isn't in your account." message. Behavior matches the spec's intent, and the Implementation notes record other deviations but not this one, so the archived spec will misstate the contract (the same drift as F-26).
**Suggested fix:** Through the normal spec-revision path, record the shipped signatures and return shapes in Data / contracts, or have the user accept the drift. A spec edit changes the spec hash and needs a new review request. No current requirement is lost.
**Resolution:** Accepted 2026-12-01 by the user's explicit decision in chat. Reason: the shipped code is correct; the archived spec text is history and isn't rewritten.

### remove-unused-project-form-props/F-30 [P3] accepted - Spec places `newShareToken()` in the client-safe module, but it ships in the server-only data layer

**File:** blueprint/context/current-feature.md:136
**Found:** 2026-11-30 by /audit independent (scope: current; lens: quality)
**Why it matters:** Build step 2 lists `newShareToken()` in `lib/workspace/share-view.ts`, but it is defined in `lib/workspace/shares.ts:13` (`server-only`, `node:crypto`). The shipped placement is the safer one, since tokens are generated only on the server, but the Implementation notes record other deviations and not this one, so the archived spec misstates where the capability token is minted (the same drift pattern as F-26 and F-28).
**Suggested fix:** Through the normal spec-revision path, add one Implementation note that `newShareToken()` lives in `shares.ts`, or have the user accept the drift. A spec edit changes the spec hash and needs a new review request. No current requirement is lost.
**Resolution:** Accepted 2026-12-01 by the user's explicit decision in chat. Reason: the shipped code is correct; the archived spec text is history and isn't rewritten.

F-27, which this fix repairs, stays `fixed` in the live ledger until an `/audit` re-review closes it.

## Independent review

Not required: a code cleanup with no authentication, data or security impact, so the `when-sensitive` gate did not select it. Checks run: `npm run lint`, `npm test` (38 files, 650 tests), `npm run build`.
