import { describe, expect, it } from "vitest";

import type { LibraryEntry, Person, PersonRole, PersonTitle } from "@/lib/types";

import {
  arrange,
  knownForLine,
  mineByTitle,
  personFacts,
  roleCounts,
  roleKinds,
  rolesText,
  searchLine,
  yearsBetween,
  youAndThem,
} from "./person";

const TODAY = "2026-12-29";

function made(tmdbId: number, over: Partial<PersonTitle> = {}): PersonTitle {
  return {
    mediaId: 0,
    mediaType: "movie",
    tmdbId,
    title: `T${tmdbId}`,
    year: 2000,
    releaseDate: "2000-01-01",
    posterPath: null,
    popularity: 1,
    voteAverage: null,
    voteCount: 0,
    roles: [],
    ...over,
  };
}

function entry(e: Partial<LibraryEntry>): LibraryEntry {
  return {
    mediaType: "movie",
    status: "completed",
    score: null,
    updatedAt: "2026-01-01T00:00:00Z",
    ...e,
  } as LibraryEntry;
}

const acting = (name: string | null): PersonRole => ({ kind: "acting", name });
const ids = (ts: PersonTitle[]) => ts.map((t) => t.tmdbId);
const never = () => false;

describe("the lines under a name", () => {
  const found = (department: string | null, knownFor: string[]) =>
    searchLine({ tmdbId: 1, name: "A", profilePath: null, department, knownFor });

  it("says what they do and what for", () => {
    expect(found("Acting", ["Drive", "Barbie", "La La Land"])).toBe(
      "Acting, known for Drive and Barbie"
    );
    expect(found("Acting", ["Drive", "Drive"])).toBe("Acting, known for Drive");
    expect(found("Acting", [])).toBe("Acting");
    expect(found("Crew", ["Drive"])).toBe("Known for Drive");
    expect(found(null, [])).toBeNull();
  });

  it("leaves out a department that says nothing", () => {
    expect(knownForLine("Directing")).toBe("Known for directing");
    expect(knownForLine("Crew")).toBeNull();
    expect(knownForLine(null)).toBeNull();
  });
});

describe("yearsBetween", () => {
  it.each([
    ["1980-11-12", "2026-12-29", 46],
    ["1980-12-29", "2026-12-29", 46],
    ["1980-12-30", "2026-12-29", 45],
    ["2030-01-01", "2026-12-29", null],
    ["", "2026-12-29", null],
  ])("%s to %s: %s", (from, to, years) => {
    expect(yearsBetween(from, to)).toBe(years);
  });
});

