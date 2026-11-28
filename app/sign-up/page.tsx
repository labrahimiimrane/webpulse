import { Suspense } from "react";
import type { Metadata } from "next";
import { SignUpForm } from "@/components/auth/SignUpForm";
import { Container } from "@/components/layout/Container";

export const metadata: Metadata = { title: "Sign up", robots: { index: false, follow: false } };

export default function SignUpPage() {
  return (
    <Container className="flex justify-center py-10 sm:py-16">
      {/* The form reads ?redirect_url, which needs a Suspense boundary with Cache Components. */}
      <Suspense>
        <SignUpForm />
      </Suspense>
    </Container>
  );
}
