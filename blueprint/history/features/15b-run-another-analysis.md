# Feature: Run Another Analysis

**From build-plan:** feature 15b
**Build attempt:** 1
**Branch:** feature/run-another-analysis
**Status:** verified

## Goal

Make it easy to analyze another site from the report page, and to get back to
earlier reports from this tab:
- a compact **Analyze another website** form in the report header, with the
  same validation and accessible errors as the landing form
- a **Recent analyses** list holding this tab's earlier successful reports
  (URL, device, time), kept in `sessionStorage` so it clears when the tab
  closes (user decision from feature 15)

This is sub-feature 15b. Finishing it completes feature 15.

## Design reference

- [prototypes/report.html](../../prototypes/report.html): the header's compact
  "Analyze another website…" field and the "New analysis" button.
- The landing analyze card (feature 2/5) is the reference for the input's
  invalid state: `border-poor`, `ring-poor-soft`, the alert icon, the message
  under the field.

## In scope

- **Shared URL-submit logic:**
  - extract the landing form's validate-then-navigate behavior into a small
    hook, `components/landing/useAnalyzeSubmit.ts`
  - it holds the value, the error, focus-on-error, clear-on-edit, and a
    pending-safe `router.push(buildReportHref(url, strategy))`
  - `AnalyzeForm` and the new compact form both use it
  - the landing behavior doesn't change
- **Compact form:** `components/report/AnalyzeAnotherForm.tsx` (`'use client'`).
  - Layout: a labelled input ("Website URL", visually hidden label) and a
    submit button "Analyze".
  - It analyzes with the **current report's device** (passed as a prop) and
    has no device picker. The header's device switch already covers that.
  - Errors are inline: `aria-invalid`, `aria-describedby`, an always-present
    `role="alert"` message, focus back on the input, and the error clears on
    edit.
  - While navigation is pending, the button and input are disabled and the
    button reads "Opening…".
  - It replaces the header's "Analyze another website" link (`BackHome`).
    `BackHome` stays on the error cards.
