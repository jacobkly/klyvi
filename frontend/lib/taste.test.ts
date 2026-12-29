import { describe, expect, it } from "vitest";

import type { Scored } from "@/lib/types";

import { earlyPicksNote, tasteTags } from "./taste";

function pick(id: number, reasons: Scored["reasons"] = []): Scored {
  return {
    mediaId: id,
    mediaType: "movie",
    tmdbId: id,
    title: `Film ${id}`,
    posterPath: null,
    backdropPath: null,
    year: 2020,
    voteAverage: null,
    overview: null,
    runtime: null,
    seasonCount: null,
    genres: [],
    reasons,
  };
}

const drama = { kind: "genre" as const, id: 18, name: "Drama" };
const action = { kind: "genre" as const, id: 28, name: "Action" };
const sequel = { kind: "keyword" as const, id: 9663, name: "sequel" };
const heist = { kind: "keyword" as const, id: 10051, name: "heist" };
const parasite = { kind: "because" as const, id: 496243, name: "Parasite" };

describe("tasteTags", () => {
  it("counts genres and keywords together, most common first", () => {
    const picks = [
      pick(1, [drama, sequel]),
      pick(2, [drama, action, sequel]),
      pick(3, [drama, action]),
      pick(4, [drama, action]),
    ];
    expect(tasteTags(picks).map((r) => r.name)).toEqual(["Drama", "Action", "sequel"]);
  });

  it("leaves out the titles a pick was chosen because of", () => {
    const picks = [pick(1, [parasite, heist]), pick(2, [parasite, heist])];
    expect(tasteTags(picks).map((r) => r.name)).toEqual(["heist"]);
  });

  it("leaves out the people behind a pick", () => {
    const gosling = { kind: "person" as const, id: 30614, name: "Ryan Gosling" };
    const picks = [pick(1, [gosling, heist]), pick(2, [gosling, heist])];
    expect(tasteTags(picks).map((r) => r.name)).toEqual(["heist"]);
  });

  it("leaves out a tag that turns up only once", () => {
    const picks = [pick(1, [drama, heist]), pick(2, [drama])];
    expect(tasteTags(picks).map((r) => r.name)).toEqual(["Drama"]);
  });

  it("skips a reason the catalog has no name for", () => {
    const unnamed = { kind: "keyword" as const, id: 1 };
    expect(tasteTags([pick(1, [unnamed]), pick(2, [unnamed])])).toEqual([]);
  });

  it("keeps first-seen order on a tie, so both pages agree", () => {
    const picks = [pick(1, [heist, sequel]), pick(2, [sequel, heist])];
    expect(tasteTags(picks).map((r) => r.name)).toEqual(["heist", "sequel"]);
  });

  it("stops at the most asked for", () => {
    const tags = Array.from({ length: 8 }, (_, i) => ({
      kind: "keyword" as const,
      id: i + 1,
      name: `tag ${i + 1}`,
    }));
    expect(tasteTags([pick(1, tags), pick(2, tags)])).toHaveLength(6);
    expect(tasteTags([pick(1, tags), pick(2, tags)], 3)).toHaveLength(3);
  });
});

describe("earlyPicksNote", () => {
  it("counts down to the full taste profile", () => {
    expect(earlyPicksNote(2)).toEqual({
      title: "Early picks.",
      detail: "18 more ratings and Klyvi knows you better.",
    });
    expect(earlyPicksNote(19)?.detail).toBe(
      "1 more rating and Klyvi knows you better."
    );
  });

  it("does not call picks early when nothing is rated", () => {
    expect(earlyPicksNote(0)).toEqual({
      title: "No ratings yet.",
      detail: "20 ratings and Klyvi knows you better.",
    });
  });

  it("says nothing once there are enough, or when the count is unknown", () => {
    expect(earlyPicksNote(20)).toBeNull();
    expect(earlyPicksNote(null)).toBeNull();
    expect(earlyPicksNote(undefined)).toBeNull();
  });
});
