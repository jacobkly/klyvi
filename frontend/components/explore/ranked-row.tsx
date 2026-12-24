"use client";

import Image from "next/image";
import Link from "next/link";
import { Film } from "lucide-react";

import { WatchedMark } from "@/components/klyvi/watched-mark";
import type { Ranking } from "@/lib/types";
import { cn } from "@/lib/utils";
import { tmdbImage } from "@/lib/tmdb-image";

/**
 * One row of a top list: rank numeral, poster thumb, title block,
 * community score. The rank column is fixed-width mono so 7, 42, and 100
 * all sit on the same grid. A long title takes a second line, and phones
 * drop the "/ 100" to give it the room. The whole row links to the title. A title the
 * user has seen through gets the watched check on its thumb.
 */
export function RankedRow({
  item,
  kind,
  deep = false,
}: {
  item: Ranking;
  kind: "movies" | "tv";
  /** The list goes past #999, so the rank column holds four digits. */
  deep?: boolean;
}) {
  const href =
    kind === "movies" ? `/movie/${item.tmdbId}` : `/tv/${item.tmdbId}`;

  return (
    <li>
      <Link
        href={href}
        className="flex items-center gap-3 rounded-lg bg-card p-3 ring-1 ring-foreground/10 outline-none transition-colors hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/30 sm:gap-4"
      >
        <span
          data-numeric
          className={cn(
            "shrink-0 text-right font-mono text-sm text-muted-foreground sm:text-lg",
            deep ? "w-11 sm:w-14" : "w-9 sm:w-12"
          )}
        >
          #{item.rank}
        </span>

        <div
          className={cn(
            "relative aspect-[2/3] w-12 shrink-0 overflow-hidden rounded-art",
            !item.posterPath && "flex items-center justify-center bg-muted/60"
          )}
        >
          {item.posterPath ? (
            <Image
              src={tmdbImage(item.posterPath)}
              alt=""
              fill
              sizes="48px"
              className="object-cover"
            />
          ) : (
            <Film
              aria-hidden="true"
              strokeWidth={2}
              className="size-4 text-muted-foreground/60"
            />
          )}
          <WatchedMark
            mediaType={kind === "movies" ? "movie" : "tv"}
            tmdbId={item.tmdbId}
            size="sm"
          />
        </div>

        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-sm font-medium text-foreground">
            {item.title}
          </p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {[item.year, item.genres.slice(0, 3).join(", ")]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>

        {item.score != null ? (
          <span
            data-numeric
            className="shrink-0 font-mono text-sm text-foreground"
          >
            {Math.round(item.score * 10)}
            <span className="hidden text-muted-foreground sm:inline">
              {" "}
              / 100
            </span>
          </span>
        ) : (
          <span
            aria-hidden="true"
            className="shrink-0 font-mono text-sm text-muted-foreground/50"
          >
            –
          </span>
        )}
      </Link>
    </li>
  );
}
