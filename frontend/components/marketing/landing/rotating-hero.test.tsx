import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { HERO, SERIES, picksFor } from "./films";
import { MoodRoom } from "./mood-room";
import { RotatingHero } from "./rotating-hero";
import { SeasonScores } from "./seasons";
import { Twenty } from "./twenty";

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

describe("the hero's films", () => {
  it("moves to the next film each time the clock runs out, and round again", () => {
    reduceMotion(false);
    render(<RotatingHero />);
    expect(running()).toBe(true);
    for (const f of [...HERO.slice(1), HERO[0]]) {
      runOut();
      expect(current()).toHaveTextContent(f.title);
      expect(film(f.title)).toHaveAttribute("aria-current", "true");
    }
  });

  it("asks for a file as wide as the still is drawn, not as the window", () => {
    reduceMotion(false);
    render(<RotatingHero />);
    // On a tall phone the still is drawn far wider than the screen (16:9).
    expect(document.querySelector("img[data-shown]")).toHaveAttribute(
      "sizes",
      "max(100vw, 178vh)"
    );
  });

  it("stops with the pause button and starts again with it", () => {
    reduceMotion(false);
    render(<RotatingHero />);
    fireEvent.click(screen.getByRole("button", { name: "Pause the films" }));
    expect(running()).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Play the films" }));
    expect(running()).toBe(true);
  });

  it("goes to the film someone presses and carries on from there", () => {
    reduceMotion(false);
    render(<RotatingHero />);
    fireEvent.click(film(HERO[3].title));
    expect(current()).toHaveTextContent(HERO[3].title);
    expect(running()).toBe(true);
    runOut();
    expect(current()).toHaveTextContent(HERO[4].title);
  });

  it("goes to a pressed film but stays still when motion is reduced", () => {
    reduceMotion(true);
    render(<RotatingHero />);
    fireEvent.click(film(HERO[3].title));
    expect(current()).toHaveTextContent(HERO[3].title);
    expect(running()).toBe(false);
  });

  // jsdom cannot tell a keyboard's focus from a click's, so the test says which.
  it.each([
    { how: "keyboard", visible: true },
    { how: "click", visible: false },
  ])("waits on the bar only for a keyboard's focus: $how", ({ visible }) => {
    reduceMotion(false);
    render(<RotatingHero />);
    const part = film(HERO[0].title);
    part.matches = (q) => q === ":focus-visible" && visible;
    act(() => part.focus());
    expect(clock().hasAttribute("data-held")).toBe(visible);
    act(() => part.blur());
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
  it("say when each season aired and how long it is", () => {
    render(<SeasonScores />);
    for (const s of SERIES.seasons) {
      expect(screen.getByText(`${s.year}, ${s.episodes} episodes`)).toBeInTheDocument();
    }
  });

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
  it("goes through every pick and round to the first again", () => {
    render(<MoodRoom />);
    const picks = picksFor("any");
    for (const p of [...picks.slice(1), picks[0]]) {
      fireEvent.click(screen.getByRole("button", { name: "Show me another" }));
      expect(screen.getByRole("heading", { level: 3 })).toHaveTextContent(p.title);
    }
  });
});
