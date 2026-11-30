import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { auth, currentUser } from "@clerk/nextjs/server";
import { Container } from "@/components/layout/Container";
import { Card } from "@/components/ui/card";
import { formatAnalysisDate } from "@/lib/report/format";

export const metadata: Metadata = { title: "Account", robots: { index: false, follow: false } };

/** Identity comes only from Clerk's server session, never from client input. */
async function AccountDetails() {
  const { userId, redirectToSignIn } = await auth();
  // proxy.ts already protects /account; this is defense in depth.
  if (!userId) return redirectToSignIn();

  const user = await currentUser();
  if (!user) return redirectToSignIn();

  const email = user.primaryEmailAddress?.emailAddress ?? null;
  const name = user.fullName?.trim() || email || "Your account";
  const memberSince = user.createdAt ? formatAnalysisDate(new Date(user.createdAt).toISOString()) : null;

  return (
    <Card className="gap-4 p-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight break-words">{name}</h1>
        {email && name !== email && <p className="mt-1 text-sm break-all text-muted-foreground">{email}</p>}
        {memberSince && <p className="mt-1 text-sm text-muted-foreground">Member since {memberSince}</p>}
      </div>
      <p className="text-sm text-muted-foreground">
        While you&apos;re signed in, every report you open is saved to your account (your latest 50), so your history follows you to any device.{" "}
        <Link href="/history" className="font-medium text-primary underline-offset-4 hover:underline">
          View history
        </Link>
      </p>
    </Card>
  );
}

export default function AccountPage() {
  return (
    <Container className="max-w-2xl py-8 sm:py-12">
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading account...</p>}>
        <AccountDetails />
      </Suspense>
    </Container>
  );
}
