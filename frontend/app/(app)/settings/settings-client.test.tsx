import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SettingsClient } from "./settings-client";

const getMe = vi.fn();
vi.mock("@/lib/api/users", () => ({
  getMe: () => getMe(),
}));
const reloadProfile = vi.fn();
let session: {
  profile: { username: string; avatarUrl: null } | null;
  profileFailed: boolean;
  loading?: boolean;
} = { profile: null, profileFailed: false };
vi.mock("@/components/auth/auth-provider", () => ({
  useSession: () => ({
    user: { email: "a@b.c" },
    setProfile: vi.fn(),
    reloadProfile,
    ...session,
  }),
}));
// The sections are tested on their own. Here they only need to show up.
vi.mock("@/components/settings/profile-section", () => ({
  ProfileSection: ({ me }: { me: { username: string } | null }) => (
    <p>profile form for {me?.username ?? "nobody"}</p>
  ),
}));

vi.mock("@/components/settings/account-section", () => ({
  AccountSection: () => <p>account form</p>,
}));
vi.mock("@/components/settings/appearance-section", () => ({
  AppearanceSection: () => <h1>appearance form</h1>,
}));
vi.mock("@/components/settings/library-section", () => ({
  LibrarySection: () => <p>library form</p>,
}));
vi.mock("@/components/settings/discovery-section", () => ({
  DiscoverySection: () => <p>discovery form</p>,
}));

