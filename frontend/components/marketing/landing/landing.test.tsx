import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import LandingPage from "@/app/(landing)/page";

import { picksFor } from "./films";

afterEach(() => vi.unstubAllGlobals());

async function show() {
  render(<LandingPage />);
  await act(async () => {});
}

/** The page's words with a space between elements, so none run together. */
function wordsOnPage() {
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const words: string[] = [];
  while (walk.nextNode()) words.push(walk.currentNode.nodeValue ?? "");
  return words.join(" ");
}

const demo = () => document.querySelector<HTMLElement>("[data-landing-demo]")!;
const mood = (name: string) =>
  within(screen.getByRole("group", { name: "Mood" })).getByRole("button", { name });

describe("the landing page", () => {
  it("has the headline as its only h1", async () => {
    await show();
    const h1 = screen.getAllByRole("heading", { level: 1 });
    expect(h1).toHaveLength(1);
    expect(h1[0]).toHaveTextContent(/Stop scrolling\.\s*Start watching\./);
  });

  it("sends every main button to sign up", async () => {
    await show();
    const buttons = screen.getAllByRole("link", { name: "Rate your first films" });
    expect(buttons).toHaveLength(2);
    for (const b of buttons) expect(b).toHaveAttribute("href", "/signup");
  });

  it("puts a working Find next ahead of the sections that explain", async () => {
    await show();
    const first = picksFor("any")[0];
    expect(within(demo()).getByRole("heading", { level: 3 })).toHaveTextContent(first.title);
    expect(within(demo()).getByText(first.overview!)).toBeInTheDocument();

    const rate = screen.getByRole("heading", { name: /Rate films you have seen/ });
    expect(demo().compareDocumentPosition(rate)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);

    fireEvent.click(mood("Heavy"));
    expect(mood("Heavy")).toHaveAttribute("aria-pressed", "true");
    expect(within(demo()).getByRole("heading", { level: 3 })).toHaveTextContent(
      picksFor("heavy")[0].title
    );
  });

  it("says the picks are samples", async () => {
    await show();
    expect(within(demo()).getByText(/sample picks, not personal/)).toBeInTheDocument();
  });

  it("asks the API for nothing", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    await show();
    fireEvent.click(mood("Heavy"));
    await act(async () => {});
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("says free once and makes none of the dropped claims", async () => {
    await show();
    const text = wordsOnPage();
    expect(text.match(/\bfree\b/gi)).toHaveLength(1);
    expect(text.match(/no ads/gi)).toHaveLength(1);
    expect(text.match(/no card/gi)).toHaveLength(1);
    expect(text).not.toMatch(/no other app|explains itself|90 seconds|upgrade|premium/i);
    expect(text).not.toMatch(/[—!]/);
  });
});
