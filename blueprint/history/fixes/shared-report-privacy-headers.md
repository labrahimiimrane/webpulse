# Fix: Shared report privacy headers

**Type:** Fix
**Status:** verified
**Branch:** fix/shared-report-privacy-headers
**Fixes:** F-29

## The problem

`/shared/<token>` (feature 25) depends on two `<meta>` tags:

- `robots: noindex, nofollow` keeps shared and unavailable links out of search
  engines.
- `referrer: no-referrer` keeps the share token from leaking to the
  documentation sites the report links to.

With Cache Components, a dynamic-param route's metadata only arrives in the
part of the page streamed at request time. The production build's prerendered
shell for `/shared/[token]` has no title, robots or referrer tag. The tags were
only verified in the dev browser.

Unavailable links return HTTP 200 (a recorded 25 deviation), so the noindex
tag is the only page-level signal. Two mitigations already exist: `robots.txt`
disallows `/shared`, and browsers trim cross-origin Referer headers by default.

Found by the feature 25 independent review as F-29 (P2, unverified).

## The fix

Make both guarantees independent of streaming by sending them as HTTP response
headers for every `/shared/*` response. Use the `headers()` option in
`next.config.ts`:

- `X-Robots-Tag: noindex, nofollow`
- `Referrer-Policy: no-referrer`

Keep the existing page `metadata` too, as a second layer.

Must not break:

- other routes' headers or rendering (the rule matches `/shared/:path*` only)
- the shared page itself
- `/` and `/history` staying static
- lint, tests and build

No new dependency or abstraction: a single `headers()` entry in the existing
config file.

## Build steps

- [x] **1. Headers for `/shared/*`**
  - Add the `headers()` entry to `next.config.ts`.
  - **Done when:**
    - `npm run build` passes with an unchanged route table
    - under `npm run start` (the production server, started and stopped for
      this check only), `curl -I` on a made-up `/shared/<43 characters>`
      returns both headers
    - `/` and `/history` don't return `X-Robots-Tag`
    - lint and `npm test` pass

## Verify

- `npm run lint`, `npm test`, `npm run build`.
- Production server check:

  ```bash
  curl -sI http://localhost:3001/shared/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA | grep -iE "x-robots-tag|referrer-policy"
  ```

  This shows both headers. The same command on `/` shows neither.
- Independent review: this touches the protection on a public route, so the
  `when-sensitive` gate applies. `/implement` will ask you to approve a
  checkpoint commit first.


<!-- blueprint:completion {"schemaVersion":2,"specBytes":2485,"specSha256":"b3f68008173c7e4591374c05701cae0052155b529bae6e8bb994b22a125c64ba","branch":"refs/heads/fix/shared-report-privacy-headers","head":"640fa6389eef6964afc37ee1db7a9393ef168a5f","baseRef":"refs/heads/main","baseCommit":"f354e109301044f68ae8596bc06342af379946a9","sourceTree":"de6216d281823d51081d59b81ca20e7928930bf5","landing":"local-merge","absentOptional":[]} -->

## Findings

### shared-report-privacy-headers/F-29 [P2] closed - Production `/shared/<token>` shell carries no noindex or no-referrer tags; they arrive only in the streamed resume

**File:** app/shared/[token]/page.tsx:18
**Found:** 2026-11-30 by /audit independent (scope: current; lenses: security, quality)
**Why it matters:** `npm run build` prerenders a static shell for `/shared/[token]` (`.next/server/app/shared/[token].html`, `.meta` status 200) that contains no `<title>`, no `<meta name="robots">` and no `<meta name="referrer">`, because Cache Components defers metadata for a dynamic-param route to the request-time resume (the same happens for `/projects/[id]`, while static `/history` and `/account` shells carry their noindex tags). The spec's noindex and no-referrer guarantees were verified only in the dev browser, and the Implementation notes already accept HTTP 200 for unavailable links, so noindex is the only signal keeping unavailable or valid shared pages out of search indexes. Whether the production response places these tags in `<head>` (or at all for bots) was not observed. Mitigations already present: `robots.txt` disallows `/shared`, and the browser default `strict-origin-when-cross-origin` policy strips the token path from cross-origin Referer headers.
**Suggested fix:** Verify a real `/shared/<token>` response under `next start`, or make both guarantees independent of streaming by returning `X-Robots-Tag: noindex, nofollow` and `Referrer-Policy: no-referrer` for `/shared/:path*` from `headers()` in `next.config.ts`. Keep the metadata export. No current requirement is lost.
**Resolution:** Fixed 2026-11-30 by fix "Shared report privacy headers": `next.config.ts` `headers()` sends `X-Robots-Tag: noindex, nofollow` and `Referrer-Policy: no-referrer` for `/shared/:path*`; the page metadata stays as a second layer. Verified under `next start`: both headers on `/shared/<43-char token>` and `/shared/not-a-token`, neither on `/` or `/history`. Awaiting `/audit` re-review. Closed 2026-11-30 by /audit independent (scope: current; lenses: quality, security, performance, tests) at 640fa63: re-examined `next.config.ts:21-31`. `npm run build` emits the rule in `.next/routes-manifest.json` `headers` with regex `^/shared(?:/((?:[^/]+?)(?:/(?:[^/]+?))*))?(?:/)?$`, which matches `/shared/<43-char token>`, `/shared` and nested paths and does not match `/`, `/history`, `/report`, `/sharedx`, `/shared-x`, `/api/health` or `/projects/1`. Config headers are applied at routing, before the partial-prerender shell or resume is served, so they do not depend on streamed metadata. The page metadata stays as a second layer, `proxy.ts` and `vercel.json` set no conflicting headers, and share links are copied to the clipboard rather than soft-navigated in-app, so the document-level policy applies. No new defect found; the live `next start` response was not re-observed by this reviewer.

