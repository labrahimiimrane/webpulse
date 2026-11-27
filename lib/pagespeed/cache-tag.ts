import { createHash } from "node:crypto";
import type { Strategy } from "@/lib/website-url";

/**
 * Cache tag for one analyzed URL + device. The URL is hashed so arbitrary user input never
 * becomes raw tag text and always fits Next's 256-character tag limit.
 */
export function reportCacheTag(url: string, strategy: Strategy): string {
  return `report:${strategy}:${createHash("sha256").update(url).digest("hex")}`;
}