- **Recent analyses:**
  - pure logic in `lib/report/recent-analyses.ts`, following the contract
  - `components/report/RecordAnalysis.tsx` (`'use client'`, renders nothing):
    mounted only in the report's **success** branch, it records `{ url,
    strategy, analyzedAt }` once per URL plus device plus `analyzedAt`
  - `components/report/RecentAnalyses.tsx` (`'use client'`):
    - a "Recent analyses" disclosure in the report header area, closed by
      default, showing the count
    - it lists up to **5** entries, newest first, **excluding the report
      currently shown**
    - each entry shows the URL as text, a device label, and the UTC time, as a
      `next/link` with **`prefetch={false}`**
    - a "Clear list" button
    - nothing renders when there are no other entries
  - storage reads use `useSyncExternalStore`: the server snapshot is `null`,
    the client snapshot is the raw stored string, and it subscribes to the
    `storage` event plus a same-tab custom event
  - nothing renders on the server, so there's no hydration mismatch and no
    effect-driven state
- **Storage failure is harmless:** when `sessionStorage` is unavailable, full,
  or holds corrupt or hostile data, the list doesn't render and the report
  works normally. Every read and write is wrapped.
- Unit tests for the recent-analyses logic.

## Out of scope

- Persisting history beyond the tab session, or syncing it across tabs or
  devices (post-MVP feature 22, Analysis History).
- Showing recent analyses on the landing page.
- Re-validating or refreshing an entry. A recent link opens the normal report
  route, which uses the feature 15a cache or re-runs Google.
- A device picker in the compact form.
- Any server-side change.

## Build loop

- `workflow.stepReview` is `feature`: implement all steps, then review once at
  the end.
- `workflow.checkpointCommits` is `disabled`: no per-step commits. `/complete`
  makes the single feature commit.
- Not sensitive:
  - entirely client-side, with no secret, server, auth or external call change
  - the stored data is only URLs this visitor already typed, kept in their own
    tab
  - storage is still treated as untrusted input (strict parsing, re-validation,
    text-only rendering)

  So independent review isn't selected under `when-sensitive`.

## Build steps

- [x] **1. Recent-analyses logic, with tests**
  - `lib/report/recent-analyses.ts` per the contract.
  - `lib/report/recent-analyses.test.ts` covers:
    - `parseRecentAnalyses`:
      - `null`, `""`, invalid JSON, a non-array, and a wrong schema version → `[]`
      - entries with an invalid URL (`localhost`), an unknown strategy, a
        non-ISO `analyzedAt`, or extra fields → dropped or ignored per the
        contract
      - URLs are re-normalized through `parseWebsiteUrl`
      - more than 5 valid entries → the first 5
    - `addRecentAnalysis`:
      - adds at the front
      - de-duplicates by URL plus strategy, keeping the newest
      - caps at 5
      - doesn't mutate its input
    - `serializeRecentAnalyses` round-trips through `parseRecentAnalyses`
    - `otherRecentAnalyses` excludes the current URL plus strategy
  - **Done when:** `npm test` passes with the new tests, and lint passes.

- [x] **2. Shared submit hook and compact header form**
  - Add `components/landing/useAnalyzeSubmit.ts`, and refactor `AnalyzeForm` to
    use it without changing its behavior.
  - Add `components/report/AnalyzeAnotherForm.tsx`, and put it in
    `ReportHeader` in place of `BackHome`.
  - **Done when:**
    - lint, tests and build pass, and `/report` still builds as partial
      prerender (◐)
    - with the dev server, on a report page:
      - submitting `example.org` navigates to
        `/report?url=https%3A%2F%2Fexample.org%2F&strategy=<current>`
      - submitting `localhost` shows "Enter a public website address, like
        example.com." with focus on the input, and the message clears on typing
      - the landing form behaves exactly as before (feature 2/5 done-whens)

- [x] **3. Record and show recent analyses**
  - Add `components/report/RecordAnalysis.tsx` (in the success branch of
    `app/report/page.tsx`) and `components/report/RecentAnalyses.tsx` (in the
    report header area).
  - **Done when:**
    - lint, tests and build pass
    - `grep -n "prefetch={false}" components/report/RecentAnalyses.tsx` finds
      the link
    - with the dev server and live PSI calls (ask first):
      - after analyzing two different URLs, the second report shows "Recent
        analyses (1)" listing the first one
      - its link opens that report
      - "Clear list" empties it
      - closing the tab and opening a new one shows no list
      - with `sessionStorage` set to garbage in DevTools, the report renders
        normally and the list is hidden
      - Tab and Enter open the disclosure and follow a link

## Files / areas

- New:
  - `lib/report/recent-analyses.ts`, `lib/report/recent-analyses.test.ts`
  - `components/landing/useAnalyzeSubmit.ts`
  - `components/report/AnalyzeAnotherForm.tsx`
  - `components/report/RecordAnalysis.tsx`
  - `components/report/RecentAnalyses.tsx`
  - `components/report/DeviceLabel.tsx` (`DeviceLabel` moved out of
    `ReportHeader` so the client list can reuse it without an import cycle)
- Edited:
  - `components/landing/AnalyzeForm.tsx` (use the hook)
  - `components/report/ReportHeader.tsx` (the compact form replaces
    `BackHome`; slot for the recent list)
  - `app/report/page.tsx` (mount `RecordAnalysis` in the success branch)
- Reused: `parseWebsiteUrl`, `parseStrategy`, `buildReportHref`,
  `formatAnalysisDate`, `DeviceLabel`

## Data / contracts

```ts
type RecentAnalysis = { url: string; strategy: Strategy; analyzedAt: string }; // analyzedAt: PSI fetchTime ISO
const RECENT_ANALYSES_KEY = "webpulse:recent-analyses";
const RECENT_ANALYSES_LIMIT = 5;

