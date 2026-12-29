import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { MediaSummary, Watched } from "@/lib/types";

const session = vi.hoisted(() => ({
  user: null as { id: string } | null,
  loading: false,
}));
vi.mock("@/components/auth/auth-provider", () => ({
  useSession: () => session,
}));

const seen = vi.hoisted(() => ({
  value: { movies: new Set<number>(), tv: new Set<number>() } as Watched,
}));
vi.mock("@/components/klyvi/watched-provider", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/components/klyvi/watched-provider")>()),
  useWatched: () => seen.value,
}));

import { ExploreClient } from "./explore-client";

const getMovieList = vi.fn();
const getTvList = vi.fn();
const getRankings = vi.fn();

vi.mock("@/lib/api/catalog", () => ({
  getMovieList: (...a: unknown[]) => getMovieList(...a),
  getTvList: (...a: unknown[]) => getTvList(...a),
  getRankings: (...a: unknown[]) => getRankings(...a),
  RANKING_PAGE_SIZE: 100,
  RANKING_MAX_PAGE: 10,
}));
const search = vi.fn();
vi.mock("@/lib/api/search", () => ({
  search: (...a: unknown[]) => search(...a),
}));
const discoverPage = vi.fn();
vi.mock("@/lib/api/discover", () => ({
  discoverPage: (...a: unknown[]) => discoverPage(...a),
}));

function media(title: string, tmdbId: number): MediaSummary {
  return {
    mediaId: 0,
    mediaType: "movie",
    tmdbId,
    title,
    posterPath: null,
    year: 2024,
  };
}

// jsdom has no layout, and the rails measure themselves on mount.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

describe("ExploreClient browse rails", () => {
  beforeEach(() => {
    getMovieList.mockReset().mockImplementation(async (type: string) => {
      if (type === "popular") throw new Error("boom");
      if (type === "trending") return [media("Trending Film", 1)];
      return [media("Top Film", 2)];
    });
    getTvList.mockReset().mockResolvedValue([
      { ...media("Popular Series", 3), mediaType: "tv" },
    ]);
    getRankings.mockReset().mockResolvedValue([]);
  });

  // A card with no artwork prints its title in the placeholder too, hence
  // findAllByText.
  it("keeps the other rails when one list fails", async () => {
    render(<ExploreClient />);

    expect(await screen.findAllByText("Trending Film")).not.toHaveLength(0);
    expect(await screen.findAllByText("Top Film")).not.toHaveLength(0);
    expect(await screen.findAllByText("Popular Series")).not.toHaveLength(0);
    // The failed rail says so in place, under its own header.
    expect(
      screen.getByRole("heading", { name: "Popular films" })
    ).toBeInTheDocument();
    expect(
      await screen.findByText("Could not load this list right now.")
    ).toBeInTheDocument();
    expect(screen.queryByText("Could not load the catalog.")).toBeNull();
  });

  it("retries only the rail that failed", async () => {
    render(<ExploreClient />);

    const retry = await screen.findByRole("button", { name: "Try again" });
    getMovieList.mockResolvedValueOnce([media("Popular Film", 4)]);
    retry.click();

    expect(await screen.findAllByText("Popular Film")).not.toHaveLength(0);
    const popularCalls = getMovieList.mock.calls.filter(
      ([type]) => type === "popular"
    );
    const trendingCalls = getMovieList.mock.calls.filter(
      ([type]) => type === "trending"
    );
    expect(popularCalls).toHaveLength(2);
    expect(trendingCalls).toHaveLength(1);
  });
});

