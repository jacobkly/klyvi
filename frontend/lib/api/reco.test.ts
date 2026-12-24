import { beforeEach, describe, expect, it, vi } from "vitest";

import { browserFetch } from "./http";
import { getFeed } from "./reco";

vi.mock("./http", () => ({ browserFetch: vi.fn() }));

const fetchMock = vi.mocked(browserFetch);

describe("getFeed", () => {
  beforeEach(() => {
    fetchMock.mockReset().mockResolvedValue([]);
  });

  it("asks for the mixed feed by default", async () => {
    await getFeed();
    expect(fetchMock.mock.calls[0][0]).toBe("/v1/reco/feed");
  });

  it("sends no filter for all, so it shares the default feed", async () => {
    await getFeed({ media: "all" });
    expect(fetchMock.mock.calls[0][0]).toBe("/v1/reco/feed");
  });

  it("narrows the feed to films or to shows", async () => {
    await getFeed({ media: "movie" });
    await getFeed({ media: "tv" });
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([
      "/v1/reco/feed?media=movie",
      "/v1/reco/feed?media=tv",
    ]);
  });

  it("ranks the feed for a mood, with or without a media filter", async () => {
    await getFeed({ mood: "light" });
    await getFeed({ media: "movie", mood: "short" });
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([
      "/v1/reco/feed?mood=light",
      "/v1/reco/feed?media=movie&mood=short",
    ]);
  });

  it("sends no mood for any, so it shares the default feed", async () => {
    await getFeed({ media: "all", mood: "any" });
    expect(fetchMock.mock.calls[0][0]).toBe("/v1/reco/feed");
  });

  it("narrows the feed by genres, subgenres and years, after the mood", async () => {
    await getFeed({
      media: "movie",
      mood: "heavy",
      narrow: { genres: [80, 53], subgenres: ["heist", "neo-noir"], from: 1990, to: 1999 },
    });
    expect(fetchMock.mock.calls[0][0]).toBe(
      "/v1/reco/feed?media=movie&mood=heavy&genres=80%2C53&subgenres=heist%2Cneo-noir&from=1990&to=1999"
    );
  });

  it("sends only the ends of a span that are set", async () => {
    await getFeed({ narrow: { to: 1969 } });
    await getFeed({ narrow: { from: 2020 } });
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([
      "/v1/reco/feed?to=1969",
      "/v1/reco/feed?from=2020",
    ]);
  });

  it("sends nothing for a narrow that narrows nothing", async () => {
    await getFeed({ narrow: { genres: [], subgenres: [] } });
    expect(fetchMock.mock.calls[0][0]).toBe("/v1/reco/feed");
  });
});
