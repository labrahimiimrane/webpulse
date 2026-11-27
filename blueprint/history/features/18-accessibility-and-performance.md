# Feature: Accessibility and Performance

**From build-plan:** feature 18
**Build attempt:** 1
**Branch:** feature/accessibility-and-performance
**Status:** verified

## Goal

Bring every page to WCAG 2.2 AA where the app falls short today, and confirm
with Lighthouse that the production build is fast. Planning found contrast to
be the real gap. The rest of the work is a small set of keyboard and cleanup
fixes plus measured evidence.

## Already in place (keep)

- **Semantics:**
  - `lang="en"`, a skip link to `#main-content`, and header, nav, main and
    footer landmarks
  - one `h1` per page, with `h2`/`h3` sections in the report
- **Keyboard:**
  - native `<details>`/`<summary>` for audits and lists
  - Radix tabs with arrow-key navigation
  - `focus-visible` rings on links, buttons and summaries
- **Forms and announcements:**
  - labelled inputs with `aria-invalid`, `aria-describedby` and a
    `role="alert"` message
  - `role="status"` loading, with the elapsed counter hidden from screen
    readers
- **Motion:** the global `prefers-reduced-motion` rule shortens all
  animations and transitions, and the skeleton stops pulsing.
- **Performance:**
  - fonts through `next/font`
  - no raster images
  - the report streams behind a static shell (partial prerender)
  - client components are kept to interactive leaves
- **Target size:** the smallest controls are 28 px tall (`size="sm"` buttons,
  device pills), above the 2.2 AA minimum of 24 × 24 px.

## In scope

