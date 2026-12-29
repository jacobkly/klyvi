import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { LibraryEntry, PersonTitle } from "@/lib/types";

import { MineProvider } from "./person-mine";
import { YouAndThem } from "./you-and-them";

const listTracking = vi.fn();
let user: { id: string } | null = null;

vi.mock("@/lib/api/tracking", () => ({
  listTracking: (...a: unknown[]) => listTracking(...a),
}));
vi.mock("@/components/auth/auth-provider", () => ({
  useSession: () => ({ user, loading: false }),
}));
vi.mock("next/navigation", () => ({ usePathname: () => "/person/1" }));

const TITLES: PersonTitle[] = [1, 2].map((tmdbId) => ({
  mediaId: 0,
  mediaType: "movie",
  tmdbId,
  title: `Film ${tmdbId}`,
  year: 2000,
  releaseDate: "2000-01-01",
  posterPath: null,
  popularity: 1,
  voteAverage: null,
  voteCount: 0,
  roles: [],
}));

const show = () =>
  render(
    <MineProvider titles={TITLES}>
      <YouAndThem name="Ann Lee" titles={TITLES} today="2026-12-29" />
    </MineProvider>
  );

describe("YouAndThem", () => {
  beforeEach(() => {
    listTracking.mockReset().mockResolvedValue([]);
    user = { id: "u1" };
  });

  it("says how much you have seen, your average and what is next", async () => {
    listTracking.mockResolvedValue([
      { mediaType: "movie", tmdbId: 1, status: "completed", score: 90, updatedAt: "2026-01-01" },
    ] as LibraryEntry[]);
    show();
    expect(await screen.findByText("Next in line")).toBeInTheDocument();
    expect(screen.getByText("of 2")).toBeInTheDocument();
    expect(screen.getByText("Your average")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Film 2/ })).toHaveAttribute("href", "/movie/2");
  });

  it("gives a place to start and a way in when signed out", () => {
    user = null;
    show();
    expect(screen.getByText("Where to start")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/signin?next=%2Fperson%2F1"
    );
    expect(listTracking).not.toHaveBeenCalled();
  });

  it("says so when your titles can't be read", async () => {
    listTracking.mockRejectedValue(new Error("down"));
    show();
    expect(await screen.findByText(/Could not check which/)).toBeInTheDocument();
  });
});
