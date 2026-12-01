import type { NextRequest } from "next/server";
import { verifyWebhook } from "@clerk/nextjs/webhooks";
import { deleteAccountData } from "@/lib/workspace/account-data";
import { errorCode } from "@/lib/utils";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * Clerk webhook (configured in the Clerk dashboard for `user.deleted`). When an account is
 * deleted, everything it owns here is deleted too. The signature is checked with
 * CLERK_WEBHOOK_SIGNING_SECRET; logs carry counts or an error code only, never the user id.
 */
export async function POST(request: NextRequest): Promise<Response> {
  // Without a configured secret, nobody (including Clerk) can trigger a deletion.
  if (!process.env.CLERK_WEBHOOK_SIGNING_SECRET) return Response.json({}, { status: 503, headers: NO_STORE });

  let event: Awaited<ReturnType<typeof verifyWebhook>>;
  try {
    event = await verifyWebhook(request);
  } catch {
    return Response.json({}, { status: 400, headers: NO_STORE });
  }

  // Other events, or a deletion without an id, are acknowledged so Clerk doesn't retry them.
  const id = event.type === "user.deleted" ? event.data.id : undefined;
  if (typeof id !== "string" || !id) return Response.json({}, { headers: NO_STORE });

  try {
    const deleted = await deleteAccountData(id);
    console.info(`Account data deleted: ${JSON.stringify(deleted)}`);
    return Response.json({}, { headers: NO_STORE });
  } catch (error) {
    // 500 makes Clerk retry; the delete is safe to run again.
    console.error(`Account data deletion failed (code: ${errorCode(error)}).`);
    return Response.json({}, { status: 500, headers: NO_STORE });
  }
}
