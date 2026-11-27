import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Compass } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

// Unknown routes. Renders inside the root layout, so the site header and footer stay.
export default function NotFound() {
  return (
    <Container className="flex flex-1 flex-col items-center justify-center py-24 text-center">
      <div className="mb-5 grid size-12 place-items-center rounded-xl bg-accent text-accent-foreground">
        <Compass className="size-6" aria-hidden="true" />
      </div>
      <p className="font-mono text-xs text-muted-foreground">404</p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight">Page not found</h1>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">
        This page doesn&apos;t exist. You can analyze a website from the homepage instead.
      </p>
      <Button asChild size="lg" className="mt-6">
        <Link href="/">
          Analyze a website
          <ArrowRight aria-hidden="true" />
        </Link>
      </Button>
    </Container>
  );
}