describe("ExploreClient search", () => {
  beforeEach(() => {
    getMovieList.mockReset().mockResolvedValue([]);
    getTvList.mockReset().mockResolvedValue([]);
    getRankings.mockReset().mockResolvedValue([]);
    search.mockReset();
  });

  function results(title: string) {
    return {
      movies: [{ ...media(title, 9), genreIds: [], voteAverage: null }],
      tv: [],
      people: [],
    };
  }

  it("has a short placeholder that fits a phone, and a full name", () => {
    render(<ExploreClient />);
    const box = screen.getByRole("textbox", { name: "Search films, shows, actors and directors" });
    expect(box).toHaveAttribute("placeholder", "Search for a film, show, actor or director");
    expect(screen.getByText("Find a title or a person, or browse the catalog.")).toBeInTheDocument();
  });

  it("links people, and puts them first when the search is their name", async () => {
    search.mockResolvedValue({
      ...results("Nolan: A Documentary"),
      people: [
        {
          tmdbId: 525,
          name: "Christopher Nolan",
          profilePath: null,
          department: "Directing",
          knownFor: ["Inception"],
        },
      ],
    });
    render(<ExploreClient />);
    const box = screen.getByRole("textbox", { name: "Search films, shows, actors and directors" });
    await userEvent.type(box, "christopher nolan");

    const person = await screen.findByRole("link", { name: /Christopher Nolan/ });
    expect(person).toHaveAttribute("href", "/person/525");
    const headings = () =>
      screen
        .getAllByRole("heading", { level: 2 })
        .map((h) => h.textContent)
        .filter((t) => t === "Films" || t === "People");
    expect(headings()).toEqual(["People", "Films"]);

    await userEvent.clear(box);
    await userEvent.type(box, "nolan");
    await screen.findByRole("link", { name: /Christopher Nolan/ });
    await waitFor(() => expect(headings()).toEqual(["Films", "People"]));
  });

  it("recovers from a failed search with Try again", async () => {
    search
      .mockRejectedValueOnce(new Error("boom"))
      .mockResolvedValueOnce(results("Parasite"));
    render(<ExploreClient />);

    await userEvent.type(
      screen.getByRole("textbox", { name: "Search films, shows, actors and directors" }),
      "parasite"
    );
    expect(await screen.findByText("Search is not responding.")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findAllByText("Parasite")).not.toHaveLength(0);
    expect(screen.queryByText("Search is not responding.")).toBeNull();
  });

  it("hides the last query's results while the next one is searching", async () => {
    search
      .mockResolvedValueOnce(results("Parasite"))
      .mockReturnValueOnce(new Promise(() => {}));
    render(<ExploreClient />);
    const box = screen.getByRole("textbox", { name: "Search films, shows, actors and directors" });

    await userEvent.type(box, "parasite");
    expect(await screen.findAllByText("Parasite")).not.toHaveLength(0);

    await userEvent.type(box, "s");
    expect(screen.queryByText("Parasite")).toBeNull();
  });

  // #24: the query lives in the URL, so Back, reload and a shared link keep
  // the results.
  it("fills the box and the results from ?q=", async () => {
    search.mockResolvedValue(results("Dune"));
    render(<ExploreClient initialQuery="dune" />);

    expect(
      screen.getByRole("textbox", { name: "Search films, shows, actors and directors" })
    ).toHaveValue("dune");
    expect(await screen.findAllByText("Dune")).not.toHaveLength(0);
    expect(search).toHaveBeenCalledWith("dune", "multi", expect.anything());
  });

  it("writes the query to the URL as it settles", async () => {
    window.history.replaceState(null, "", "/explore?focus=1");
    search.mockResolvedValue(results("Parasite"));
    render(<ExploreClient />);

    await userEvent.type(
      screen.getByRole("textbox", { name: "Search films, shows, actors and directors" }),
      "parasite"
    );
    await screen.findAllByText("Parasite");
    expect(window.location.pathname + window.location.search).toBe(
      "/explore?q=parasite"
    );

    await userEvent.clear(
      screen.getByRole("textbox", { name: "Search films, shows, actors and directors" })
    );
    await waitFor(() => expect(window.location.search).toBe(""));
  });
});

