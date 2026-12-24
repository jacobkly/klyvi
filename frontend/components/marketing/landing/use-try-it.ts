"use client";

import * as React from "react";

import { getMovie } from "@/lib/api/catalog";
import { formatRuntime } from "@/lib/mock-media";

import { MOODS, picksFor, type LandingMood } from "./films";

/**
 * The state behind the landing demo: a mood, its five sample picks, and where
 * the visitor is in them. Kept apart from the panel so a direction can put
 * the moods, the panel and the artwork in different places. Nothing here
 * writes anywhere.
 */
export function useTryIt() {
  const [mood, setMoodState] = React.useState<LandingMood>("any");
  const [index, setIndex] = React.useState(0);
  const [dir, setDir] = React.useState<1 | -1>(1);
  const [hint, setHint] = React.useState<string | null>(null);
  const [scores, setScores] = React.useState<ReadonlyMap<number, number>>(new Map());

  // Today's TMDB scores, when the API answers. Only the score is replaced: it
  // keeps its width, so nothing on the page moves when it lands.
  React.useEffect(() => {
    let live = true;
    const ids = (MOODS.find((m) => m.id === mood) ?? MOODS[0]).picks;
    Promise.allSettled(ids.map((id) => getMovie(id))).then((results) => {
      if (!live) return;
      setScores((cur) => {
        const next = new Map(cur);
        results.forEach((r, i) => {
          if (r.status === "fulfilled" && r.value?.voteAverage) {
            next.set(ids[i], r.value.voteAverage);
          }
        });
        return next;
      });
    });
    return () => {
      live = false;
    };
  }, [mood]);

  const picks = picksFor(mood).map((p) => ({
    ...p,
    voteAverage: scores.get(p.tmdbId) ?? p.voteAverage,
  }));
  const pick = picks[index];

  function setMood(next: LandingMood) {
    setMoodState(next);
    setIndex(0);
    setDir(1);
    setHint(null);
  }

  function goTo(next: number) {
    if (next < 0 || next >= picks.length) return;
    setHint(null);
    setDir(next > index ? 1 : -1);
    setIndex(next);
  }

  /** Say what a button does with an account, and move on to the next pick. */
  function act(says: string) {
    if (index < picks.length - 1) goTo(index + 1);
    setHint(says);
  }

  return {
    mood,
    setMood,
    picks,
    pick,
    index,
    dir,
    goTo,
    act,
    hint,
    say: setHint,
    length: pick.runtime != null ? formatRuntime(pick.runtime) : null,
  };
}

export type TryIt = ReturnType<typeof useTryIt>;
