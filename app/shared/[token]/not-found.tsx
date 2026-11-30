import Link from "next/link";
import { SearchX } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { Card } from "@/components/ui/card";
import { SHARE_MESSAGES } from "@/lib/workspace/share-view";

/** Missing, expired, revoked and malformed links all look the same. */
export default function SharedReportNotFound() {
  return (
    <Container className="py-8 sm:py-12">
      <div className="grid max-w-2xl gap-4">
        <Card className="flex-row items-start gap-3 border border-dashed border-border bg-na-soft p-5 ring-0">
          <SearchX className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <div>
            <h1 className="font-medium">{SHARE_MESSAGES.unavailable}</h1>
            <p className="mt-1 text-sm text-muted-foreground">Ask the person who shared it for a new link.</p>
          </div>
        </Card>
        <Link href="/" className="text-sm font-medium text-primary underline-offset-4 hover:underline">
          Analyze a website
        </Link>
      </div>
    </Container>
  );
}