describe("personFacts", () => {
  const P: Person = {
    id: 30614,
    name: "Ryan Gosling",
    knownFor: "Acting",
    biography: null,
    profilePath: null,
    backdropPath: null,
    birthday: "1980-11-12",
    deathday: null,
    birthplace: "London, Ontario, Canada",
    alsoKnownAs: ["A", "B", "C", "D"],
    imdbId: "nm0331516",
    titles: [],
    titleCount: 50,
  };
  const value = (p: Person, label: string) =>
    personFacts(p, TODAY).find((f) => f.label === label)?.value;

  it("gives an age to the living at birth and to the dead at death", () => {
    expect(value(P, "Born")).toMatch(/1980 \(age 46\)$/);
    const dead = { ...P, deathday: "2020-01-01" };
    expect(value(dead, "Born")).toMatch(/1980$/);
    expect(value(dead, "Died")).toMatch(/2020 \(age 39\)$/);
  });

  it("cuts the other names and leaves out what is missing", () => {
    expect(value(P, "Also known as")).toBe("A, B, C");
    const bare = { ...P, birthday: null, birthplace: null, alsoKnownAs: [], titleCount: 0 };
    expect(personFacts(bare, TODAY).map((f) => f.label)).toEqual(["Known for", "Links"]);
  });

  it("links out, and only to an IMDb id that looks like one", () => {
    const links = (p: Person) =>
      personFacts(p, TODAY).find((f) => f.label === "Links")?.links?.map((l) => l.label);
    expect(links(P)).toEqual(["IMDb", "TMDB"]);
    expect(links({ ...P, imdbId: "../evil" })).toEqual(["TMDB"]);
  });

  const WORK = [
    made(1, { title: "Hit", releaseDate: "2000-05-01", voteAverage: 8.24, voteCount: 900 }),
    made(2, { title: "Debut", releaseDate: "1990-01-01", voteAverage: 6, voteCount: 80 }),
    made(3, { title: "Fan Pick", releaseDate: "2010-01-01", voteAverage: 10, voteCount: 2 }),
    made(4, { title: "Late Show", mediaType: "tv", releaseDate: "1980-01-01", voteAverage: 9, voteCount: 900, roles: [acting("Self - Guest")] }),
    made(5, { title: "Lately", mediaType: "tv", releaseDate: "2025-01-01" }),
    made(6, { title: "Later", releaseDate: "2028-01-01" }),
    made(7, { title: "Soon", releaseDate: "2027-02-12" }),
    made(8, { title: "Someday", releaseDate: null, year: null }),
  ];
  const withWork = (titles: PersonTitle[], titleCount = titles.length) => ({
    ...P,
    titles,
    titleCount,
  });
  const fact = (p: Person, label: string) => {
    const f = personFacts(p, TODAY).find((x) => x.label === label);
    return f && [f.value, f.href];
  };

  it("sums up their work, leaving out talk shows and a handful of votes", () => {
    const p = withWork(WORK);
    expect(value(p, "Titles on Klyvi")).toBe("6 films, 2 series");
    expect(fact(p, "Highest rated")).toEqual(["Hit (82 average)", "/movie/1"]);
    expect(fact(p, "Oldest on Klyvi")).toEqual(["Debut (1990)", "/movie/2"]);
    expect(fact(p, "Newest on Klyvi")).toEqual(["Lately (2025)", "/tv/5"]);
    expect(fact(p, "Coming up")).toEqual(["Soon (12 Feb 2027)", "/movie/7"]);
  });

  it("counts one film as one film, and has nothing to compare it with", () => {
    const p = withWork([WORK[0]]);
    expect(value(p, "Titles on Klyvi")).toBe("1 film");
    expect(personFacts(p, TODAY).map((f) => f.label)).not.toEqual(
      expect.arrayContaining(["Highest rated"])
    );
    expect(fact(p, "Oldest on Klyvi")).toBeUndefined();
    expect(fact(p, "Newest on Klyvi")).toBeUndefined();
  });

  it("claims no oldest or highest when the list was cut", () => {
    const p = withWork(WORK, 230);
    expect(value(p, "Titles on Klyvi")).toBe(230);
    for (const label of ["Highest rated", "Oldest on Klyvi", "Newest on Klyvi", "Coming up"]) {
      expect(fact(p, label)).toBeUndefined();
    }
  });
});

describe("roleCounts", () => {
  it("counts a title once in each kind of work", () => {
    const titles = [
      made(1, { roles: [acting("Cobb"), acting("Dom"), { kind: "crew", name: "Producer" }] }),
      made(2, { roles: [acting("Noah")] }),
      made(3),
    ];
    expect(roleCounts(titles)).toEqual({ all: 3, acting: 2, directing: 0, writing: 0, crew: 1 });
  });
});

