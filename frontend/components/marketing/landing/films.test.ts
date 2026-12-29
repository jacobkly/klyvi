import { describe, expect, it } from "vitest";

import { CLOSING, FILMS, HERO, MOODS, picksFor } from "./films";
import type { Scored } from "@/lib/types";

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

  it("has five different films for the first screen, each with a still and a named reason", () => {
    expect(new Set(HERO.map((f) => f.tmdbId)).size).toBe(5);
    for (const film of [...HERO, CLOSING]) {
      expect(film.backdropPath, film.title).toBeTruthy();
      expect(film.reasons[0]?.name, film.title).toBeTruthy();
    }
  });
});
