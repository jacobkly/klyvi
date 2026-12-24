import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { COPY, MAIN_HREF } from "./copy";

/** The nav watches this one, and offers its own button once it is gone. */
export const HERO_BUTTON_ID = "landing-main-button";

/** The landing's display face (app/landing/layout.tsx). Headlines only. */
export const DISPLAY = "font-(family-name:--font-landing-display) text-balance";

export function Lead({ className }: { className?: string }) {
  return (
    <p className={cn("text-lg leading-relaxed text-muted-foreground", className)}>
      {COPY.lead}
      <span className="font-medium text-violet-text">{COPY.leadReason}</span>
    </p>
  );
}

export function MainButton({ id, className }: { id?: string; className?: string }) {
  return (
    <Link
      id={id}
      href={MAIN_HREF}
      className={cn(buttonVariants({ size: "touch" }), "h-12 px-6 text-base", className)}
    >
      {COPY.mainButton}
    </Link>
  );
}

const QUIET =
  "tap-target inline-flex items-center rounded-full text-sm text-foreground underline decoration-foreground/30 underline-offset-4 outline-none hover:decoration-foreground focus-visible:ring-3 focus-visible:ring-ring/30";

/** The hero's one button, with the two quieter ways in beside it. Phones have
 *  both in the nav right above, so they stay there and the demo comes sooner. */
export function HeroActions({ className }: { className?: string }) {
  return (
    <div className={className}>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <MainButton id={HERO_BUTTON_ID} className="max-sm:w-full" />
        <Link href="/signin" className={cn(QUIET, "max-sm:hidden")}>
          Sign in
        </Link>
        <Link href="/explore" className={cn(QUIET, "max-sm:hidden")}>
          Browse first
        </Link>
        <p className="w-full text-sm text-muted-foreground">{COPY.accountFirst}</p>
      </div>
    </div>
  );
}
