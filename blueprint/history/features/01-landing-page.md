# Feature: Landing Page

**From build-plan:** feature 1
**Build attempt:** 1
**Branch:** feature/landing-page
**Status:** verified

## Goal

Replace the Create Next App starter at `/` with a professional WebPulse homepage
that explains what WebPulse does and how analysis works, built on the theme
locked in `prototypes/theme.css`. The URL input appears in the hero as a visual
placeholder; feature 2 makes it functional.

## Design reference

- Layout and content: [prototypes/landing.html](../../prototypes/landing.html)
- Tokens: [prototypes/theme.css](../../prototypes/theme.css) (Part 1 only; Part 2
  is mockup scaffolding and is replaced by shadcn/ui components)
- Porting the tokens into `app/globals.css` is the first build step.

## In scope

- Port the theme tokens into `app/globals.css`, mapped onto shadcn's variable
  names, plus new WebPulse tokens (score states, lab/field, track, skeleton) that
  later features use.
- Fix the font mapping so Geist and Geist Mono actually apply.
- Light theme by default; dark theme follows the OS (`prefers-color-scheme`).
- Landing page sections from the mockup:
  - **Header:** brand mark + "WebPulse", anchor links to "How it works" and
    "Features".
  - **Hero:** eyebrow badge, headline, lead paragraph, analyze card (URL input
    + "Analyze website" button), trust row (no sign-up, real Lighthouse data,
    mobile & desktop).
  - **How it works:** three numbered steps, plus an example score strip clearly
    labelled as an example.
  - **Features:** six cards (four category scores, Core Web Vitals, detailed
    audits, actionable fixes, mobile & desktop, no account needed).
  - **CTA band:** heading, short line, button that jumps to the hero input.
  - **Footer:** © line and "Analysis data from Google PageSpeed Insights &
    Lighthouse".
- Basic responsiveness: single-column stacking on phones, no horizontal scroll at
  375 px. (Feature 17 does the full responsive refinement.)
- Accessible structure: landmarks (`header`, `main`, `footer`), one `h1`, ordered
  headings, decorative icons `aria-hidden`, visible focus rings, labelled input,
  animations disabled under `prefers-reduced-motion`.

## Out of scope

- URL validation, normalization, submission, and duplicate-submit prevention
  (feature 2).
- Mobile/Desktop device selector on the landing page (features 5 and 14). The
  mockup shows it in the analyze card; leave it out for now.
- Shared app layout, navigation, and the results page (features 3 and 9).
- Page `<title>`, description, and Open Graph metadata (feature 19). Leave
  `app/layout.tsx` metadata as is.
