import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  getFamily,
  getListPage,
  getMovieCollection,
  getPerson,
  getRankings,
} from "./catalog";
import { apiFetch } from "./http";
import type { WireCollectionMovie, WireFamilyTitle } from "./wire";

vi.mock("./http", () => ({ apiFetch: vi.fn() }));

const fetchMock = vi.mocked(apiFetch);

function part(
  movie_id: number,
  name: string,
  release_date: string | null,
  position: number | null
): WireCollectionMovie {
  return {
    collection_id: 263,
    movie_id,
    name,
    poster_path: `/p${movie_id}.jpg`,
    vote_average: 8,
    position,
    release_date,
  };
}

describe("getMovieCollection", () => {
  beforeEach(() => fetchMock.mockReset());

  it("puts the films in release order with their years, undated last", async () => {
    // TMDB's own order is not release order.
    fetchMock.mockResolvedValueOnce([
      part(49026, "The Dark Knight Rises", "2012-07-17T00:00:00Z", 0),
      part(999, "Untitled sequel", null, 1),
      part(272, "Batman Begins", "2005-06-10T00:00:00Z", 2),
      part(155, "The Dark Knight", "2008-07-14T00:00:00Z", 3),
    ]);
    const films = await getMovieCollection(155);
    expect(films.map((f) => [f.title, f.year])).toEqual([
      ["Batman Begins", 2005],
      ["The Dark Knight", 2008],
      ["The Dark Knight Rises", 2012],
      ["Untitled sequel", null],
    ]);
  });

  it("falls back to TMDB's position for rows cached without dates", async () => {
    fetchMock.mockResolvedValueOnce([part(2, "Second", null, 1), part(1, "First", null, 0)]);
    expect((await getMovieCollection(1)).map((f) => f.tmdbId)).toEqual([1, 2]);
  });

  it("is empty when the film has no collection", async () => {
    fetchMock.mockResolvedValueOnce({ details: "No collection found" });
    expect(await getMovieCollection(550)).toEqual([]);
  });
});

describe("getFamily", () => {
  beforeEach(() => fetchMock.mockReset());

  it("asks for the series' family and maps films and series", async () => {
    const rows: WireFamilyTitle[] = [
      {
        media_type: "tv",
        tmdb_id: 60059,
        title: "Better Call Saul",
        poster_path: "/bcs.jpg",
        release_date: "2015-02-08T00:00:00Z",
      },
      {
        media_type: "movie",
        tmdb_id: 559969,
        title: "El Camino: A Breaking Bad Movie",
        poster_path: null,
        release_date: null,
      },
    ];
    fetchMock.mockResolvedValueOnce(rows);
    const family = await getFamily("tv", 1396);

    expect(fetchMock.mock.calls[0][0]).toBe("/v1/tv/1396/family");
    expect(family).toEqual([
      {
        mediaId: 0,
        mediaType: "tv",
        tmdbId: 60059,
        title: "Better Call Saul",
        posterPath: "/bcs.jpg",
        year: 2015,
      },
      {
        mediaId: 0,
        mediaType: "movie",
        tmdbId: 559969,
        title: "El Camino: A Breaking Bad Movie",
        posterPath: null,
        year: null,
      },
    ]);
  });

  it("is empty when the API has none", async () => {
    fetchMock.mockResolvedValueOnce(null);
    expect(await getFamily("movies", 1)).toEqual([]);
  });
});

describe("getListPage", () => {
  beforeEach(() => fetchMock.mockReset());

  it("asks for one page, leaves anime out only when told, and passes TMDB's page count on", async () => {
    fetchMock.mockResolvedValue({ page: 3, results: [], total_pages: 500, total_results: 10000 });

    expect(await getListPage("movie", "trending", 3, { anime: false })).toEqual({
      items: [],
      page: 3,
      totalPages: 500,
    });
    expect(fetchMock).toHaveBeenLastCalledWith(
      "/v1/movies/?type=trending&page=3&anime=false",
      { signal: undefined }
    );

    await getListPage("tv", "popular", 1, { anime: true });
    expect(fetchMock).toHaveBeenLastCalledWith("/v1/tv/?type=popular&page=1", {
      signal: undefined,
    });
  });
});

describe("getRankings", () => {
  beforeEach(() => fetchMock.mockReset());

  it("sends no query for the first page with anime in", async () => {
    fetchMock.mockResolvedValue(null);
    expect(await getRankings("movies", undefined, { anime: true, page: 1 })).toEqual([]);
    expect(fetchMock).toHaveBeenLastCalledWith("/v1/rankings/movies", { signal: undefined });
  });

  it("names a later page, and anime left out", async () => {
    fetchMock.mockResolvedValue([]);
    await getRankings("tv", undefined, { anime: false, page: 4 });
    expect(fetchMock).toHaveBeenLastCalledWith("/v1/rankings/tv?page=4&anime=false", {
      signal: undefined,
    });

    await getRankings("tv", undefined, { anime: false });
    expect(fetchMock).toHaveBeenLastCalledWith("/v1/rankings/tv?anime=false", {
      signal: undefined,
    });
  });
});

describe("getPerson", () => {
  beforeEach(() => fetchMock.mockReset());

  it("maps the person and their titles, with blanks as null", async () => {
    fetchMock.mockResolvedValue({
      id: 525,
      name: "Christopher Nolan",
      known_for_department: "Directing",
      biography: "  ",
      backdrop_path: "/b.jpg",
      birthday: "1970-07-30",
      deathday: "",
      place_of_birth: "London, England, UK",
      also_known_as: ["Chris Nolan"],
      imdb_id: "nm0634240",
      profile_path: "",
      title_count: 230,
      titles: [
        {
          media_type: "movie",
          tmdb_id: 27205,
          title: "Inception",
          year: 2010,
          poster_path: "/i.jpg",
          popularity: 80,
          release_date: "2010-07-15",
          vote_average: 8.4,
          vote_count: 38000,
          roles: [
            { kind: "directing", name: "Director" },
            { kind: "writing", name: "Writer" },
          ],
        },
        {
          media_type: "tv",
          tmdb_id: 9,
          title: "A Talk Show",
          year: null,
          poster_path: "",
          popularity: 1,
          vote_average: 0,
          vote_count: 0,
          roles: null,
        },
      ],
    });
    const p = await getPerson(525);
    expect(fetchMock).toHaveBeenLastCalledWith("/v1/people/525", {
      allow404: true,
      signal: undefined,
    });
    expect(p).toMatchObject({
      name: "Christopher Nolan",
      knownFor: "Directing",
      biography: null,
      profilePath: null,
      titleCount: 230,
      backdropPath: "/b.jpg",
      birthday: "1970-07-30",
      deathday: null,
      birthplace: "London, England, UK",
      alsoKnownAs: ["Chris Nolan"],
      imdbId: "nm0634240",
    });
    expect(p?.titles[0]).toMatchObject({
      mediaType: "movie",
      tmdbId: 27205,
      releaseDate: "2010-07-15",
      voteAverage: 8.4,
      voteCount: 38000,
      roles: [
        { kind: "directing", name: "Director" },
        { kind: "writing", name: "Writer" },
      ],
    });
    expect(p?.titles[1]).toMatchObject({ mediaType: "tv", posterPath: null,
      year: null,
      voteAverage: null,
      roles: [],
    });
  });

  it("is null for someone TMDB does not know", async () => {
    fetchMock.mockResolvedValue(null);
    expect(await getPerson(999999999)).toBeNull();
  });
});
