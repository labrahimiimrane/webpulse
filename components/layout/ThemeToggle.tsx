"use client";

import { useEffect, useSyncExternalStore } from "react";
import { DropdownMenu } from "radix-ui";
import { Check, Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { parseThemePreference, resolveTheme, THEME_OPTIONS, THEME_STORAGE_KEY, type ThemePreference } from "@/lib/theme";

const ICONS: Record<ThemePreference, LucideIcon> = { light: Sun, dark: Moon, system: Monitor };
const CHANGE_EVENT = "webpulse-theme-change";
const SYSTEM_DARK = "(prefers-color-scheme: dark)";

function readPreference(): ThemePreference {
  try {
    return parseThemePreference(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return "system";
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function applyTheme(preference: ThemePreference) {
  const systemDark = typeof window.matchMedia === "function" && window.matchMedia(SYSTEM_DARK).matches;
  document.documentElement.setAttribute("data-theme", resolveTheme(preference, systemDark));
}

function choose(preference: ThemePreference) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // Storage blocked: the choice still applies to this page view.
  }
  applyTheme(preference);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

const ITEM =
  "flex cursor-default items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-none select-none data-[highlighted]:bg-muted data-[highlighted]:text-foreground";

/**
 * Header Theme menu: Light, Dark or System (the default). The choice is remembered in this
 * browser; the inline script in app/layout.tsx applies it before paint, and this component
 * keeps it in sync afterwards (including OS changes while on System).
 */
export function ThemeToggle() {
  // null on the server and during hydration, so the static HTML never depends on the choice.
  const preference = useSyncExternalStore<ThemePreference | null>(subscribe, readPreference, () => null);

  useEffect(() => {
    if (preference !== "system" || typeof window.matchMedia !== "function") return;
    const media = window.matchMedia(SYSTEM_DARK);
    const onSystemChange = () => applyTheme("system");
    media.addEventListener("change", onSystemChange);
    return () => media.removeEventListener("change", onSystemChange);
  }, [preference]);

  const current = preference ?? "system";
  const Icon = ICONS[current];
  const label = THEME_OPTIONS.find((option) => option.value === current)?.label ?? "System";

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        aria-label={`Theme: ${label}`}
        className="grid size-8 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <Icon className="size-4" aria-hidden="true" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          className="z-30 min-w-36 rounded-lg border bg-popover p-1 text-popover-foreground shadow-md"
        >
          <DropdownMenu.Label className="px-2 py-1 text-xs text-muted-foreground">Theme</DropdownMenu.Label>
          <DropdownMenu.RadioGroup value={current} onValueChange={(value) => choose(parseThemePreference(value))}>
            {THEME_OPTIONS.map((option) => {
              const OptionIcon = ICONS[option.value];
              return (
                <DropdownMenu.RadioItem key={option.value} value={option.value} className={ITEM}>
                  <OptionIcon className="size-4" aria-hidden="true" />
                  <span className="flex-1">{option.label}</span>
                  <DropdownMenu.ItemIndicator>
                    <Check className="size-4" aria-hidden="true" />
                  </DropdownMenu.ItemIndicator>
                </DropdownMenu.RadioItem>
              );
            })}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
