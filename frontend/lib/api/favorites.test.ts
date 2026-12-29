import { beforeEach, describe, expect, it, vi } from "vitest";

import { listFavoritePeople, setFavoritePerson } from "./favorites";

const browserFetch = vi.fn();
vi.mock("./http", () => ({ browserFetch: (...a: unknown[]) => browserFetch(...a) }));

describe("favorite people", () => {
  beforeEach(() => browserFetch.mockReset());

  it("maps the list, with blanks as null", async () => {
    browserFetch.mockResolvedValue({
      people: [
        {
          id: 30614,
          name: "Ryan Gosling",
          profile_path: "",
          known_for_department: "Acting",
          favorited_at: "2026-12-29T00:00:00Z",
        },
      ],
    });
    expect(await listFavoritePeople()).toEqual([
      {
        id: 30614,
        name: "Ryan Gosling",
        profilePath: null,
        department: "Acting",
        favoritedAt: "2026-12-29T00:00:00Z",
      },
    ]);
  });

  it("puts a heart on and takes it off", async () => {
    await setFavoritePerson(525, true);
    expect(browserFetch).toHaveBeenLastCalledWith("/v1/favorites/people/525", { method: "PUT" });
    await setFavoritePerson(525, false);
    expect(browserFetch).toHaveBeenLastCalledWith("/v1/favorites/people/525", {
      method: "DELETE",
    });
  });
});
