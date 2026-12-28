import Link from "next/link";

import { cn } from "@/lib/utils";

const ALL = [
  ["a", "The pick"],
  ["b", "The wall"],
  ["c", "One film"],
] as const;

/** For the owner while a direction is being chosen: a switch that stays on
 *  screen, so the three can be flipped between. Goes when one is picked. */
export function DirectionLinks({ here }: { here: "a" | "b" | "c" }) {
  return (
    <>
      {/* Room for the switch, so it never covers the end of the footer. */}
      <div aria-hidden="true" className="h-24" />
      <nav
        aria-label="Landing directions"
        className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4"
      >
        <ul className="pointer-events-auto glass flex gap-1 rounded-full border p-1 text-sm">
          {ALL.map(([id, name]) => (
            <li key={id}>
              <Link
                href={`/landing/${id}`}
                aria-current={id === here ? "page" : undefined}
                className={cn(
                  "flex h-11 items-center gap-2 rounded-full px-4 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
                  "aria-[current=page]:bg-foreground aria-[current=page]:text-background"
                )}
              >
                <span className="font-semibold">{id.toUpperCase()}</span>
                <span className="max-sm:sr-only">{name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
