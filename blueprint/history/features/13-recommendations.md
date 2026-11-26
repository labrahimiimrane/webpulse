# Feature: Recommendations

**From build-plan:** feature 13
**Build attempt:** 1
**Branch:** feature/recommendations
**Status:** verified

## Goal

Turn the failing audits (opportunities and failed) into a prioritized list of
recommendations on `/report`. Performance and accessibility issues rank
first. Each recommendation explains why it matters and how to fix it, and
links to the official documentation when Google provides a link.
- About 15 common audits get WebPulse-written "why / how" copy.
- Every other failing audit falls back to Google's own description (user
  decision).
- The top 5 are shown, with "Show all N recommendations" behind a toggle; the
  full list is grouped by category.

This feature also fixes F-04, so every rendered link is the canonical absolute
https URL.

## Design reference

- [prototypes/report.html](../../prototypes/report.html), section
  "Recommendations":
  - rank number tile
  - title
  - category badge
  - two columns, "Why it matters" and "How to fix"
  - a "Documentation ↗" link
- Skip the mockup's "High/Medium priority" wording and its category filter
  chips. Priority shows as the rank, and the "show all" list is grouped by
  category instead.
- Tokens: `poor`, `ni`, `muted`, `primary`, `accent`.

## In scope

- **F-04 fix** in `lib/report/markdown.ts`:
  - the link check returns the parsed `URL` (or `null`), and link nodes use
    `url.href`, the canonical absolute form
  - update the existing tests whose expected `href` changes (`https://a.dev` →
    `https://a.dev/`, `HTTPS://Ok.Dev/Path` → `https://ok.dev/Path`)
  - add tests for `https:evil.com`, `https:/evil.com` and `\u0000https://x.dev`
    asserting `href === new URL(href).href`
  - mark F-04 `fixed`
- **Curated copy** in `lib/report/recommendation-copy.ts`:
  - `RECOMMENDATION_COPY: Record<auditId, { title; whyItMatters; howToFix }>`
    for the audits listed under Data / contracts
  - plain text, with no numbers or thresholds, no promises of specific gains,
    and no URLs
- **Recommendation logic** in `lib/report/recommendations.ts`:
  `buildRecommendations(results: AuditResults): Recommendation[]`, following the
  rules under Data / contracts. It is pure and client-safe.
  - Docs links come only from Google's description: the first `link` node
    returned by `parseInlineMarkdown`. WebPulse never hard-codes a docs URL.
- **Recommendations section** (`components/report/Recommendations.tsx`,
  server component) on `/report`, after Audit results:
  - `h2` "Recommendations" and the line "What to fix first, ranked by impact.
    Performance and accessibility issues come first."
  - **top list:** the first 5 by priority, as cards. Each card shows:
    - a rank tile (colored by rating)
    - the title as text
    - the category badge and rating word
    - estimated savings when present
    - curated copy: "Why it matters" and "How to fix" blocks
    - fallback copy: an "About this issue" block rendering Google's
      description through feature 12's `InlineMarkdown`
    - "Documentation ↗" when `docsUrl` exists, with the same safe link
      attributes as `InlineMarkdown` (`target="_blank" rel="noopener
      noreferrer"`, sr-only "(opens in a new tab)")
  - **show all:** when there are more than 5, a native `<details>` titled "Show
    all N recommendations" holds every recommendation, grouped under `h3`
    category headings in `CATEGORY_ORDER`. Within each group the order is by
    priority, and each card keeps its global rank number.
  - **empty states:**
    - audits exist but none failed: "Nothing to fix. Every measured audit
      passed."
    - no audit data at all: "Recommendations appear when audit details are
      available."
- Unit tests for the F-04 fix, prioritization, the curated and fallback paths,
  docs-link extraction, top-5 slicing, grouping, and empty input.

## Out of scope

- Filter chips or category tabs for recommendations; audit results already
  have tabs.
- AI-generated or per-site copy, and curated copy beyond the listed IDs.
- Any new "overall priority score" number. Priority is a rank derived from the
  rules below.
- F-05 (duplicate table keys, P3). It stays open for a separate `/fix`.
- Remembering whether "show all" is expanded.

## Build loop

- `workflow.stepReview` is `feature`: implement all steps, then review once at
  the end.
