"use client";

import Image from "next/image";
import * as React from "react";

import { tmdbImage } from "@/lib/tmdb-image";
import { cn } from "@/lib/utils";

import { FILMS } from "./films";

const TWENTY = FILMS.slice(0, 20);

/**
 * How Klyvi starts, in one look: twenty posters in the dark, and the ones you
 * liked light up. It explains the rating deck rather than running it, and it
 * keeps nothing.
 */
export function Twenty({ className }: { className?: string }) {
  const [lit, setLit] = React.useState<ReadonlySet<number>>(new Set());

  function toggle(id: number) {
    setLit((cur) => {
      const next = new Set(cur);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  return (
    <div className={className}>
      <ul
        aria-label="Films you liked"
        className="grid grid-cols-5 gap-1 lg:grid-cols-10 ultrawide:grid-cols-20"
      >
        {TWENTY.map((f) => {
          const on = lit.has(f.tmdbId);
          return (
            <li key={f.tmdbId}>
              <button
                type="button"
                aria-pressed={on}
                aria-label={f.title}
                onClick={() => toggle(f.tmdbId)}
                className="relative block aspect-[2/3] w-full overflow-hidden bg-background outline-none focus-visible:z-10 focus-visible:ring-3 focus-visible:ring-ring"
              >
                <Image
                  src={tmdbImage(f.posterPath)!}
                  alt=""
                  fill
                  sizes="(max-width: 1023px) 20vw, (max-width: 1920px) 10vw, 5vw"
                  className={cn(
                    "object-cover transition-opacity duration-(--dur-slow)",
                    on ? "opacity-100" : "opacity-30 hover:opacity-60"
                  )}
                />
              </button>
            </li>
          );
        })}
      </ul>
      <p
        role="status"
        data-numeric
        className="mx-auto mt-4 w-full max-w-(--page-landing) px-4 font-mono text-sm text-muted-foreground"
      >
        {lit.size} of {TWENTY.length} liked
      </p>
    </div>
  );
}
