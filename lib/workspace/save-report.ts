import "server-only";

import { auth } from "@clerk/nextjs/server";
import { after, connection } from "next/server";
import type { PsiResponse } from "@/lib/pagespeed/schema";
import type { Strategy } from "@/lib/website-url";
import { saveAnalysis } from "./saved-analyses";

/**
 * When the request is signed in, saves this server-side analysis to the account after the
 * response is sent. The browser never uploads report data, so nothing it sends can be stored.
 * A failure is logged without user ids, URLs or connection details and never affects the report.
 */
export async function saveReportToAccount(input: { url: string; strategy: Strategy; snapshot: PsiResponse }): Promise<void> {
  // Reading the session is request-time work: opt out of prerendering first, or Next flags
  // the clock read inside Clerk's auth() (the cached report can resolve during prerender).
  await connection();
  const { userId } = await auth();
  if (!userId) return;
  after(async () => {
    try {
      await saveAnalysis(userId, input, "manual");
    } catch (error) {
      const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "unknown";
      console.error(`Saving an analysis to the account failed (code: ${code}).`);
    }
  });
}
