import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { LibraryEntry, PersonTitle } from "@/lib/types";

import { arrange, mineByTitle, PersonTitles } from "./person-titles";

const listTracking = vi.fn();
let user: { id: string } | null = null;

vi.mock("@/lib/api/tracking", () => ({
  listTracking: (...a: unknown[]) => listTracking(...a),
}));
vi.mock("@/components/auth/auth-provider", () => ({
  useSession: () => ({ user }),
}));

function made(
  mediaType: "movie" | "tv",
  tmdbId: number,
  title: string,
  year: number | null,
  roles: string[] = []
): PersonTitle {
  return { mediaId: 0, mediaType, tmdbId, title, year, posterPath: null, popularity: 1, roles };
}

const TITLES = [
  made("movie", 1, "Old Hit", 1999, ["Cobb", "Producer"]),
  made("tv", 2, "Some Show", 2015, ["Creator"]),
  made("movie", 3, "Undated", null),
  made("movie", 4, "New One", 2024, ["Director"]),
];

function entry(e: Partial<LibraryEntry>): LibraryEntry {
  return { status: "completed", score: null, updatedAt: "2026-01-01T00:00:00Z", ...e } as LibraryEntry;
}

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
    render(<PersonTitles name="Ann Lee" titles={TITLES} total={4} />);
    expect(shown()).toEqual(["/movie/1", "/tv/2", "/movie/3", "/movie/4"]);
    expect(screen.getByText("Cobb, Producer")).toBeInTheDocument();
    expect(screen.queryByText(/most popular of/)).not.toBeInTheDocument();
    expect(listTracking).not.toHaveBeenCalled();
  });

  it("filters by kind", async () => {
    render(<PersonTitles name="Ann Lee" titles={TITLES} total={4} />);
    await userEvent.click(screen.getByRole("tab", { name: "Series" }));
    expect(shown()).toEqual(["/tv/2"]);
    await userEvent.click(screen.getByRole("tab", { name: "Films" }));
    expect(shown()).toEqual(["/movie/1", "/movie/3", "/movie/4"]);
  });

  it("sorts newest first with undated titles last", () => {
    expect(arrange(TITLES, "all", "newest").map((t) => t.tmdbId)).toEqual([4, 2, 1, 3]);
    expect(arrange(TITLES, "movie", "newest").map((t) => t.tmdbId)).toEqual([4, 1, 3]);
  });

  it("drops the controls that would change nothing", () => {
    const { rerender } = render(
      <PersonTitles name="Ann Lee" titles={[TITLES[0], TITLES[3]]} total={2} />
    );
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Sort by" })).toBeInTheDocument();

    rerender(<PersonTitles name="Ann Lee" titles={[TITLES[0]]} total={1} />);
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  it("says when the list was cut", () => {
    render(<PersonTitles name="Ann Lee" titles={TITLES} total={230} />);
    expect(screen.getByText(/most popular of/)).toHaveTextContent(
      "These are the 4 most popular of 230."
    );
  });

  it("asks for your statuses 100 titles at a time", async () => {
    user = { id: "u1" };
    listTracking.mockResolvedValueOnce([
      entry({ mediaType: "movie", tmdbId: 1, status: "planning" }),
    ]);
    const many = Array.from({ length: 130 }, (_, i) => made("movie", i + 1, `T${i + 1}`, 2000));
    render(<PersonTitles name="Ann Lee" titles={many} total={130} />);
    await waitFor(() => expect(listTracking).toHaveBeenCalledTimes(2));
    expect(listTracking.mock.calls.map(([f]) => f.tmdbIds.length)).toEqual([100, 30]);
    expect(await screen.findByRole("img", { name: "Planning" })).toBeInTheDocument();
  });

  it("keeps the grid when statuses fail", async () => {
    user = { id: "u1" };
    listTracking.mockRejectedValue(new Error("down"));
    render(<PersonTitles name="Ann Lee" titles={TITLES} total={4} />);
    await waitFor(() => expect(listTracking).toHaveBeenCalled());
    expect(shown()).toHaveLength(4);
  });
});

describe("mineByTitle", () => {
  it("speaks for a series with its latest season, unless that one is finished", () => {
    const mine = mineByTitle([
      entry({ mediaType: "movie", tmdbId: 1, status: "completed", score: 80 }),
      entry({ mediaType: "season", tmdbId: 2, status: "completed", updatedAt: "2026-01-01T00:00:00Z" }),
      entry({ mediaType: "season", tmdbId: 2, status: "watching", updatedAt: "2026-02-01T00:00:00Z" }),
      entry({ mediaType: "season", tmdbId: 5, status: "completed" }),
    ]);
    expect(mine.get("movie:1")).toEqual({ status: "completed", score: 80 });
    expect(mine.get("tv:2")).toEqual({ status: "watching", score: null });
    expect(mine.has("tv:5")).toBe(false);
  });
});
