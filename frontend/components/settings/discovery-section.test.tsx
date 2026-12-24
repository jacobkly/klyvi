import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_PREFS, readPref, writePref } from "@/lib/local-prefs";

import { DiscoverySection } from "./discovery-section";

const toast = vi.fn();
vi.mock("sonner", () => ({
  toast: (...args: unknown[]) => toast(...args),
}));
const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/components/auth/auth-provider", () => ({
  useSession: () => ({ user: { id: "u1" } }),
}));

describe("DiscoverySection", () => {
  beforeEach(() => {
    window.localStorage.clear();
    toast.mockReset();
    push.mockReset();
  });

  it("shows the watched choice the top lists use, dimmed by default", () => {
    render(<DiscoverySection />);
    const watched = screen.getByRole("group", { name: "Watched titles" });
    expect(within(watched).getByRole("button", { name: "Dim" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
  });

  it("saves watched and anime to the same choice as the Filters panel", async () => {
    const user = userEvent.setup();
    render(<DiscoverySection />);

    await user.click(screen.getByRole("button", { name: "Hide" }));
    expect(readPref("browseFilters")).toEqual({ watched: "hide", anime: false });

    await user.click(screen.getByRole("switch", { name: /Anime/ }));
    expect(readPref("browseFilters")).toEqual({ watched: "hide", anime: true });
  });

  it("follows a change made in the Filters panel", () => {
    writePref("browseFilters", { watched: "show", anime: true });
    render(<DiscoverySection />);
    expect(screen.getByRole("button", { name: "Show" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    expect(screen.getByRole("switch", { name: /Anime/ })).toBeChecked();
  });

  it("forgets the filters Explore, Find and the top lists remembered", async () => {
    writePref("exploreFilters", { ...DEFAULT_PREFS.exploreFilters, genres: ["18"] });
    writePref("findMedia", "movie");
    writePref("browseFilters", { watched: "hide", anime: true });
    writePref("findAdvanced", { ...DEFAULT_PREFS.findAdvanced, genres: [80] });
    writePref("findMode", "advanced");
    writePref("scoringSystem", "ten");
    const user = userEvent.setup();
    render(<DiscoverySection />);

    await user.click(screen.getByRole("button", { name: "Forget filters" }));
    expect(readPref("exploreFilters")).toEqual(DEFAULT_PREFS.exploreFilters);
    expect(readPref("findMedia")).toBe(DEFAULT_PREFS.findMedia);
    expect(readPref("browseFilters")).toEqual(DEFAULT_PREFS.browseFilters);
    expect(readPref("findAdvanced")).toEqual(DEFAULT_PREFS.findAdvanced);
    // Which view Find opens in is a way of working, not a filter.
    expect(readPref("findMode")).toBe("advanced");
    expect(readPref("scoringSystem")).toBe("ten");
    expect(toast).toHaveBeenCalledWith("Filters forgotten");
    // The rows read the forgotten choice straight away.
    expect(screen.getByRole("button", { name: "Dim" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
  });

  it("asks before redoing the taste, then goes on the client", async () => {
    const user = userEvent.setup();
    render(<DiscoverySection />);

    await user.click(screen.getByRole("button", { name: "Redo" }));
    expect(await screen.findByText(/Nothing is erased, and/)).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Start the deck" }));
    expect(push).toHaveBeenCalledWith("/onboarding/rate?redo=1");
  });
});
