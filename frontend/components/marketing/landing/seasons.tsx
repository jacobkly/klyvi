"use client";

import Link from "next/link";
import * as React from "react";

import { ScoreInput } from "@/components/klyvi/score-input";

import { SERIES } from "./films";

const href = (n: number) => `/tv/${SERIES.tmdbId}/season/${n}`;

/** Every season with the app's score control and nothing around it, because the
 *  show's own still is the picture. The scores start at 0, which reads as
 *  "yours to set", and the page keeps none of them. */
export function SeasonScores({ className }: { className?: string }) {
  const [scores, setScores] = React.useState<Record<number, string>>({});
  return (
    <ul aria-label={`${SERIES.title}, every season`} className={className}>
      {SERIES.seasons.map((s) => (
        <li
          key={s.number}
          className="grid grid-cols-[8rem_1fr] items-center gap-4 py-2 ultrawide:grid-cols-[12rem_1fr]"
        >
          <div>
            <Link
              href={href(s.number)}
              className="tap-target inline-flex items-end rounded-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring ultrawide:text-xl"
            >
              Season {s.number}
            </Link>
            <p data-numeric className="text-sm text-foreground/80 ultrawide:text-lg">
              {s.year}, {s.episodes} episodes
            </p>
          </div>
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
