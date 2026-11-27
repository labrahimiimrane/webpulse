# Fix: Analysis progress bar fill

**Type:** Fix
**Status:** verified
**Branch:** fix/analysis-progress-bar-fill

## The problem

The "Analyzing your website" card on `/report`
(`components/report/AnalysisLoading.tsx`) shows an indeterminate bar: a fixed
one-third-width segment that slides across the track every 1.6 s
(`analysis-progress` keyframes in `app/globals.css`). Next to the counting
elapsed timer, it reads as a half-filled bar stuck in a random spot, not as
progress. The user reported it as "not showing good" and chose a time-based
fill instead (2026-11-27).

There's a second problem under `prefers-reduced-motion`: the global rule sets
`animation-duration: 0.01ms`, but the bar's animation still repeats forever,
so the segment flickers instead of staying still.

## The fix

Replace the sliding segment with a **time-based fill** in CSS only, with no
JavaScript and no new dependency:

- The fill starts at 0 width at the left edge of the existing track and grows
  quickly at first, then slows. It reaches about 90% at 60 s and **holds there**
  (`animation-fill-mode: forwards`, one iteration). It never shows 100% before
  the report arrives. The card unmounts when the result streams in, which is
  the real "done".
- The curve is roughly: 30% at about 5 s, 60% at about 20 s, 90% at 60 s. This
  matches "This usually takes under a minute." Use an ease-out curve or a few
  keyframe stops; exact values are an implementation detail within that shape.
- The width animates from mount, like `ElapsedTime`, so both restart together
  whenever the fallback remounts.
- Keep the track (`h-1`, `bg-track`, rounded), `bg-primary` for the fill, and
  `aria-hidden="true"` on the bar. Only the card's `role="status"` text is
  announced, as now.
- **Reduced motion:** don't animate the bar and don't jump it to 90%. Hide the
  bar under `prefers-reduced-motion` (`motion-reduce:hidden` on the track). The
  spinner, title and elapsed timer still show that work is in progress.
- Remove the unused `analysis-progress` keyframes and add the new keyframes in
  the same place in `app/globals.css`. Update the comment in
  `AnalysisLoading.tsx` ("indeterminate rather than fake steps") to say the bar
  is a time-based estimate that never claims completion.

Must not break:

- the Suspense fallback staying part of the static shell (no `searchParams`,
  no client-only hooks added to `AnalysisLoading`)
- the skeleton layout below the card, `ElapsedTime`, and the card's status
  semantics
- lint, the 452 tests, and the build

## Build steps

- [x] **1. Time-based fill bar**
  - Swap the sliding segment for the fill described above in
    `AnalysisLoading.tsx` and `app/globals.css`, with the reduced-motion
    handling and the updated comment.
  - **Done when:**
    - the bar starts empty at the left edge and fills left to right, quickly
      at first and slowly later
    - it holds at about 90% after 60 s and never reaches 100% while loading
    - under reduced motion the bar is not shown
    - the `analysis-progress` keyframes are gone
    - lint, `npm test` and `npm run build` pass

## Verify

- Automated: `npm run lint`, `npm test`, `npm run build`.
- Manual: with `npm run dev` running, open
  `http://localhost:3000/report?url=example.net&strategy=mobile` (any URL that
  isn't cached).
  - The card shows the bar growing from the left: about a third by 0:05,
    about two thirds by 0:20, then creeping toward 90%.
  - When the report arrives, the card is replaced by the report.
- Reduced motion: in Chrome DevTools → Rendering, emulate
  `prefers-reduced-motion: reduce`, then reload an uncached report. The card
  shows the spinner, title and timer, but no bar.
- After merge, check the same thing on https://webpulse-zeta.vercel.app.

## Verification record

- 2026-11-27: lint is clean, 452 of 452 tests pass, and a clean build passes.
- The compiled CSS contains `@keyframes analysis-fill` with scaleX steps
  0, .3 at 8%, .6 at 33% and .9 at 100%, plus
  `animation: 60s ease-out forwards`, `transform-origin: 0` and
  `motion-reduce:hidden` → `display: none`. No `analysis-progress` remains.
- The fill uses `transform: scaleX` on a full-width bar instead of `width`, so
  it is composited. No `scale-x-*` utility is applied: Tailwind v4 sets those
  through the separate `scale` property, which would combine with the
  keyframes and keep the bar at zero width.
- A first build reused a stale Turbopack cache that still held the old
  keyframes. A clean `.next` rebuild confirmed the output above.
- Visual check in a browser is pending. It needs `npm run dev`, or production
  after merge (see Verify).

## Files / areas

- Edited: `components/report/AnalysisLoading.tsx`, `app/globals.css`
- Unchanged: `components/report/ElapsedTime.tsx`


<!-- blueprint:completion {"schemaVersion":2,"specBytes":4786,"specSha256":"1cdb5544e73387ad4329d177ce5f1fc5471bd5d992bc815dbc50edfaf6ec3b68","branch":"refs/heads/fix/analysis-progress-bar-fill","head":"5e09976d5b3b89fa0bfbc791cd98efb0013ac611","baseRef":"refs/heads/main","baseCommit":"5e09976d5b3b89fa0bfbc791cd98efb0013ac611","sourceTree":"e701cfbe26afee3967a717d3f0f5e5c573373d79","landing":"local-merge","absentOptional":[]} -->

## Try it now

1. Run `npm run dev` and open
   http://localhost:3000/report?url=example.net&strategy=mobile (or any URL not
   analyzed in the last 10 minutes).
2. Watch the "Analyzing your website" card. The bar starts empty and grows from
   the left: about a third by 0:05, about two thirds by 0:20, then slowly
   toward 90%.
3. When the report arrives, it replaces the card.
4. Optional: in Chrome DevTools → Rendering, set reduced motion to "reduce" and
   reload an uncached report. The spinner, title and timer show, with no bar.
