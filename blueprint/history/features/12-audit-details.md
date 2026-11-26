# Feature: Audit Details

**From build-plan:** feature 12
**Build attempt:** 1
**Branch:** feature/audit-details
**Status:** verified

## Goal

Let users expand any audit row to see:
- its description, with Lighthouse's Markdown rendered safely (`[text](https://…)`
  links and `` `code` `` only)
- its metric information: score out of 100 with the rating word, display
  value, and estimated savings
- the relevant details table PSI returns for `table` and `opportunity` audits

Everything is rendered from third-party data as React elements. There is no
raw HTML.

## Design reference

- [prototypes/report.html](../../prototypes/report.html):
  - an expanded audit row with a chevron
  - an indented body: description with a "Learn how… ↗" link
  - a compact details table (URL / Resource size / Potential savings)
  - the small mono "audit id" line
- Tokens: `muted`, `border`, `faint`, `primary` for links, plus the existing
  rating colors.

## In scope

- **Safe inline Markdown** (user decision, "tiny safe parser"):
  - `lib/report/markdown.ts`: `parseInlineMarkdown(text): InlineNode[]`,
    following the grammar under Data / contracts
  - `components/report/InlineMarkdown.tsx` renders the nodes:
    - text nodes as text
    - `code` as `<code>`
    - links as `<a href target="_blank" rel="noopener noreferrer">`, with
      visually hidden "(opens in a new tab)" text and an `↗` marker
  - only absolute `https:` URLs become links; any other link becomes its text
  - no `dangerouslySetInnerHTML` anywhere
- **Details tables:** `lib/report/audit-details.ts`:
  `parseDetailsTable(details: unknown): DetailsTable | null`.
  - It handles PSI `details.type` `table` and `opportunity`, using a loose
    local Zod schema.
  - Every cell is normalized to display text with a kind, following the rules.
  - Other detail types (`list`, `criticalrequestchain`, `screenshot`,
    `filmstrip`, `debugdata`, `treemap-data`, …) return `null` and aren't shown.
- **Row limit:** at most the first **10** rows are rendered, followed by "and N
  more rows" when there are more. This is a UI decision recorded here; it's
  reversible.