- `workflow.checkpointCommits` is `disabled`: no per-step commits. `/complete`
  makes the single feature commit.
- **Sensitive work:** this feature changes the link sanitizer (F-04) and
  renders third-party descriptions and links on a new surface. So
  `qualityGates.regular.independentReview: when-sensitive` selects an
  independent review. After Verify, `/implement` shows the checkpoint
  candidate and asks for explicit commit approval before the review runs.

## Build steps

- [x] **1. F-04: canonical link hrefs, with tests**
  - Edit `lib/report/markdown.ts` and `lib/report/markdown.test.ts` as
    described under In scope.
  - In `blueprint/context/findings.md`, set F-04 to `fixed`, changing only the
    status and the Resolution line.
  - **Done when:** `npm test` passes; every emitted link `href` satisfies
    `href === new URL(href).href` and has protocol `https:`; lint passes.

- [x] **2. Curated copy and recommendation logic, with tests**
  - Add `lib/report/recommendation-copy.ts` and `lib/report/recommendations.ts`.
  - `lib/report/recommendations.test.ts` covers:
    - only opportunities and failed audits become recommendations; passed don't
    - priority order: tier, then rating, then savings, then title, each tested
      in isolation
    - `priority` is 1-based and contiguous
    - curated ID → `source "curated"` with curated title, why and how, plus
      `docsUrl` taken from the Google description's first https link
    - unknown ID → `source "lighthouse"` with Google's title and description,
      and `howToFix: null`
    - no description → fallback `whyItMatters: null`, `docsUrl: null`
    - a description whose only link is unsafe → `docsUrl: null`
    - `topRecommendations` returns at most 5, and all when there are fewer
    - `groupRecommendationsByCategory` returns every key in `CATEGORY_ORDER`,
      with each group in priority order
    - every `RECOMMENDATION_COPY` entry has non-empty `title`, `whyItMatters`
      and `howToFix`, with no `http` substring and no digits
    - empty results → `[]`
  - **Done when:** `npm test` passes with the new tests, and lint passes.

- [x] **3. Recommendations section on `/report`**
  - Add `components/report/Recommendations.tsx`, and render it after
    `AuditResults` in `app/report/page.tsx`. It receives
    `buildRecommendations(audits)` and whether any audits exist.
  - **Done when:**
    - lint, tests and build pass, and `/report` still builds as partial
      prerender (◐)
    - `grep -rn "dangerouslySetInnerHTML" app components lib` finds nothing
    - with the dev server and a live PSI call (ask first):
      - up to 5 ranked cards appear, with performance and accessibility first
      - a curated audit shows "Why it matters" and "How to fix"
      - another audit shows "About this issue" with Google's text
      - "Documentation ↗" opens the official page in a new tab
      - "Show all N recommendations" opens a list grouped by category

## Files / areas

- New:
  - `lib/report/recommendation-copy.ts`
  - `lib/report/recommendations.ts`, `lib/report/recommendations.test.ts`
  - `components/report/Recommendations.tsx`
- Edited:
  - `lib/report/markdown.ts`, `lib/report/markdown.test.ts` (F-04)
  - `app/report/page.tsx` (render the section; compute `extractAudits` once and
    share it with `AuditResults`)
  - `blueprint/context/findings.md` (F-04 → fixed)
- Reused:
  - `AuditResults` / `AuditResult` from `lib/report/audits.ts`
  - `parseInlineMarkdown` and `InlineMarkdown`
  - `CATEGORY_ORDER` and `CATEGORY_LABEL`
  - `RATING_LABEL`

## Data / contracts

```ts
type Recommendation = {
  auditId: string;
  category: CategoryKey;
  title: string;
  rating: Rating;               // from the audit
  savingsDisplay: string | null; // from the audit
  priority: number;             // 1-based rank across all recommendations
  source: "curated" | "lighthouse";
  whyItMatters: string | null;  // curated: plain text; lighthouse: Google's description (inline Markdown)
  howToFix: string | null;      // curated only; null for lighthouse
  docsUrl: string | null;       // first safe https link in Google's description, canonical href
};
function buildRecommendations(results: AuditResults): Recommendation[];
function topRecommendations(recs: Recommendation[], count = 5): Recommendation[];
function groupRecommendationsByCategory(recs: Recommendation[]): Record<CategoryKey, Recommendation[]>;
```

