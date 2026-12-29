import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { LibraryEntry, PersonRole, PersonTitle } from "@/lib/types";

import { MineProvider } from "./person-mine";
import { PersonTitles } from "./person-titles";

const listTracking = vi.fn();
let user: { id: string } | null = null;

vi.mock("@/lib/api/tracking", () => ({
  listTracking: (...a: unknown[]) => listTracking(...a),
}));
vi.mock("@/components/auth/auth-provider", () => ({
  useSession: () => ({ user, loading: false }),
}));

function made(
  mediaType: "movie" | "tv",
  tmdbId: number,
  title: string,
  year: number | null,
  roles: PersonRole[] = []
): PersonTitle {
  return {
    mediaId: 0,
    mediaType,
    tmdbId,
    title,
    year,
    releaseDate: year ? `${year}-01-01` : null,
    posterPath: null,
    popularity: 1,
    voteAverage: 8.4,
    voteCount: 100,
    roles,
  };
}

const TITLES = [
  made("movie", 1, "Old Hit", 1999, [
    { kind: "acting", name: "Cobb" },
    { kind: "crew", name: "Producer" },
  ]),
  made("tv", 2, "Some Show", 2015, [{ kind: "writing", name: "Creator" }]),
  made("movie", 3, "Undated", null),
  made("movie", 4, "New One", 2024, [{ kind: "directing", name: "Director" }]),
];

const show = (titles: PersonTitle[], total = titles.length) =>
  render(
    <MineProvider titles={titles}>
      <PersonTitles name="Ann Lee" titles={titles} total={total} />
    </MineProvider>
  );

const shown = () =>
  within(screen.getByRole("list", { name: "Titles with Ann Lee" }))
    .getAllByRole("link")
    .map((l) => l.getAttribute("href"));

describe("PersonTitles", () => {
  beforeEach(() => {
    listTracking.mockReset().mockResolvedValue([]);
    user = null;
  });

  it("shows what they did on each title, most popular first", () => {
    show(TITLES);
    expect(shown()).toEqual(["/movie/1", "/tv/2", "/movie/3", "/movie/4"]);
    expect(screen.getByText("Cobb, Producer")).toBeInTheDocument();
    expect(screen.queryByText(/most popular of/)).not.toBeInTheDocument();
    expect(listTracking).not.toHaveBeenCalled();
  });

  it("splits by what they did, and names only that", async () => {
    show(TITLES);
    expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual([
      "All 4",
      "Acting 1",
      "Directing 1",
      "Writing 1",
      "Other crew 1",
    ]);
    await userEvent.click(screen.getByRole("tab", { name: "Other crew 1" }));
    expect(shown()).toEqual(["/movie/1"]);
    expect(screen.getByText("Producer")).toBeInTheDocument();
  });

  it("drops the controls that would change nothing", () => {
    const { unmount } = show([TITLES[2], TITLES[3]]);
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Sort by" })).toBeInTheDocument();
    unmount();
    show([TITLES[0]]);
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  it("says when the list was cut", () => {
    show(TITLES, 230);
    expect(screen.getByText(/most popular of/)).toHaveTextContent(
      "These are the 4 most popular of 230."
    );
  });

  it("asks for your statuses 100 titles at a time", async () => {
    user = { id: "u1" };
    listTracking.mockResolvedValueOnce([
      { mediaType: "movie", tmdbId: 1, status: "planning", score: null, updatedAt: "2026-01-01" },
    ] as LibraryEntry[]);
    show(Array.from({ length: 130 }, (_, i) => made("movie", i + 1, `T${i + 1}`, 2000)));
    await waitFor(() => expect(listTracking).toHaveBeenCalledTimes(2));
    expect(listTracking.mock.calls.map(([f]) => f.tmdbIds.length)).toEqual([100, 30]);
    expect(await screen.findByRole("img", { name: "Planning" })).toBeInTheDocument();
  });

  it("keeps the grid when statuses fail", async () => {
    user = { id: "u1" };
    listTracking.mockRejectedValue(new Error("down"));
    show(TITLES);
    await waitFor(() => expect(listTracking).toHaveBeenCalled());
    expect(shown()).toHaveLength(4);
  });
});
