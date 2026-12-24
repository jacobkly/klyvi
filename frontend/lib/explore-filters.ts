/**
 * Explore's genre, year and sort filters, read one way everywhere. With no
 * search typed they browse the whole catalog through /v1/discover. With a
 * search typed they narrow what it found, by the same rules.
 */

import type { SearchMedia } from "@/lib/api/map";
import { DEFAULT_PREFS, type ExploreFilters, type ExploreSort } from "@/lib/local-prefs";

export type CatalogKind = "movie" | "tv";

/**
 * UI genres and the TMDB genre ids that count for each, which differ between
 * films and series: series fold action and adventure into one genre, and
 * sci-fi and fantasy into another. An empty list means TMDB files no series
 * (or no film) under it.
 */
export const GENRES: { value: string; label: string; movie: number[]; tv: number[] }[] = [
  { value: "action", label: "Action", movie: [28], tv: [10759] },
  { value: "adventure", label: "Adventure", movie: [12], tv: [10759] },
  { value: "animation", label: "Animation", movie: [16], tv: [16] },
  { value: "comedy", label: "Comedy", movie: [35], tv: [35] },
  { value: "crime", label: "Crime", movie: [80], tv: [80] },
  { value: "documentary", label: "Documentary", movie: [99], tv: [99] },
  { value: "drama", label: "Drama", movie: [18], tv: [18] },
  { value: "family", label: "Family", movie: [10751], tv: [10751] },
  { value: "fantasy", label: "Fantasy", movie: [14], tv: [10765] },
  { value: "history", label: "History", movie: [36], tv: [] },
  { value: "horror", label: "Horror", movie: [27], tv: [] },
  { value: "kids", label: "Kids", movie: [], tv: [10762] },
  { value: "music", label: "Music", movie: [10402], tv: [] },
  { value: "mystery", label: "Mystery", movie: [9648], tv: [9648] },
  { value: "romance", label: "Romance", movie: [10749], tv: [] },
  { value: "scifi", label: "Sci-Fi", movie: [878], tv: [10765] },
  { value: "thriller", label: "Thriller", movie: [53], tv: [] },
  { value: "tvmovie", label: "TV movie", movie: [10770], tv: [] },
  { value: "war", label: "War", movie: [10752], tv: [10768] },
  { value: "western", label: "Western", movie: [37], tv: [37] },
];

/** The API takes at most this many genres in one query. */
export const MAX_GENRES = 8;

/** The years the API accepts. */
export const MIN_YEAR = 1870;
export const MAX_YEAR = 2100;

// A list, not an object: an object puts number-like keys ("2020") first,
// whatever order they are written in.
export const DECADES: { value: string; label: string }[] = [
  { value: "all", label: "Any year" },
  { value: "2020", label: "2020s" },
  { value: "2010", label: "2010s" },
  { value: "2000", label: "2000s" },
  { value: "1990", label: "1990s" },
  { value: "1980", label: "1980s" },
  { value: "1970", label: "1970s" },
  { value: "before1970", label: "Before 1970" },
  { value: "custom", label: "Custom" },
];

export const SORTS: { value: ExploreSort; label: string; phrase: string }[] = [
  { value: "popular", label: "Popular", phrase: "most popular first" },
  { value: "rating", label: "Highest rated", phrase: "highest rated first" },
  { value: "votes", label: "Most rated", phrase: "most rated first" },
  { value: "newest", label: "Newest", phrase: "newest first" },
  { value: "oldest", label: "Oldest", phrase: "oldest first" },
  { value: "title", label: "A to Z", phrase: "A to Z" },
];

const DEFAULTS = DEFAULT_PREFS.exploreFilters;

function yearOrNull(v: unknown): number | null {
  return typeof v === "number" && Number.isInteger(v) && v >= MIN_YEAR && v <= MAX_YEAR
    ? v
    : null;
}

/**
 * A stored value made whole: from an older build (one `genre`, "older" for
 * before 1990, "relevance" for the search's own order), from another browser,
 * or a panel's draft on Save. A custom span with neither end set is any year,
 * and one written backwards is turned around.
 */
export function normalizeExploreFilters(raw: unknown): ExploreFilters {
  const r = (raw !== null && typeof raw === "object" ? raw : {}) as Record<string, unknown>;

  const listed: unknown[] = Array.isArray(r.genres)
    ? r.genres
    : typeof r.genre === "string"
      ? [r.genre]
      : [];
  const genres = [
    ...new Set(
      listed.filter((g): g is string => GENRES.some((x) => x.value === g))
    ),
  ].slice(0, MAX_GENRES);

  let decade =
    typeof r.decade === "string" && DECADES.some((o) => o.value === r.decade)
      ? r.decade
      : DEFAULTS.decade;
  let yearFrom = yearOrNull(r.yearFrom);
  let yearTo = yearOrNull(r.yearTo);
  if (r.decade === "older") {
    decade = "custom";
    yearFrom = null;
    yearTo = 1989;
  }
  if (decade !== "custom") {
    yearFrom = null;
    yearTo = null;
  } else if (yearFrom == null && yearTo == null) {
    decade = "all";
  } else if (yearFrom != null && yearTo != null && yearFrom > yearTo) {
    [yearFrom, yearTo] = [yearTo, yearFrom];
  }

  const sort = SORTS.find((s) => s.value === r.sort)?.value ?? DEFAULTS.sort;
  const media = r.media === "tv" ? "tv" : "movie";
  return { genres, decade, yearFrom, yearTo, sort, media };
}

