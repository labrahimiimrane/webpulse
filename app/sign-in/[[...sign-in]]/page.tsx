import { Suspense } from "react";
import type { Metadata } from "next";
import { SignIn } from "@clerk/nextjs";
import { Container } from "@/components/layout/Container";

export const metadata: Metadata = { title: "Sign in", robots: { index: false, follow: false } };

export default function SignInPage() {
  return (
    <Container className="flex justify-center py-10 sm:py-16">
      {/* Catch-all Clerk route: Suspense is required with Cache Components. */}
      <Suspense>
        <SignIn />
      </Suspense>
    </Container>
  );
}
