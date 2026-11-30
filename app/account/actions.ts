"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { parseWebsiteUrl, type Strategy } from "@/lib/website-url";
import { addMonitor as addMonitorRow, MONITOR_SITE_LIMIT, removeMonitor as removeMonitorRows } from "@/lib/workspace/monitors";

// Monitored websites for the signed-in user. The user always comes from the Clerk session,
// never from the form. Errors are logged with a code only.

export type AddMonitorState =
  | { status: "idle" }
  | { status: "added"; url: string }
  | { status: "error"; field?: "url" | "device"; message: string };

const DEVICES: Record<string, Strategy[]> = {
  mobile: ["mobile"],
  desktop: ["desktop"],
  both: ["mobile", "desktop"],
};

const MONITOR_MESSAGES = {
  device: "Choose Mobile, Desktop or Both.",
  limit: `You can monitor up to ${MONITOR_SITE_LIMIT} websites. Remove one to add another.`,
  duplicate: "This website is already monitored on that device.",
  signedOut: "Sign in again to manage monitored websites.",
  unexpected: "Something went wrong. Try again.",
} as const;

function logFailure(error: unknown) {
  const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "unknown";
  console.error(`Monitor change failed (code: ${code}).`);
}

export async function addMonitor(_previous: AddMonitorState, formData: FormData): Promise<AddMonitorState> {
  try {
    const { userId } = await auth();
    if (!userId) return { status: "error", message: MONITOR_MESSAGES.signedOut };

    const rawUrl = formData.get("url");
    const parsed = parseWebsiteUrl(typeof rawUrl === "string" ? rawUrl : "");
    if (!parsed.ok) return { status: "error", field: "url", message: parsed.error };

    const device = formData.get("device");
    // Own keys only: "constructor" or "__proto__" must not resolve to inherited values.
    const strategies = typeof device === "string" && Object.hasOwn(DEVICES, device) ? DEVICES[device] : undefined;
    if (!strategies) return { status: "error", field: "device", message: MONITOR_MESSAGES.device };

    const result = await addMonitorRow(userId, parsed.url, strategies);
    if (!result.ok) {
      return { status: "error", field: "url", message: MONITOR_MESSAGES[result.reason] };
    }
    revalidatePath("/account");
    return { status: "added", url: parsed.url };
  } catch (error) {
    logFailure(error);
    return { status: "error", message: MONITOR_MESSAGES.unexpected };
  }
}

/** Stops monitoring one website. Unknown or someone else's URLs are a no-op. */
export async function removeMonitor(url: string): Promise<{ ok: boolean }> {
  try {
    const { userId } = await auth();
    if (!userId || typeof url !== "string") return { ok: false };
    const parsed = parseWebsiteUrl(url);
    if (!parsed.ok) return { ok: true };
    await removeMonitorRows(userId, parsed.url);
    revalidatePath("/account");
    return { ok: true };
  } catch (error) {
    logFailure(error);
    return { ok: false };
  }
}
