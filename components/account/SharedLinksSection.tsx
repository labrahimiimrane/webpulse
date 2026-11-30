import { connection } from "next/server";
import { Card } from "@/components/ui/card";
import { SHARE_DAYS, SHARE_LIMIT } from "@/lib/workspace/share-view";
import { listShares, type ShareListItem } from "@/lib/workspace/shares";
import { SharedLinkRow } from "./SharedLinkRow";

/** The signed-in user's active share links on /account. */
export async function SharedLinksSection({ userId }: { userId: string }) {
  // Filtering out expired links reads the clock, which is request-time work.
  await connection();
  let links: ShareListItem[] | null;
  try {
    links = await listShares(userId, new Date());
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "unknown";
    console.error(`Share links failed to load (code: ${code}).`);
    links = null;
  }

  return (
    <Card role="region" className="gap-4 p-6" aria-labelledby="shared-links-heading">
      <div>
        <h2 id="shared-links-heading" className="text-lg font-semibold tracking-tight">
          Shared links
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Read-only links to your saved reports. Each works for {SHARE_DAYS} days unless you revoke it. Up to {SHARE_LIMIT} at a
          time. Create one with Share on a saved report in History.
        </p>
      </div>
      {links === null ? (
        <p role="alert" className="text-sm text-poor">
          Your shared links couldn&apos;t be loaded. Try again in a moment.
        </p>
      ) : links.length === 0 ? (
        <p className="text-sm text-muted-foreground">You haven&apos;t shared any reports.</p>
      ) : (
        <ul className="grid gap-3">
          {links.map((link) => (
            <SharedLinkRow key={link.id} link={link} />
          ))}
        </ul>
      )}
    </Card>
  );
}
