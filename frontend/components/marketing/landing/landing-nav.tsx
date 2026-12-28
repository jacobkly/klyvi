"use client";

import Link from "next/link";
import * as React from "react";

import { KlyviMark } from "@/components/klyvi/klyvi-mark";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { MAIN_HREF } from "./copy";
import { HERO_BUTTON_ID } from "./hero-words";

const LINK =
  "tap-target inline-flex items-center rounded-full px-3 py-1.5 text-sm text-foreground/80 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/30";

/**
 * The marketing nav, as wide as the page. On phones Get started stays out of
 * the way while the hero's own button is on screen, and takes Explore's place
 * once it has scrolled off.
 */
export function LandingNav() {
  const [past, setPast] = React.useState(false);

  React.useEffect(() => {
    const button = document.getElementById(HERO_BUTTON_ID);
    if (!button) return;
    const seen = new IntersectionObserver(([entry]) => {
      // Below the screen is not "scrolled past".
      setPast(!entry.isIntersecting && entry.boundingClientRect.top < 0);
    });
    seen.observe(button);
    return () => seen.disconnect();
  }, []);

  return (
    <header className="pointer-events-none sticky top-0 z-40 px-4 pt-3">
      <div className="pointer-events-auto glass mx-auto flex h-14 max-w-[calc(var(--page-landing)-2rem)] items-center justify-between rounded-full border pr-2 pl-5">
        <Link
          href="/"
          className="tap-target inline-flex items-center gap-2 rounded-full text-[15px] font-semibold tracking-tight text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/30"
        >
          <KlyviMark />
          Klyvi
        </Link>
        <nav aria-label="Main" className="flex items-center gap-1 sm:gap-2">
          <Link href="/explore" className={cn(LINK, past && "max-sm:hidden")}>
            Explore
          </Link>
          <Link href="/signin" className={LINK}>
            Sign in
          </Link>
          <Link
            href={MAIN_HREF}
            className={cn(buttonVariants({ size: "lg" }), !past && "max-sm:hidden")}
          >
            Get started
          </Link>
        </nav>
      </div>
    </header>
  );
}
