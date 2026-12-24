import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PrefsSyncStatus } from "@/lib/local-prefs";

import { PrefsSaveNote } from "./section";

const sync = vi.hoisted(() => ({
  status: "saved" as PrefsSyncStatus,
  retry: vi.fn(),
}));
vi.mock("@/lib/local-prefs", () => ({
  usePrefsSync: () => ({ status: sync.status, retry: sync.retry }),
}));

describe("PrefsSaveNote", () => {
  beforeEach(() => {
    sync.retry.mockReset();
  });

  it("says the choices are on the account once saved", () => {
    sync.status = "saved";
    render(<PrefsSaveNote />);
    expect(screen.getByText(/Saved to your account/)).toBeInTheDocument();
  });

  it("says it is saving while a change is on its way", () => {
    sync.status = "saving";
    render(<PrefsSaveNote />);
    expect(screen.getByText("Saving to your account")).toBeInTheDocument();
  });

  it("owns up to a failed save and offers to try again", async () => {
    sync.status = "failed";
    render(<PrefsSaveNote />);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Kept on this browser. Could not save to your account."
    );
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(sync.retry).toHaveBeenCalledTimes(1);
  });

  it("claims nothing before the account has loaded", () => {
    sync.status = "off";
    render(<PrefsSaveNote />);
    expect(screen.queryByText(/your account/)).not.toBeInTheDocument();
  });
});
