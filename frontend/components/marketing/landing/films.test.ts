import { describe, expect, it } from "vitest";

import { DAILY, FILMS, MOODS, filmById, filmOfTheDay, picksFor } from "./films";
import type { Scored } from "@/lib/types";

const DAY = 86_400_000;
const has = (film: Scored, names: string[]) => film.genres.some((g) => names.includes(g));

/** What each mood promises, as far as the data can say. */
const RULES: Record<string, (film: Scored) => boolean> = {
  any: () => true,
  short: (f) => f.runtime != null && f.runtime <= 120,
  slow: (f) => has(f, ["Drama"]),
  light: (f) => has(f, ["Comedy", "Romance"]),
  heavy: (f) => has(f, ["Drama", "Crime", "War"]),
  old: (f) => f.year != null && f.year < 2000,
};

describe("landing films", () => {
  it("lists each film once, with a poster", () => {
    expect(new Set(FILMS.map((f) => f.tmdbId)).size).toBe(FILMS.length);
    expect(FILMS.filter((f) => !f.posterPath)).toEqual([]);
  });

  it.each(MOODS.map((m) => m.id))("%s has five picks that fit it, each with a reason", (id) => {
    const picks = picksFor(id);
    expect(new Set(picks.map((p) => p.tmdbId)).size).toBe(5);
    expect(picks.filter((p) => !RULES[id](p)).map((p) => p.title)).toEqual([]);
    expect(picks.filter((p) => p.reasons.length === 0).map((p) => p.title)).toEqual([]);
    expect(picks.filter((p) => !p.overview).map((p) => p.title)).toEqual([]);
  });

  it("gives everyone the same film all day, and the next one tomorrow", () => {
    const morning = 20_000 * DAY;
    expect(filmOfTheDay(0, morning)).toBe(filmOfTheDay(0, morning + DAY - 1));
    expect(filmOfTheDay(1, morning)).toBe(filmOfTheDay(0, morning + DAY));
    expect(filmOfTheDay(1, morning)).not.toBe(filmOfTheDay(0, morning));
  });

  it("has a still and a named reason for every film of the day", () => {
    for (const film of DAILY.map(filmById)) {
      expect(film.backdropPath, film.title).toBeTruthy();
      expect(film.reasons[0]?.name, film.title).toBeTruthy();
    }
  });
});
