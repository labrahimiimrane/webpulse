import Link from "next/link";
import { Activity } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { AuthControls } from "./AuthControls";

const NAV_LINK =
  "rounded-sm transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-10 border-b bg-background/80 backdrop-blur-md print:hidden">
      <Container className="flex h-15 items-center justify-between gap-4">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2 rounded-md font-semibold tracking-tight focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <span className="grid size-6.5 place-items-center rounded-lg bg-primary text-primary-foreground">
            <Activity className="size-4" aria-hidden="true" />
          </span>
          WebPulse
        </Link>
        <nav aria-label="Main" className="flex items-center gap-4 text-sm whitespace-nowrap text-muted-foreground sm:gap-6">
          <Link href="/#how-it-works" className={NAV_LINK}>
            How it works
          </Link>
          <Link href="/#features" className={NAV_LINK}>
            Features
          </Link>
          <Link href="/history" className={NAV_LINK}>
            History
          </Link>
          <AuthControls />
        </nav>
      </Container>
    </header>
  );
}
