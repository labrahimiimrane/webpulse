// Client-safe pieces of feature 24 (projects): limits, name validation and the per-website
// view built from the account's saved history.
import type { HistoryEntry } from "@/lib/report/history";
import { CATEGORY_ORDER, extractCategoryScores, type CategoryKey } from "@/lib/report/scores";
import type { Strategy } from "@/lib/website-url";

export const PROJECT_LIMIT = 5;
export const PROJECT_SITE_LIMIT = 10;
export const PROJECT_NAME_MAX = 60;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Project ids come from the URL or a form: anything that isn't a UUID can't match a row. */
export function isProjectId(id: unknown): id is string {
  return typeof id === "string" && UUID.test(id);
}

export const PROJECT_MESSAGES = {
  nameEmpty: "Enter a project name.",
  nameLong: `Keep the name to ${PROJECT_NAME_MAX} characters or fewer.`,
  projectLimit: `You can have up to ${PROJECT_LIMIT} projects. Delete one to add another.`,
  siteDuplicate: "This website is already in the project.",
  siteLimit: `A project can hold up to ${PROJECT_SITE_LIMIT} websites. Remove one to add another.`,
  missing: "This project isn't in your account.",
  unexpected: "Something went wrong. Try again.",
} as const;

export type NameCheck = { ok: true; name: string } | { ok: false; message: string };

/** Trims and checks a project name: 1 to PROJECT_NAME_MAX characters, any text. */
export function parseProjectName(raw: unknown): NameCheck {
  const name = typeof raw === "string" ? raw.trim() : "";
  if (!name) return { ok: false, message: PROJECT_MESSAGES.nameEmpty };
  if ([...name].length > PROJECT_NAME_MAX) return { ok: false, message: PROJECT_MESSAGES.nameLong };
  return { ok: true, name };
}

export type DeviceView = {
  /** The newest saved run for this website and device, by PSI fetch time. */
  latest: { id: string; analyzedAt: string; scores: Record<CategoryKey, number | null> } | null;
  runs: number;
};

export type SiteView = { url: string; devices: Record<Strategy, DeviceView> };

/**
 * For each project website (in the given order), the newest saved run per device and how many
 * runs exist, across manual and automatic sources. `entries` are summary entries from the
 * account's history; scores come from the same extractor the History list uses.
 */
export function latestBySite(entries: HistoryEntry[], urls: string[]): SiteView[] {
  return urls.map((url) => {
    const devices = {} as Record<Strategy, DeviceView>;
    for (const strategy of ["mobile", "desktop"] as const) {
      const runs = entries.filter((entry) => entry.url === url && entry.strategy === strategy);
      const newest = runs.reduce<HistoryEntry | null>(
        (best, entry) => (!best || new Date(entry.analyzedAt).getTime() > new Date(best.analyzedAt).getTime() ? entry : best),
        null,
      );
      devices[strategy] = {
        runs: runs.length,
        latest: newest
          ? { id: newest.id, analyzedAt: newest.analyzedAt, scores: extractCategoryScores(newest.snapshot) }
          : null,
      };
    }
    return { url, devices };
  });
}

export { CATEGORY_ORDER };
