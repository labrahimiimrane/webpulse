# Findings

> **Generated file.** The findings ledger: review findings raised by `/audit`
> against the work in progress, each with a durable ID, severity (P0-P3), and
> status. `/implement` marks repaired findings `fixed`, a later `/audit` pass
> moves them to `closed`, and `/complete` refuses to land while any P0 or P1
> finding is `open` or `fixed`, then archives resolved findings with the work
> and resets this file.

### F-03 [P3] open - Invalid report-link card bypasses getErrorCopy

**File:** app/report/page.tsx:27
**Found:** 2026-11-26 by /audit independent (scope: current; lens: quality)
**Why it matters:** The spec's Rendering rules say error copy comes only from `getErrorCopy`, and the Data / contracts table defines the `invalid_url` copy ("This website address isn't valid"). The page pre-validates the `url` param and renders its own hard-coded card ("This report link doesn't contain a valid website address") before calling `runPageSpeed`, so the table's `invalid_url` entry is never shown on `/report` and the two invalid-URL messages can drift. No security impact: no raw upstream text is rendered.
**Suggested fix:** In the `!parsed.ok` branch, render `getErrorCopy("invalid_url")` through the same `ErrorCard` (title, body, home link, no retry), deleting the inline strings. Nothing replaces it beyond the existing copy module; no current requirement is lost. This changes shipped wording, so confirm with the user or amend the spec table instead.
**Resolution:**