### Priority (sort key, then `priority = index + 1`)

1. **Category tier:** `performance` and `accessibility` = 0, `bestPractices`
   and `seo` = 1.
2. **Rating:** `poor` = 0, `needs-improvement` = 1.
3. **Savings:** `savingsMs` descending, null last.
4. **Title:** `localeCompare("en")`.

### Curated audit IDs (Lighthouse audit IDs; unknown IDs fall back)

| Category | Audit IDs |
|---|---|
| Performance | `render-blocking-resources`, `uses-responsive-images`, `offscreen-images`, `modern-image-formats`, `unused-javascript`, `unused-css-rules`, `uses-text-compression`, `server-response-time` |
| Accessibility | `image-alt`, `color-contrast`, `label`, `button-name`, `link-name` |
| SEO | `document-title`, `meta-description` |
| Best practices | `is-on-https` |

### Rendering rules

- Curated strings and audit titles render as text.
- Google descriptions render only through `InlineMarkdown`.
- `docsUrl` is always the canonical href of a parsed `https:` URL.

## Testing

- Vitest (`npm test`): the updated `markdown.test.ts` plus
  `recommendations.test.ts`. The existing 247 tests stay green, apart from the
  intentional `href` canonicalization updates.
- UI: lint plus build, the `dangerouslySetInnerHTML` grep, and dev-server checks
  with a live PSI call that needs approval. No browser harness is declared.
- An independent review runs after Verify (sanitizer change plus a new
  third-party rendering surface).

## Notes for the AI

