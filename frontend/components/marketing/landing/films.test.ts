import { describe, expect, it } from "vitest";

import { CLOSING, HERO, MOODS, SERIES, WALL, picksFor } from "./films";
import { STILL_FOCUS } from "./still-focus";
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

const EVERY = [...HERO, ...MOODS.flatMap((m) => m.picks), ...WALL, CLOSING];

describe("landing films", () => {
  it("shows no film twice, anywhere on the page", () => {
    const titles = EVERY.map((f) => f.title);
    expect(titles.filter((t, i) => titles.indexOf(t) !== i)).toEqual([]);
    expect(new Set(EVERY.map((f) => f.tmdbId)).size).toBe(EVERY.length);
  });

  it("names no shown film as the one someone liked", () => {
    const shown = [...EVERY.map((f) => f.title), SERIES.title];
    const liked = EVERY.flatMap((f) => f.reasons.filter((r) => r.kind === "because"));
    expect(liked.filter((r) => shown.includes(r.name!))).toEqual([]);
  });

  it("knows where the subject is in every still, and in no others", () => {
    const stills = [...HERO, ...MOODS.flatMap((m) => m.picks), CLOSING, SERIES].map((f) => f.backdropPath);
    expect(Object.keys(STILL_FOCUS).sort()).toEqual([...stills].sort());
    const off = Object.values(STILL_FOCUS).flat().filter((n) => n <= 0 || n >= 1);
    expect(off).toEqual([]);
  });

  it("has twenty posters for the wall", () => {
    expect(WALL).toHaveLength(20);
    expect(WALL.filter((f) => !f.posterPath)).toEqual([]);
  });

  it.each(MOODS.map((m) => m.id))("%s has five picks that fit it, each with a reason", (id) => {
    const picks = picksFor(id);
    expect(new Set(picks.map((p) => p.tmdbId)).size).toBe(5);
    expect(picks.filter((p) => !RULES[id](p)).map((p) => p.title)).toEqual([]);
    expect(picks.filter((p) => p.reasons.length === 0).map((p) => p.title)).toEqual([]);
    expect(picks.filter((p) => !p.overview || !p.backdropPath).map((p) => p.title)).toEqual([]);
  });

  it("gives each film on the first screen a still and a named reason", () => {
    for (const film of HERO) {
      expect(film.backdropPath, film.title).toBeTruthy();
      expect(film.reasons[0]?.name, film.title).toBeTruthy();
    }
    expect(CLOSING.backdropPath).toBeTruthy();
  });
});
