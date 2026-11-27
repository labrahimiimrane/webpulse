# Feature: Performance Trends

**From build-plan:** feature 23a
**Build attempt:** 1
**Branch:** feature/performance-trends
**Status:** verified

## Goal

Let a visitor see how one website's results changed over time, per device,
from the analyses already saved in this browser (feature 22). They can then
re-check it in one click.

This is the browser-only half of feature 23 (Website Monitoring). Scheduled
server-side audits are **23b**, which waits for accounts (feature 26) and a
database.

Decided on 2026-11-27: split feature 23 into 23a (trends, now) and 23b
(scheduled monitoring, later). There is no server, database or new storage:
trends are computed from the existing history entries.

## In scope

- **Trend view** at `/history?site=<normalized url>&strategy=<mobile|desktop>`,
  built from history entries with the same URL **and** device. Mobile and
  desktop are never mixed.
  - **Header:** the URL, device (`DeviceLabel`), the run count ("N saved
    runs"), and the date range (first to latest, UTC).
  - **Summary:** one sentence per category comparing the latest run with the
    first, for example "Performance up 9 points since Nov 27, 2026". If either
    score is unavailable, say "couldn't be compared" instead of showing a
    number.
  - **Runs table**, oldest to newest, one row per run:
    - the date (a link to that run's saved report, `/history?id=<id>`)
    - the four category scores
    - the five lab metrics: LCP, FCP, TBT, CLS and Speed Index, as display
      values
    - for each value, the change from the previous run, with a direction word
      and a color: "better", "worse" or "no change". For scores higher is
      better; for metrics lower is better. If either side is unavailable,
      the change cell is left empty and the value shows "unavailable",
      never 0.
    - the table is labelled "Lab data", like the report's metrics section.
      Field (Core Web Vitals) data is not trended.
  - **Re-check now:** a link to `/report?url=…&strategy=…` (`buildReportHref`,
    `prefetch={false}`). A new analysis is saved automatically (feature 22) and
    appears in the trend.
    - Note shown under the button: a result already cached in the last 10
      minutes is reused and doesn't add a new run.
  - **Back** link to `/history`.
- **States:**
  - **Loading:** a short loading line.
  - **Unavailable:** if IndexedDB is unavailable, show the existing
    `HistoryUnavailable`.
  - **Invalid params:** a `site` that fails `parseWebsiteUrl`, or a `strategy`
    that isn't exactly `mobile` or `desktop`, shows "No saved runs for this
    website and device", with a link to `/history`.
  - **No runs:** a valid site and device with zero entries shows the same
    message plus **Re-check now**.
  - **One run:** the header and that single row, plus "Run it again to start a
    trend" and **Re-check now**. No summary or change cells.
- **History list link:** each `/history` row whose site and device has **2 or
  more** saved runs gets a **Trend (N)** link to its trend view. Rows with one
  run don't get one.
- The trend view is part of `/history`, so it stays `noindex` and is
  disallowed in `robots.txt` (already in place).

## Out of scope

- Scheduled or automatic re-checks, notifications, server storage and
  databases (23b).
- Charts and sparklines. The plan's Recharts question is unresolved and the
  dependency was removed (F-12), so this feature uses a table only.
- Trending Core Web Vitals field data, or comparing mobile with desktop.
- Raising the 20-entry history cap from feature 22. Trends use whatever is
  saved, up to 20 runs across all sites.
- A "force fresh" analysis parameter on `/report`.

## Build loop

- `workflow.stepReview` is `feature`: build all steps, then present one review.
- `workflow.checkpointCommits` is `disabled`: there are no per-step commits.
  `/complete` makes the single feature commit.
- Not sensitive: it reads browser-local data that is already validated, with
  no new storage or server work. Independent review isn't selected.

## Build steps

- [x] **1. Trend logic (pure, tested)**
  - Add `lib/report/trends.ts`:
    - `groupHistoryBySite(entries)`: groups by `url` + `strategy`, each group's
      runs sorted oldest first by `analyzedAt`
    - `buildTrend(runs)`: rows with `id`, `analyzedAt`, `scores`
      (`extractCategoryScores`) and `metrics` (`extractLabMetrics` values and
      display values), and per-value `change` versus the previous row:
      `{ direction: "better" | "worse" | "same"; amount: number } | null`
    - a summary of the first run against the latest per category
  - Scores compare normalized 0-100 values. Metrics compare `Metric.value` in
    native units (ms, or unitless for CLS). `same` means exactly equal.
    `null` means either side is unavailable.
  - Add `lib/report/trends.test.ts`.
  - **Done when:**
    - tests cover grouping by URL **and** device (mobile and desktop for one
      URL make two groups)
    - tests cover oldest-first ordering
    - tests cover direction rules: a score rising is "better", LCP falling is
      "better", CLS rising is "worse", and equal values are "same"
    - tests cover `null` when either side is unavailable (never 0)
    - tests cover a single run with no changes, and the first-versus-latest
      summary
    - `npm test` passes

- [x] **2. Trend view and history link**
  - Add `components/history/SiteTrend.tsx` (client) with the states, header,
    summary, runs table, Re-check now and Back.
  - Route `?site=&strategy=` in `HistoryView.tsx`. A present `id` keeps its
    current behavior.
  - Add the **Trend (N)** link in `HistoryList.tsx` for groups of 2 or more.
  - **Done when**, in the dev browser (with 2 or more saved runs of one site
    and device; see Testing):
    - the trend view shows the header, summary, all runs oldest first, change
      cells with the right direction words, and "unavailable" for missing
      values
    - **Re-check now** points to the right `/report` URL
    - an invalid `site` or `strategy` shows the not-found message
    - a single-run site shows the "Run it again" state
    - Trend (N) appears only on rows with 2 or more runs
    - lint, tests and build pass

## Verification record

- 2026-11-27, automated: lint and `tsc --noEmit` are clean; `npm test` gives 523 of
  523 across 23 files (16 new in `lib/report/trends.test.ts`); the build passes.
- Browser evidence, Playwright on the dev server (started by the user): one real
  analysis (`example.com`, mobile). Three throwaway entries were then seeded,
  cloned from it, valid per `parseHistoryEntry`, and deleted afterwards. Only the
  real entry remains.
  - **List:** all three example.com (mobile) rows show **Trend (3)** linking to
    `/history?site=https%3A%2F%2Fexample.com%2F&strategy=mobile`. The single-run
    example.net (desktop) row has no Trend link.
  - **Trend view:** header "https://example.com/", Mobile, "3 saved runs", date
    range. The summary says "Performance up 28 points since Nov 25" and the
    other three categories are unchanged. Rows run oldest first:
    - run 1: Performance 72, LCP 3.1 s
    - run 2: Performance **unavailable** with no change cell; LCP "2.4 s, better
      by 0.7 s"
    - run 3: Performance 100 with no change cell (the previous run was
      unavailable); LCP "0.8 s, better by 1.6 s"
    - the other cells show "no change"
    The table region is labelled "Saved runs for https://example.com/" with a
    Lab data badge. Re-check now links to
    `/report?url=https%3A%2F%2Fexample.com%2F&strategy=mobile`.
  - **Single run** (example.net, desktop): 1 row, no summary, no change cells,
    "Run it again to start a trend".
  - **Invalid** `site=localhost` and `strategy=tablet`: "No saved runs for this
    website and device" and "This trend link isn't valid".
  - **No runs** (example.org, desktop): "Analyze it to start a trend" with
    Re-check pointing to the right `/report` URL.
- Not run: the unavailable state (it needs blocked storage) and Safari or Firefox.

## Files / areas

- New:
  - `lib/report/trends.ts` and `lib/report/trends.test.ts`
  - `components/history/SiteTrend.tsx`
- Edited:
  - `components/history/HistoryView.tsx` (route `site` and `strategy`)
  - `components/history/HistoryList.tsx` (the Trend (N) link)
- Reused, unchanged:
  - `lib/report/history-store.ts` (`listHistory`), `lib/report/history.ts`
  - `extractCategoryScores`, `extractLabMetrics`, `METRIC_INFO`,
    `CATEGORY_LABEL`
  - `formatAnalysisDate`, `DeviceLabel`, `HistoryStates`, `buildReportHref`
  - `parseWebsiteUrl`

## Data / contracts

- **No new storage.** Trends are derived at read time from validated history
  entries (`parseHistoryEntry` in `listHistory`).
- **Trend URL:** `/history?site=<encodeURIComponent(normalized url)>&strategy=<mobile|desktop>`.
  The `site` value is normalized with `parseWebsiteUrl` before matching, so
  `example.com` and `https://example.com/` match the same runs.
- **Change rule:**
  - `amount` is the absolute difference: score points, or the metric's native
    unit (ms, unitless CLS).
  - `amount` is displayed in the metric's unit: seconds for LCP, FCP and SI;
    ms for TBT; 3 decimals for CLS. Use the existing
    `formatMetricValue(amount, unit)`.
- **Integrity:** values are never invented. Unavailable values show
  "unavailable" and produce no change cell. Lab data stays labelled as lab
  data.
- PageSpeed is called only when the visitor follows **Re-check now**, through
  the normal `/report` route.

## Testing

- **Automated:** lint, `npm test` (with the new `trends.test.ts`), build.
- **Browser evidence:** with `npm run dev` running (started by you), use
  Playwright on `/history` and the trend view.
  - To get 2 or more runs of one site without extra PageSpeed calls, the check
    may seed **throwaway** history entries in the dev browser. It clones one
    real saved entry with a new `id`, earlier `analyzedAt`/`fetchTime` and
    `savedAt`, and changed scores, all passing `parseHistoryEntry`. The seeded
    entries are deleted afterwards.
  - One real analysis is enough as the base, about 1 PageSpeed call.

## Notes for the AI

- Reuse `HistoryUnavailable` and `HistoryMessage` for the states. Don't add
  new storage code.
- Keep `HistoryView`'s `?id=` behavior unchanged. `id` takes precedence if both
  are present.
- The table must stay usable on mobile: use horizontal scroll with a labelled,
  focusable region, as `DetailsTable` does. Each change cell needs text
  ("better" or "worse"), not color alone.
- No em dashes, en dashes or ellipsis characters in new copy or comments. The
  empty change cell is an empty string, not a dash.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":10691,"specSha256":"c839eb2f2d2371f2b1a90e35d25c66c29086398640fd7abcea69e02bc8744b7e","branch":"refs/heads/feature/performance-trends","head":"45e9e51922f18f208a56f0a7db042af536c57129","baseRef":"refs/heads/main","baseCommit":"45e9e51922f18f208a56f0a7db042af536c57129","sourceTree":"f75a1eceb93362badc695f04858c8cbb57a9d687","landing":"local-merge","absentOptional":[]} -->

## Try it now

1. Run `npm run dev` and analyze the same website on the same device twice from the
   home page (use **Re-run analysis** for the second run).
2. Open **History**. That site's rows show a **Trend (2)** button.
3. Click it. The page shows the site and device, a one-line summary per category,
   and a table of both runs, oldest first, with what got better or worse.
4. Click **Re-check now** to analyze again. After it finishes, go back to the trend;
   it has a third run.
