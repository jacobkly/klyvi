import { describe, expect, it } from "vitest";

import {
  ADVANCED_MOODS,
  FIND_ERAS,
  FIND_GENRES,
  MAX_FIND_GENRES,
  eraSpan,
  forMedia,
  narrowOf,
  normalizeFindAdvanced,
  withGenres,
} from "./find-filters";
import { DEFAULT_PREFS, type FindAdvanced } from "./local-prefs";

/** The subgenres GET /v1/reco/feed takes (klyvi/docs/API.md). */
const API_SUBGENRES = [
  "martial-arts", "superhero", "disaster",
  "road-trip", "survival", "treasure-hunt",
  "stop-motion", "anime",
  "satire", "dark-comedy", "romantic-comedy", "parody", "mockumentary", "teen-comedy",
  "heist", "neo-noir", "gangster", "courtroom", "serial-killer",
  "true-crime", "nature", "music-documentary",
  "coming-of-age", "biography", "sports",
  "fairy-tale", "sword-and-sorcery",
  "period-piece",
  "slasher", "haunted-house", "zombie", "vampire", "werewolf", "found-footage", "folk-horror",
  "musical",
  "whodunit", "detective",
  "time-travel", "space", "cyberpunk", "dystopia", "alien-invasion",
  "psychological-thriller", "revenge", "conspiracy", "spy", "erotic-thriller",
  "spaghetti-western",
];

/** TMDB's film genres, the only ones the feed's ?genres= takes. */
const API_GENRES = [
  28, 12, 16, 35, 80, 99, 18, 10751, 14, 36, 27, 10402, 9648, 10749, 878, 10770, 53, 10752, 37,
];

const CRIME = 80;
const THRILLER = 53;
const HORROR = 27;
const DRAMA = 18;

const adv = (over: Partial<FindAdvanced>): FindAdvanced => ({
  ...DEFAULT_PREFS.findAdvanced,
  ...over,
});

describe("the Advanced Find lists", () => {
  it("offers only genres and subgenres the feed takes, and every subgenre it takes", () => {
    for (const g of FIND_GENRES) expect(API_GENRES).toContain(g.id);
    const slugs = FIND_GENRES.flatMap((g) => g.subgenres.map((s) => s.value));
    expect([...slugs].sort()).toEqual([...API_SUBGENRES].sort());
  });

  it("marks the genres series are never filed under", () => {
    const filmsOnly = FIND_GENRES.filter((g) => !g.tv).map((g) => g.label);
    expect(filmsOnly).toEqual(["History", "Horror", "Music", "Romance", "Thriller"]);
  });

  it("leaves Twentieth century out of the moods, since the era covers it", () => {
    expect(ADVANCED_MOODS).not.toContain("old");
    expect(ADVANCED_MOODS[0]).toBe("any");
  });

  it("offers the eras without a custom span", () => {
    expect(FIND_ERAS.map((e) => e.value)).toEqual([
      "all", "2020", "2010", "2000", "1990", "1980", "1970", "before1970",
    ]);
  });
});

describe("eraSpan", () => {
  it("reads an era as the years it spans", () => {
    expect(eraSpan("all")).toEqual({});
    expect(eraSpan("1990")).toEqual({ from: 1990, to: 1999 });
    expect(eraSpan("2020")).toEqual({ from: 2020, to: 2029 });
    expect(eraSpan("before1970")).toEqual({ to: 1969 });
    expect(eraSpan("nope")).toEqual({});
  });
});

describe("normalizeFindAdvanced", () => {
  it("makes anything unreadable the defaults", () => {
    expect(normalizeFindAdvanced(undefined)).toEqual(DEFAULT_PREFS.findAdvanced);
    expect(normalizeFindAdvanced("crime")).toEqual(DEFAULT_PREFS.findAdvanced);
    expect(normalizeFindAdvanced({ mood: "old", era: "custom", genres: "80" })).toEqual(
      DEFAULT_PREFS.findAdvanced
    );
  });

  it("keeps the known genres, once each, up to the most a search takes", () => {
    const got = normalizeFindAdvanced(adv({ genres: [CRIME, CRIME, 10759, THRILLER, DRAMA, HORROR] }));
    expect(got.genres).toEqual([CRIME, THRILLER, DRAMA]);
    expect(got.genres).toHaveLength(MAX_FIND_GENRES);
  });

  it("drops a subgenre whose genre is not picked", () => {
    const got = normalizeFindAdvanced(adv({ genres: [CRIME], subgenres: ["heist", "slasher", "nope"] }));
    expect(got.subgenres).toEqual(["heist"]);
  });
});

describe("withGenres", () => {
  it("takes a genre's subgenres away with it", () => {
    const picked = adv({ genres: [CRIME, HORROR], subgenres: ["heist", "slasher"] });
    expect(withGenres(picked, [HORROR])).toEqual(adv({ genres: [HORROR], subgenres: ["slasher"] }));
  });
});

describe("forMedia", () => {
  it("takes the films-only choices out for TV", () => {
    const picked = adv({ mood: "short", genres: [CRIME, HORROR], subgenres: ["heist", "slasher"] });
    expect(forMedia(picked, "tv")).toEqual(adv({ genres: [CRIME], subgenres: ["heist"] }));
  });

  it("hands back the same choices when nothing has to go", () => {
    const picked = adv({ genres: [CRIME], subgenres: ["heist"], era: "1990" });
    expect(forMedia(picked, "tv")).toBe(picked);
    const films = adv({ mood: "short", genres: [HORROR] });
    expect(forMedia(films, "movie")).toBe(films);
    expect(forMedia(films, "all")).toBe(films);
  });
});

describe("narrowOf", () => {
  it("is the feed's narrow for the choices, with nothing for what is unset", () => {
    expect(narrowOf(DEFAULT_PREFS.findAdvanced)).toEqual({});
    expect(
      narrowOf(adv({ mood: "heavy", genres: [CRIME, THRILLER], subgenres: ["heist"], era: "1990" }))
    ).toEqual({ genres: [CRIME, THRILLER], subgenres: ["heist"], from: 1990, to: 1999 });
    expect(narrowOf(adv({ era: "before1970" }))).toEqual({ to: 1969 });
  });
});
