import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { HERO_BUTTON_ID } from "./hero-words";
import { LandingNav } from "./landing-nav";

const RealObserver = window.IntersectionObserver;
afterEach(() => {
  window.IntersectionObserver = RealObserver;
});

describe("LandingNav", () => {
  it("offers Get started on phones only once the hero's button has scrolled off", () => {
    let report: (isIntersecting: boolean, top: number) => void = () => {};
    // Next's links watch the screen too, so only the hero button's observer
    // is kept.
    window.IntersectionObserver = class {
      constructor(private cb: (entries: unknown[]) => void) {}
      observe(el: Element) {
        if (el.id !== HERO_BUTTON_ID) return;
        report = (isIntersecting, top) =>
          this.cb([{ isIntersecting, boundingClientRect: { top } }]);
      }
      unobserve() {}
      disconnect() {}
    } as unknown as typeof IntersectionObserver;
    render(
      <>
        <LandingNav />
        <a id={HERO_BUTTON_ID} href="/signup">
          Hero
        </a>
      </>
    );
    const start = screen.getByRole("link", { name: "Get started" });
    expect(start).toHaveAttribute("href", "/signup");
    expect(start).toHaveClass("max-sm:hidden");

    act(() => report(false, 900)); // still below the screen
    expect(start).toHaveClass("max-sm:hidden");

    act(() => report(false, -80));
    expect(start).not.toHaveClass("max-sm:hidden");
  });
});