- Curated copy must stay conservative and generally true for any site:
  - no numbers, thresholds or percentages
  - no "will improve your score by…"
  - no URLs (docs links come from Google's description only)
  - two or three short sentences per field at most
- Newer Lighthouse versions may use different audit IDs (for example
  "insight" audits). Don't guess new IDs. Unknown IDs use the Google fallback,
  which is always correct. Record any mismatch the live check shows in the
  handoff.
- Never hard-code a documentation URL. Extract it from the description through
  `parseInlineMarkdown`, so the safety rules live in one place.
- Compute `extractAudits(result.data)` once in the page and pass it to both
  `AuditResults` and `buildRecommendations`.
- Keep `recommendations.ts` and `recommendation-copy.ts` client-safe (no
  `server-only`).

<!-- blueprint:completion {"schemaVersion":2,"specBytes":11103,"specSha256":"2e95db82e3cdc848260fba6521d5e3c5f1a4038df367d15a48274fc20ed9a169","branch":"refs/heads/feature/recommendations","head":"cc477b44cd4c8212a6f4a98cc29c19d15a2fc7b8","baseRef":"refs/heads/main","baseCommit":"9f360b0be9a8e82494b23cb1ed25539055579b67","sourceTree":"9075bf2898228676f6c9886ce45b94651fd8ca39","landing":"local-merge","absentOptional":[]} -->

## Findings

### 13/F-04 [P3] closed - Link href is emitted raw, not as the canonical absolute URL

**File:** lib/report/markdown.ts:48
**Found:** 2026-11-26 by /audit independent (scope: current; lens: security, tests)
**Why it matters:** The `InlineNode` contract says `href` is always an absolute https: URL. `isSafeHttpsUrl` parses the href without a base, but the link node keeps the original string. So `[a](https:evil.com)` and `[a](https:/evil.com)` become links whose raw href is `https:evil.com`. A browser resolves that against the https page, and WHATWG treats same-scheme input with no slashes as relative, so it goes to `https://<webpulse-host>/evil.com` instead of the URL that was checked. This is not an XSS or scheme bypass: the result is still https and same-origin. It is a parser differential on the trust boundary, and no test covers it.
**Suggested fix:** Return the parsed URL (or `null`) from the check and emit `href: url.href`, the canonical absolute form, in the link node. Add tests for `https:evil.com`, `https:/evil.com` and `\u0000https://x.dev` that check the emitted href equals `new URL(href).href`. No current requirement is lost.
**Resolution:** fixed in feature 13: `lib/report/markdown.ts` now validates with `parseSafeHttpsUrl` and emits the parsed `url.href` (canonical absolute https URL) in link nodes; `lib/report/markdown.test.ts` "canonical hrefs (F-04)" covers `https:evil.com`, `https:/evil.com`, a leading `\u0000` and mixed case, asserting `href === new URL(href).href`. Awaiting `/audit` to close.
Closed 2026-11-26 by /audit independent (scope: current; lenses: quality, security, performance, tests) at cc477b4: re-examined `lib/report/markdown.ts:11-23,56-57`. Link nodes now carry `url.href` of the URL that passed the `https:` check. A probe of hostile hrefs (`https:evil.com`, `https:/evil.com`, `https:\\evil.com`, leading `\u0000`/`\u0001\u001f`, mixed case, trailing `\u0007`, `%65` host escapes, `javascript:`, `JaVaScRiPt:`, `data:`, `//evil.com`, `/relative`, `rel`, empty, `https:`, `https://`, `http:`, `ftp:`) emitted only links that satisfy `href === new URL(href).href` with protocol `https:`, or else plain text. Leading spaces or tabs still drop to literal text through the existing `\s` guard. The repair introduced no new defect. The production-unused `isSafeHttpsUrl` wrapper it left behind is tracked separately as F-07.

## Independent review

**Status:** passed
**Target commit:** cc477b44cd4c8212a6f4a98cc29c19d15a2fc7b8
**Base commit:** 9f360b0be9a8e82494b23cb1ed25539055579b67
**Base ref:** main
**Spec hash:** 2e95db82e3cdc848260fba6521d5e3c5f1a4038df367d15a48274fc20ed9a169
**Prepared by:** claude
**Builder model:** claude-opus-5-5
**Requested reviewer:** claude
**Requested model:** claude-opus-5-5
**Requested execution:** automatic
**Requested at:** 2026-11-26T21:40:20Z
**Workflow:** regular
**Check required:** no
**Reviewer adapter:** claude
**Reviewer model:** claude-opus-5-5
**Reviewer context:** fresh subagent
**Actual execution:** automatic
**Reviewed at:** 2026-11-26T23:35:27Z
**Scope:** current
**Lenses:** quality, security, performance, tests
**Verdict:** passed
**Check result:** not-required

### Handoff

Review the active spec and the complete `9f360b0be9a8e82494b23cb1ed25539055579b67..cc477b44cd4c8212a6f4a98cc29c19d15a2fc7b8` delta in a fresh
session or isolated subagent without the builder conversation. Run all Audit lenses from scratch.
Run Check when required above. Do not edit product code, accept findings, or
reuse the existing findings as the review scope.

### Commands

- `git rev-parse HEAD` / `git merge-base main HEAD` / `shasum -a 256 blueprint/context/current-feature.md` / `git status --porcelain --untracked-files=all`: pass (HEAD, base and spec hash match the request; only `blueprint/context/review.md` differs from the target)
- `npm test`: pass (13 files, 285 tests)
- `npm run lint`: pass
- `npm run build`: pass (`/report` still ◐ Partial Prerender)
- `grep -rn "dangerouslySetInnerHTML" app components lib`: pass (no matches)
- Reviewer probes (temporary scratchpad files, since deleted; no repo writes): hostile-href probe of `parseInlineMarkdown`, priority-precedence probe, and a `renderToStaticMarkup` probe of `Recommendations` (top 5, show all, both empty states): pass

### Evidence

- Reviewed the full delta: `lib/report/markdown.ts`, `markdown.test.ts`, `recommendation-copy.ts`, `recommendations.ts`, `recommendations.test.ts`, `components/report/Recommendations.tsx` and `app/report/page.tsx`. Followed the callers and contracts in `lib/report/audits.ts`, `InlineMarkdown.tsx`, `RatingIndicator.tsx` and `scores.ts`.
- Sanitizer (F-04): every emitted link had `href === new URL(href).href` and protocol `https:`. Probed `https:evil.com`, `https:/evil.com`, `https:\\evil.com`, leading C0 controls, mixed case, `%65` hosts, `javascript:`, `data:`, protocol-relative, relative, empty, `https:`, `http:` and `ftp:`. Every unsafe input became plain text.
- `docsUrl` comes only from the first `link` node of `parseInlineMarkdown(audit.description)` (`recommendations.ts:30-34`). No URL is hard-coded anywhere in the delta. In the rendered output, both `<a target="_blank">` paths carry `rel="noopener noreferrer"` and an sr-only "(opens in a new tab)". The delta has no raw HTML: `<script>` in a description rendered as escaped text.
- Curated lookup uses `Object.hasOwn`, so `__proto__`, `constructor`, `toString` and `hasOwnProperty` all fall back to `source: "lighthouse"` (probe-confirmed).
- Ordering matches the spec: tier, then rating, then `savingsMs` descending with null last, then `localeCompare("en")`. When both savings are null, `-Infinity - -Infinity` gives NaN, which `||` treats as a tie, so the title decides. `savingsMs` is always finite and > 0 or null (`audits.ts:47-51`), so the comparator is consistent. Audit IDs are deduplicated by `extractAudits`, so React keys are unique.
- Rendering: the h2 "Recommendations" is followed by an sr-only h3 "Top recommendations", with h4 cards in an `<ol>`. "Show all N" is a native `<details>` with h3 category groups in `CATEGORY_ORDER` and cards that keep their global rank. Both empty-state strings match the spec.
- Curated copy: one sentence per field, no digits, no URLs, no promised gains. No claim was inaccurate. The builder relaxed the copy test from "no `http`" to "no `://` or `www.`" so the HTTPS guidance can say "HTTPS". That deviation is acceptable: the spec rule is "no URLs", and the guidance needs the word. The relaxed test would not catch a bare domain such as `web.dev/x`.
- Performance: the work per report is bounded and linear in the number of failing audits. Top cards render a second time inside "Show all", as the spec intends.

### Findings

- F-04 [P3] closed: canonical hrefs verified at `lib/report/markdown.ts:56-57`.
- F-06 [P3] open: comparator key precedence is not pinned by tests (`lib/report/recommendations.test.ts:54`).
- F-07 [P3] open: `isSafeHttpsUrl` is now a test-only export (`lib/report/markdown.ts:21`).
- F-05 [P3] open: out of this delta's scope, unchanged.
- No P0 or P1 finding is open or fixed.

### Remaining risk

- No live PSI call was made (not approved). Real descriptions, docs links and savings were not observed end to end.
- No dev-server, browser or screen-reader check was run, and no browser harness is declared. The `<details>` toggle, focus rings, layout and screen-reader announcements were not verified in a browser; only static server markup was inspected.
- Unverified: the curated Lighthouse audit IDs may not match the PSI/Lighthouse version that is live now. Newer Lighthouse releases replace several performance audits (for example `render-blocking-resources`, `uses-responsive-images`, `modern-image-formats`, `server-response-time`) with "insight" audits. Unmatched IDs safely fall back to Google's copy, but the curated copy may rarely appear.
- No component-level test harness exists. `Recommendations.tsx` rendering is covered only by build, lint and this reviewer's one-off probe.
- The curated-copy URL test does not catch bare domains, which is accepted for the reason under Evidence.
- The dashboard run-state helper was not invoked, because the reviewer was limited to writing `findings.md` and `review.md`.

## Try it now

Run or do:

`npm run dev`, open http://localhost:3000/report?url=https%3A%2F%2Fexample.com%2F&strategy=mobile and wait for the analysis. Scroll to **Recommendations** at the bottom and click a "Documentation ↗" link. Then click **Show all N recommendations**, if it appears.

Expected:

Under a **Recommendations** heading are up to 5 numbered cards, with Performance and Accessibility issues first. Each card has a colored rank tile, a title, a category badge, a rating word and any estimated savings. Cards for common issues (for example render-blocking resources or missing alt text) show two short blocks, **Why it matters** and **How to fix**. Others show **About this issue** with Google's text. "Documentation ↗" opens the official Lighthouse page in a new tab. "Show all N recommendations" opens the full list grouped under Performance, Accessibility, Best Practices and SEO, and each card keeps its overall rank number. If nothing failed you'll see "Nothing to fix. Every measured audit passed."

This proves:

Failing audits are turned into a prioritized list of recommendations, with WebPulse guidance for common issues, Google's text for the rest, and safe links to the official documentation.
