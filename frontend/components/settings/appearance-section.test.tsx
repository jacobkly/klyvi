import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_PREFS, readPref, writePref } from "@/lib/local-prefs";

import { AppearanceSection } from "./appearance-section";

const toast = vi.fn();
vi.mock("sonner", () => ({ toast: (...a: unknown[]) => toast(...a) }));

describe("AppearanceSection", () => {
  beforeEach(() => {
    window.localStorage.clear();
    toast.mockReset();
  });

  it("saves the mode and the accent picked", async () => {
    const user = userEvent.setup();
    render(<AppearanceSection />);
    await user.click(screen.getByRole("radio", { name: "Light" }));
    await user.click(screen.getByRole("radio", { name: "Blue" }));
    expect(readPref("themeMode")).toBe("light");
    expect(readPref("themeAccent")).toBe("blue");
    expect(screen.getByRole("radio", { name: "Light" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "Blue" })).toHaveAttribute("aria-checked", "true");
  });

  it("offers the mode and the accent as two choices", () => {
    render(<AppearanceSection />);
    const mode = screen.getByRole("radiogroup", { name: "Mode" });
    const accent = screen.getByRole("radiogroup", { name: "Accent" });
    expect(within(mode).getAllByRole("radio").map((r) => r.textContent)).toEqual([
      "Dark",
      "Light",
    ]);
    expect(within(accent).getAllByRole("radio")).toHaveLength(6);
    const checked = (group: HTMLElement) =>
      within(group)
        .getAllByRole("radio")
        .filter((r) => r.getAttribute("aria-checked") === "true");
    expect(checked(mode).map((r) => r.textContent)).toEqual(["Dark"]);
    expect(checked(accent).map((r) => r.getAttribute("aria-label"))).toEqual(["Violet"]);
  });

  it("previews each mode in its own tokens, with the accent picked", async () => {
    const user = userEvent.setup();
    render(<AppearanceSection />);
    const preview = (name: string) =>
      screen.getByRole("radio", { name }).querySelector("[data-accent]");
    expect(preview("Light")?.classList.contains("light")).toBe(true);
    expect(preview("Dark")?.classList.contains("dark")).toBe(true);
    expect(preview("Light")).toHaveAttribute("data-accent", "violet");

    await user.click(screen.getByRole("radio", { name: "Pink" }));
    expect(preview("Light")).toHaveAttribute("data-accent", "pink");
    expect(preview("Dark")).toHaveAttribute("data-accent", "pink");
  });

  it("names the accent, so it is not told by color alone", async () => {
    const user = userEvent.setup();
    render(<AppearanceSection />);
    expect(screen.getByText("Violet")).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "Green" }));
    expect(screen.getByText("Green")).toBeInTheDocument();
    expect(screen.queryByText("Violet")).toBeNull();
  });

  // #91: the options said Compact, Default and Large with no size attached.
  it("labels each text size with its size", () => {
    render(<AppearanceSection />);
    for (const [name, size] of [
      ["Compact", "15 px"],
      ["Default", "16 px"],
      ["Large", "18 px"],
    ]) {
      expect(screen.getByRole("radio", { name: new RegExp(name) })).toBeInTheDocument();
      expect(screen.getByText(size)).toBeInTheDocument();
    }
  });

  it("saves the text size and reduce motion", async () => {
    const user = userEvent.setup();
    render(<AppearanceSection />);
    await user.click(screen.getByText("Large"));
    expect(readPref("textSize")).toBe("large");
    await user.click(screen.getByRole("switch", { name: "Reduce motion" }));
    expect(readPref("reduceMotion")).toBe(true);
  });

  it("puts only the appearance back to its defaults", async () => {
    writePref("themeMode", "light");
    writePref("themeAccent", "red");
    writePref("textSize", "large");
    writePref("reduceMotion", true);
    writePref("scoringSystem", "ten");
    const user = userEvent.setup();
    render(<AppearanceSection />);

    await user.click(screen.getByRole("button", { name: "Reset to defaults" }));
    expect(readPref("themeMode")).toBe(DEFAULT_PREFS.themeMode);
    expect(readPref("themeAccent")).toBe(DEFAULT_PREFS.themeAccent);
    expect(readPref("textSize")).toBe(DEFAULT_PREFS.textSize);
    expect(readPref("reduceMotion")).toBe(DEFAULT_PREFS.reduceMotion);
    expect(readPref("scoringSystem")).toBe("ten");
    expect(toast).toHaveBeenCalledWith("Appearance is back to its defaults");
  });

  it("no longer says the choices do nothing yet", () => {
    render(<AppearanceSection />);
    expect(screen.queryByText(/apply when theming/i)).toBeNull();
    expect(screen.queryByText(/unlock when theming/i)).toBeNull();
  });
});
