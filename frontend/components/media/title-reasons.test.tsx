import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { TitleReasons } from "./title-reasons";

const getFeed = vi.fn();
let user: { id: string } | null = { id: "u1" };
let phone = false;

vi.mock("@/lib/api/reco", () => ({ getFeed: (...a: unknown[]) => getFeed(...a) }));
vi.mock("@/lib/use-is-phone", () => ({ useIsPhone: () => phone }));
vi.mock("@/components/auth/auth-provider", () => ({
  useSession: () => ({ user, loading: false }),
}));

const pick = {
  mediaType: "movie",
  tmdbId: 680,
  reasons: [{ kind: "because", id: 1, name: "Se7en" }],
};

describe("TitleReasons", () => {
  beforeEach(() => {
    user = { id: "u1" };
    phone = false;
    getFeed.mockReset().mockResolvedValue([pick]);
  });

  it("shows the reasons for a title in your feed", async () => {
    render(<TitleReasons kind="movie" tmdbId={680} />);
    expect(await screen.findByRole("region", { name: "Why it fits you" })).toBeInTheDocument();
    expect(screen.getByText("because you liked Se7en")).toBeInTheDocument();
  });

  it("says nothing for a title that is not in it, or a series with a film's id", async () => {
    const { container, rerender } = render(<TitleReasons kind="movie" tmdbId={1} />);
    await waitFor(() => expect(getFeed).toHaveBeenCalledTimes(1));
    rerender(<TitleReasons kind="tv" tmdbId={680} />);
    await waitFor(() => expect(getFeed).toHaveBeenCalledTimes(2));
    await Promise.resolve();
    expect(container).toBeEmptyDOMElement();
  });

  it("asks for nothing when signed out or on a phone", () => {
    user = null;
    const { rerender } = render(<TitleReasons kind="movie" tmdbId={680} />);
    user = { id: "u1" };
    phone = true;
    rerender(<TitleReasons kind="movie" tmdbId={680} />);
    expect(getFeed).not.toHaveBeenCalled();
  });
});