describe("SettingsClient", () => {
  beforeEach(() => {
    getMe.mockReset();
    reloadProfile.mockReset();
    window.localStorage.clear();
    window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
  });

  const rail = () => screen.getByRole("navigation", { name: "Settings" });
  const list = () => screen.getByRole("navigation", { name: "Settings sections" });

  it("groups Profile and Account under Account, so no group shares an item's name", () => {
    session = { profile: { username: "jacob", avatarUrl: null }, profileFailed: false };
    render(<SettingsClient />);
    const nav = rail();
    const groups = Array.from(nav.querySelectorAll("p")).map((p) => p.textContent);
    expect(groups).toEqual(["Account", "Preferences", "Data"]);
  });

  it("starts from the profile the session already holds, with no fetch of its own", () => {
    session = { profile: { username: "jacob", avatarUrl: null }, profileFailed: false };
    render(<SettingsClient />);
    expect(screen.getByText("profile form for jacob")).toBeTruthy();
    expect(getMe).not.toHaveBeenCalled();
  });

  it("shows an error with a retry, not a blank form, when the profile fails to load", () => {
    session = { profile: null, profileFailed: true };
    render(<SettingsClient />);

    expect(screen.getByText("Could not load your settings.")).toBeTruthy();
    // A blank form would let a save overwrite the real profile with nothing.
    expect(screen.queryByText(/profile form/)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(reloadProfile).toHaveBeenCalledTimes(1);
  });

  it("opens the section the url names", () => {
    session = { profile: { username: "jacob", avatarUrl: null }, profileFailed: false };
    render(<SettingsClient initialSection="account" />);
    expect(screen.getByText("account form")).toBeTruthy();
  });

  it("gives each section its own url, so Back returns to the last one", async () => {
    session = { profile: { username: "jacob", avatarUrl: null }, profileFailed: false };
    window.history.replaceState(null, "", "/settings");
    render(<SettingsClient />);

    fireEvent.click(within(rail()).getByRole("link", { name: "Appearance" }));
    expect(screen.getByText("appearance form")).toBeTruthy();
    expect(window.location.search).toBe("?section=appearance");

    window.history.back();
    expect(await screen.findByText("profile form for jacob")).toBeTruthy();
  });

  it("holds a skeleton while the profile loads, with no placeholder name", () => {
    session = { profile: null, profileFailed: false };
    render(<SettingsClient />);
    expect(screen.getByText("Loading your settings")).toBeTruthy();
    expect(screen.queryByText(/profile form/)).toBeNull();
    expect(screen.queryByText("Your account")).toBeNull();
    expect(screen.queryByText("Signed in")).toBeNull();
  });

  it("makes each section a real link, and marks the open one as the page", () => {
    session = { profile: { username: "jacob", avatarUrl: null }, profileFailed: false };
    render(<SettingsClient initialSection="appearance" />);
    const nav = rail();
    const appearance = Array.from(nav.querySelectorAll("a")).find(
      (a) => a.textContent === "Appearance"
    );
    expect(appearance?.getAttribute("href")).toBe("/settings?section=appearance");
    expect(appearance?.getAttribute("aria-current")).toBe("page");
    const current = screen
      .getAllByRole("link")
      .filter((a) => a.getAttribute("aria-current") === "page");
    // Only the rail marks one. The phone list is a way in, not a place.
    expect(current.map((a) => a.textContent)).toEqual(["Appearance"]);
    const profile = within(rail()).getByRole("link", { name: "Profile" });
    expect(profile.getAttribute("href")).toBe("/settings");
  });

  it("leaves a modified click to the browser, so a section opens in a new tab", () => {
    session = { profile: { username: "jacob", avatarUrl: null }, profileFailed: false };
    window.history.replaceState(null, "", "/settings");
    render(<SettingsClient />);
    fireEvent.click(within(rail()).getByRole("link", { name: "Appearance" }), {
      ctrlKey: true,
    });
    expect(screen.getByText("profile form for jacob")).toBeTruthy();
    expect(window.location.search).toBe("");
  });

  it("lists every section on a phone, grouped as in the rail", () => {
    session = { profile: { username: "jacob", avatarUrl: null }, profileFailed: false };
    window.history.replaceState(null, "", "/settings");
    render(<SettingsClient />);
    const nav = list();
    const groups = Array.from(nav.querySelectorAll("p")).map((p) => p.textContent);
    expect(groups).toEqual(["Account", "Preferences", "Data"]);
    const rows = within(nav).getAllByRole("link");
    expect(rows.map((a) => a.getAttribute("href"))).toEqual([
      "/settings?section=profile",
      "/settings?section=account",
      "/settings?section=appearance",
      "/settings?section=library",
      "/settings?section=discovery",
      "/settings?section=notifications",
      "/settings?section=data",
      "/settings?section=delete",
    ]);
    // The page title only heads the list.
    expect(screen.getByRole("heading", { name: "Settings" })).toBeTruthy();
  });

  it("shows the theme mode on the Appearance row", () => {
    session = { profile: { username: "jacob", avatarUrl: null }, profileFailed: false };
    render(<SettingsClient />);
    expect(within(list()).getByRole("link", { name: "Appearance Dark" })).toBeTruthy();
  });

  it("opens a row as its own screen, and Back returns to the row", async () => {
    session = { profile: { username: "jacob", avatarUrl: null }, profileFailed: false };
    window.history.replaceState(null, "", "/settings");
    render(<SettingsClient />);

    fireEvent.click(within(list()).getByRole("link", { name: /Appearance/ }));
    expect(window.location.search).toBe("?section=appearance");
    expect(list().className).toContain("hidden");
    expect(screen.queryByRole("heading", { name: "Settings" })).toBeNull();
    // Focus lands on the section opened.
    expect(document.activeElement?.textContent).toBe("appearance form");
    expect(window.scrollTo).toHaveBeenCalledWith(0, 0);

    fireEvent.click(screen.getByRole("link", { name: "Settings" }));
    expect(await screen.findByRole("heading", { name: "Settings" })).toBeTruthy();
    expect(window.location.search).toBe("");
    expect(document.activeElement?.getAttribute("data-section")).toBe("appearance");
  });

  it("goes back to the list from a section opened by a link", () => {
    session = { profile: { username: "jacob", avatarUrl: null }, profileFailed: false };
    window.history.replaceState(null, "", "/settings?section=account");
    render(<SettingsClient initialSection="account" />);

    const back = screen.getByRole("link", { name: "Settings" });
    expect(back.getAttribute("href")).toBe("/settings");
    fireEvent.click(back);
    expect(window.location.search).toBe("");
    expect(screen.getByRole("heading", { name: "Settings" })).toBeTruthy();
    expect(document.activeElement?.getAttribute("data-section")).toBe("account");
  });

  it("moves an old Lists link to Library, in the address too", () => {
    session = { profile: { username: "jacob", avatarUrl: null }, profileFailed: false };
    window.history.replaceState(null, "", "/settings?section=lists");
    render(<SettingsClient initialSection="library" />);
    expect(screen.getByText("library form")).toBeTruthy();
    expect(window.location.search).toBe("?section=library");
  });
});