- **Expandable rows:** in `components/report/AuditResults.tsx`, each `AuditRow`
  becomes a native `<details>`:
  - `<summary>` keeps today's row content (shape, sr status word, title,
    display value, savings) plus a chevron
  - the body shows:
    - the description through `InlineMarkdown` ("No description provided."
      when it's null)
    - a metric line: "Score 42 / 100 · Poor", or "Not scored"
    - the details table when present, as a semantic `<table>` with
      `<th scope="col">` inside an `overflow-x-auto` wrapper
    - "Audit ID: `<id>`" in faint mono
  - this applies in every group, including passed
- **Severity:** PSI supplies no severity or priority field beyond the score, so
  the rating word and score are the severity display. Record this in the
  handoff. Feature 13 handles prioritization.
- **Images:** thumbnail and URL cells render as text, never as `<img>` or
  links, so a report never loads third-party resources or leaks the visitor to
  the analyzed site.
- Unit tests for the Markdown parser, every cell kind, the table limit, and
  every malformed or unsupported path.

## Out of scope

- Full Markdown (emphasis, lists, headings, raw HTML), and adding a Markdown
  dependency. The user chose the tiny parser.
- Recommendations, "why it matters" copy and prioritized fixes (feature 13).
- Rendering non-table detail types (request chains, filmstrips, screenshots).
- Clickable links to the analyzed site's own resource URLs.
- Expanding all rows at once, or remembering which rows are open.

## Build loop

- `workflow.stepReview` is `feature`: implement all steps, then review once at
  the end.
- `workflow.checkpointCommits` is `disabled`: no per-step commits. `/complete`
  makes the single feature commit.
- **Sensitive work:** this feature turns third-party text into links and HTML
  elements, which is a rendering trust boundary (XSS, `javascript:` and
  `data:` URLs, reverse tabnabbing). So
  `qualityGates.regular.independentReview: when-sensitive` selects an
  independent review. After Verify, `/implement` shows the checkpoint
  candidate and asks for explicit commit approval before the review runs.

## Build steps

- [x] **1. Safe inline Markdown parser, with tests**
  - `lib/report/markdown.ts` per the grammar.
  - `lib/report/markdown.test.ts` covers:
    - plain text
    - one link, several links, text between and around links
    - `` `code` `` and code next to a link
    - a link whose text contains backticks (kept as plain text)
    - each rejected URL becomes text only: `http://`, `javascript:alert(1)`,
      `JAVASCRIPT:`, `data:text/html,…`, `//evil.com` (protocol-relative), a
      relative path, an empty href, `https://` with spaces
    - unclosed `[`, `](`, and backtick → literal text
    - nested brackets
    - HTML-looking input `<img src=x onerror=alert(1)>` stays a text node
    - an empty string → `[]`
  - **Done when:** `npm test` passes with the new tests, and lint passes.

- [x] **2. Details table normalization, with tests**
  - `lib/report/audit-details.ts` per the contract.
  - `lib/report/audit-details.test.ts` covers:
    - an `opportunity` table (`url` / `bytes` / `ms` columns, PSI's
      `headings[].valueType` and `label`)
    - a `table` (`text` / `numeric` / `code` / `node` / `source-location` /
      `link` / `thumbnail`, PSI's `itemType`/`valueType` and `text`/`label`)
    - a heading with `key: null` is skipped
    - a missing or unknown cell value → `—`
    - 23 items → 10 rows plus `hiddenRowCount: 13`
    - `type: "list"` / `"debugdata"` / missing type → `null`
    - malformed headings or items → `null`, without throwing
    - zero headings or zero items → `null`
  - **Done when:** `npm test` passes, and lint passes.

- [x] **3. Expandable audit rows on `/report`**
  - Add `components/report/InlineMarkdown.tsx` and
    `components/report/DetailsTable.tsx` (server components).
  - Turn `AuditRow` into `<details>`/`<summary>` with the body described under
    In scope.
  - **Done when:**
    - lint, tests and build pass, and `/report` still builds as partial
      prerender (◐)
    - `grep -rn "dangerouslySetInnerHTML" app components lib` finds nothing
    - with the dev server and a live PSI call (ask first):
      - clicking or pressing Enter/Space on a row expands it
      - the description shows a working "Learn more ↗" link that opens
        developer.chrome.com in a new tab
      - an opportunity shows a details table, with at most 10 rows plus "and N
        more rows"
      - no images from the analyzed site load (network tab)

## Files / areas

- New:
  - `lib/report/markdown.ts`, `lib/report/markdown.test.ts`
  - `lib/report/audit-details.ts`, `lib/report/audit-details.test.ts`
  - `components/report/InlineMarkdown.tsx`, `components/report/DetailsTable.tsx`
- Edited: `components/report/AuditResults.tsx` (`AuditRow` → `<details>`)
- Reused:
  - `AuditResult` (`description`, `details`, `score`, `rating`) from
    `lib/report/audits.ts`
  - `RATING_LABEL`
  - `formatMetricValue` (the `ms` formatter)

## Data / contracts

### `InlineNode`

```ts
type InlineNode =
  | { type: "text"; value: string }
  | { type: "code"; value: string }
  | { type: "link"; text: string; href: string }; // href is always an absolute https: URL
```

### Grammar (single left-to-right pass)

- **Code:** `` `…` `` with a closing backtick on the same string gives `code`.
  An unclosed backtick stays text.
- **Link:** `[label](href)`, where the label has no `]` and the href has no
  whitespace or `)`.
  - It becomes a `link` only when `new URL(href)` succeeds and its `protocol`
    is `https:`.
  - Otherwise the node is `text` with `label`, and the URL is dropped.
  - The label is always plain text; no nested code inside links.
- **Everything else:** literal text. Adjacent text nodes are merged.

### `DetailsTable`

```ts
type CellKind = "text" | "url" | "code" | "number";
type DetailsCell = { kind: CellKind; display: string };
type DetailsTable = {
  columns: { key: string; label: string }[];
  rows: DetailsCell[][]; // at most 10
  hiddenRowCount: number;
};
```

**Columns** come from `headings[]`. Each column uses `key` (skipped when it is
`null`), the label `label ?? text ?? key`, and the type
`valueType ?? itemType`.

**Cell normalization** by column type:

| Column type | Input | Kind | Display |
|---|---|---|---|
| `url`, `thumbnail` | string URL | `url` | the string as text, never a link or image |
| `bytes` | number of bytes | `number` | KiB with 1 decimal: `12345` → `12.1 KiB` |
| `ms`, `timespanMs` | number | `number` | `formatMetricValue(v, "ms")`: `1234.6` → `1,235 ms` |
| `numeric` | number | `number` | `en-US` number, at most 2 decimals |
| `code` | string | `code` | the string |
| `node` | object with `nodeLabel` / `snippet` / `selector` | `code` | `nodeLabel ?? snippet ?? selector` |
| `source-location` | object with `url`, `line` | `url` | `"<url>:<line+1>"` (PSI lines are 0-based) |
| `link` | object with `text`, `url` | `text` | `text`; the url is not linked |
| `text` or anything else | string or number | `text` | `String(value)` |
| any type | missing, null, or wrong shape | `text` | `—` |

## Testing

- Vitest (`npm test`): `markdown.test.ts` and `audit-details.test.ts` as in
  steps 1 and 2. The existing 189 tests stay green.
- UI: lint plus build, the `dangerouslySetInnerHTML` grep, and dev-server checks
  with a live PSI call that needs approval. No browser harness is declared.
- An independent review runs after Verify (sensitive rendering boundary).

## Notes for the AI

- The URL check must use the WHATWG `URL` parser with `protocol === "https:"`,
  never a prefix string match. That covers mixed case, leading whitespace and
  protocol-relative input.
- Always set `rel="noopener noreferrer"` with `target="_blank"`.
- PSI strings stay React text everywhere: titles, descriptions, cells, the
  audit ID.
- `<summary>` must not contain block-level interactive content. The chevron is
  decorative (`aria-hidden`), and the existing sr-only status word stays.
- Keep `lib/report/markdown.ts` and `lib/report/audit-details.ts` client-safe
  (no `server-only`). Use local Zod schemas, and don't touch
  `psiResponseSchema`.
- The 10-row limit and the hidden thumbnails are this spec's decisions. Don't
  quietly change them.

<!-- blueprint:completion {"schemaVersion":2,"specBytes":10504,"specSha256":"a3df44dba228c0b5f1a2ed651f1948937ee5f1f1f935abb3660ae914fbe8e9e7","branch":"refs/heads/feature/audit-details","head":"5518e588bea303734c2b5ce4815778db30f5499d","baseRef":"refs/heads/main","baseCommit":"65f5ddc3b82e1ffbc1c51be6e0b9400247b1690d","sourceTree":"84801bbe07f9f9c218dab078867d3c9d165a5a77","landing":"local-merge","absentOptional":[]} -->

## Findings

### 12/F-03 [P3] closed - Invalid report-link card bypasses getErrorCopy

**File:** app/report/page.tsx:27
**Found:** 2026-11-26 by /audit independent (scope: current; lens: quality)
**Why it matters:** The spec's Rendering rules say error copy comes only from `getErrorCopy`, and the Data / contracts table defines the `invalid_url` copy ("This website address isn't valid"). The page pre-validates the `url` param and renders its own hard-coded card ("This report link doesn't contain a valid website address") before calling `runPageSpeed`, so the table's `invalid_url` entry is never shown on `/report` and the two invalid-URL messages can drift. No security impact: no raw upstream text is rendered.
**Suggested fix:** In the `!parsed.ok` branch, render `getErrorCopy("invalid_url")` through the same `ErrorCard` (title, body, home link, no retry), deleting the inline strings. Nothing replaces it beyond the existing copy module; no current requirement is lost. This changes shipped wording, so confirm with the user or amend the spec table instead.
**Resolution:** fixed in feature 9 (user chose to keep the page wording): `ERROR_COPY.invalid_url` in `lib/pagespeed/error-copy.ts` now holds "This report link doesn't contain a valid website address" / "Go back to the homepage and enter the website you want to analyze.", and `app/report/page.tsx` renders the invalid-link branch via `getErrorCopy("invalid_url")`; covered by `lib/pagespeed/error-copy.test.ts`. Awaiting `/audit` to close.
Closed 2026-11-26 by independent /audit (feature 12, scope: current, all lenses): re-examined `app/report/page.tsx:31-39` and `lib/pagespeed/error-copy.ts:8-12`. The invalid-link branch renders `getErrorCopy("invalid_url")` through `ErrorCard` with no inline strings, the copy is covered by `error-copy.test.ts:30`, and neither file changed in `65f5ddc..5518e58`. The original defect is gone and the repair added no new defect.

## Independent review

**Status:** passed
**Target commit:** 5518e588bea303734c2b5ce4815778db30f5499d
**Base commit:** 65f5ddc3b82e1ffbc1c51be6e0b9400247b1690d
**Base ref:** main
**Spec hash:** a3df44dba228c0b5f1a2ed651f1948937ee5f1f1f935abb3660ae914fbe8e9e7
**Prepared by:** claude
**Builder model:** claude-opus-5-5
**Requested reviewer:** claude
**Requested model:** claude-opus-5-5
**Requested execution:** automatic
**Requested at:** 2026-11-26T21:29:35Z
**Workflow:** regular
**Check required:** no
**Reviewer adapter:** claude
**Reviewer model:** claude-opus-5-5
**Reviewer context:** fresh subagent
**Actual execution:** automatic
**Reviewed at:** 2026-11-26T21:31:44Z
**Scope:** current
**Lenses:** quality, security, performance, tests
**Verdict:** passed
**Check result:** not-required

### Commands

- `git rev-parse HEAD` / `git merge-base main HEAD` / `shasum -a 256 blueprint/context/current-feature.md` / `git status --porcelain`: pass (target, base and spec hash match; only `blueprint/context/review.md` was modified)
- `npm test`: pass (12 files, 247 tests)
- `npm run lint`: pass (no output)
- `npm run build`: pass (`/report` is still ◐ Partial Prerender)
- `grep -rn "dangerouslySetInnerHTML" app components lib`: pass (no matches, exit 1)
- Scratchpad hostile-input probe of `parseInlineMarkdown` / `parseDetailsTable` via `node_modules/.bin/jiti` (outside the repo, no repo writes): pass, with the F-04 and F-05 observations

### Evidence

- Reviewed the full `65f5ddc..5518e58` delta: `lib/report/markdown.ts`, `lib/report/audit-details.ts`, `components/report/InlineMarkdown.tsx`, `components/report/DetailsTable.tsx`, `components/report/AuditResults.tsx`, both new test files, and the spec. Also read the reused `RATING_LABEL`, `formatMetricValue` and `AuditResult`.
- Link safety: links come only from the `link` node, and only after `new URL(href).protocol === "https:"` (WHATWG parser, no prefix match). `javascript:`, `JaVaScRiPt:`, a leading C0 control plus `javascript:`, `data:`, `vbscript:`, `//host`, relative and empty hrefs all become plain text. Hrefs containing whitespace never form links. The one gap is canonicalization (F-04): the result is still https and same-origin.
- `InlineMarkdown.tsx:20-30`: the only `<a>` always has `target="_blank"` with `rel="noopener noreferrer"`, an aria-hidden `↗` and a sr-only "(opens in a new tab)". All other nodes are React text in `<span>`/`<code>`. No raw HTML anywhere (grep clean).
- `DetailsTable.tsx`: every cell renders as React text or `<code>` text. There is no `<img>` and no `<a>`, and url/thumbnail/source-location/link values never become links or images. The table uses `<th scope="col">` inside an `overflow-x-auto` wrapper.
- `AuditResults.tsx:39-70`: the `<summary>` holds only non-interactive spans: the shape, the sr-only status word (kept), the title, the display value, the savings, and an `aria-hidden` chevron. The description link sits in the body `<p>`, outside the summary.
- Cell normalization matches the spec table: KiB to 1 decimal, `formatMetricValue(v,"ms")`, en-US with at most 2 decimals, node fallback order, source-location `line+1`, link text without its URL, and `—` for missing or wrong-shape values. Minor deviations: blank strings count as missing; a source-location with no line shows the bare URL.
- Robustness probe: malformed details (non-array headings/items, non-object items, `__proto__` keys, Infinity, booleans, non-string labels) return `null` or `—` without throwing. A 200k-item table is capped to 10 rows plus a hidden count in about 32 ms. 100k unmatched `[` take about 81 ms, so worst-case indexOf scanning is bounded in practice.
- Tests cover every spec-listed contract and hostile case: the rejected schemes, unclosed tokens, nested brackets, HTML-looking text, empty input, each cell kind, null keys, the 23 → 10 + 13 row limit, and unsupported or malformed types. No skipped or focused tests were found in the new files.
- F-03 was re-examined in `app/report/page.tsx:31-39` and `lib/pagespeed/error-copy.ts:8-12` (unchanged in this delta) and moved to `closed`.

### Findings

- F-04 [P3] open: link `href` is emitted raw instead of the canonical `URL.href`. `https:evil.com` resolves relative to the page (`lib/report/markdown.ts:48`).
- F-05 [P3] open: duplicate heading keys produce duplicate React keys (`components/report/DetailsTable.tsx:22`, `:38`).
- F-03 [P3] fixed → closed (earlier feature; re-examined, fix confirmed).

### Remaining risk

- Live PSI call: unavailable (not run; no network access to PageSpeed Insights). Real descriptions and details shapes were not exercised end to end.
- Dev server and browser checks: unavailable (no dev server started; no browser harness declared). Expanding rows with click/Enter/Space, the "Learn more ↗" link opening developer.chrome.com in a new tab, and the rendered 10-row table with "and N more rows" are unverified at runtime.
- Screen-reader check of the `<details>/<summary>` rows and the sr-only status word: unavailable.
- Network-tab check that no images from the analyzed site load: unavailable. Code inspection shows no `<img>` or link is rendered from details data.
- No component-render unit test asserts the `target`/`rel` pairing or the absence of `<img>` and `<a>` in `DetailsTable`; this rests on code inspection.
- `numericColumns` alignment in `DetailsTable` comes from the first row's cell kinds, so a leading `—` cell can misalign a numeric header (cosmetic, not filed).

## Try it now

Run or do:

`npm run dev`, open http://localhost:3000/report?url=https%3A%2F%2Fexample.com%2F&strategy=mobile and wait for the analysis. In **Audit results**, press Tab until an audit row is focused and press Enter, then click its "Learn more ↗" link.

Expected:

The row opens below its title with a short description in which code snippets look like `` `[alt]` `` and a **Learn more ↗** link sits in indigo. Under it is a line like "Score 42 / 100 · Poor", and for many opportunities a small table such as URL / Resource Size / Potential Savings with at most 10 rows and an "and N more rows" note. The row ends with a faint "Audit ID: uses-responsive-images". Clicking the link opens the Lighthouse docs on developer.chrome.com in a new tab, and the report stays open in the original tab.

This proves:

Audit rows expand to show Google's description, with only safe https links made clickable, plus the score and a text-only details table.