/** The first and last year a title may come out in. Null is an open end. */
export function yearRange(f: ExploreFilters): { from: number | null; to: number | null } {
  if (f.decade === "all") return { from: null, to: null };
  if (f.decade === "before1970") return { from: null, to: 1969 };
  if (f.decade === "custom") return { from: f.yearFrom, to: f.yearTo };
  const first = Number(f.decade);
  return { from: first, to: first + 9 };
}

/** How many of genre, year and sort are set, for the Filters button. */
export function countExploreFilters(f: ExploreFilters): number {
  return (
    (f.genres.length > 0 ? 1 : 0) +
    (f.decade !== DEFAULTS.decade ? 1 : 0) +
    (f.sort !== DEFAULTS.sort ? 1 : 0)
  );
}

/** Any filter set turns the browse rails into one catalog grid. */
export function isBrowsingCatalog(f: ExploreFilters): boolean {
  return countExploreFilters(f) > 0;
}

/** The TMDB genre ids a kind's query needs, and the picked genres that kind
 *  does not have (which leave nothing to show, since a title needs them all). */
export function genreQuery(
  values: string[],
  kind: CatalogKind
): { ids: number[]; missing: string[] } {
  const ids = new Set<number>();
  const missing: string[] = [];
  for (const v of values) {
    const g = GENRES.find((x) => x.value === v);
    if (!g) continue;
    if (g[kind].length === 0) missing.push(g.label);
    // A series genre that stands for two picks (action and adventure) is
    // asked for once.
    else ids.add(g[kind][0]);
  }
  return { ids: [...ids], missing };
}

/** Search results under the filters: every picked genre, within the years,
 *  in the chosen order. Popular keeps the search's own order. */
export function filterSearch(
  items: SearchMedia[],
  kind: CatalogKind,
  f: ExploreFilters
): SearchMedia[] {
  const wanted = f.genres.flatMap((v) => GENRES.filter((g) => g.value === v));
  let r = items.filter((m) =>
    wanted.every((g) => g[kind].some((id) => m.genreIds.includes(id)))
  );
  const { from, to } = yearRange(f);
  if (from != null || to != null) {
    r = r.filter(
      (m) => m.year != null && (from == null || m.year >= from) && (to == null || m.year <= to)
    );
  }
  return sortSearch(r, f.sort);
}

/** Votes a search result needs before its average counts as a rating. */
const RATED_VOTES = 20;

function sortSearch(items: SearchMedia[], sort: ExploreSort): SearchMedia[] {
  const byYear = (dir: 1 | -1) => (a: SearchMedia, b: SearchMedia) => {
    // Undated titles last, whichever way the years run.
    if (a.year == null || b.year == null) return (a.year == null ? 1 : 0) - (b.year == null ? 1 : 0);
    return (a.year - b.year) * dir;
  };
  const rated = (m: SearchMedia) => (m.voteCount >= RATED_VOTES ? 1 : 0);
  switch (sort) {
    case "rating":
      return [...items].sort(
        (a, b) => rated(b) - rated(a) || (b.voteAverage ?? 0) - (a.voteAverage ?? 0)
      );
    case "votes":
      return [...items].sort((a, b) => b.voteCount - a.voteCount);
    case "newest":
      return [...items].sort(byYear(-1));
    case "oldest":
      return [...items].sort(byYear(1));
    case "title":
      return [...items].sort((a, b) =>
        a.title.localeCompare(b.title, undefined, { sensitivity: "base" })
      );
    default:
      return items;
  }
}

function listOf(words: string[]): string {
  if (words.length <= 1) return words.join("");
  return `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
}

function yearsPhrase(f: ExploreFilters): string | null {
  if (f.decade === "all") return null;
  if (f.decade === "before1970") return "from before 1970";
  if (f.decade === "custom") {
    const { from, to } = yearRange(f);
    if (from != null && to != null) return from === to ? `from ${from}` : `from ${from} to ${to}`;
    if (from != null) return `from ${from} on`;
    if (to != null) return `up to ${to}`;
    return null;
  }
  return `from the ${f.decade}s`;
}

/** The catalog grid's filters in one sentence, such as "Films with Romance
 *  and Comedy, from the 1990s, highest rated first." */
export function describeCatalog(f: ExploreFilters, kind: CatalogKind): string {
  const labels = f.genres.flatMap((v) => GENRES.filter((g) => g.value === v).map((g) => g.label));
  const noun = kind === "movie" ? "Films" : "Series";
  const parts = [
    labels.length > 0 ? `${noun} with ${listOf(labels)}` : noun,
    yearsPhrase(f),
    SORTS.find((s) => s.value === f.sort)?.phrase ?? null,
  ].filter((p): p is string => p != null);
  return `${parts.join(", ")}.`;
}
