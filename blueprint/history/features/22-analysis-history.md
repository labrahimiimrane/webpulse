# Feature: Analysis History

**From build-plan:** feature 22
**Build attempt:** 1
**Branch:** feature/analysis-history
**Status:** verified

## Goal

Let a visitor come back to analyses they ran before, including after closing
the tab or restarting the browser. They can reopen a past report exactly as it
was measured, instantly and without a new PageSpeed call.

Decisions made on 2026-11-27:

- **Storage:** this browser only (IndexedDB). No server, no database, no
  account. It survives tab and browser restarts. It's lost if site data is
  cleared, and it doesn't follow the visitor to other devices.
- **Revisit:** each entry stores a **snapshot** of the report, so reopening shows
  the saved results. A link runs a fresh analysis when wanted.
- **Limit:** the **20** most recent analyses. The oldest is dropped
  automatically. The visitor can delete one entry or clear all.

**Usage model change:** the overview says "Persistence: reports live only for
the browser session" and lists permanent report storage as a non-requirement.
The plan already flags post-MVP features as changing that. This feature adds
**browser-local** persistent storage only. There is still no server storage or
database. Updating `project-plan.md` and running `/overview` to record this is
your call, after this feature.

## In scope

- **Automatic saving.** Every successful `/report` render saves one history
  entry in the browser:
  - The server trims the PageSpeed response to a snapshot (see Data /
    contracts). A client component saves it after mount, next to the existing
    `RecordAnalysis`.
  - The dedupe key is URL + device + PSI `fetchTime`. A cached reload of the
    same analysis doesn't add a duplicate. A re-run (new `fetchTime`) adds a
    new entry.
  - Entries are capped at 20, newest first, and the oldest are dropped.
  - Error cards, the loading state and the dev-only `/report/preview` never
    save.
- **`/history` page** (client-rendered from IndexedDB):
  - **Loading:** a short loading state while the store is read.
  - **Empty:** "No saved analyses yet", with a link to analyze a website.
  - **Unavailable:** if IndexedDB can't be opened (blocked site data, some
    private modes), "History isn't available in this browser". The rest of the
    site keeps working.
  - **List:** newest first. Each row shows the URL, device (`DeviceLabel`),
    analysis date (`formatAnalysisDate`, UTC) and the four category scores,
    with "unavailable" for nulls, never 0. Each row has **Open** and
    **Delete**.
  - **Clear history** removes every entry, after a native confirm dialog.
    Delete one removes that entry without a confirm. The list updates in
    place.
  - A one-line note: "Saved only in this browser. Clearing site data removes
    it."
- **Saved report view at `/history?id=<entry id>`:**
  - It renders the stored snapshot with the existing `ReportView`, in a
    **saved** variant:
    - a banner: "Saved analysis from <date>. Results are from that run."
    - a **Run a fresh analysis** link to `/report?url=…&strategy=…`
      (`buildReportHref`), replacing **Re-run analysis**, which only expires
      `/report`'s cache
    - **Recent analyses** hidden
    - the device switch and **Export PDF** kept (the device switch links to a
      fresh analysis of the other device)
  - **Not found** (unknown id, deleted entry, or an entry that fails
    validation): "This saved analysis isn't in this browser's history", with a
    link to `/history`.
  - **Unavailable:** same as the list.
  - The page title stays generic ("History · WebPulse"). It's `noindex` and
    disallowed in `robots.txt`, like `/report`.
- **Navigation:** a **History** link in `SiteHeader`'s nav.
- **Untrusted stored data:** IndexedDB content can be edited by the visitor or
  other scripts on the origin. Every entry read is validated (see Data /
  contracts). Invalid entries are skipped and removed. Everything renders as
  text through the existing components.

## Out of scope

- Server storage, databases, accounts and cross-device sync (features 24 and
  26), and sharing saved reports (feature 25).
- Monitoring and score trends over time (feature 23). There are no charts or
  comparisons.
