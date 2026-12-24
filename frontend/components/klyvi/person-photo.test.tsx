import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { initialsOf, PersonPhoto } from "./person-photo";

describe("initialsOf", () => {
  it.each([
    ["Christopher Nolan", "CN"],
    ["Zendaya", "Z"],
    ["Joseph Gordon-Levitt", "JG"],
    ["Mary Elizabeth  Winstead ", "MW"],
    ["송강호", "송"],
    ["", ""],
  ])("%s", (name, initials) => {
    expect(initialsOf(name)).toBe(initials);
  });
});

describe("PersonPhoto", () => {
  it("loads the photo lazily at the small size, with nothing to read out", () => {
    const { container } = render(
      <PersonPhoto name="Tom Hardy" path="/t.jpg" size="rail" />
    );
    const img = container.querySelector("img")!;
    expect(img).toHaveAttribute("src", "https://image.tmdb.org/t/p/w185/t.jpg");
    expect(img).toHaveAttribute("alt", "");
    expect(img).toHaveAttribute("loading", "lazy");
  });

  it("shows initials when there is no photo", () => {
    const { container } = render(
      <PersonPhoto name="Tom Hardy" path={null} size="row" />
    );
    expect(container.querySelector("img")).toBeNull();
    expect(container).toHaveTextContent("TH");
  });
});
