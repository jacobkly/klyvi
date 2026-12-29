import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import LandingAPage from "@/app/landing/a/page";
import LandingBPage from "@/app/landing/b/page";
import LandingCPage from "@/app/landing/c/page";

import { picksFor } from "./films";

const getMovie = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/catalog", () => ({ getMovie }));

// The API is away in every test here, so the built-in films carry the page.
beforeEach(() => {
  getMovie.mockReset();
  getMovie.mockRejectedValue(new Error("offline"));
});
afterEach(() => vi.unstubAllGlobals());

const pages = [
  { name: "A", Page: LandingAPage },
  { name: "B", Page: LandingBPage },
  { name: "C", Page: LandingCPage },
];

async function show(Page: React.ComponentType) {
  const view = render(<Page />);
  await act(async () => {});
  return view;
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

describe.each(pages)("landing direction $name", ({ Page }) => {
  it("has the headline as its only h1", async () => {
    await show(Page);
    const h1 = screen.getAllByRole("heading", { level: 1 });
    expect(h1).toHaveLength(1);
    expect(h1[0]).toHaveTextContent(/Stop scrolling\.\s*Start watching\./);
  });

  it("sends every main button to sign up", async () => {
    await show(Page);
    const buttons = screen.getAllByRole("link", { name: "Rate your first films" });
    expect(buttons).toHaveLength(2);
    for (const b of buttons) expect(b).toHaveAttribute("href", "/signup");
  });

  it("puts a working Find next ahead of every other section", async () => {
    await show(Page);
    expect(within(demo()).getAllByText(picksFor("any")[0].title).length).toBeGreaterThan(0);

    const rate = screen.getByRole("heading", { name: /Rate films you have seen/ });
    expect(demo().compareDocumentPosition(rate)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);

    fireEvent.click(mood("Heavy"));
    await act(async () => {});
    expect(mood("Heavy")).toHaveAttribute("aria-pressed", "true");
    expect(within(demo()).getAllByText(picksFor("heavy")[0].title).length).toBeGreaterThan(0);
  });

  it("says the picks are samples", async () => {
    await show(Page);
    expect(within(demo()).getByRole("status")).toHaveTextContent(/sample picks, not personal/);
  });

  it("says free once and makes none of the dropped claims", async () => {
    await show(Page);
    const text = wordsOnPage();
    expect(text.match(/\bfree\b/gi)).toHaveLength(1);
    expect(text.match(/no ads/gi)).toHaveLength(1);
    expect(text.match(/no card/gi)).toHaveLength(1);
    expect(text).not.toMatch(/no other app|explains itself|90 seconds|upgrade|premium/i);
    expect(text).not.toMatch(/[—!]/);
  });
});

// C explains the import in words, so only A and B have the sample card.
describe.each(pages.slice(0, 2))("the import card in direction $name", ({ Page }) => {
  it("never fetches or uploads a chosen import file", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    await show(Page);
    fireEvent.change(screen.getByLabelText("Choose an export file"), {
      target: { files: [new File(["a"], "ratings.csv", { type: "text/csv" })] },
    });
    fireEvent.click(screen.getByRole("button", { name: "Import" }));
    expect(screen.getByText(/Your file has not left this page/)).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe("the wall in direction B", () => {
  const chosen = () =>
    [...document.querySelectorAll<HTMLElement>("[data-landing-wall] [data-chosen] img")]
      .map((img) => img.getAttribute("alt"))
      .sort();
  const titles = (id: "any" | "heavy") => picksFor(id).map((p) => p.title).sort();

  it("raises the five films the mood picks", async () => {
    await show(LandingBPage);
    expect(chosen()).toEqual(titles("any"));
    fireEvent.click(mood("Heavy"));
    await act(async () => {});
    expect(chosen()).toEqual(titles("heavy"));
  });

  it("sorts without sliding when motion is reduced", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query.includes("reduce"),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
    }));
    // Every poster reports a new place on each read, so a layout animation
    // would have to write a transform.
    let n = 0;
    const box = vi
      .spyOn(Element.prototype, "getBoundingClientRect")
      .mockImplementation(() => new DOMRect((n += 50), n, 100, 150));
    await show(LandingBPage);
    fireEvent.click(mood("Heavy"));
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
    const moved = [...document.querySelectorAll<HTMLElement>("[data-landing-wall] li")].filter(
      (li) => li.style.transform && li.style.transform !== "none"
    );
    expect(moved).toHaveLength(0);
    expect(chosen()).toEqual(titles("heavy"));
    box.mockRestore();
  });
});