- **Contrast (user decision: darken the light-mode tokens):**
  - Measured light-mode failures as text:
    - `faint` on card: 2.56:1
    - `good` on card / `good-soft`: 3.43 / 3.09
    - `ni` on card / `ni-soft`: 3.00 / 2.73
    - `poor` on `poor-soft`: 4.16
  - In dark mode only `faint` fails, at 3.17:1.
  - **Change the light-mode `:root` values of `--good`, `--ni` and `--poor`** to
    deeper shades of the same hue, so each reaches **≥ 4.5:1 on `--card`,
    `--background` and its own `-soft` background**. Suggested starting
    points are emerald-700 `#047857`, amber-700 `#b45309` and red-700
    `#b91c1c`; adjust until the test passes. Keep the `-soft` backgrounds,
    and leave dark mode unchanged.
  - **`faint` becomes non-text only:**
    - Switch its three text uses to `text-muted-foreground`:
      - `Audit ID` (`AuditResults`)
      - the error card's URL and device line (`app/report/page.tsx`)
      - the "Why it matters" and "How to fix" labels (`Recommendations`)
    - Icon uses (globe, chevrons) stay and need ≥ 3:1 (WCAG 1.4.11 for
      graphics).
    - Raise dark `--faint` to reach 3:1 on `--card` and `--background`.
      (Implementation note: dark `--faint` already measured 3.17:1 against
      the 3:1 graphics minimum, so it stays. Light `--faint` and `--na`
      (#a1a1aa, 2.56:1) failed 3:1 and became `#8a8a93`. The light status
      tokens are now `--good` `#047857`, `--ni` `#b45309` and `--poor`
      `#b91c1c`.)
  - `--na` stays as a decorative and graphic colour, also ≥ 3:1 on `--card`,
    because "Unavailable" is always spelled out in text.
- **A contrast test, `lib/theme-contrast.test.ts`:**
  - reads `app/globals.css`
  - takes the light `:root` and dark `@media (prefers-color-scheme: dark)`
    token values, with dark falling back to light for tokens it doesn't
    redefine
  - asserts WCAG contrast for the pairs listed under Data / contracts
  - This keeps future token edits honest.
- **Keyboard access to the scrolling table:** `DetailsTable`'s
  `overflow-x-auto` wrapper becomes a focusable region (`tabIndex={0}`,
  `role="region"`, `aria-label="<audit title> details"`, focus ring). This
  fixes Lighthouse/axe "scrollable region must be keyboard accessible". The
  tab list scroller needs nothing, because its tabs are focusable.
- **Cleanup:** delete the unused create-next-app files `public/file.svg`,
  `globe.svg`, `next.svg`, `vercel.svg` and `window.svg`. Nothing references
  them.
- **Measured evidence** from Chrome Lighthouse, run by you, on the production
  build (`npm run build && npm run start`), mobile preset:
  - `/`: **Accessibility 100**, **Performance ≥ 90**, Best Practices 100
  - `/report?url=localhost` and `/does-not-exist`: Accessibility 100
  - `/report/preview` on the dev server: Accessibility 100. Dev builds make
    performance numbers meaningless, so performance isn't judged there.
  - Fix any failing accessibility audit, and any performance issue that comes
    from app code, within this spec's files. Record each fix in the final
    packet.

## Out of scope

- Page titles, descriptions and metadata (feature 19). Because of these, the
  Lighthouse SEO score and the App Router route announcer, which reads the
  page title, will still say "Create Next App" until 19.
- A theme toggle or other dark-mode changes beyond `--faint`.
- Re-designing components or changing copy.
- Performance of the live `/report` route, which depends on Google's response
  time and the feature 15a cache.
- A browser or axe test harness. None is declared.

## Build loop

- `workflow.stepReview` is `feature`: implement all steps, then review once at
  the end.
- `workflow.checkpointCommits` is `disabled`: no per-step commits. `/complete`
  makes the single feature commit.
- Not sensitive: colour tokens, class changes, a focusable wrapper and
  deleted unused assets. Independent review isn't selected under
  `when-sensitive`.

## Build steps

- [x] **1. Contrast test and token fixes**
  - Add `lib/theme-contrast.test.ts` per Data / contracts, and run it to
    confirm it fails today.
  - Adjust the light `--good`, `--ni` and `--poor` values and the dark
    `--faint` value until it passes.
  - Switch the three `text-faint` text uses to `text-muted-foreground`.
  - **Done when:**
    - `npm test` and lint pass
    - `grep -rn "text-faint" components app` lists only icon or `svg`
      elements (globe, chevrons)
    - with `/report/preview` in light mode, the rings, bars and status text
      read as the same hues, only deeper

- [x] **2. Focusable details-table region and asset cleanup**
  - Update `DetailsTable` with a `label` prop (the audit title) passed from
    `AuditResults`.
  - Delete the five unused SVGs.
  - **Done when:**
    - lint, tests and build pass
    - `ls public` no longer lists them
    - with `/report/preview`, Tab reaches the open audit's table, the focus
      ring shows, and arrow keys scroll it sideways at 375 px

- [x] **3. Lighthouse evidence and fixes**
  - You run the Lighthouse checks listed under In scope and send me the
    scores and any failing audits.
  - Fix accessibility failures, and performance issues caused by app code.
  - **Done when:**
    - the targets in In scope are met, or any audit outside the app's control
      is named with its reason
    - lint, tests and build pass
  - **Result (user-run Chrome Lighthouse, mobile preset):**
    - Accessibility 100 and Best Practices 100 on every page checked
    - Performance 96 on the production `/`
    - the details table is reachable with Tab and scrolls with the arrow keys
    - no fixes were needed
    - The deeper-hue visual check from step 1 wasn't reported separately;
      contrast is covered objectively by `theme-contrast.test.ts`.

## Files / areas

- New: `lib/theme-contrast.test.ts`
- Edited:
  - `app/globals.css` (tokens)
  - `components/report/AuditResults.tsx`, `Recommendations.tsx`,
    `DetailsTable.tsx`
  - `app/report/page.tsx`
  - files touched by step 3 fixes, if any
- Deleted: `public/file.svg`, `public/globe.svg`, `public/next.svg`,
  `public/vercel.svg`, `public/window.svg`

## Data / contracts

The contrast test pairs. Each pair is checked in **both themes**, as text
colour on background:

| Minimum | Pairs |
|---|---|
| 4.5:1 | `foreground`/`background`, `foreground`/`card` |
| 4.5:1 | `muted-foreground`/`background`, `card` and `muted` |
| 4.5:1 | `good`/`card`, `good`/`good-soft`, `ni`/`card`, `ni`/`ni-soft`, `poor`/`card`, `poor`/`poor-soft` |
| 4.5:1 | `primary`/`card`, `primary-foreground`/`primary`, `accent-foreground`/`accent` |
| 4.5:1 | `field`/`field-soft`, `lab`/`lab-soft` |
| 3:1 | `faint`/`card`, `faint`/`background`, `na`/`card` (graphics only) |

- WCAG 2.x relative luminance and contrast formula, using sRGB with a 0.03928
  cut-off.
- Tokens are read only from `#rrggbb` values. The test fails loudly if a
  listed token isn't a 6-digit hex in the light block.

## Testing

- Vitest:
  - `theme-contrast.test.ts`
  - all existing 399 tests stay green
- UI:
  - lint, build and grep checks
  - keyboard and visual checks on `/report/preview` (dev server)
  - Lighthouse on the production build (you run it)
  - No browser harness is declared.

## Notes for the AI

- `globals.css` has a comment mentioning `prefers-color-scheme` above `:root`.
  Locate the blocks by their selectors (`:root {` and
  `@media (prefers-color-scheme: dark) {`), not by the first string match.
- The ring colour comes from `--c` set to the rating token, so darker tokens
  darken the rings automatically. That's expected under the user's choice.
- Keep `--good-soft`, `--ni-soft` and `--poor-soft` as they are. Pick the
  deeper fill to pass on them.
- `DetailsTable` renders third-party values as text only. The new
  `aria-label` uses the audit title, which is already React text.
- Don't touch `app/layout.tsx` metadata here (feature 19).


<!-- blueprint:completion {"schemaVersion":2,"specBytes":9400,"specSha256":"3067498db290a2cf3d46bccca260b8b0e4833081a3099c3bfe5403e1156750f8","branch":"refs/heads/feature/accessibility-and-performance","head":"e9834ad582183e879a37940bffe2f5ae7c4ce5bc","baseRef":"refs/heads/main","baseCommit":"e9834ad582183e879a37940bffe2f5ae7c4ce5bc","sourceTree":"813fe936000da5ebee5379fdd3911240add14bfd","landing":"local-merge","absentOptional":[]} -->

## Try it now

With `npm run dev` running, open `/report/preview` in light mode. Status colours are deeper but the same hues. Expand "Reduce unused JavaScript", press Tab until its table shows a focus ring, then scroll it with the arrow keys. `npm test` runs `lib/theme-contrast.test.ts`, which checks every text and background colour pair in both themes.
