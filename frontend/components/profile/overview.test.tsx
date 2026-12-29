import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { LibraryEntry, UserStats } from "@/lib/types";

import type { ProfileData } from "./profile-shell";
import { ProfileOverview } from "./overview";

let data: ProfileData | null = null;
vi.mock("./profile-shell", () => ({ useProfile: () => data }));

function entry(over: Partial<LibraryEntry>): LibraryEntry {
  return {
    mediaId: 1,
    mediaType: "movie",
    tmdbId: 1,
    title: "A film",
    posterPath: null,
    year: 2020,
    status: "completed",
    score: null,
    progress: null,
    progressTotal: null,
    notes: null,
    favorite: false,
    updatedAt: "2026-11-01T00:00:00Z",
    ...over,
  };
}

const KPIS = {
  totalFilms: 0,
  totalSeasons: 0,
  episodesWatched: 0,
  daysWatched: 0,
  daysPlanned: 0,
  meanScore: 0,
  scoreStddev: 0,
};

function statsWith(activeDays: number): UserStats {
  return {
    kpis: KPIS,
    genres: [],
    scoreDistribution: [],
    releaseYears: [],
    activity: Array.from({ length: 371 }, (_, i) => ({
      date: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
      count: i < activeDays ? 1 : 0,
    })),
  } as unknown as UserStats;
}

describe("ProfileOverview on a new account", () => {
  function kpi(label: string) {
    return screen.getByText(label).previousElementSibling?.textContent;
  }

  it("shows the true rated count, not the scores in the library", () => {
    data = {
      entries: [entry({})],
      taste: [],
      stats: null,
      rated: { count: 2, more: false },
    };
    render(<ProfileOverview />);
    expect(kpi("Rated")).toBe("2");
  });

  it("shows a dash, never a zero, while the rated count is unknown", () => {
    data = { entries: [entry({})], taste: [], stats: null, rated: null };
    render(<ProfileOverview />);
    expect(kpi("Rated")).toBe("–");
  });

  it("marks a capped rated count as a floor", () => {
    data = {
      entries: [],
      taste: [],
      stats: null,
      rated: { count: 1000, more: true },
    };
    render(<ProfileOverview />);
    expect(kpi("Rated")).toBe("1000+");
  });

  it("holds the heatmap back until there is activity to show", () => {
    data = { entries: [entry({})], taste: [], stats: statsWith(1) };
    const { rerender } = render(<ProfileOverview />);
    expect(screen.queryByRole("heading", { name: "Activity" })).toBeNull();
    data = { entries: [entry({})], taste: [], stats: statsWith(7) };
    rerender(<ProfileOverview />);
    expect(screen.getByRole("heading", { name: "Activity" })).toBeInTheDocument();
  });
});

describe("ProfileOverview lists (U.25)", () => {
  beforeEach(() => window.localStorage.clear());

  it("labels the taste chips as taste, not as a pick's reasons (#74)", () => {
    data = {
      entries: [],
      taste: [{ kind: "keyword", id: 1, name: "slow burn" }],
      stats: null,
    };
    render(<ProfileOverview />);
    expect(screen.getByRole("list", { name: "Taste tags" })).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Why this was picked" })).toBeNull();
  });

  it("names the season in recent activity and links to it (#75)", () => {
    data = {
      entries: [
        entry({
          mediaId: 7,
          mediaType: "season",
          tmdbId: 95396,
          title: "Severance",
          seasonNumber: 2,
          status: "watching",
        }),
      ],
      taste: [],
      stats: null,
    };
    render(<ProfileOverview />);
    const list = screen.getByRole("list", { name: "Recent activity" });
    const link = within(list).getByRole("link", { name: "Watching: Severance Season 2" });
    expect(link).toHaveAttribute("href", "/tv/95396/season/2");
  });

  it("shows favorite people, and no section without any", () => {
    data = {
      entries: [entry({})],
      taste: [],
      stats: null,
      people: [
        {
          id: 30614,
          name: "Ryan Gosling",
          profilePath: null,
          department: "Acting",
          favoritedAt: "2026-12-29T00:00:00Z",
        },
      ],
    };
    const { unmount } = render(<ProfileOverview />);
    expect(screen.getByRole("heading", { name: "Favorite people" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Ryan Gosling/ })).toHaveAttribute(
      "href",
      "/person/30614"
    );
    unmount();
    data = { ...data!, people: [] };
    render(<ProfileOverview />);
    expect(screen.queryByRole("heading", { name: "Favorite people" })).not.toBeInTheDocument();
  });

  it("shows favorites, best rated first", () => {
    data = {
      entries: [
        entry({ mediaId: 1, tmdbId: 1, title: "Liked", favorite: true }),
        entry({ mediaId: 2, tmdbId: 2, title: "Loved", favorite: true, score: 95 }),
        entry({ mediaId: 3, tmdbId: 3, title: "Plain" }),
      ],
      taste: [],
      stats: null,
    };
    render(<ProfileOverview />);
    const section = screen
      .getByRole("heading", { name: "Favorites" })
      .closest("section") as HTMLElement;
    const titles = within(section)
      .getAllByRole("link")
      .map((l) => l.getAttribute("href"));
    expect(titles).toContain("/library/favorites");
    expect(titles.indexOf("/movie/2")).toBeLessThan(titles.indexOf("/movie/1"));
    expect(titles).not.toContain("/movie/3");
  });

  it("says how to add one when there are none", () => {
    data = { entries: [entry({})], taste: [], stats: null };
    render(<ProfileOverview />);
    expect(screen.getByText(/Tap the heart/)).toBeInTheDocument();
  });
});
