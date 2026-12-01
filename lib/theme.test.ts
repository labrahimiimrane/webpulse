import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { parseThemePreference, resolveTheme, THEME_INIT_SCRIPT, THEME_STORAGE_KEY } from "./theme";

describe("parseThemePreference", () => {
  it("keeps light and dark, and treats anything else as system", () => {
    expect(parseThemePreference("light")).toBe("light");
    expect(parseThemePreference("dark")).toBe("dark");
    for (const raw of ["system", null, undefined, "", "Dark", "purple", 1]) expect(parseThemePreference(raw)).toBe("system");
  });
});

describe("resolveTheme", () => {
  it("uses the explicit choice regardless of the OS", () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });

  it("follows the OS for system", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
  });
});

/** Runs the inline script against a fake browser and returns the data-theme it set. */
function runInitScript(stored: string | null, systemDark: boolean, opts: { storageThrows?: boolean; noMatchMedia?: boolean } = {}) {
  const attrs: Record<string, string> = {};
  const window = {
    matchMedia: opts.noMatchMedia ? undefined : (query: string) => ({ matches: query === "(prefers-color-scheme: dark)" && systemDark }),
  };
  const localStorage = {
    getItem(key: string) {
      if (opts.storageThrows) throw new Error("blocked");
      return key === THEME_STORAGE_KEY ? stored : null;
    },
  };
  const document = { documentElement: { setAttribute: (k: string, v: string) => (attrs[k] = v) } };
  runInNewContext(THEME_INIT_SCRIPT, { window, localStorage, document });
  return attrs["data-theme"];
}

describe("THEME_INIT_SCRIPT", () => {
  it("agrees with parseThemePreference and resolveTheme for every stored value and OS setting", () => {
    for (const stored of ["light", "dark", "system", null, "bogus"]) {
      for (const systemDark of [true, false]) {
        expect(runInitScript(stored, systemDark)).toBe(resolveTheme(parseThemePreference(stored), systemDark));
      }
    }
  });

  it("falls back to System when storage is blocked, and to light without matchMedia", () => {
    expect(runInitScript("dark", true, { storageThrows: true })).toBe("dark");
    expect(runInitScript("dark", false, { storageThrows: true })).toBe("light");
    expect(runInitScript("system", true, { noMatchMedia: true })).toBe("light");
  });
});