describe("ExploreClient filters", () => {
  beforeEach(() => {
    getMovieList.mockReset().mockResolvedValue([]);
    getTvList.mockReset().mockResolvedValue([]);
    getRankings.mockReset().mockResolvedValue([]);
    discoverPage.mockReset().mockResolvedValue({ items: [], page: 1, totalPages: 1 });
    window.localStorage.clear();
    session.user = null;
    seen.value = { movies: new Set(), tv: new Set() };
  });

  // Both openers are in the page, the sheet for phones first and the panel
  // for wide screens second, one hidden by CSS at each width. jsdom has no
  // CSS, so the tests open the first.
  it("remembers the filters and saves the sheet's changes only on Save", async () => {
    window.localStorage.setItem(
      "klyvi:prefs",
      JSON.stringify({ exploreFilters: { genre: "drama", decade: "all", sort: "relevance" } })
    );
    const user = userEvent.setup();
    render(<ExploreClient />);

    await user.click(screen.getAllByRole("button", { name: "Filters (1)" })[0]);
    expect(await screen.findByRole("button", { name: "Drama", pressed: true })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Reset" }));
    // Reset in the sheet only, so the page (hidden behind it) keeps its filter.
    expect(
      screen.getAllByRole("button", { name: "Filters (1)", hidden: true }).length
    ).toBeGreaterThan(0);

    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(screen.getAllByRole("button", { name: "Filters" }).length).toBeGreaterThan(0)
    );
    expect(JSON.parse(window.localStorage.getItem("klyvi:prefs") ?? "{}").exploreFilters).toEqual({
      genres: [],
      decade: "all",
      yearFrom: null,
      yearTo: null,
      sort: "popular",
      media: "movie",
    });
  });

  it("lists the years newest first, back to the 1970s, then Custom", async () => {
    const user = userEvent.setup();
    render(<ExploreClient />);

    await user.click(screen.getAllByRole("button", { name: "Filters" })[0]);
    const years = within(await screen.findByRole("group", { name: "Year" }))
      .getAllByRole("button")
      .map((b) => b.textContent);
    expect(years).toEqual([
      "Any year",
      "2020s",
      "2010s",
      "2000s",
      "1990s",
      "1980s",
      "1970s",
      "Before 1970",
      "Custom",
    ]);
  });

  it("offers every genre, Romance among them, and takes more than one", async () => {
    const user = userEvent.setup();
    render(<ExploreClient />);

    await user.click(screen.getAllByRole("button", { name: "Filters" })[0]);
    const genre = within(await screen.findByRole("group", { name: "Genre" }));
    expect(genre.getByRole("button", { name: "Any genre", pressed: true })).toBeInTheDocument();
    expect(genre.getAllByRole("button")).toHaveLength(21);

    await user.click(genre.getByRole("button", { name: "Romance" }));
    await user.click(genre.getByRole("button", { name: "Comedy" }));
    expect(genre.getByRole("button", { name: "Romance", pressed: true })).toBeInTheDocument();
    expect(genre.getByRole("button", { name: "Comedy", pressed: true })).toBeInTheDocument();
    expect(genre.getByRole("button", { name: "Any genre", pressed: false })).toBeInTheDocument();

    // Any genre clears the picks.
    await user.click(genre.getByRole("button", { name: "Any genre" }));
    expect(genre.getByRole("button", { name: "Romance", pressed: false })).toBeInTheDocument();
    expect(genre.getByRole("button", { name: "Any genre", pressed: true })).toBeInTheDocument();
  });

  it("takes a custom span of years, either end open", async () => {
    const user = userEvent.setup();
    render(<ExploreClient />);

    await user.click(screen.getAllByRole("button", { name: "Filters" })[0]);
    expect(screen.queryByRole("textbox", { name: "From" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Custom" }));
    await user.type(screen.getByRole("textbox", { name: "From" }), "19a65");
    expect(screen.getByRole("textbox", { name: "From" })).toHaveValue("1965");
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(discoverPage).toHaveBeenCalledWith(
        "movie",
        expect.objectContaining({ yearFrom: 1965, yearTo: null }),
        1,
        expect.anything()
      )
    );
    expect(JSON.parse(window.localStorage.getItem("klyvi:prefs") ?? "{}").exploreFilters).toEqual(
      expect.objectContaining({ decade: "custom", yearFrom: 1965, yearTo: null })
    );
  });

  it("flags a year out of range once four digits are in", async () => {
    const user = userEvent.setup();
    render(<ExploreClient />);

    await user.click(screen.getAllByRole("button", { name: "Filters" })[0]);
    await user.click(await screen.findByRole("button", { name: "Custom" }));
    const to = screen.getByRole("textbox", { name: "To" });
    await user.type(to, "180");
    expect(to).not.toHaveAttribute("aria-invalid");
    await user.type(to, "0");
    expect(to).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Years run from 1870 to 2100.")).toBeInTheDocument();
  });

  it("asks the rails for lists without anime, and with it once let in", async () => {
    const user = userEvent.setup();
    render(<ExploreClient />);

    await waitFor(() =>
      expect(getMovieList).toHaveBeenCalledWith("trending", expect.any(AbortSignal), 1, {
        anime: false,
      })
    );

    await user.click(screen.getAllByRole("button", { name: "Filters" })[0]);
    await user.click(await screen.findByRole("switch"));
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(getMovieList).toHaveBeenCalledWith("trending", expect.any(AbortSignal), 1, {
        anime: true,
      })
    );
    expect(getTvList).toHaveBeenCalledWith("popular", expect.any(AbortSignal), 1, {
      anime: true,
    });
    expect(getRankings).toHaveBeenCalledWith("tv", expect.any(AbortSignal), {
      anime: true,
      page: 1,
    });
    expect(JSON.parse(window.localStorage.getItem("klyvi:prefs") ?? "{}").browseFilters).toEqual({
      watched: "dim",
      anime: true,
    });
  });

  it("dims watched titles in the lists by default, and marks them", async () => {
    session.user = { id: "u1" };
    seen.value = { movies: new Set([1]), tv: new Set() };
    getMovieList.mockImplementation(async (type: string) =>
      type === "trending" ? [media("Seen Film", 1), media("New Film", 5)] : []
    );
    const { container } = render(<ExploreClient />);

    expect(await screen.findAllByText("Seen Film")).not.toHaveLength(0);
    expect(screen.getAllByRole("img", { name: "Watched" })).toHaveLength(1);
    expect(container.querySelector("[data-dim-watched]")).not.toBeNull();
  });

  it("offers the watched choice signed in, and hiding takes them out of the rails", async () => {
    session.user = { id: "u1" };
    seen.value = { movies: new Set([1]), tv: new Set() };
    getMovieList.mockImplementation(async (type: string) =>
      type === "trending" ? [media("Seen Film", 1), media("New Film", 5)] : []
    );
    const user = userEvent.setup();
    render(<ExploreClient />);
    expect(await screen.findAllByText("Seen Film")).not.toHaveLength(0);

    await user.click(screen.getAllByRole("button", { name: "Filters" })[0]);
    expect(await screen.findByRole("group", { name: "Watched" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Hide" }));
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(screen.queryAllByText("Seen Film")).toHaveLength(0));
    expect(screen.getAllByText("New Film").length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: "Filters (1)" }).length).toBeGreaterThan(0);
    expect(JSON.parse(window.localStorage.getItem("klyvi:prefs") ?? "{}").browseFilters).toEqual({
      watched: "hide",
      anime: false,
    });
  });

  it("has no watched choice signed out", async () => {
    const user = userEvent.setup();
    render(<ExploreClient />);

    await user.click(screen.getAllByRole("button", { name: "Filters" })[0]);
    expect(await screen.findByRole("switch")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Watched" })).toBeNull();
  });

  it("leaves search results undimmed, only marked", async () => {
    session.user = { id: "u1" };
    seen.value = { movies: new Set([7]), tv: new Set() };
    search.mockResolvedValue({
      movies: [{ ...media("Searched Film", 7), genreIds: [] }],
      tv: [],
      people: [],
    });
    const user = userEvent.setup();
    render(<ExploreClient />);

    await user.type(screen.getByRole("textbox"), "searched");
    expect(await screen.findAllByText("Searched Film")).not.toHaveLength(0);
    const mark = screen.getAllByRole("img", { name: "Watched" }).at(-1)!;
    expect(mark.closest("[data-dim-watched]")).toBeNull();
  });

  it("shows the top films and series side by side, each with View all", async () => {
    render(<ExploreClient />);

    expect(screen.getByRole("heading", { name: "Top films" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Top series" })).toBeInTheDocument();
    const links = screen
      .getAllByRole("link", { name: /View all/ })
      .map((a) => a.getAttribute("href"));
    expect(links).toEqual(["/explore/top-100-films", "/explore/top-100-tv"]);
    await waitFor(() => expect(getRankings).toHaveBeenCalledTimes(2));
  });
});

describe("ExploreClient catalog", () => {
  beforeEach(() => {
    getMovieList.mockReset().mockResolvedValue([]);
    getTvList.mockReset().mockResolvedValue([]);
    getRankings.mockReset().mockResolvedValue([]);
    search.mockReset();
    discoverPage.mockReset().mockResolvedValue({
      items: [media("Found Film", 11)],
      page: 1,
      totalPages: 1,
    });
    window.localStorage.clear();
    session.user = null;
    seen.value = { movies: new Set(), tv: new Set() };
  });

  function stored(exploreFilters: Record<string, unknown>) {
    window.localStorage.setItem("klyvi:prefs", JSON.stringify({ exploreFilters }));
  }

  it("swaps the rails for one grid of the whole catalog when a filter is on", async () => {
    stored({ genres: ["romance", "comedy"], decade: "1990", sort: "rating", media: "movie" });
    render(<ExploreClient />);

    expect(await screen.findAllByText("Found Film")).not.toHaveLength(0);
    expect(screen.getByRole("region", { name: "Catalog" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Top films" })).toBeNull();
    expect(
      screen.getByText("Films with Romance and Comedy, from the 1990s, highest rated first.")
    ).toBeInTheDocument();
    expect(discoverPage).toHaveBeenCalledWith(
      "movie",
      { genres: [10749, 35], yearFrom: 1990, yearTo: 1999, sort: "rating", anime: false },
      1,
      expect.any(AbortSignal)
    );
  });

  it("keeps the rails with no filter on", async () => {
    render(<ExploreClient />);

    expect(screen.getByRole("heading", { name: "Top films" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Catalog" })).toBeNull();
    expect(discoverPage).not.toHaveBeenCalled();
  });

  it("switches to series with the genres TV files them under, and remembers it", async () => {
    stored({ genres: ["scifi"], decade: "all", sort: "popular", media: "movie" });
    const user = userEvent.setup();
    render(<ExploreClient />);
    await screen.findAllByText("Found Film");

    await user.click(screen.getByRole("tab", { name: "TV" }));
    await waitFor(() =>
      expect(discoverPage).toHaveBeenCalledWith(
        "tv",
        expect.objectContaining({ genres: [10765] }),
        1,
        expect.any(AbortSignal)
      )
    );
    expect(JSON.parse(window.localStorage.getItem("klyvi:prefs") ?? "{}").exploreFilters.media).toBe(
      "tv"
    );
  });

  it("says so when series have no such genre, and offers films", async () => {
    stored({ genres: ["romance"], decade: "all", sort: "popular", media: "tv" });
    const user = userEvent.setup();
    render(<ExploreClient />);

    expect(await screen.findByText("Series have no Romance genre")).toBeInTheDocument();
    expect(discoverPage).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Show films" }));
    await waitFor(() =>
      expect(discoverPage).toHaveBeenCalledWith(
        "movie",
        expect.objectContaining({ genres: [10749] }),
        1,
        expect.any(AbortSignal)
      )
    );
  });

  it("brings the rails back on Clear filters, keeping films or TV", async () => {
    stored({ genres: ["drama"], decade: "all", sort: "popular", media: "tv" });
    const user = userEvent.setup();
    render(<ExploreClient />);
    await screen.findAllByText("Found Film");

    await user.click(
      within(screen.getByRole("region", { name: "Catalog" })).getByRole("button", {
        name: "Clear filters",
      })
    );
    expect(await screen.findByRole("heading", { name: "Top films" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Catalog" })).toBeNull();
    expect(JSON.parse(window.localStorage.getItem("klyvi:prefs") ?? "{}").exploreFilters).toEqual({
      genres: [],
      decade: "all",
      yearFrom: null,
      yearTo: null,
      sort: "popular",
      media: "tv",
    });
  });

  it("narrows a search by the filters instead, and offers to clear them", async () => {
    stored({ genres: ["drama"], decade: "all", sort: "popular", media: "movie" });
    search.mockResolvedValue({
      movies: [
        { ...media("Funny Film", 21), genreIds: [35], voteAverage: 7, voteCount: 500 },
        { ...media("Sad Film", 22), genreIds: [18], voteAverage: 7, voteCount: 500 },
      ],
      tv: [],
      people: [],
    });
    const user = userEvent.setup();
    render(<ExploreClient />);

    await user.type(screen.getByRole("textbox"), "film");
    expect(await screen.findAllByText("Sad Film")).not.toHaveLength(0);
    expect(screen.queryByText("Funny Film")).toBeNull();
    // The search takes over from the grid.
    expect(screen.queryByRole("region", { name: "Catalog" })).toBeNull();

    search.mockResolvedValue({
      movies: [{ ...media("Funny Film", 21), genreIds: [35], voteAverage: 7, voteCount: 500 }],
      tv: [],
      people: [],
    });
    await user.type(screen.getByRole("textbox"), "s");
    expect(await screen.findByText('Nothing found for "films"')).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(await screen.findAllByText("Funny Film")).not.toHaveLength(0);
  });
});
