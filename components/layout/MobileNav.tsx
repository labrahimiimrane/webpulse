"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { Show } from "@clerk/nextjs";
import { Menu, X } from "lucide-react";

const LINKS = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#features", label: "Features" },
  { href: "/history", label: "History" },
] as const;

const ITEM =
  "block rounded-md px-3 py-2.5 text-base text-foreground transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none";

/**
 * Burger menu for small screens (hidden from `md` up). Holds the main links; the theme switch
 * and Sign in or the account menu stay in the header bar. Closes when a link is chosen, on
 * Escape (focus returns to the button), on a tap outside, and on back or forward navigation.
 * (No usePathname: it would need a Suspense boundary on dynamic routes under Cache Components.)
 */
export function MobileNav() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("popstate", close);
    return () => {
      window.removeEventListener("popstate", close);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="md:hidden">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpen(!open)}
        className="grid size-8 place-items-center rounded-md text-foreground transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        {open ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
      </button>
      {/* A plain div: SiteHeader already renders this inside the Main nav landmark. */}
      <div
        id={panelId}
        hidden={!open}
        className="absolute inset-x-0 top-full border-b bg-background px-4 py-3 shadow-md print:hidden"
      >
        <ul className="grid gap-1">
          {LINKS.map((link) => (
            <li key={link.href}>
              <Link href={link.href} className={ITEM} onClick={close}>
                {link.label}
              </Link>
            </li>
          ))}
          <Show when="signed-in">
            <li>
              <Link href="/projects" className={ITEM} onClick={close}>
                Projects
              </Link>
            </li>
          </Show>
        </ul>
      </div>
    </div>
  );
}
