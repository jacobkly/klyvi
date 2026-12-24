import { describe, expect, it } from "vitest";

import type { SearchMedia } from "@/lib/api/map";
import { DEFAULT_PREFS, type ExploreFilters } from "@/lib/local-prefs";

import {
  countExploreFilters,
  describeCatalog,
  filterSearch,
  genreQuery,
  isBrowsingCatalog,
  normalizeExploreFilters,
  yearRange,
} from "./explore-filters";

const NONE = DEFAULT_PREFS.exploreFilters;

function f(patch: Partial<ExploreFilters>): ExploreFilters {
  return { ...NONE, ...patch };
}

function item(
  title: string,
  patch: Partial<SearchMedia> = {}
): SearchMedia {
  return {
    mediaId: 0,
    mediaType: "movie",
    tmdbId: title.length,
    title,
    posterPath: null,
    year: 2000,
    genreIds: [],
    voteAverage: null,
    voteCount: 0,
    ...patch,
  };
}

describe("normalizeExploreFilters", () => {
  it("reads an older build's single genre, before 1990 and relevance", () => {
    expect(
      normalizeExploreFilters({ genre: "drama", decade: "older", sort: "relevance" })
    ).toEqual({
      genres: ["drama"],
      decade: "custom",
      yearFrom: null,
      yearTo: 1989,
      sort: "popular",
      media: "movie",
    });
    expect(normalizeExploreFilters({ genre: "all", decade: "1990", sort: "rating" })).toEqual(
      f({ decade: "1990", sort: "rating" })
    );
  });

  it("drops what it does not know and keeps the rest", () => {
    expect(
      normalizeExploreFilters({
        genres: ["romance", "nope", "romance", 7, "western"],
        decade: "1950",
        sort: "loudest",
        media: "radio",
      })
    ).toEqual(f({ genres: ["romance", "western"] }));
    expect(normalizeExploreFilters(null)).toEqual(NONE);
    expect(normalizeExploreFilters("drama")).toEqual(NONE);
  });

  it("turns a backwards span around and treats an empty one as any year", () => {
    expect(
      normalizeExploreFilters(f({ decade: "custom", yearFrom: 1999, yearTo: 1985 }))
    ).toEqual(f({ decade: "custom", yearFrom: 1985, yearTo: 1999 }));
    expect(normalizeExploreFilters(f({ decade: "custom" }))).toEqual(NONE);
    // Years the API refuses are an open end.
    expect(
      normalizeExploreFilters(f({ decade: "custom", yearFrom: 19, yearTo: 1960 }))
    ).toEqual(f({ decade: "custom", yearTo: 1960 }));
  });

  it("forgets a span once a decade is picked", () => {
    expect(
      normalizeExploreFilters(f({ decade: "1970", yearFrom: 1985, yearTo: 1990 }))
    ).toEqual(f({ decade: "1970" }));
  });

  it("keeps the grid's films or series choice", () => {
    expect(normalizeExploreFilters({ media: "tv" }).media).toBe("tv");
  });
});

describe("yearRange", () => {
  it("covers a decade, before 1970 and a custom span", () => {
    expect(yearRange(f({ decade: "1970" }))).toEqual({ from: 1970, to: 1979 });
    expect(yearRange(f({ decade: "before1970" }))).toEqual({ from: null, to: 1969 });
    expect(yearRange(f({ decade: "custom", yearFrom: 1985 }))).toEqual({
      from: 1985,
      to: null,
    });
    expect(yearRange(NONE)).toEqual({ from: null, to: null });
  });
});

describe("countExploreFilters", () => {
  it("counts genre, year and sort once each, and not the films or series tab", () => {
    expect(countExploreFilters(NONE)).toBe(0);
    expect(countExploreFilters(f({ media: "tv" }))).toBe(0);
    expect(
      countExploreFilters(f({ genres: ["drama", "romance"], decade: "1990", sort: "rating" }))
    ).toBe(3);
    expect(isBrowsingCatalog(f({ sort: "title" }))).toBe(true);
    expect(isBrowsingCatalog(NONE)).toBe(false);
  });
});

