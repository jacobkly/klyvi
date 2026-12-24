import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { WatchProviders } from "@/lib/types";

import { WhereToWatch } from "./where-to-watch";

const getProviders = vi.fn();

vi.mock("@/lib/api/catalog", () => ({
  getProviders: (...a: unknown[]) => getProviders(...a),
}));

function offers(over: Partial<WatchProviders> = {}): WatchProviders {
  return {
    region: "GB",
    regions: ["GB", "US"],
    link: "https://www.themoviedb.org/tv/95396-severance/watch?locale=GB",
    stream: [{ id: 350, name: "Apple TV+", logoPath: "/apple.jpg" }],
    free: [],
    ads: [],
    rent: [],
    buy: [{ id: 3, name: "Google Play Movies", logoPath: null }],
    ...over,
  };
}

function setLanguages(langs: string[]) {
  Object.defineProperty(window.navigator, "languages", {
    value: langs,
    configurable: true,
  });
}

describe("WhereToWatch", () => {
  beforeEach(() => {
    getProviders.mockReset();
    window.localStorage.clear();
    setLanguages(["en-GB"]);
  });
  afterEach(() => {
    setLanguages(["en-US"]);
  });

  it("asks for the browser's country and credits JustWatch beside the providers", async () => {
    getProviders.mockResolvedValue(offers());
    render(<WhereToWatch kind="tv" tmdbId={95396} title="Severance" />);

    const section = await screen.findByRole("region", { name: "Where to watch" });
    expect(getProviders).toHaveBeenCalledWith("tv", 95396, "GB", expect.anything());

    const stream = within(section).getByRole("list", { name: "Stream" });
    expect(within(stream).getByText("Apple TV+")).toBeInTheDocument();
    const buy = within(section).getByRole("list", { name: "Buy" });
    expect(within(buy).getByText("Google Play Movies")).toBeInTheDocument();
    // Kinds with nothing on offer are left out.
    expect(within(section).queryByRole("list", { name: "Rent" })).toBeNull();

    const credit = within(section).getByRole("link", { name: /JustWatch/ });
    expect(credit).toHaveAttribute("href", "https://www.justwatch.com/");
    expect(
      within(section).getByRole("link", { name: /every option on TMDB/ })
    ).toHaveAttribute("href", offers().link);
  });

  it("opens on a country picked earlier", async () => {
    window.localStorage.setItem("klyvi:watch-region", "US");
    getProviders.mockResolvedValue(offers({ region: "US" }));
    render(<WhereToWatch kind="movies" tmdbId={1} title="A film" />);

    await screen.findByRole("region", { name: "Where to watch" });
    expect(getProviders).toHaveBeenCalledWith("movies", 1, "US", expect.anything());
  });

  it("finds a country by typing, with yours first and the rest A to Z", async () => {
    getProviders.mockResolvedValue(offers({ regions: ["GB", "US", "DE", "DZ", "FR", "AT"] }));
    render(<WhereToWatch kind="movies" tmdbId={1} title="A film" />);

    fireEvent.click(await screen.findByRole("button", { name: /Country, United Kingdom/ }));
    const list = await screen.findByRole("listbox", { name: "Countries" });
    const names = within(list).getAllByRole("option").map((o) => o.textContent);
    expect(names[0]).toBe("United Kingdom");
    expect(names.slice(1)).toEqual(["Algeria", "Austria", "France", "Germany", "United States"]);
    expect(list.className).toContain("max-h-80");

    const field = screen.getByRole("combobox", { name: "Search countries" });
    fireEvent.change(field, { target: { value: "ger" } });
    // A name starting with what you typed beats one that only contains it.
    expect(within(list).getAllByRole("option").map((o) => o.textContent)).toEqual([
      "Germany",
      "Algeria",
    ]);
    fireEvent.keyDown(field, { key: "Enter" });

    await waitFor(() =>
      expect(getProviders).toHaveBeenLastCalledWith("movies", 1, "DE", expect.anything())
    );
    expect(window.localStorage.getItem("klyvi:watch-region")).toBe("DE");
  });

  it("says so when nothing is on offer in your country, still with the credit", async () => {
    getProviders.mockResolvedValue(
      offers({ stream: [], buy: [], link: null, regions: ["US"] })
    );
    render(<WhereToWatch kind="tv" tmdbId={95396} title="Severance" />);

    const section = await screen.findByRole("region", { name: "Where to watch" });
    expect(
      within(section).getByText(/No streaming, rental or purchase options for Severance in United Kingdom/)
    ).toBeInTheDocument();
    expect(within(section).getByRole("link", { name: /JustWatch/ })).toBeInTheDocument();
  });

  it("folds a long row behind a count in the hero, and opens it", async () => {
    const many = Array.from({ length: 6 }, (_, i) => ({
      id: i + 1,
      name: `Shop ${i + 1}`,
      logoPath: null,
    }));
    getProviders.mockResolvedValue(offers({ stream: [], buy: many }));
    render(<WhereToWatch kind="movies" tmdbId={1} title="A film" />);

    const buy = await screen.findByRole("list", { name: "Buy" });
    const tile = (n: number) => within(buy).getByText(`Shop ${n}`).closest("li");
    expect(tile(3)).not.toHaveClass("lg:hidden");
    expect(tile(4)).toHaveClass("lg:hidden");
    fireEvent.click(within(buy).getByRole("button", { name: "Show 3 more under Buy" }));
    expect(tile(4)).not.toHaveClass("lg:hidden");
    expect(within(buy).queryByRole("button")).toBeNull();
  });

  it("says a title has no offers anywhere, only where the hero has room", async () => {
    getProviders.mockResolvedValue(
      offers({ stream: [], buy: [], link: null, regions: [] })
    );
    render(<WhereToWatch kind="movies" tmdbId={2} title="Obscure" />);

    const line = await screen.findByText(/options for Obscure in any country yet/);
    expect(line.closest("section")).toHaveClass("hidden", "lg:block");
  });

  it("offers a retry when the request fails", async () => {
    getProviders.mockRejectedValueOnce(new Error("down"));
    getProviders.mockResolvedValueOnce(offers());
    render(<WhereToWatch kind="tv" tmdbId={95396} title="Severance" />);

    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Apple TV+")).toBeInTheDocument();
    expect(getProviders).toHaveBeenCalledTimes(2);
  });
});
