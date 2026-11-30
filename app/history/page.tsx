import { Suspense } from "react";
import type { Metadata } from "next";
import { Container } from "@/components/layout/Container";
import { HistoryView } from "@/components/history/HistoryView";

// Saved analyses come from the account (signed in) or this browser (IndexedDB), so everything below renders on the client.
export const metadata: Metadata = { title: "History", robots: { index: false, follow: false } };

export default function HistoryPage() {
  return (
    <Container className="py-8 sm:py-12">
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading history…</p>}>
        <HistoryView />
      </Suspense>
    </Container>
  );
}
