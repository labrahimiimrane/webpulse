"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { revokeShare } from "@/lib/workspace/shares";

/** Revokes one of the signed-in user's share links. Someone else's or an unknown id is a no-op. */
export async function revokeShareLink(id: string): Promise<{ ok: boolean }> {
  try {
    const { userId } = await auth();
    if (!userId || typeof id !== "string") return { ok: false };
    await revokeShare(userId, id);
    revalidatePath("/account");
    return { ok: true };
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "unknown";
    console.error(`Share link revoke failed (code: ${code}).`);
    return { ok: false };
  }
}
