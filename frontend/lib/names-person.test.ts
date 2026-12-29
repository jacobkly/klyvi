import { describe, expect, it } from "vitest";

import { namesPerson } from "./names-person";

const person = (name: string) => [
  { tmdbId: 1, name, profilePath: null, department: null, knownFor: [] },
];

describe("namesPerson", () => {
  it.each([
    ["christopher  nolan ", "Christopher Nolan", true],
    ["penelope cruz", "Penélope Cruz", true],
    ["nolan", "Christopher Nolan", false],
    ["prince", "Prince", false],
  ])("%s against %s: %s", (q, name, expected) => {
    expect(namesPerson(q, person(name))).toBe(expected);
  });

  it("is false with no people", () => {
    expect(namesPerson("tom hardy", [])).toBe(false);
  });
});
