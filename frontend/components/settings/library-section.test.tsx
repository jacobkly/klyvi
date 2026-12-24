import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_PREFS, readPref, writePref } from "@/lib/local-prefs";

import { LibrarySection } from "./library-section";

const toast = vi.fn();
vi.mock("sonner", () => ({
  toast: (...args: unknown[]) => toast(...args),
}));

describe("LibrarySection", () => {
  beforeEach(() => {
    window.localStorage.clear();
    toast.mockReset();
  });

  it("names each activity row by its status, all on by default", () => {
    render(<LibrarySection />);
    expect(screen.getByText("Recent activity")).toBeInTheDocument();
    for (const label of [
      "Watching",
      "Planning",
      "Completed",
      "Rewatching",
      "Paused",
      "Dropped",
    ]) {
      expect(screen.getByRole("checkbox", { name: label })).toBeChecked();
    }
  });

  it("persists an activity checkbox toggle", async () => {
    const user = userEvent.setup();
    render(<LibrarySection />);
    await user.click(screen.getByRole("checkbox", { name: "Paused" }));
    await waitFor(() => expect(readPref("activityFeed")["paused"]).toBe(false));
  });

  it("chooses the library layout", async () => {
    const user = userEvent.setup();
    render(<LibrarySection />);
    await user.click(screen.getByRole("combobox", { name: "Library layout" }));
    await user.click(await screen.findByRole("option", { name: "Compact" }));
    expect(readPref("libraryView")).toBe("compact");
  });

  it("shows a sample score in the chosen system", () => {
    writePref("scoringSystem", "stars");
    render(<LibrarySection />);
    expect(screen.getByText(/An 88 out of 100 shows as/)).toBeInTheDocument();
    expect(screen.getByText("4 out of 5 stars")).toBeInTheDocument();
  });

  it("puts the library choices back to their defaults, and nothing else", async () => {
    writePref("scoringSystem", "ten");
    writePref("listOrder", "title");
    writePref("combineLists", false);
    writePref("libraryView", "list");
    writePref("activityFeed", { paused: false });
    writePref("themeMode", "light");
    const user = userEvent.setup();
    render(<LibrarySection />);

    await user.click(screen.getByRole("button", { name: "Reset to defaults" }));
    expect(readPref("scoringSystem")).toBe(DEFAULT_PREFS.scoringSystem);
    expect(readPref("listOrder")).toBe(DEFAULT_PREFS.listOrder);
    expect(readPref("combineLists")).toBe(DEFAULT_PREFS.combineLists);
    expect(readPref("libraryView")).toBe(DEFAULT_PREFS.libraryView);
    expect(readPref("activityFeed")).toEqual(DEFAULT_PREFS.activityFeed);
    expect(readPref("themeMode")).toBe("light");
    expect(toast).toHaveBeenCalledWith("Library settings are back to their defaults");
  });

  it("leaves taste and filters to Discovery", () => {
    render(<LibrarySection />);
    expect(screen.queryByRole("button", { name: "Redo" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Forget filters" })).toBeNull();
  });

  it("keeps the delete and reset actions out of the everyday choices", () => {
    render(<LibrarySection />);
    expect(screen.queryByRole("button", { name: "Delete film list" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Reset film scores" })).toBeNull();
  });
});