function parseRecentAnalyses(raw: string | null): RecentAnalysis[];
function addRecentAnalysis(list: RecentAnalysis[], entry: RecentAnalysis): RecentAnalysis[];
function serializeRecentAnalyses(list: RecentAnalysis[]): string;
function otherRecentAnalyses(list: RecentAnalysis[], current: { url: string; strategy: Strategy }): RecentAnalysis[];
```

### Stored format

`sessionStorage["webpulse:recent-analyses"] = JSON.stringify({ v: 1, items: RecentAnalysis[] })`

### Parsing rules

Parsing is strict, and the stored data is untrusted.

- A missing value, invalid JSON, or `v !== 1` gives `[]`.
- Each item must have:
  - a `url` that is a string passing `parseWebsiteUrl`; the normalized URL is
    kept
  - a `strategy` that is exactly `"mobile"` or `"desktop"`
  - an `analyzedAt` that is a string `Date` can parse
- Invalid items are dropped and extra fields are ignored. At most the first 5
  valid items are kept.

### Adding entries

- Prepend the new entry and remove any older entry with the same URL plus
  strategy, then cap at 5.

### Rendering

- URLs and times render as React text only.
- Links are built only through `buildReportHref`, with `prefetch={false}`.

## Testing

- Vitest (`npm test`): `recent-analyses.test.ts` as in step 1. The existing
  350 tests stay green.
- UI: lint plus build, the prefetch grep, and dev-server checks (live PSI calls
  need approval) for the compact form, the recording and the list, clearing,
  tab-scoped lifetime, corrupt storage, and keyboard use. No browser harness is
  declared.

## Notes for the AI

- **`prefetch={false}` is required** on every recent-analysis link. Prefetching
  `/report?…` could start real Google calls on cache misses (the same reason
  as feature 14).
- Use `useSyncExternalStore` for reading storage. It's lint-clean and avoids
  `setState` inside effects. `getSnapshot` must return the raw string, which
  stays stable between reads, and parsing happens in `useMemo`. Never return a
  freshly parsed array from `getSnapshot`, because that loops.
- After writing (recording or clearing), dispatch a same-tab
  `webpulse:recent-analyses` event. The browser's `storage` event only fires in
  *other* tabs.
- `RecordAnalysis` writes inside an effect with no React state update (it's a
  side effect, not a `setState`), so it needs no lint exception. Guard it so it
  records once per mount.
- Wrap every `sessionStorage` access in `try/catch`. Safari's private mode and
  blocked storage can throw on access.
- The 5-entry limit and "exclude the current report" are this spec's UI
  decisions. Keep them.
- The compact form keeps the current device. Don't add a device picker there.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":10675,"specSha256":"36aed15ea10989e4519e7a8021e034bf96be75556134dee9737a5e9b485f2243","branch":"refs/heads/feature/run-another-analysis","head":"e78d5190d3776666b405f58984c8089ea814c6b8","baseRef":"refs/heads/main","baseCommit":"e78d5190d3776666b405f58984c8089ea814c6b8","sourceTree":"a88a8129bdccb4c3501655494c0b5cd8b4c80622","landing":"local-merge","absentOptional":[]} -->

## Try it now

Start `npm run dev` yourself. Each report page makes a real PageSpeed call unless it is cached.

1. Open `/report?url=https%3A%2F%2Fexample.com%2F&strategy=mobile`. No recent list shows yet.
2. In the header field, type `localhost` and click Analyze. "Enter a public website address, like example.com." appears with focus on the field, and it clears when you type.
3. Enter `example.org` and click Analyze. It opens `/report?url=https%3A%2F%2Fexample.org%2F&strategy=mobile`, and the header shows "Recent analyses (1)" listing example.com.
4. Open the list with Tab and Enter and follow the link. Then click "Clear list" and the list disappears.
5. In DevTools, set `sessionStorage["webpulse:recent-analyses"]` to `garbage` and reload. The report renders normally with no list.
