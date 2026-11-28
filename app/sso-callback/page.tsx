import type { Metadata } from "next";
import { AuthenticateWithRedirectCallback } from "@clerk/nextjs";
import { LoaderCircle } from "lucide-react";
import { Container } from "@/components/layout/Container";

export const metadata: Metadata = { title: "Signing you in", robots: { index: false, follow: false } };

/** Google sends people back here; Clerk finishes the sign-in or sign-up and moves on to the return URL. */
export default function SsoCallbackPage() {
  return (
    <Container className="flex justify-center py-16">
      <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
        <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
        Signing you in
      </p>
      <AuthenticateWithRedirectCallback signInUrl="/sign-in" signUpUrl="/sign-up" />
    </Container>
  );
}
