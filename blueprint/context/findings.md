# Findings

> **Generated file.** The findings ledger: review findings raised by `/audit`
> against the work in progress, each with a durable ID, severity (P0-P3), and
> status. `/implement` marks repaired findings `fixed`, a later `/audit` pass
> moves them to `closed`, and `/complete` refuses to land while any P0 or P1
> finding is `open` or `fixed`, then archives resolved findings with the work
> and resets this file.

### F-05 [P3] open - Duplicate heading keys produce duplicate React keys in the details table

**File:** components/report/DetailsTable.tsx:22
**Found:** 2026-11-26 by /audit independent (scope: current; lens: quality)
**Why it matters:** `parseDetailsTable` keeps every heading with a string key, including repeated keys (probe: headings `[{key:"a"},{key:"a"}]` give two columns `a`). `DetailsTable` uses `column.key` as the React key for `<th>` (line 22) and `<td>` (line 38). Malformed or unusual PSI details therefore trigger React duplicate-key errors, and children can be dropped or mismatched on reconciliation. The row still renders on the server, so the impact is low.
**Suggested fix:** Use the column index as the key for `<th>`/`<td>` (the column order is fixed per render), or drop repeated keys in `parseDetailsTable` (`lib/report/audit-details.ts:87`). Add a test for repeated keys. No current requirement is lost.
**Resolution:**

### F-06 [P3] open - Priority-key precedence is not pinned by tests

**File:** lib/report/recommendations.test.ts:54
**Found:** 2026-11-26 by /audit independent (scope: current; lens: tests)
**Why it matters:** The tier, rating, savings and title tests each vary one key while the others are equal, as the spec asks. No test makes two keys disagree. So a regression that reorders the comparator in `lib/report/recommendations.ts:36-43` would still pass, for example rating before tier (an SEO "poor" audit ranked above a performance "needs improvement" one) or savings before rating. The current code is correct: a reviewer probe ranked perf-poor-with-savings, perf-poor-no-savings, perf-ni, then seo-poor. Only the regression guard is missing.
**Suggested fix:** Add one precedence test with conflicting keys, for example `seo` poor, performance needs-improvement with large savings, performance poor without savings, and performance poor with small savings. Assert the full order `[perf-poor-small, perf-poor-none, perf-ni-big, seo-poor]`. No current requirement is lost.
**Resolution:**

### F-07 [P3] open - `isSafeHttpsUrl` is now a test-only export

**File:** lib/report/markdown.ts:21
**Found:** 2026-11-26 by /audit independent (scope: current; lens: quality)
**Why it matters:** After the F-04 repair, `parseInlineMarkdown` calls `parseSafeHttpsUrl` directly. `isSafeHttpsUrl` is referenced only by `lib/report/markdown.test.ts`. That leaves two public entry points for the same rule, and only one of them is used in production.
**Suggested fix:** Delete `isSafeHttpsUrl` and point its table test at `parseSafeHttpsUrl(href) !== null`, or keep it and say it is kept on purpose. No current requirement is lost.
**Resolution:**
