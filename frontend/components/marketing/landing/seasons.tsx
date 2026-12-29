"use client";

import Image from "next/image";
import Link from "next/link";
import * as React from "react";

import { PosterCard } from "@/components/klyvi/poster-card";
import { ScoreInput } from "@/components/klyvi/score-input";
import { tmdbImage } from "@/lib/tmdb-image";
import { cn } from "@/lib/utils";

import { SERIES } from "./films";

const href = (n: number) => `/tv/${SERIES.tmdbId}/season/${n}`;

/** Every season as a row with the app's score control. The scores start
 *  blank and are the visitor's own. */
export function SeasonRows({ className }: { className?: string }) {
  const [scores, setScores] = React.useState<Record<number, string>>({});
  return (
    <ul aria-label={`${SERIES.title}, every season`} className={cn("divide-y divide-border", className)}>
      {SERIES.seasons.map((s) => (
        <li
          key={s.number}
          className="grid grid-cols-[3rem_1fr] items-center gap-x-4 gap-y-2 py-3 sm:grid-cols-[3rem_minmax(8rem,1fr)_minmax(14rem,1.4fr)] sm:gap-x-6"
        >
          <Link
            href={href(s.number)}
            aria-label={`${SERIES.title} season ${s.number}`}
            className="relative block aspect-[2/3] overflow-hidden rounded-art bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:row-span-2"
          >
            <Image src={tmdbImage(s.posterPath)!} alt="" fill sizes="48px" className="object-cover" />
          </Link>
          <div className="max-sm:flex max-sm:items-baseline max-sm:gap-3">
            <p className="font-medium text-foreground">Season {s.number}</p>
            <p data-numeric className="font-mono text-sm text-muted-foreground">
              {s.year} · {s.episodes} episodes
            </p>
          </div>
          <div className="[&_[data-slot=label]]:sr-only">
            <ScoreInput
              id={`landing-season-${s.number}`}
              label={`Your score for season ${s.number}`}
              value={scores[s.number] ?? ""}
              onChange={(v) => setScores((cur) => ({ ...cur, [s.number]: v }))}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** The same scores with nothing around them, for a page where the show's own
 *  still is the picture. They start at 0, which reads as "yours to set". */
export function SeasonScores({ className }: { className?: string }) {
  const [scores, setScores] = React.useState<Record<number, string>>({});
  return (
    <ul aria-label={`${SERIES.title}, every season`} className={className}>
      {SERIES.seasons.map((s) => (
        <li key={s.number} className="grid grid-cols-[6rem_1fr] items-center gap-4 py-2">
          <Link
            href={href(s.number)}
            className="tap-target inline-flex items-center justify-self-start rounded-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring ultrawide:text-xl"
          >
            Season {s.number}
          </Link>
          <div className="[&_[data-slot=label]]:sr-only">
            <ScoreInput
              id={`landing-season-${s.number}`}
              label={`Your score for season ${s.number}`}
              value={scores[s.number] ?? "0"}
              onChange={(v) => setScores((cur) => ({ ...cur, [s.number]: v }))}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Every season as a poster, the way the series page shows them. Phones
 *  scroll the row sideways inside itself. */
export function SeasonPosters({ className }: { className?: string }) {
  return (
    <ul
      aria-label={`${SERIES.title}, every season`}
      className={cn(
        "no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 py-1 sm:mx-0 sm:grid sm:grid-cols-5 sm:gap-6 sm:overflow-visible sm:px-0",
        className
      )}
    >
      {SERIES.seasons.map((s) => (
        <li key={s.number} className="w-36 shrink-0 snap-start sm:w-auto">
          <PosterCard
            media={{
              mediaId: s.number,
              mediaType: "season",
              tmdbId: SERIES.tmdbId,
              title: SERIES.title,
              posterPath: s.posterPath,
              year: s.year,
              seasonNumber: s.number,
            }}
            variant="below"
            label={`Season ${s.number}`}
            kind={`${s.episodes} episodes`}
            sizes="(max-width: 640px) 144px, 220px"
          />
        </li>
      ))}
    </ul>
  );
}
