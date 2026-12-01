import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// WCAG 2.x contrast for the theme tokens in app/globals.css, in both themes.
// Keeps colour edits honest: text pairs need 4.5:1, graphics-only tokens 3:1.

const css = readFileSync(join(process.cwd(), "app/globals.css"), "utf8");

/** Text of the `{ ... }` block that opens right after `selector`, matched by brace depth. */
function block(selector: string): string {
  const start = css.indexOf(selector);
  if (start === -1) throw new Error(`Selector not found: ${selector}`);
  const open = css.indexOf("{", start);
  let depth = 0;
  for (let i = open; i < css.length; i++) {
    if (css[i] === "{") depth++;
    else if (css[i] === "}" && --depth === 0) return css.slice(open + 1, i);
  }
  throw new Error(`Unclosed block: ${selector}`);
}

function tokens(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of text.matchAll(/--([a-z-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) out[m[1]] = m[2].toLowerCase();
  return out;
}

const light = tokens(block("\n:root {"));
const darkChosen = tokens(block(':root[data-theme="dark"] {'));
const darkFallback = tokens(block(":root:not([data-theme]) {"));
const dark = { ...light, ...darkChosen };

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const TEXT_PAIRS: [string, string][] = [
  ["foreground", "background"],
  ["foreground", "card"],
  ["muted-foreground", "background"],
  ["muted-foreground", "card"],
  ["muted-foreground", "muted"],
  ["good", "card"],
  ["good", "good-soft"],
  ["ni", "card"],
  ["ni", "ni-soft"],
  ["poor", "card"],
  ["poor", "poor-soft"],
  ["primary", "card"],
  ["primary-foreground", "primary"],
  ["accent-foreground", "accent"],
  ["field", "field-soft"],
  ["lab", "lab-soft"],
];

const GRAPHIC_PAIRS: [string, string][] = [
  ["faint", "card"],
  ["faint", "background"],
  ["na", "card"],
];

describe.each([
  ["light", light],
  ["dark", dark],
] as const)("%s theme contrast", (_theme, theme) => {
  it("defines every token under test as #rrggbb", () => {
    for (const name of new Set([...TEXT_PAIRS, ...GRAPHIC_PAIRS].flat())) {
      expect(theme[name], `--${name}`).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it.each(TEXT_PAIRS)("%s on %s is at least 4.5:1", (fg, bg) => {
    expect(contrast(theme[fg], theme[bg])).toBeGreaterThanOrEqual(4.5);
  });

  it.each(GRAPHIC_PAIRS)("%s on %s is at least 3:1", (fg, bg) => {
    expect(contrast(theme[fg], theme[bg])).toBeGreaterThanOrEqual(3);
  });
});

describe("dark theme blocks", () => {
  it("keeps the no-JavaScript fallback identical to the chosen dark theme", () => {
    expect(Object.keys(darkChosen).length).toBeGreaterThan(20);
    expect(darkFallback).toEqual(darkChosen);
  });
});
