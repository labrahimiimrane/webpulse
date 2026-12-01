"use client";

import Link from "next/link";
import { Show, UserButton } from "@clerk/nextjs";
import { FolderKanban, UserRound } from "lucide-react";
import { ThemeToggle } from "./ThemeToggle";

const SIGN_IN_LINK =
  "rounded-sm font-medium text-foreground transition-colors hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none";
const NAV_LINK =
  "rounded-sm transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none";

/**
 * Header auth state, resolved in the browser so every page keeps its static shell
 * (a server-side `Show` would read the request and make each page partially dynamic).
 * Nothing renders until Clerk knows the session.
 */
export function AuthControls() {
  return (
    <>
      <ThemeToggle />
      <Show when="signed-out">
        <Link href="/sign-in" className={SIGN_IN_LINK}>
          Sign in
        </Link>
      </Show>
      <Show when="signed-in">
        {/* Below md, Projects is in the burger menu instead. */}
        <Link href="/projects" className={`${NAV_LINK} hidden md:inline`}>
          Projects
        </Link>
        <UserButton>
          <UserButton.MenuItems>
            <UserButton.Link label="Account" labelIcon={<UserRound className="size-4" />} href="/account" />
            <UserButton.Link label="Projects" labelIcon={<FolderKanban className="size-4" />} href="/projects" />
          </UserButton.MenuItems>
        </UserButton>
      </Show>
    </>
  );
}
