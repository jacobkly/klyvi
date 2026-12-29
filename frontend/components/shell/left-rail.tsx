"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import * as React from "react";
import { Compass, House, Library, Search, Sparkles, type LucideIcon } from "lucide-react";

import { KlyviMark } from "@/components/klyvi/klyvi-mark";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { isActive } from "@/lib/nav";
import { modifierLabel, useIsMac } from "@/lib/platform";
import { cn } from "@/lib/utils";
import { UserMenu } from "./user-menu";

const ITEM =
  "flex size-11 items-center justify-center rounded-full outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/30";
const IDLE = "text-muted-foreground hover:bg-muted hover:text-foreground";
const ON = "bg-muted text-violet-text";

const NAV: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/home", label: "Home", icon: House },
  { href: "/explore", label: "Explore", icon: Compass },
  { href: "/library", label: "Library", icon: Library },
];

function Tip({ label, children }: { label: React.ReactNode; children: React.ReactElement }) {
  return (
    <Tooltip>
      <TooltipTrigger render={children} />
      <TooltipContent side="right" sideOffset={8}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

/**
 * Desktop navigation signed in: a short pill at the top left, no taller than
 * what it holds. Klyvi, then the pages and search, then the account. Find
 * next is the one violet control. Past 1080p only the pill's place changes:
 * it leaves the window edge and docks beside the page column. Phones keep
 * the bottom tab bar.
 */
function LeftRail({ onOpenSearch }: { onOpenSearch: () => void }) {
  const pathname = usePathname();
  const isMac = useIsMac();
  const onFind = isActive(pathname, "/find");

  const link = (href: string, label: string, Icon: LucideIcon) => {
    const active = isActive(pathname, href);
    return (
      <Tip key={href} label={label}>
        <Link
          href={href}
          aria-label={label}
          aria-current={active ? "page" : undefined}
          className={cn(ITEM, active ? ON : IDLE)}
        >
          <Icon aria-hidden="true" className="size-5" />
        </Link>
      </Tip>
    );
  };

  const findClass = cn(
    ITEM,
    "bg-primary text-primary-foreground hover:bg-primary/90",
    onFind && "ring-2 ring-violet-text ring-offset-2 ring-offset-background"
  );

  return (
    <>
      <nav
        aria-label="Primary"
        data-slot="left-rail"
        className="glass fixed top-8 left-3 z-40 hidden w-14 flex-col items-center gap-6 rounded-full border py-3 ultrawide:left-(--rail-dock) md:flex [@media(max-height:30rem)]:top-2 [@media(max-height:30rem)]:gap-2"
      >
        <Link
          href="/home"
          aria-label="Klyvi, home"
          className="rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/30"
        >
          <KlyviMark className="size-7" />
        </Link>

        <div className="flex flex-col items-center gap-2">
          {link(NAV[0].href, NAV[0].label, NAV[0].icon)}
          {link(NAV[1].href, NAV[1].label, NAV[1].icon)}
          <Tip label="Find next">
            <Link
              href="/find"
              aria-label="Find next"
              aria-current={onFind ? "page" : undefined}
              className={findClass}
            >
              <Sparkles aria-hidden="true" className="size-5" />
            </Link>
          </Tip>
          {link(NAV[2].href, NAV[2].label, NAV[2].icon)}
          <Tip
            label={
              <span className="flex items-center gap-2">
                Search
                {isMac != null ? (
                  <kbd className="font-mono text-[10px] opacity-70">
                    {modifierLabel(isMac)}
                    {isMac ? "" : " "}K
                  </kbd>
                ) : null}
              </span>
            }
          >
            <button
              type="button"
              aria-label="Search"
              className={cn(ITEM, IDLE)}
              onClick={onOpenSearch}
            >
              <Search aria-hidden="true" className="size-5" />
            </button>
          </Tip>
        </div>

        <UserMenu side="right" align="end" />
      </nav>
    </>
  );
}

export { LeftRail };