describe("arrange", () => {
  const TITLES = [
    made(1, { title: "Old Hit", releaseDate: "1999-05-01", voteAverage: 7, voteCount: 900, roles: [acting("Cobb")] }),
    made(2, { title: "A Show", releaseDate: "2015-01-01", voteAverage: 9.9, voteCount: 3, roles: [{ kind: "writing", name: "Creator" }] }),
    made(3, { title: "Undated", releaseDate: null, year: null }),
    made(4, { title: "New One", releaseDate: "2024-01-01", voteAverage: 8, voteCount: 50, roles: [{ kind: "directing", name: "Director" }] }),
  ];

  it("sorts five ways", () => {
    expect(ids(arrange(TITLES, "all", "popular"))).toEqual([1, 2, 3, 4]);
    expect(ids(arrange(TITLES, "all", "newest"))).toEqual([4, 2, 1, 3]);
    expect(ids(arrange(TITLES, "all", "oldest"))).toEqual([1, 2, 4, 3]);
    expect(ids(arrange(TITLES, "all", "title"))).toEqual([2, 4, 1, 3]);
  });

  it("puts a rating from a handful of votes under the real ones", () => {
    expect(ids(arrange(TITLES, "all", "rated"))).toEqual([4, 1, 2, 3]);
  });

  it("keeps to one kind of work", () => {
    expect(ids(arrange(TITLES, "directing", "popular"))).toEqual([4]);
    expect(roleKinds(TITLES)).toEqual(["acting", "directing", "writing"]);
  });

  it("names only the open tab's roles", () => {
    const both = made(9, { roles: [acting("Cobb"), { kind: "crew", name: "Producer" }, acting(null)] });
    expect(rolesText(both, "all")).toBe("Cobb, Producer");
    expect(rolesText(both, "crew")).toBe("Producer");
    expect(rolesText(made(8, { roles: [acting(null)] }), "all")).toBeUndefined();
  });
});

describe("mineByTitle", () => {
  it("speaks for a series with its latest season, unless that one is finished", () => {
    const mine = mineByTitle([
      entry({ tmdbId: 1, score: 80 }),
      entry({ mediaType: "season", tmdbId: 2 }),
      entry({ mediaType: "season", tmdbId: 2, status: "watching", updatedAt: "2026-02-01T00:00:00Z" }),
      entry({ mediaType: "season", tmdbId: 5 }),
    ]);
    expect(mine.get("movie:1")).toEqual({ status: "completed", score: 80 });
    expect(mine.get("tv:2")).toEqual({ status: "watching", score: null });
    expect(mine.has("tv:5")).toBe(false);
  });
});

describe("youAndThem", () => {
  it("counts what is out and seen, and averages your scores", () => {
    const titles = [made(1), made(2), made(3, { releaseDate: "2027-05-01" }), made(4, { mediaType: "tv" })];
    const you = youAndThem(
      titles,
      [
        entry({ tmdbId: 1, score: 90 }),
        entry({ mediaType: "season", tmdbId: 4, score: 60 }),
        entry({ mediaType: "season", tmdbId: 4, score: 80 }),
      ],
      (t) => t.mediaType === "tv",
      TODAY
    );
    expect(you).toMatchObject({ out: 3, seen: 2, average: 80, scored: 2 });
    expect(you.next).toMatchObject({ title: { tmdbId: 2 }, why: "popular" });
  });

  it("puts a started title first, then the watchlist, then the most popular", () => {
    const titles = [made(1), made(2), made(3)];
    const planned = entry({ tmdbId: 2, status: "planning" });
    const watching = entry({ tmdbId: 3, status: "watching" });
    const next = (es: LibraryEntry[]) => youAndThem(titles, es, never, TODAY).next;
    expect(next([planned, watching])).toMatchObject({ title: { tmdbId: 3 }, why: "started" });
    expect(next([planned])).toMatchObject({ title: { tmdbId: 2 }, why: "planned" });
    expect(next([])).toMatchObject({ title: { tmdbId: 1 }, why: "popular" });
  });

  it("never puts forward a dropped title, an unreleased one, or a talk show", () => {
    const titles = [
      made(1),
      made(2, { releaseDate: "2027-05-01" }),
      made(3, { roles: [acting("Self - Guest")] }),
      made(4, { releaseDate: null }),
    ];
    const dropped = entry({ tmdbId: 1, status: "dropped" });
    expect(youAndThem(titles, [dropped], never, TODAY).next).toBeNull();
  });
});
