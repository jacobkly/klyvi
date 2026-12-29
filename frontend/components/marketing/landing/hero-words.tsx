import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { COPY, MAIN_HREF } from "./copy";

/** The nav watches this one, and offers its own button once it is gone. */
export const HERO_BUTTON_ID = "landing-main-button";

/** The landing's display face (app/(landing)/layout.tsx). Headlines only. */
export const DISPLAY = "font-(family-name:--font-landing-display) text-balance";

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
