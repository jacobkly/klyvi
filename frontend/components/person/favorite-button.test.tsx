import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/http";

import { FavoriteButton } from "./favorite-button";

const list = vi.fn();
const set = vi.fn();
const push = vi.fn();
const toastError = vi.fn();
let user: { id: string } | null = null;

vi.mock("@/lib/api/favorites", () => ({
  FAVORITE_PEOPLE_MAX: 500,
  listFavoritePeople: (...a: unknown[]) => list(...a),
  setFavoritePerson: (...a: unknown[]) => set(...a),
}));
vi.mock("@/components/auth/auth-provider", () => ({ useSession: () => ({ user }) }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  usePathname: () => "/person/525",
}));
vi.mock("sonner", () => ({ toast: { error: (...a: unknown[]) => toastError(...a) } }));

const heart = () => screen.getByRole("button", { name: "Favorite Ann Lee" });

describe("FavoriteButton", () => {
  beforeEach(() => {
    list.mockReset().mockResolvedValue([]);
    set.mockReset().mockResolvedValue(undefined);
    push.mockReset();
    toastError.mockReset();
    user = { id: "u1" };
  });

  it("starts from what is saved and turns both ways", async () => {
    list.mockResolvedValue([{ id: 525 }]);
    render(<FavoriteButton id={525} name="Ann Lee" />);
    await waitFor(() => expect(heart()).toHaveAttribute("aria-pressed", "true"));
    await userEvent.click(heart());
    expect(heart()).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(heart());
    await waitFor(() => expect(set.mock.calls).toEqual([[525, false], [525, true]]));
    expect(heart()).toHaveAttribute("aria-pressed", "true");
  });

  it("turns back and says so when the write fails", async () => {
    set.mockRejectedValue(new Error("down"));
    render(<FavoriteButton id={525} name="Ann Lee" />);
    await userEvent.click(heart());
    await waitFor(() => expect(toastError).toHaveBeenCalledWith("Could not update that. Try again"));
    expect(heart()).toHaveAttribute("aria-pressed", "false");
  });

  it("explains the limit", async () => {
    set.mockRejectedValue(new ApiError("limit", 409, null));
    render(<FavoriteButton id={525} name="Ann Lee" />);
    await userEvent.click(heart());
    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(expect.stringContaining("500 favorite people"))
    );
  });

  it("leads to sign in when signed out, and back here", async () => {
    user = null;
    render(<FavoriteButton id={525} name="Ann Lee" />);
    await userEvent.click(heart());
    expect(push).toHaveBeenCalledWith("/signin?next=%2Fperson%2F525");
    expect(set).not.toHaveBeenCalled();
    expect(list).not.toHaveBeenCalled();
  });
});
