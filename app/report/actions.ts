"use server";

import { updateTag } from "next/cache";
import { reportCacheTag } from "@/lib/pagespeed/cache-tag";
import { parseRerunInput } from "@/lib/report/rerun-input";

/**
 * Expires the cached report for one URL + device so the re-rendered page analyzes fresh.
 * The form data is untrusted: anything that isn't a valid public URL is ignored.
 * No PageSpeed call happens here; the route re-render does that.
 */
export async function rerunAnalysis(formData: FormData): Promise<void> {
  const input = parseRerunInput(formData);
  if (!input) return;
  updateTag(reportCacheTag(input.url, input.strategy));
}
