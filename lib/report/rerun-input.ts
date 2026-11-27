// Validates the untrusted Re-run form submission. Pure and client-safe.
import { parseStrategy, parseWebsiteUrl, type Strategy } from "@/lib/website-url";

export function parseRerunInput(formData: FormData): { url: string; strategy: Strategy } | null {
  const rawUrl = formData.get("url");
  const rawStrategy = formData.get("strategy");
  if (typeof rawUrl !== "string") return null;
  const parsed = parseWebsiteUrl(rawUrl);
  if (!parsed.ok) return null;
  return { url: parsed.url, strategy: parseStrategy(typeof rawStrategy === "string" ? rawStrategy : undefined) };
}
