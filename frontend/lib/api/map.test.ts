import { describe, expect, it } from "vitest";

import {
  mapMovie,
  mapPoolEntry,
  mapRanking,
  mapScored,
  mapSearchResults,
  mapSimilar,
  mapStats,
  mapTrackingEntry,
  mapTvSeason,
  mapTvSeries,
  mapUser,
  mapWatchProviders,
} from "./map";
import type {
  WireMovie,
  WireScored,
  WireStats,
  WireTrackingEntry,
  WireTvSeries,
} from "./wire";

/** Verbatim from klyvi/docs/API.md, GET /v1/tracking (season row). */
const SEASON_ROW = {
  id: 19,
  user_id: "abc",
  media_id: 955,
  media_type: "season",
  status: "watching",
  score: null,
  episode_progress: 3,
  notes: null,
  updated_at: "2026-07-28T10:00:00Z",
  tmdb_id: 1396,
  title: "Breaking Bad",
  season_number: 1,
  season_name: "Season 1",
  episode_count: 7,
  poster_path: "/1yeVJox3rjo2jBKrrihIMj7uoS9.jpg",
  backdrop_path: "/x.jpg",
  release_year: 2008,
  release_date: "2008-01-20",
} as WireTrackingEntry;

/** Verbatim from API.md, GET /v1/tracking (movie row). */
const MOVIE_ROW = {
  id: 18,
  user_id: "abc",
  media_id: 142,
  media_type: "movie",
  status: "completed",
  score: 95,
  episode_progress: null,
  notes: null,
  updated_at: "2026-07-27T10:00:00Z",
  tmdb_id: 550,
  title: "Fight Club",
  poster_path: "/pB8BM7pdSp6B6Ih7QZ4DrQ3PmJK.jpg",
  backdrop_path: "/rr7E0NoGKxvbkb89eR1GwfoYjpA.jpg",
  release_year: 1999,
  release_date: "1999-10-15",
  season_number: null,
  season_name: null,
  episode_count: null,
} as WireTrackingEntry;

describe("mapTrackingEntry", () => {
  it("maps the enriched season row", () => {
    const e = mapTrackingEntry(SEASON_ROW);
    expect(e).toMatchObject({
      mediaId: 955,
      mediaType: "season",
      tmdbId: 1396,
      title: "Breaking Bad",
      seasonNumber: 1,
      status: "watching",
      score: null,
      progress: 3,
      year: 2008,
    });
  });

  it("carries the season's episode total, so progress reads 3 / 7", () => {
    expect(mapTrackingEntry(SEASON_ROW).progressTotal).toBe(7);
    expect(mapTrackingEntry(MOVIE_ROW).progressTotal).toBeNull();
  });

  it("leaves the total unknown when the season is not cached", () => {
    expect(
      mapTrackingEntry({ ...SEASON_ROW, episode_count: null }).progressTotal
    ).toBeNull();
  });

  it("maps the movie row with a score and no season fields", () => {
    const e = mapTrackingEntry(MOVIE_ROW);
    expect(e.mediaType).toBe("movie");
    expect(e.score).toBe(95);
    expect(e.seasonNumber).toBeUndefined();
    expect(e.progress).toBeNull();
  });

  it("keeps the release day, which Coming up on home is built from", () => {
    expect(mapTrackingEntry(MOVIE_ROW).releaseDate).toBe("1999-10-15");
    expect(
      mapTrackingEntry({ ...MOVIE_ROW, release_date: null }).releaseDate
    ).toBeNull();
  });

  it("keeps the backdrop, which the profile banner is built from", () => {
    expect(mapTrackingEntry(MOVIE_ROW).backdropPath).toBe(
      "/rr7E0NoGKxvbkb89eR1GwfoYjpA.jpg"
    );
    expect(
      mapTrackingEntry({ ...MOVIE_ROW, backdrop_path: "" }).backdropPath
    ).toBeNull();
  });

  it("survives a cold row whose display fields are all null", () => {
    const e = mapTrackingEntry({
      ...MOVIE_ROW,
      tmdb_id: null,
      title: null,
      poster_path: null,
      release_year: null,
    });
    expect(e.tmdbId).toBe(0);
    expect(e.title).toBe("Untitled");
    expect(e.posterPath).toBeNull();
    expect(e.year).toBeNull();
  });
});