## Independent review

**Status:** passed
**Target commit:** 640fa6389eef6964afc37ee1db7a9393ef168a5f
**Base commit:** f354e109301044f68ae8596bc06342af379946a9
**Base ref:** main
**Spec hash:** b3f68008173c7e4591374c05701cae0052155b529bae6e8bb994b22a125c64ba
**Prepared by:** claude
**Builder model:** claude-opus-5-5
**Requested reviewer:** claude
**Requested model:** claude-opus-5-5
**Requested execution:** automatic
**Requested at:** 2026-11-30T17:24:31Z
**Workflow:** regular
**Check required:** no
**Reviewer adapter:** claude
**Reviewer model:** claude-opus-5-5
**Reviewer context:** fresh subagent
**Actual execution:** automatic
**Reviewed at:** 2026-11-30T17:25:50Z
**Scope:** current
**Lenses:** quality, security, performance, tests
**Verdict:** passed
**Check result:** not-required

### Handoff

Review the active spec and the complete `f354e109301044f68ae8596bc06342af379946a9..640fa6389eef6964afc37ee1db7a9393ef168a5f` delta in a fresh
session or isolated subagent without the builder conversation. Run all Audit lenses from scratch.
Run Check when required above. Do not edit product code, accept findings, or
reuse the existing findings as the review scope.

### Commands

- `git rev-parse HEAD`, `git merge-base main HEAD`, `shasum -a 256 blueprint/context/current-feature.md`, `git status --porcelain --untracked-files=all`: pass (freshness matched; only review.md and findings.md differ)
- `npm run lint`: pass
- `npm test`: pass (38 files, 650 tests)
- `npm run build`: pass (route table: `/` and `/history` static, `/shared/[token]` partial prerender)

### Evidence

- Delta is `next.config.ts` (one `headers()` entry) plus the fix spec; no other product file changed.
- `.next/routes-manifest.json` `headers` holds exactly one rule, source `/shared/:path*`, with `X-Robots-Tag: noindex, nofollow` and `Referrer-Policy: no-referrer`.
- The compiled regex matches `/shared/<43-char token>`, `/shared`, `/shared/` and nested paths; it does not match `/`, `/history`, `/report`, `/sharedx`, `/shared-x`, `/api/health` or `/projects/1`.
- `.next/server/app/shared/[token].meta` confirms the route is served as a partial-prerender shell plus resume; config headers are applied at routing, independent of streamed metadata.
- `proxy.ts` and `vercel.json` set no conflicting headers; share links reach `/shared/` by copied URL (`lib/workspace/share-view.ts:17`, `components/history/CopyLinkField.tsx`), not in-app soft navigation.
- Page `metadata` in `app/shared/[token]/page.tsx:18` remains as the second layer, as the spec requires.

### Findings

- F-29 [P2] moved from fixed to closed (re-reviewed against `next.config.ts:21-31`)
- No new findings

### Remaining risk

- A live HTTP response was not observed by this reviewer: starting `next start` was out of bounds, so the `curl -I` evidence for both headers on `/shared/<token>` and their absence on `/` and `/history` rests on the builder's recorded verification plus the routes-manifest inspection above.
- Header delivery on the Vercel deployment was not observed; it relies on Vercel honoring `next.config.ts` `headers()` from the routes manifest.
- No automated test covers the header rule; regression protection is the declarative config and the build manifest.

## Try it now

1. Run `npm run build && npx next start -p 3001`.
2. In another terminal: `curl -sI http://localhost:3001/shared/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA | grep -iE "x-robots-tag|referrer-policy"` shows both headers.
3. The same command on `http://localhost:3001/` shows neither. Stop the server afterwards.
