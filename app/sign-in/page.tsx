import { Suspense } from "react";
import type { Metadata } from "next";
import { SignInForm } from "@/components/auth/SignInForm";
import { Container } from "@/components/layout/Container";

export const metadata: Metadata = { title: "Sign in", robots: { index: false, follow: false } };

export default function SignInPage() {
  return (
    <Container className="flex justify-center py-10 sm:py-16">
      {/* The form reads ?redirect_url, which needs a Suspense boundary with Cache Components. */}
      <Suspense>
        <SignInForm />
      </Suspense>
    </Container>
  );
}
