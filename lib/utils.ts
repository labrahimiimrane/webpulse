export { cn } from "cn"

/** The error's `code` (for example a Prisma code) for logs, or "unknown". Never the message, which can hold ids, URLs or connection strings. */
export function errorCode(error: unknown): string {
  return typeof error === "object" && error !== null && "code" in error ? String(error.code) : "unknown";
}
