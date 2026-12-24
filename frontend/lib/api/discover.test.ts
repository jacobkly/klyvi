import { beforeEach, describe, expect, it, vi } from "vitest";

import { discoverPage, type DiscoverQuery } from "./discover";
import { apiFetch } from "./http";

vi.mock("./http", () => ({ apiFetch: vi.fn() }));

const fetchMock = vi.mocked(apiFetch);

const PLAIN: DiscoverQuery = {
  genres: [],
  yearFrom: null,
  yearTo: null,
  sort: "popular",
  anime: true,
};

describe("discoverPage", () => {
  beforeEach(() => {
    fetchMock.mockReset().mockResolvedValue({
      page: 1,
      results: [],
      total_pages: 1,
      total_results: 0,
    });
  });

  it("leaves the defaults out of the URL", async () => {
    await discoverPage("movie", PLAIN, 1);
    expect(fetchMock.mock.calls[0][0]).toBe("/v1/discover/movie");
  });

  it("sends the genres, years, sort, page and anime", async () => {
    await discoverPage(
      "tv",
      { genres: [35, 18], yearFrom: 1970, yearTo: 1979, sort: "rating", anime: false },
      3
    );
    const url = new URL(String(fetchMock.mock.calls[0][0]), "http://x");
    expect(url.pathname).toBe("/v1/discover/tv");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      genres: "35,18",
      year_from: "1970",
      year_to: "1979",
      sort: "rating",
      page: "3",
      anime: "false",
    });
  });

  it("maps a page of series and how many pages there are", async () => {
    fetchMock.mockResolvedValueOnce({
      page: 2,
      results: [
        {
          id: 1396,
          name: "Breaking Bad",
          first_air_date: "2008-01-20",
          poster_path: "/bb.jpg",
          genre_ids: [18, 80],
          vote_average: 8.9,
          vote_count: 15000,
        },
      ],
      total_pages: 40,
      total_results: 800,
    });
    const p = await discoverPage("tv", PLAIN, 2);
    expect(p.page).toBe(2);
    expect(p.totalPages).toBe(40);
    expect(p.items).toEqual([
      {
        mediaId: 0,
        mediaType: "tv",
        tmdbId: 1396,
        title: "Breaking Bad",
        posterPath: "/bb.jpg",
        year: 2008,
        genreIds: [18, 80],
        voteAverage: 8.9,
        voteCount: 15000,
      },
    ]);
  });
});