- Changing **Recent analyses** (feature 15's session list of links). It stays
  as it is on live reports.
- Search, filters, renaming, notes, tags, or import and export of history.
- Gating history behind plans (feature 27).
- Fixing the known feature 21 print badge colors (a separate `/fix`).

## Build loop

- `workflow.stepReview` is `feature`: build all steps, then present one review.
- `workflow.checkpointCommits` is `disabled`: there are no per-step commits.
  `/complete` makes the single feature commit.
- **Sensitivity:** browser-local data only, with no secrets, auth or server
  storage. Independent review isn't selected under `when-sensitive`. Stored
  data is still treated as untrusted input.

## Build steps

- [x] **1. History logic (pure, tested)**
  - Add `lib/report/history.ts` with:
    - `toHistorySnapshot(psi)`: trims a `PsiResponse` per Data / contracts
    - `parseHistoryEntry(unknown)`: strict validation, returning the entry or
      null
    - `historyKey(entry)`: URL + device + `fetchTime`
    - `addHistoryEntry(list, entry)`: dedupe by key, newest first, cap 20
    - `removeHistoryEntry(list, id)`
    - `HISTORY_LIMIT = 20`
  - Add `lib/report/history.test.ts`.
  - **Done when:**
    - Tests show that, on `fixtures/psi-preview.json`, `extractCategoryScores`,
      `extractLabMetrics`, `extractFieldData`, `extractAudits` and
      `buildRecommendations` give **identical** results for the snapshot and
      for the full response.
    - Tests show that the snapshot passes `psiResponseSchema` and drops
      `fullPageScreenshot` and unreferenced audits.
    - Tests show that `parseHistoryEntry` rejects a bad id, a non-public URL
      (via `parseWebsiteUrl`), an unknown strategy, a bad date, an invalid
      snapshot and a non-object.
    - Tests show that `addHistoryEntry` dedupes the same key, keeps newest
      first and caps at 20.
    - `npm test` passes.

- [x] **2. Browser store and auto-save**
  - Add a small client IndexedDB adapter (no new dependency):
    - It opens the database `webpulse` with an object store `history` keyed by
      `id`.
    - It provides `listHistory`, `saveHistory(entry)` (applying
      `addHistoryEntry`), `deleteHistory(id)` and `clearHistory`.
    - Every call catches failures and reports `"unavailable"` instead of
      throwing.
    - When a save exceeds the storage quota, drop the oldest entry and retry
      once. If it fails again, give up silently.
  - Add a client `SaveToHistory` component, rendered in `app/report/page.tsx`
    only on success. The server passes it `toHistorySnapshot(result.data)`.
  - **Done when:**
    - in the dev browser, after a real `/report` loads, IndexedDB `webpulse` →
      `history` holds one entry with the right URL, strategy and `fetchTime`
    - reloading the same cached report doesn't add a second entry
    - the snapshot's size is recorded in the verification record
    - lint, tests and build pass

- [x] **3. `/history` list page and header link**
  - Add `app/history/page.tsx` (metadata `noindex`, title "History") and a
    client list component with the loading, empty, unavailable and list
    states, Open, Delete, Clear history (with confirm) and the note.
  - Add **History** to `SiteHeader`, and `/history` to the `robots.ts`
    disallow list.
  - **Done when**, in the browser:
    - the empty state shows on a fresh profile
    - after two analyses, two rows show, newest first, with URL, device, date
      and four scores
    - Delete removes one row
    - Clear history (after confirming) shows the empty state
    - `/robots.txt` disallows `/history`
    - lint, tests and build pass

- [x] **4. Saved report view**
  - Handle `?id=` on `/history`: look the entry up, validate it, and render
    `ReportView` in the saved variant with the banner and the fresh-analysis
    link. Otherwise show the not-found or unavailable state.
  - Add a `variant` (`"live" | "saved"`) to `ReportView` and `ReportHeader`.
    The live default is unchanged.
  - **Done when**, in the browser:
    - opening a row shows the saved report (scores, metrics, audits,
      recommendations) with the banner and no PageSpeed request in the network
      log
    - **Run a fresh analysis** goes to `/report?url=…&strategy=…`
    - a made-up id shows not-found
    - live `/report` and `/report/preview` look unchanged
    - lint, tests and build pass

## Verification record

- 2026-11-27, automated: lint is clean; `npm test` gives 507 of 507 across 22 files,
  with 23 new in `lib/report/history.test.ts`, including snapshot-to-full equivalence
  for scores, lab metrics, field data, audits and recommendations; the build passes,
  with `/history` as a static route.
- Browser evidence, Playwright on the dev server (started by the user), two real
  PageSpeed analyses:
  - **Step 2:** on a fresh profile (IndexedDB deleted), `/history` showed "No saved
    analyses yet". After `/report?url=example.com&strategy=mobile`, IndexedDB
    `webpulse/history` held 1 entry with URL `https://example.com/`, strategy
    `mobile`, and `analyzedAt` equal to the snapshot `fetchTime`. **Snapshot size: 322 KB**
    (153 referenced audits, no `fullPageScreenshot`), so 20 entries come to about
    6.5 MB. Reloading the same cached report left the count at 1.
  - **Step 3:** after `example.org` on desktop, `/history` listed 2 rows, newest
    first (example.org desktop, then example.com mobile), each with URL, device,
    UTC date and four scores, plus the note and Clear history. The header shows
    History. Delete removed the example.com row. Clear history, after accepting
    the confirm "Clear all saved analyses from this browser? This can't be
    undone.", showed the empty state. `/robots.txt` lists `Disallow: /history`, and
    `/history` serves `noindex, nofollow`.
  - **Step 4:** Open went to `/history?id=<uuid>`, which showed the banner "Saved
    analysis from Nov 27, 2026, 9:06 PM UTC. Results are from that run.", h1
    `https://example.org/`, scores, lab metrics, Core Web Vitals, audit results and
    recommendations. **Run a fresh analysis** points to
    `/report?url=https%3A%2F%2Fexample.org%2F&strategy=desktop`. Export PDF is
    present; Re-run and Recent analyses are absent. The network log after opening
    held only the `/history?id=` RSC request, with no `/report` request and so no
    PageSpeed call. `?id=not-a-real-id` showed the not-found message. The live
    `/report` and `/report/preview` still show Re-run analysis.
- **Observed risk, not caused by this diff:** the first, cold-compiled dev load of
  `/report?url=example.com&strategy=mobile` hit the unexpected-error boundary with
  Next's dev diagnostic "A `use cache` function is awaiting a promise created outside
  it". The immediate retry and every later load rendered normally. The code path is
  `lib/pagespeed/cached.ts`, which this feature does not change. Worth a `/debug`
  if it recurs.
- Not run: the unavailable state (it needs blocked storage) and Safari or Firefox.
  The quota-exceeded retry is covered by code review only.

## Files / areas

- New:
  - `lib/report/history.ts` and `lib/report/history.test.ts`
  - a client IndexedDB adapter, for example `lib/report/history-store.ts` (it
    touches `window.indexedDB`, so it is client-only)
  - `components/report/SaveToHistory.tsx`
  - `app/history/page.tsx`
  - client components for the list and the saved view, for example
    `components/history/HistoryList.tsx` and
    `components/history/SavedReport.tsx`
- Edited:
  - `app/report/page.tsx` (render `SaveToHistory` on success)
  - `components/report/ReportView.tsx` and `ReportHeader.tsx` (the `variant`)
  - `components/layout/SiteHeader.tsx` (the History link)
  - `app/robots.ts` (disallow `/history`)
- Unchanged: `lib/pagespeed/*` (PSI client, caching), Recent analyses, error
  cards.

## Data / contracts

- **IndexedDB:** database `webpulse`, version 1, object store `history`,
  `keyPath: "id"`.
- **Entry** (`HistoryEntry`):
  - `id`: `crypto.randomUUID()` (a v4 UUID string), validated as a UUID on
    read
  - `url`: normalized, and re-validated with `parseWebsiteUrl` on read
  - `strategy`: `"mobile" | "desktop"`
  - `analyzedAt`: PSI `lighthouseResult.fetchTime`, an ISO string that must
    parse
  - `savedAt`: an ISO string, set when saved, used for ordering (newest
    first)
  - `snapshot`: a trimmed `PsiResponse` that must pass `psiResponseSchema`
  - `v: 1`: the format version. Any other version is invalid and skipped.
- **Snapshot trimming (`toHistorySnapshot`)** keeps only what the report
  renders:
  - top-level `id`, `analysisUTCTimestamp` and `loadingExperience`
  - from `lighthouseResult`:
    - `requestedUrl`, `finalUrl`, `finalDisplayedUrl`, `mainDocumentUrl`,
      `lighthouseVersion`, `fetchTime`, `runtimeError`
    - `categories`, with `id`, `title`, `score` and `auditRefs`
    - `audits`, only those referenced by a category's `auditRefs`, keeping
      `id`, `title`, `description`, `score`, `scoreDisplayMode`,
      `displayValue`, `numericValue` and `details`
  - Everything else is dropped, including `fullPageScreenshot`, `i18n`,
    `timing`, `stackPacks`, `entities` and unreferenced audits such as
    screenshots.
  - The equivalence tests in step 1 are the contract: the snapshot must render
    the same report.
- **Payload:** the trimmed snapshot travels once from server to client as a
  prop of `SaveToHistory`. The full response does not.
- **No server state:** history never leaves the browser. Saving and viewing
  make no PageSpeed call or server request beyond the page itself.
- **Failure behavior:** storage errors never break `/report`. On `/history`
  they show the unavailable state. Stored entries are untrusted, validated on
  every read, and invalid ones are removed.

## Testing

- **Automated:** lint, `npm test` with the new `history.test.ts` (pure logic;
  the IndexedDB adapter isn't unit-tested, because no fake IndexedDB is
  installed and none is added), and the build.
- **Browser evidence:** with `npm run dev` running (started by you), use
  Playwright on real `/report` loads, which cost PageSpeed calls (about 2 to 3),
  and on `/history`:
  - steps 2 to 4 done-whens
  - an IndexedDB inspection with `browser_evaluate`
  - the network log for "no PageSpeed request" on the saved view
  - screenshots of the list and saved view
- Not covered: Safari and Firefox private modes. The unavailable state is
  verified by reasoning and code review, unless you test it by hand.

## Notes for the AI

- Use the native IndexedDB API with small promise wrappers. Don't add `idb`
  or any other dependency.
- `/history` reads browser state, so its content is client-only. Wrap
  `useSearchParams` in a Suspense boundary, as Cache Components requires.
- `ReportView` already renders client-safe children. Importing it from a
  client component is fine, because `rerunAnalysis` is a Server Action
  reference. The saved variant doesn't render `RerunButton` at all.
- Keep the live `ReportView` and `ReportHeader` output byte-identical when
  `variant` is omitted.
- Use `window.confirm` for Clear history. Don't add a dialog component.
- No em dashes, en dashes or ellipsis characters in new copy, comments or
  docs.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":15478,"specSha256":"91ffa847e626fba576d7c891f1084165385b39fb9f95c436d0409464d764e407","branch":"refs/heads/feature/analysis-history","head":"8022513acfae6fb3d1edec736750113a5a899248","baseRef":"refs/heads/main","baseCommit":"8022513acfae6fb3d1edec736750113a5a899248","sourceTree":"6c6e279276c07506eb42a3208d623bd172ac1e9f","landing":"local-merge","absentOptional":[]} -->

## Try it now

1. Run `npm run dev`, then analyze any website from the home page and wait for the
   report.
2. Click **History** in the header. The analysis is listed with URL, device, date
   and four scores.
3. Click **Open**. The saved report appears with a "Saved analysis from..." banner,
   instantly, without a new analysis.
4. Back on History, try **Delete** on one row, then **Clear history** and confirm.
   The list shows "No saved analyses yet".