describe("genreQuery", () => {
  it("maps genres to each catalog's ids, asking once for a shared series genre", () => {
    expect(genreQuery(["action", "adventure", "romance"], "movie")).toEqual({
      ids: [28, 12, 10749],
      missing: [],
    });
    expect(genreQuery(["action", "adventure", "scifi"], "tv")).toEqual({
      ids: [10759, 10765],
      missing: [],
    });
  });

  it("names the genres series do not have", () => {
    expect(genreQuery(["romance", "comedy", "horror"], "tv")).toEqual({
      ids: [35],
      missing: ["Romance", "Horror"],
    });
    expect(genreQuery(["kids"], "movie").missing).toEqual(["Kids"]);
  });
});

describe("filterSearch", () => {
  it("keeps titles with every picked genre", () => {
    const items = [
      item("Both", { genreIds: [35, 10749] }),
      item("Comedy only", { genreIds: [35] }),
    ];
    expect(
      filterSearch(items, "movie", f({ genres: ["comedy", "romance"] })).map((m) => m.title)
    ).toEqual(["Both"]);
  });

  it("matches a series by its own genre ids", () => {
    const show = item("Show", { mediaType: "tv", genreIds: [10765] });
    expect(filterSearch([show], "tv", f({ genres: ["fantasy"] }))).toHaveLength(1);
    expect(filterSearch([show], "tv", f({ genres: ["romance"] }))).toHaveLength(0);
  });

  it("keeps titles within the years, and none without a year", () => {
    const items = [
      item("1975", { year: 1975 }),
      item("1990", { year: 1990 }),
      item("Undated", { year: null }),
    ];
    expect(
      filterSearch(items, "movie", f({ decade: "1970" })).map((m) => m.title)
    ).toEqual(["1975"]);
    expect(
      filterSearch(items, "movie", f({ decade: "custom", yearFrom: 1980 })).map((m) => m.title)
    ).toEqual(["1990"]);
  });

  it("ranks well voted titles first for highest rated", () => {
    const items = [
      item("Few votes", { voteAverage: 10, voteCount: 2 }),
      item("Good", { voteAverage: 7.5, voteCount: 900 }),
      item("Great", { voteAverage: 8.4, voteCount: 5000 }),
    ];
    expect(filterSearch(items, "movie", f({ sort: "rating" })).map((m) => m.title)).toEqual([
      "Great",
      "Good",
      "Few votes",
    ]);
    expect(filterSearch(items, "movie", f({ sort: "votes" })).map((m) => m.title)).toEqual([
      "Great",
      "Good",
      "Few votes",
    ]);
  });

  it("puts undated titles last both ways, and sorts A to Z", () => {
    const items = [
      item("beta", { year: null }),
      item("Alpha", { year: 1999 }),
      item("Gamma", { year: 2010 }),
    ];
    expect(filterSearch(items, "movie", f({ sort: "newest" })).map((m) => m.title)).toEqual([
      "Gamma",
      "Alpha",
      "beta",
    ]);
    expect(filterSearch(items, "movie", f({ sort: "oldest" })).map((m) => m.title)).toEqual([
      "Alpha",
      "Gamma",
      "beta",
    ]);
    expect(filterSearch(items, "movie", f({ sort: "title" })).map((m) => m.title)).toEqual([
      "Alpha",
      "beta",
      "Gamma",
    ]);
  });

  it("keeps the search's order for popular", () => {
    const items = [item("B"), item("A")];
    expect(filterSearch(items, "movie", NONE).map((m) => m.title)).toEqual(["B", "A"]);
  });
});

describe("describeCatalog", () => {
  it("says what the grid holds in one sentence", () => {
    expect(
      describeCatalog(f({ genres: ["romance", "comedy"], decade: "1990", sort: "rating" }), "movie")
    ).toBe("Films with Romance and Comedy, from the 1990s, highest rated first.");
    expect(describeCatalog(f({ genres: ["crime", "drama", "mystery"] }), "tv")).toBe(
      "Series with Crime, Drama and Mystery, most popular first."
    );
    expect(describeCatalog(f({ decade: "before1970", sort: "oldest" }), "movie")).toBe(
      "Films, from before 1970, oldest first."
    );
    expect(
      describeCatalog(f({ decade: "custom", yearFrom: 1985, yearTo: 1995, sort: "title" }), "movie")
    ).toBe("Films, from 1985 to 1995, A to Z.");
    expect(describeCatalog(f({ decade: "custom", yearTo: 1960 }), "movie")).toBe(
      "Films, up to 1960, most popular first."
    );
  });
});