- A manual light/dark toggle (the mockup's toggle was prototype-only).
- Deleting the unused starter SVGs in `public/`.

## Build loop

- `workflow.stepReview` is `feature`: implement all steps, then review once at
  the end of the feature. Each step must still leave lint and build passing.
- `workflow.checkpointCommits` is `disabled`: no per-step commits. `/complete`
  creates the single feature commit.

## Build steps

- [x] **1. Port theme tokens into `app/globals.css`**
  - Map `theme.css` values onto the existing shadcn variables in `:root`:
    `--background`←bg, `--foreground`←text, `--card`/`--popover`←surface,
    `--muted`/`--secondary`←surface-2, `--muted-foreground`←muted,
    `--border`/`--input`←border, `--primary`←accent,
    `--primary-foreground`←accent-ink, `--accent`←accent-soft,
    `--accent-foreground`←accent-soft-ink, `--ring`←accent,
    `--destructive`←poor, `--radius`←10px. Keep the shadcn sidebar/chart
    variables consistent with that palette.
  - Add WebPulse tokens to `:root` and register them in `@theme inline` as
    Tailwind colors: `good`, `good-soft`, `ni`, `ni-soft`, `poor`, `poor-soft`,
    `na`, `na-soft`, `track`, `lab`, `lab-soft`, `field`, `field-soft`,
    `skeleton`, `skeleton-shine`, `faint`.
  - Dark values: move them from the `.dark` block into
    `@media (prefers-color-scheme: dark) { :root { … } }`, and change
    `@custom-variant dark` to match that media query so `dark:` utilities and
    the variables agree.
  - Fix `--font-sans: var(--font-sans)` (it points to itself) so it uses
    `var(--font-geist-sans)`. Keep `--font-mono` on Geist Mono.
  - **Done when:** `npm run lint` and `npm run build` pass; with the dev server,
    the existing starter page renders in Geist on the new light background, and
    switching the OS to dark mode turns it dark.

- [x] **2. Page shell: header, footer, and section scaffolding**
  - Replace the starter markup in `app/page.tsx` with a server component that
    composes `SiteHeader`, `<main>` holding the section components, and
    `SiteFooter`.
  - Header: sticky, translucent background, brand mark (Lucide `Activity` in an
    accent-filled square) + "WebPulse" linking to `/`, links `#how-it-works` and
    `#features`.
  - Footer: as in the mockup.
  - **Done when:** `/` shows the header and footer with no starter content left,
    the anchor links scroll to their (still empty) section ids, and lint and build
    pass.

- [x] **3. Hero section with the placeholder analyze card**
  - Eyebrow badge (shadcn `Badge`), `h1` "Check your website's pulse in seconds"
    with "pulse" in the accent color, lead paragraph, and a soft accent radial
    glow behind it.
  - Analyze card with `id="analyze"`: shadcn `Card` containing a labelled
    `Input` (`aria-label="Website URL"`, placeholder `https://your-website.com`,
    globe icon) and a primary `Button` "Analyze website" with an arrow icon. It
    is presentational only: no form action and no client JavaScript. Feature 2
    wires it up.
  - Trust row with three check-icon items.
  - **Done when:** the hero matches the mockup's hierarchy at 1280 px, the input
    is focusable with a visible accent focus ring, and lint and build pass.

- [x] **4. How it works section with the example score strip**
  - `section#how-it-works`: kicker, `h2`, intro, three step cards (01-03) with
    the mockup copy.
  - Example score strip: four small dials (Performance 47 poor, Accessibility
    94 good, Best Practices 78 needs improvement, SEO 100 good), colored by the
    `poor`/`good`/`ni` tokens over `track`. Each dial shows its number and its
    rating word, and the strip is captioned "Example report" so it can't be read
    as a real result.
  - **Done when:** the section renders with correct state colors in light and
    dark, the dial colors come from tokens only, and lint and build pass.

- [x] **5. Features grid, CTA band, and responsive pass**
  - `section#features`: kicker, `h2`, intro, six cards with Lucide icons in
    bordered icon tiles.
  - CTA card: heading, subline, primary button linking to `#analyze`.
  - Responsive: steps, score strip, and features collapse to 1-2 columns below
    `md`; the hero type scales down; the header nav stays usable on phones.
  - **Done when:** at 375, 768, and 1280 px there is no horizontal scroll and
    nothing overlaps (dev server screenshots in light and dark); the CTA moves
    focus or scroll to the hero input; lint and build pass.

## Files / areas

- `app/globals.css` - token port, dark media query, font fix
- `app/page.tsx` - landing composition (server component)
- `components/landing/SiteHeader.tsx`
- `components/landing/Hero.tsx`
- `components/landing/HowItWorks.tsx` (includes the example score strip)
- `components/landing/Features.tsx`
- `components/landing/CallToAction.tsx`
- `components/landing/SiteFooter.tsx`
- Reused, unchanged: `components/ui/{button,card,input,badge}.tsx`,
  `lib/utils.ts`, `app/layout.tsx` (Geist fonts already loaded there)

## Data / contracts

- No data, API, or persisted state.
- Token names added in step 1 are a contract later features rely on (score
  cards, metric ratings, lab/field badges, skeletons). Keep the names exactly as
  listed.

## Testing

- No unit test runner is configured (`AGENTS.md` declares no test command), and
  this feature has no logic, so no unit tests.
- Evidence per step: `npm run lint` and `npm run build`. Final evidence: dev
  server screenshots of `/` at 375, 768, and 1280 px in light and dark mode, plus
  a keyboard pass (Tab reaches the nav links, input, and buttons with visible
  focus).
- No browser test harness is declared, so no automated browser tests.

## Notes for the AI

- This is Next.js 16 (App Router, Turbopack, Tailwind v4). Before using any
  unfamiliar Next API, check `node_modules/next/dist/docs/`. All landing
  components are server components; none need `'use client'`.
- The repo has no `src/` folder. Use the existing root-level `app/`,
  `components/`, and `lib/` (as set in `components.json`), not the template
  `src/...` paths in coding-standards.
- coding-standards says "dark mode first", but that is untuned template text.
  The user chose light as the default with dark as a variant; follow the user.
- Use Tailwind utilities and token classes (`bg-primary`, `text-good`,
  `bg-track`, …), with no hard-coded colors and no inline styles. For dial fill
  percentages, use a CSS custom property set via a utility class or a small
  `conic-gradient` style variable, whichever stays inside the "no inline styles"
  rule. If a numeric percentage truly needs a `style` prop, keep it to a single
  CSS variable (`--p`), not raw colors.
- Keep the copy honest. Drop the mockup's "usually takes 15-30 s", and avoid
  claims like "run as many checks as you like", because PSI rate limits apply.
  "Nothing is stored after your session" matches the plan.
- The working tree on `main` still has uncommitted Blueprint files and shadcn
  setup (`components/ui`, `lib/utils.ts`, `components.json`, `package.json`,
  `app/globals.css`). Commit those as a baseline before `/implement` branches;
  otherwise they end up inside this feature's commit.

<!-- blueprint:completion {"schemaVersion":2,"specBytes":9830,"specSha256":"9904fcec88b3553044f4b76c900003173fa286a26824cade555fbdc9957ab029","branch":"refs/heads/feature/landing-page","head":"a20f49cbbf4450b9362ecf74833746cfd18e5dda","baseRef":"refs/heads/main","baseCommit":"a20f49cbbf4450b9362ecf74833746cfd18e5dda","sourceTree":"f6ca44ee1d7b409336ebf591698d42143cda0cca","landing":"local-merge","absentOptional":[]} -->

## Try it now

Run or do:

`npm run dev`, then open http://localhost:3000 and click **Features** in the header. To see dark mode, switch your OS to dark.

Expected:

The page scrolls to the "Everything you need to understand site quality" section, with six cards and indigo icons, and the header stays pinned on top. In dark mode the page turns near-black with a lighter indigo accent.

This proves:

The landing page replaced the starter, the header links jump to their sections, and the theme follows your system's light or dark setting.
