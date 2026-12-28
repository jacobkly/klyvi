import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { KlyviMark } from "./klyvi-mark";

describe("KlyviMark", () => {
  it("draws in the accent the user picked, with no colour of its own", () => {
    const { container } = render(<KlyviMark />);
    const svg = container.querySelector("svg")!;
    expect(svg).toHaveAttribute("fill", "currentColor");
    expect(svg).toHaveClass("text-violet-text");
    expect(svg.innerHTML).not.toMatch(/fill=|#[0-9a-f]{3,6}/i);
  });

  it("stays out of the accessibility tree, since the name is always beside it", () => {
    const { container } = render(<KlyviMark className="size-8" />);
    const svg = container.querySelector("svg")!;
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveClass("size-8");
    expect(svg).not.toHaveClass("size-5.5");
  });
});
