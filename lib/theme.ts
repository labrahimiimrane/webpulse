// Light, Dark or System theme choice. Client-safe: the header Theme menu uses these helpers,
// and THEME_INIT_SCRIPT applies the same rules in <head> before the first paint.

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

/** localStorage key for the visitor's choice in this browser. */
export const THEME_STORAGE_KEY = "webpulse-theme";

export const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
];

/** A stored value as a preference; anything unknown (or missing) means System. */
export function parseThemePreference(raw: unknown): ThemePreference {
  return raw === "light" || raw === "dark" ? raw : "system";
}

/** The theme to show for a preference, given whether the OS prefers dark. */
export function resolveTheme(preference: ThemePreference, systemPrefersDark: boolean): ResolvedTheme {
  if (preference === "system") return systemPrefersDark ? "dark" : "light";
  return preference;
}

/**
 * Runs in <head> before paint: read the saved choice, resolve System with matchMedia, and set
 * <html data-theme>. Mirrors parseThemePreference and resolveTheme (tested together). Any
 * failure (blocked storage, no matchMedia) falls back to System, then to light.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var p=null;try{p=localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)})}catch(e){}if(p!=="light"&&p!=="dark")p="system";var d=p==="dark"||(p==="system"&&window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.setAttribute("data-theme",d?"dark":"light")}catch(e){}})();`;
