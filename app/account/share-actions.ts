"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { revokeShare } from "@/lib/workspace/shares";
import { errorCode } from "@/lib/utils";

/** Revokes one of the signed-in user's share links. Someone else's or an unknown id is a no-op. */
export async function revokeShareLink(id: string): Promise<{ ok: boolean }> {
  try {
    const { userId } = await auth();
    if (!userId || typeof id !== "string") return { ok: false };
    await revokeShare(userId, id);
    revalidatePath("/account");
    return { ok: true };
  } catch (error) {
    console.error(`Share link revoke failed (code: ${errorCode(error)}).`);
    return { ok: false };
  }
}
