import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { HERO, picksFor } from "./films";
import { MoodRoom } from "./mood-room";
import { RotatingHero } from "./rotating-hero";
import { SeasonScores } from "./seasons";
import { Twenty } from "./twenty";

// The demo asks for today's scores. It works without them.
vi.mock("@/lib/api/catalog", () => ({ getMovie: () => Promise.reject(new Error("offline")) }));

function reduceMotion(on: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: on && query.includes("reduce"),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
  }));
}
afterEach(() => vi.unstubAllGlobals());

/** jsdom has no AnimationEvent, so React listens for the prefixed name here. */
const runOut = () =>
  fireEvent(clock(), new Event("webkitAnimationEnd", { bubbles: true }));
const clock = () => document.querySelector<HTMLElement>("[data-clock]")!;
const running = () => clock().classList.contains("still-clock");
const film = (title: string) =>
  within(screen.getByRole("list", { name: "Films on this screen" })).getByRole("button", {
    name: title,
  });
const picks = () => screen.getByRole("region", { name: "Sample picks" });
const current = () => within(picks()).getByRole("link");
const shownStill = () =>
  document.querySelector<HTMLImageElement>("img[data-shown]")!.getAttribute("src");

describe("the hero's five films", () => {
  it("moves to the next film each time the clock runs out, and round again", () => {
    reduceMotion(false);
    render(<RotatingHero />);
    expect(HERO).toHaveLength(5);
    expect(running()).toBe(true);
    for (const f of [...HERO.slice(1), HERO[0]]) {
      runOut();
      expect(current()).toHaveTextContent(f.title);
      expect(film(f.title)).toHaveAttribute("aria-current", "true");
    }
  });

  it("stops with the pause button and starts again with it", () => {
    reduceMotion(false);
    render(<RotatingHero />);
    fireEvent.click(screen.getByRole("button", { name: "Pause the films" }));
    expect(running()).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Play the films" }));
    expect(running()).toBe(true);
  });

  it("stays on a film someone chose", () => {
    reduceMotion(false);
    render(<RotatingHero />);
    fireEvent.click(film(HERO[3].title));
    expect(current()).toHaveTextContent(HERO[3].title);
    expect(running()).toBe(false);
  });

  it("waits while the keyboard is on the film's own controls", () => {
    reduceMotion(false);
    render(<RotatingHero />);
    act(() => film(HERO[0].title).focus());
    expect(clock()).toHaveAttribute("data-held");
    act(() => film(HERO[0].title).blur());
    expect(clock()).not.toHaveAttribute("data-held");
  });

  it("starts still when motion is reduced, until someone presses Play", () => {
    reduceMotion(true);
    render(<RotatingHero />);
    expect(running()).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Play the films" }));
    expect(running()).toBe(true);
    expect(clock()).toHaveAttribute("data-manual");
  });

  it("keeps the old still up until the next one has loaded", () => {
    reduceMotion(false);
    render(<RotatingHero />);
    fireEvent.click(film(HERO[2].title));
    expect(shownStill()).toContain(HERO[0].backdropPath);
    fireEvent.load(document.querySelector(`img[src*="${HERO[2].backdropPath}"]`)!);
    expect(shownStill()).toContain(HERO[2].backdropPath);
  });
});

describe("the twenty posters", () => {
  it("shows them with nothing to press", () => {
    render(<Twenty />);
    expect(screen.getAllByRole("img")).toHaveLength(20);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("the season scores", () => {
  it("start at 0 and keep what someone types", () => {
    reduceMotion(false);
    render(<SeasonScores />);
    const first = screen.getByRole("textbox", { name: "Your score for season 1" });
    expect(first).toHaveValue("0");
    fireEvent.change(first, { target: { value: "90" } });
    expect(first).toHaveValue("90");
    expect(screen.getByRole("textbox", { name: "Your score for season 2" })).toHaveValue("0");
  });
});

describe("the mood room", () => {
  it("goes through every pick and round to the first again", async () => {
    render(<MoodRoom />);
    await act(async () => {});
    const picks = picksFor("any");
    for (const p of [...picks.slice(1), picks[0]]) {
      fireEvent.click(screen.getByRole("button", { name: "Show me another" }));
      expect(screen.getByRole("heading", { level: 3 })).toHaveTextContent(p.title);
    }
  });
});