/** Verbatim from the reco feed: flat snake_case, reasons name-omittable. */
const SCORED: WireScored = {
  media_id: 142,
  media_type: "movie",
  tmdb_id: 11423,
  title: "Memories of Murder",
  poster_path: "/74gE8YyApcoUKj4tFPmuTBlAOPK.jpg",
  backdrop_path: "/srGy65EpFp2Fnp1jpVRWWVF4Vox.jpg",
  release_year: 2003,
  vote_average: 8.1,
  overview: "In 1986, in the province of Gyunggi, two detectives hunt a killer.",
  runtime: 131,
  genres: ["Crime", "Drama", "Thriller"],
  score: 1.42,
  reasons: [
    { kind: "keyword", id: 9826, name: "slow-burn" },
    { kind: "genre", id: 18, name: "Drama" },
  ],
};

describe("mapScored", () => {
  it("maps the snake_case feed item with its reasons", () => {
    const s = mapScored(SCORED);
    expect(s).toMatchObject({
      mediaId: 142,
      mediaType: "movie",
      tmdbId: 11423,
      title: "Memories of Murder",
      year: 2003,
      voteAverage: 8.1,
      reasons: [
        { kind: "keyword", id: 9826, name: "slow-burn" },
        { kind: "genre", id: 18, name: "Drama" },
      ],
    });
    // Card details ride along with the feed, no per-pick hydration.
    expect(s.overview).toBe(
      "In 1986, in the province of Gyunggi, two detectives hunt a killer."
    );
    expect(s.runtime).toBe(131);
    expect(s.genres).toEqual(["Crime", "Drama", "Thriller"]);
  });

  it("treats a blank synopsis, zero runtime, and null genres as absent", () => {
    const s = mapScored({ ...SCORED, overview: "", runtime: 0, genres: null });
    expect(s.overview).toBeNull();
    expect(s.runtime).toBeNull();
    expect(s.genres).toEqual([]);
  });

  it("keeps a nameless reason and tolerates null reasons (Tier 0)", () => {
    const s = mapScored({
      ...SCORED,
      reasons: [{ kind: "keyword", id: 42 }],
    });
    expect(s.reasons).toEqual([{ kind: "keyword", id: 42, name: undefined }]);
    expect(mapScored({ ...SCORED, reasons: null }).reasons).toEqual([]);
  });

  it("keeps a because reason, which names a title the user rated", () => {
    const s = mapScored({
      ...SCORED,
      reasons: [{ kind: "because", id: 496243, name: "Parasite" }],
    });
    expect(s.reasons).toEqual([
      { kind: "because", id: 496243, name: "Parasite" },
    ]);
  });

  it("keeps a person reason, which names someone the user likes", () => {
    const s = mapScored({
      ...SCORED,
      reasons: [{ kind: "person", id: 30614, name: "Ryan Gosling" }],
    });
    expect(s.reasons).toEqual([
      { kind: "person", id: 30614, name: "Ryan Gosling" },
    ]);
  });

  it("treats empty display strings and zero year as absent", () => {
    const s = mapScored({
      ...SCORED,
      poster_path: "",
      backdrop_path: "",
      release_year: 0,
      vote_average: 0,
    });
    expect(s.posterPath).toBeNull();
    expect(s.backdropPath).toBeNull();
    expect(s.year).toBeNull();
    expect(s.voteAverage).toBeNull();
  });

  it("keeps a series as tv, with its season count", () => {
    const s = mapScored({
      ...SCORED,
      media_id: 3322,
      media_type: "tv",
      tmdb_id: 46648,
      title: "True Detective",
      runtime: 0,
      season_count: 4,
    });
    expect(s.mediaType).toBe("tv");
    expect(s.tmdbId).toBe(46648);
    expect(s.seasonCount).toBe(4);
    expect(s.runtime).toBeNull();
  });

  it("gives a film no season count", () => {
    expect(mapScored({ ...SCORED, season_count: 0 }).seasonCount).toBeNull();
  });
});

