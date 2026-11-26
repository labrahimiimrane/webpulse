# Findings

> **Generated file.** The findings ledger: review findings raised by `/audit`
> against the work in progress, each with a durable ID, severity (P0-P3), and
> status. `/implement` marks repaired findings `fixed`, a later `/audit` pass
> moves them to `closed`, and `/complete` refuses to land while any P0 or P1
> finding is `open` or `fixed`, then archives resolved findings with the work
> and resets this file.

### F-04 [P3] open - Link href is emitted raw, not as the canonical absolute URL

**File:** lib/report/markdown.ts:48
**Found:** 2026-11-26 by /audit independent (scope: current; lens: security, tests)
**Why it matters:** The `InlineNode` contract says `href` is always an absolute https: URL. `isSafeHttpsUrl` parses the href without a base, but the link node keeps the original string. So `[a](https:evil.com)` and `[a](https:/evil.com)` become links whose raw href is `https:evil.com`. A browser resolves that against the https page, and WHATWG treats same-scheme input with no slashes as relative, so it goes to `https://<webpulse-host>/evil.com` instead of the URL that was checked. This is not an XSS or scheme bypass: the result is still https and same-origin. It is a parser differential on the trust boundary, and no test covers it.
**Suggested fix:** Return the parsed URL (or `null`) from the check and emit `href: url.href`, the canonical absolute form, in the link node. Add tests for `https:evil.com`, `https:/evil.com` and `\u0000https://x.dev` that check the emitted href equals `new URL(href).href`. No current requirement is lost.
**Resolution:**

### F-05 [P3] open - Duplicate heading keys produce duplicate React keys in the details table

**File:** components/report/DetailsTable.tsx:22
**Found:** 2026-11-26 by /audit independent (scope: current; lens: quality)
**Why it matters:** `parseDetailsTable` keeps every heading with a string key, including repeated keys (probe: headings `[{key:"a"},{key:"a"}]` give two columns `a`). `DetailsTable` uses `column.key` as the React key for `<th>` (line 22) and `<td>` (line 38). Malformed or unusual PSI details therefore trigger React duplicate-key errors, and children can be dropped or mismatched on reconciliation. The row still renders on the server, so the impact is low.
**Suggested fix:** Use the column index as the key for `<th>`/`<td>` (the column order is fixed per render), or drop repeated keys in `parseDetailsTable` (`lib/report/audit-details.ts:87`). Add a test for repeated keys. No current requirement is lost.
**Resolution:**
