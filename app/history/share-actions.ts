"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { SHARE_MESSAGES } from "@/lib/workspace/share-view";
import { createShare } from "@/lib/workspace/shares";

export type ShareLinkResult = { ok: true; path: string; expiresAt: string } | { ok: false; message: string };

/**
 * Creates a read-only link to one of the signed-in user's saved analyses. The user comes from
 * the Clerk session and the report from their own saved copy; only the analysis id comes from
 * the browser. Errors are logged with a code only (never the token or the URL).
 */
export async function createShareLink(analysisId: string): Promise<ShareLinkResult> {
  try {
    const { userId } = await auth();
    if (!userId) return { ok: false, message: SHARE_MESSAGES.signedOut };
    const result = await createShare(userId, typeof analysisId === "string" ? analysisId : "", { now: new Date() });
    if (!result.ok) return { ok: false, message: result.reason === "limit" ? SHARE_MESSAGES.limit : SHARE_MESSAGES.missing };
    revalidatePath("/account");
    return result;
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "unknown";
    console.error(`Share link creation failed (code: ${code}).`);
    return { ok: false, message: SHARE_MESSAGES.unexpected };
  }
}
