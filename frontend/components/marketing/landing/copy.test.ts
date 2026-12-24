import { describe, expect, it } from "vitest";

import { COPY } from "./copy";

/** Every string on the shared copy, with its source note when it has one. */
const lines = Object.entries(COPY).flatMap(([name, value]) => {
  if (typeof value === "string") return [{ name, text: value, source: undefined }];
  if ("text" in value) return [{ name, text: value.text, source: value.source }];
  return value.map((text) => ({ name, text, source: undefined }));
});
const all = lines.map((l) => l.text).join(" ");

describe("landing copy", () => {
  it.each(lines)("$name states no number without a source", ({ text, source }) => {
    if (/\d/.test(text)) expect(source?.trim()).toBeTruthy();
  });

  it("says free, no ads and no card once each", () => {
    for (const word of [/\bfree\b/gi, /\bads\b/gi, /\bcard\b/gi]) {
      expect(all.match(word)).toHaveLength(1);
    }
  });

  it("makes no claim about other apps and uses no sales words", () => {
    expect(all).not.toMatch(/no other app|explains itself|90 seconds/i);
    expect(all).not.toMatch(/seamless|effortless|unlock|elevate|upgrade|premium/i);
    expect(all).not.toMatch(/\bwe\b|\bour\b/i);
  });

  it("keeps to plain punctuation", () => {
    expect(all).not.toMatch(/[—;!]/);
  });
});
