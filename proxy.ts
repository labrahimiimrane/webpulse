import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

// Accounts are optional: only the account and projects pages need a session. Every analysis,
// history, health and metadata route stays public.
const isProtectedRoute = createRouteMatcher(["/account(.*)", "/projects(.*)"]);

// Explicit URLs keep the protect() redirect on this site's own /sign-in (with a return
// URL) instead of Clerk's hosted page, without relying on extra env vars.
export default clerkMiddleware(
  async (auth, req) => {
    if (isProtectedRoute(req)) await auth.protect();
  },
  { signInUrl: "/sign-in", signUpUrl: "/sign-up" },
);

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