describe("mapMovie", () => {
  const WIRE: WireMovie = {
    movie_id: 496243,
    title: "Parasite",
    overview: "All unemployed, Ki-taek's family takes peculiar interest...",
    tagline: "Act like you own the place.",
    poster_path: "/7IiTTgloJzvGI1TAYymCfbfl3vT.jpg",
    backdrop_path: "/TU9NIjwzjoKPwQHoHshkFcQUCG.jpg",
    release_date: "2019-05-30T00:00:00Z",
    runtime: 133,
    status: "Released",
    original_language: "ko",
    genres: [
      { id: 35, name: "Comedy" },
      { id: 53, name: "Thriller" },
    ],
    production_companies: [{ id: 1, name: "Barunson E&A" }],
    vote_average: 8.5,
    vote_count: 17000,
    keywords: {
      keywords: [
        { id: 10, name: "class differences" },
        { id: 11, name: "con artist" },
      ],
    },
    credits: {
      cast: [
        { id: 20, name: "Song Kang-ho", order: 0 },
        { id: 21, name: "Lee Sun-kyun", order: 1 },
      ],
      crew: [
        { id: 30, name: "Bong Joon-ho", job: "Director" },
        { id: 31, name: "Someone Else", job: "Producer" },
      ],
    },
  };

  it("maps the full movie payload", () => {
    const m = mapMovie(WIRE);
    expect(m).toMatchObject({
      tmdbId: 496243,
      title: "Parasite",
      year: 2019,
      runtime: 133,
      director: "Bong Joon-ho",
      genres: ["Comedy", "Thriller"],
      studio: "Barunson E&A",
      voteAverage: 8.5,
    });
    expect(m.keywords).toHaveLength(2);
    expect(m.cast[0]).toEqual({
      id: 20,
      name: "Song Kang-ho",
      character: null,
      profilePath: null,
    });
    expect(m.language).toBe("Korean");
    expect(m.releaseDate).toBe("2019-05-30T00:00:00Z");
  });

  it("lists the whole cast in billing order, with parts and photos", () => {
    const extras = Array.from({ length: 40 }, (_, i) => ({
      id: 100 + i,
      name: `Extra ${i}`,
      order: 10 + i,
    }));
    const { cast } = mapMovie({
      ...WIRE,
      credits: {
        cast: [
          ...extras,
          { id: 21, name: "Lee Sun-kyun", character: "", order: 1 },
          { id: 20, name: "Song Kang-ho", character: "Ki-taek", profile_path: "/s.jpg", order: 0 },
          { id: 20, name: "Song Kang-ho", character: "The Driver", order: 5 },
        ],
      },
    });
    expect(cast).toHaveLength(42);
    expect(cast[0]).toEqual({
      id: 20,
      name: "Song Kang-ho",
      character: "Ki-taek, The Driver",
      profilePath: "/s.jpg",
    });
    expect(cast[1]).toMatchObject({ name: "Lee Sun-kyun", character: null });
  });

  it("lists each crew member once with all their jobs", () => {
    const { crew } = mapMovie({
      ...WIRE,
      credits: {
        crew: [
          { id: 1, name: "Emma Thomas", job: "Producer" },
          { id: 2, name: "Christopher Nolan", job: "Producer" },
          { id: 2, name: "Christopher Nolan", job: "Screenplay" },
          { id: 2, name: "Christopher Nolan", job: "Director", profile_path: "/n.jpg" },
          { id: 3, name: "A Grip", job: "Grip" },
        ],
      },
    });
    expect(crew).toEqual([
      {
        id: 2,
        name: "Christopher Nolan",
        jobs: ["Director", "Screenplay", "Producer"],
        profilePath: "/n.jpg",
      },
      { id: 1, name: "Emma Thomas", jobs: ["Producer"], profilePath: null },
    ]);
  });

  it("stops at six people for a role, and still gives those six every job", () => {
    const crew = Array.from({ length: 9 }, (_, i) => ({
      id: i,
      name: `P${i}`,
      job: "Producer",
    }));
    const m = mapMovie({ ...WIRE, credits: { crew } });
    expect(m.crew.map((c) => c.id)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it("maps the age rating and the trailer", () => {
    const m = mapMovie({ ...WIRE, certification: "R", trailer_key: "5xH0HfJHsaY" });
    expect(m.certification).toBe("R");
    expect(m.trailerKey).toBe("5xH0HfJHsaY");
    const bare = mapMovie(WIRE);
    expect(bare.certification).toBeNull();
    expect(bare.trailerKey).toBeNull();
  });

  // The key goes into a player URL, so anything but a YouTube id is dropped.
  it("drops a trailer key that isn't a YouTube id", () => {
    for (const key of ["", "short", "5xH0HfJHsaY/../x", "5xH0HfJHsaY?a=1", "https://x.y/z"]) {
      expect(mapMovie({ ...WIRE, trailer_key: key }).trailerKey).toBeNull();
    }
  });

  it("maps the extra facts: studios, countries, languages, money and links", () => {
    const m = mapMovie({
      ...WIRE,
      original_title: "기생충",
      production_companies: [
        { id: 1, name: "Barunson E&A" },
        { id: 2, name: "CJ Entertainment" },
      ],
      production_countries: [{ iso_3166_1: "KR", name: "South Korea" }],
      spoken_languages: [
        { iso_639_1: "ko", english_name: "Korean", name: "한국어/조선말" },
        { iso_639_1: "en", english_name: "English", name: "English" },
      ],
      budget: 11400000,
      revenue: 262133000,
      imdb_id: "tt6751668",
      homepage: "https://www.parasite-movie.com/",
      credits: {
        crew: [
          { id: 30, name: "Bong Joon-ho", job: "Director" },
          { id: 30, name: "Bong Joon-ho", job: "Screenplay" },
          { id: 32, name: "Han Jin-won", job: "Screenplay" },
          { id: 30, name: "Bong Joon-ho", job: "Story" },
        ],
      },
    });
    expect(m).toMatchObject({
      originalTitle: "기생충",
      studios: ["Barunson E&A", "CJ Entertainment"],
      countries: ["South Korea"],
      spokenLanguages: ["Korean", "English"],
      budget: 11400000,
      revenue: 262133000,
      imdbId: "tt6751668",
      homepage: "https://www.parasite-movie.com/",
      directors: [{ name: "Bong Joon-ho" }],
      writers: [{ name: "Bong Joon-ho" }, { name: "Han Jin-won" }],
    });
  });

  it("reads a zero budget or revenue as unknown", () => {
    const m = mapMovie({ ...WIRE, budget: 0, revenue: 0 });
    expect(m.budget).toBeNull();
    expect(m.revenue).toBeNull();
    expect(m.studios).toEqual(["Barunson E&A"]);
    expect(m.countries).toEqual([]);
    expect(m.imdbId).toBeNull();
  });

  it("accepts keywords as a bare array (what the live API stores)", () => {
    const m = mapMovie({
      ...WIRE,
      keywords: [{ id: 99, name: "heist" }],
    });
    expect(m.keywords).toEqual([{ id: 99, name: "heist" }]);
  });

  it("handles a bare cache row with null JSONB fields", () => {
    const m = mapMovie({
      ...WIRE,
      genres: null,
      keywords: null,
      credits: null,
      production_companies: null,
      release_date: null,
      title: null,
      runtime: 0,
    });
    expect(m.title).toBe("Untitled");
    expect(m.genres).toEqual([]);
    expect(m.keywords).toEqual([]);
    expect(m.cast).toEqual([]);
    expect(m.director).toBeNull();
    expect(m.year).toBeNull();
    expect(m.runtime).toBeNull();
  });
});

describe("mapTvSeries", () => {
  const WIRE = {
    tv_id: 1396,
    name: "Breaking Bad",
    overview: "A chemistry teacher...",
    tagline: "Change the equation.",
    poster_path: "/p.jpg",
    backdrop_path: "/b.jpg",
    first_air_date: "2008-01-20T00:00:00Z",
    last_air_date: "2013-09-29T00:00:00Z",
    number_of_episodes: 62,
    number_of_seasons: 5,
    original_language: "en",
    status: "Ended",
    genres: [{ id: 18, name: "Drama" }],
    created_by: [{ id: 66633, name: "Vince Gilligan" }],
    seasons: [
      {
        season_number: 0,
        air_date: null,
        poster_path: "/sp.jpg",
        episode_count: 9,
        name: "Specials",
        overview: "",
      },
      {
        season_number: 1,
        air_date: "2008-01-20",
        poster_path: "/s1.jpg",
        episode_count: 7,
        name: "Season 1",
        overview: "High school chemistry teacher...",
      },
    ],
    vote_average: 8.9,
    vote_count: 12000,
    keywords: { results: [{ id: 15, name: "drug cartel" }] },
    credits: { cast: [{ id: 17419, name: "Bryan Cranston", order: 0 }] },
  } as WireTvSeries;

  it("maps the series with specials filtered out", () => {
    const t = mapTvSeries(WIRE);
    expect(t.title).toBe("Breaking Bad");
    expect(t.creators).toEqual([expect.objectContaining({ name: "Vince Gilligan" })]);
    expect(t.seasons).toHaveLength(1);
    expect(t.seasons[0]).toMatchObject({
      seasonNumber: 1,
      year: 2008,
      episodeCount: 7,
    });
    expect(t.keywords).toEqual([{ id: 15, name: "drug cartel" }]);
    expect(t.year).toBe(2008);
  });

  it("maps networks, type, production and the next and last episodes", () => {
    const t = mapTvSeries({
      ...WIRE,
      original_name: "Breaking Bad",
      networks: [{ id: 174, name: "AMC" }],
      type: "Scripted",
      in_production: true,
      homepage: "https://www.amc.com/shows/breaking-bad",
      production_countries: [{ iso_3166_1: "US", name: "United States of America" }],
      spoken_languages: [{ iso_639_1: "en", english_name: "English", name: "English" }],
      next_episode_to_air: {
        id: 9,
        name: "Felina",
        air_date: "2013-09-29",
        season_number: 5,
        episode_number: 16,
      },
      last_episode_to_air: {
        id: 8,
        name: "Granite State",
        air_date: "2013-09-22",
        season_number: 5,
        episode_number: 15,
      },
    });
    expect(t).toMatchObject({
      originalTitle: "Breaking Bad",
      networks: ["AMC"],
      showType: "Scripted",
      inProduction: true,
      homepage: "https://www.amc.com/shows/breaking-bad",
      countries: ["United States of America"],
      spokenLanguages: ["English"],
      nextEpisode: { season: 5, episode: 16, airDate: "2013-09-29" },
      lastEpisode: { season: 5, episode: 15, airDate: "2013-09-22" },
    });
  });

  it("maps the age rating, trailer and IMDb id", () => {
    const t = mapTvSeries({
      ...WIRE,
      certification: "TV-MA",
      trailer_key: "HhesaQXLuRY",
      imdb_id: "tt0903747",
    });
    expect(t).toMatchObject({
      certification: "TV-MA",
      trailerKey: "HhesaQXLuRY",
      imdbId: "tt0903747",
    });
  });

  it("leaves the episode facts null on a row that lacks them", () => {
    const t = mapTvSeries(WIRE);
    expect(t.certification).toBeNull();
    expect(t.trailerKey).toBeNull();
    expect(t.imdbId).toBeNull();
    expect(t.nextEpisode).toBeNull();
    expect(t.lastEpisode).toBeNull();
    expect(t.networks).toEqual([]);
    expect(t.inProduction).toBe(false);
  });
});

describe("mapUser + mapPoolEntry", () => {
  it("maps the user row, defaulting a null settings blob to {}", () => {
    const u = mapUser({
      id: "uuid-1",
      username: "user_abc12345",
      username_changed_at: null,
      bio: null,
      avatar_url: null,
      banner_url: null,
      birthday: null,
      settings: null,
      notify_premieres: true,
      notify_releases: false,
      is_active: true,
      created_at: "2026-07-01T00:00:00Z",
    });
    expect(u.username).toBe("user_abc12345");
    expect(u.avatarUrl).toBeNull();
    expect(u.birthday).toBeNull();
    expect(u.settings).toEqual({});
    expect(u.notifyPremieres).toBe(true);
    expect(u.notifyReleases).toBe(false);
  });

  it("carries through birthday and the settings blob", () => {
    const u = mapUser({
      id: "u2",
      username: "jacob",
      username_changed_at: "2026-07-20T00:00:00Z",
      bio: "arthouse",
      avatar_url: "https://cdn/a.jpg",
      banner_url: null,
      birthday: "1999-04-12",
      settings: { themeAccent: "blue", textSize: "large" },
      notify_premieres: true,
      notify_releases: true,
      is_active: true,
      created_at: "2026-01-01T00:00:00Z",
    });
    expect(u.birthday).toBe("1999-04-12");
    expect(u.settings).toEqual({ themeAccent: "blue", textSize: "large" });
  });

  it("maps the verbatim pool entry from API.md", () => {
    const p = mapPoolEntry({
      tmdb_id: 680,
      title: "Pulp Fiction",
      poster_path: "/d5iIlFn5s0ImszYzBPb8JPIfbXD.jpg",
      release_year: 1994,
      dimension: "auteur",
    });
    expect(p).toEqual({
      tmdbId: 680,
      title: "Pulp Fiction",
      posterPath: "/d5iIlFn5s0ImszYzBPb8JPIfbXD.jpg",
      releaseYear: 1994,
      dimension: "auteur",
    });
  });
});

describe("mapRanking", () => {
  it("maps a ranking row from API.md", () => {
    const r = mapRanking({
      rank: 1,
      tmdb_id: 238,
      media_id: 12,
      title: "The Godfather",
      year: 1972,
      poster_path: "/3bhkrj58Vtu7enYsRolD1fZdja1.jpg",
      genres: ["Drama", "Crime"],
      score: 8.7,
    });
    expect(r).toEqual({
      rank: 1,
      tmdbId: 238,
      mediaId: 12,
      title: "The Godfather",
      year: 1972,
      posterPath: "/3bhkrj58Vtu7enYsRolD1fZdja1.jpg",
      genres: ["Drama", "Crime"],
      score: 8.7,
    });
  });

  it("null media_id (uncached / TV) and null genres survive", () => {
    const r = mapRanking({
      rank: 4,
      tmdb_id: 999,
      media_id: null,
      title: "Some Series",
      year: null,
      poster_path: null,
      genres: null,
      score: null,
    });
    expect(r.mediaId).toBeNull();
    expect(r.genres).toEqual([]);
    expect(r.score).toBeNull();
  });
});

describe("mapSimilar", () => {
  it("maps a similar-titles item from API.md with its reasons", () => {
    const s = mapSimilar({
      tmdb_id: 272,
      media_id: 10326,
      media_type: "movie",
      title: "Batman Begins",
      year: 2005,
      poster_path: "/sPX89Td70IDDjVr85jdSBb4rWGr.jpg",
      score: 0.411,
      reasons: [
        { kind: "keyword", id: 10044, name: "tragic hero" },
        { kind: "genre", id: 80, name: "Crime" },
      ],
    });
    expect(s).toEqual({
      mediaId: 10326,
      mediaType: "movie",
      tmdbId: 272,
      title: "Batman Begins",
      year: 2005,
      posterPath: "/sPX89Td70IDDjVr85jdSBb4rWGr.jpg",
      reasons: [
        { kind: "keyword", id: 10044, name: "tragic hero" },
        { kind: "genre", id: 80, name: "Crime" },
      ],
    });
  });

  it("links a series to /tv and treats an uncached TMDB fill as absent fields", () => {
    const s = mapSimilar({
      tmdb_id: 60059,
      media_id: null,
      media_type: "tv",
      title: "Better Call Saul",
      year: 0,
      poster_path: "",
      score: 0,
      reasons: null,
    });
    expect(s.mediaType).toBe("tv");
    expect(s.mediaId).toBe(0);
    expect(s.year).toBeNull();
    expect(s.posterPath).toBeNull();
    expect(s.reasons).toEqual([]);
  });
});

describe("mapStats", () => {
  it("camel-cases kpis and defaults null arrays to []", () => {
    const wire: WireStats = {
      kpis: {
        total_films: 284,
        total_seasons: 61,
        episodes_watched: 743,
        days_watched: 38.4,
        days_planned: 6.2,
        mean_score: 78.6,
        score_stddev: 12.4,
      },
      score_distribution: [{ band: "91-100", titles: 39, hours: 88 }],
      release_years: null,
      watch_years: [{ year: 2025, titles: 88, hours: 0 }],
      genres: [{ name: "Drama", count: 96, mean_score: 81.2, hours: 214 }],
      formats: [{ label: "Films", pct: 74 }],
      countries: null,
      activity: [{ date: "2026-08-03", count: 3 }],
    };
    const s = mapStats(wire);
    expect(s.kpis.totalFilms).toBe(284);
    expect(s.kpis.scoreStddev).toBe(12.4);
    expect(s.releaseYears).toEqual([]);
    expect(s.countries).toEqual([]);
    expect(s.genres[0]).toEqual({
      name: "Drama",
      count: 96,
      meanScore: 81.2,
      hours: 214,
    });
    expect(s.activity[0]).toEqual({ date: "2026-08-03", count: 3 });
  });
});

describe("mapSearchResults", () => {
  it("splits a multi response into movies, tv, and people", () => {
    const out = mapSearchResults({
      page: 1,
      total_pages: 1,
      total_results: 3,
      results: [
        {
          id: 550,
          media_type: "movie",
          title: "Fight Club",
          poster_path: "/fc.jpg",
          release_date: "1999-10-15",
          vote_average: 8.4,
        },
        {
          id: 1396,
          media_type: "tv",
          name: "Breaking Bad",
          poster_path: "/bb.jpg",
          first_air_date: "2008-01-20",
        },
        {
          id: 525,
          media_type: "person",
          name: "Christopher Nolan",
          profile_path: "/cn.jpg",
          known_for_department: "Directing",
          known_for: [{ title: "Inception" }, { title: "Interstellar" }],
        },
      ],
    });
    expect(out.movies).toHaveLength(1);
    expect(out.movies[0]).toMatchObject({
      mediaType: "movie",
      tmdbId: 550,
      year: 1999,
    });
    expect(out.tv[0]).toMatchObject({
      mediaType: "tv",
      tmdbId: 1396,
      title: "Breaking Bad",
      year: 2008,
    });
    expect(out.people[0]).toMatchObject({
      tmdbId: 525,
      name: "Christopher Nolan",
      knownFor: ["Inception", "Interstellar"],
    });
  });

  it("treats a typed movie search (no media_type field) as movies", () => {
    const out = mapSearchResults(
      {
        page: 1,
        total_pages: 1,
        total_results: 1,
        results: [
          { id: 496, title: "Oldboy", poster_path: null, release_date: "" },
        ],
      },
      "movie"
    );
    expect(out.movies).toHaveLength(1);
    expect(out.movies[0].year).toBeNull();
  });
});

describe("mapWatchProviders", () => {
  const wire = {
    region: "US",
    regions: ["GB", "US"],
    link: "https://www.themoviedb.org/tv/95396-severance/watch?locale=US",
    stream: [{ provider_id: 350, provider_name: "Apple TV+", logo_path: "/a.jpg" }],
    free: [],
    ads: [],
    rent: [],
    buy: [{ provider_id: 3, provider_name: "Google Play Movies", logo_path: null }],
  };

  it("maps each kind of offer to camelCase", () => {
    const p = mapWatchProviders(wire);
    expect(p.region).toBe("US");
    expect(p.regions).toEqual(["GB", "US"]);
    expect(p.link).toBe(wire.link);
    expect(p.stream).toEqual([{ id: 350, name: "Apple TV+", logoPath: "/a.jpg" }]);
    expect(p.buy[0].logoPath).toBeNull();
    expect(p.rent).toEqual([]);
  });

  it("keeps only a link to TMDB and treats missing lists as empty", () => {
    const p = mapWatchProviders({
      ...wire,
      link: "javascript:alert(1)",
      free: null as unknown as [],
    });
    expect(p.link).toBeNull();
    expect(p.free).toEqual([]);
  });
});

describe("mapTvSeason", () => {
  it("dates the season and lists its episodes in order", () => {
    const s = mapTvSeason({
      tv_id: 95396,
      season_number: 2,
      air_date: "2025-01-17T00:00:00Z",
      name: "Season 2",
      overview: "",
      poster_path: null,
      vote_average: 8.4,
      episodes: [
        { episode_number: 2, name: "Goodbye, Mrs. Selvig", air_date: "2025-01-24", runtime: 49, still_path: "/b.jpg", overview: "" },
        { episode_number: 1, name: "Hello, Ms. Cobel", air_date: "2025-01-17", runtime: 59, still_path: null, overview: "Mark returns." },
        { name: "No number" },
      ],
    });
    expect(s.airDate).toBe("2025-01-17T00:00:00Z");
    expect(s.episodeCount).toBe(3);
    expect(s.episodes).toEqual([
      { number: 1, name: "Hello, Ms. Cobel", airDate: "2025-01-17", runtime: 59, stillPath: null, overview: "Mark returns." },
      { number: 2, name: "Goodbye, Mrs. Selvig", airDate: "2025-01-24", runtime: 49, stillPath: "/b.jpg", overview: null },
    ]);
  });

  it("has no episodes before the season is cached", () => {
    const s = mapTvSeason({
      tv_id: 1, season_number: 1, air_date: null, name: null, overview: null,
      poster_path: null, vote_average: 0, episodes: null,
    });
    expect(s.episodes).toEqual([]);
    expect(s.episodeCount).toBeNull();
  });
});
