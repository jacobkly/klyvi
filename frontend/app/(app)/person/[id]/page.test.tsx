import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Person } from "@/lib/types";

import PersonPage, { generateMetadata } from "./page";

const getPerson = vi.fn();

vi.mock("@/lib/api/catalog", () => ({
  getPerson: (...a: unknown[]) => getPerson(...a),
}));
vi.mock("@/components/auth/auth-provider", () => ({
  useSession: () => ({ user: null }),
}));

const NOT_FOUND = { digest: expect.stringMatching(/^NEXT_HTTP_ERROR_FALLBACK;404/) };

const NOLAN: Person = {
  id: 525,
  name: "Christopher Nolan",
  knownFor: "Directing",
  biography: "A British and American filmmaker.",
  profilePath: "/n.jpg",
  titles: [],
  titleCount: 0,
};

const props = (id: string) => ({ params: Promise.resolve({ id }) });

describe("person page", () => {
  beforeEach(() => {
    getPerson.mockReset().mockResolvedValue(NOLAN);
  });

  it("shows who they are and links to TMDB for the rest", async () => {
    render(await PersonPage(props("525")));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Christopher Nolan");
    expect(screen.getByText("Known for directing")).toBeInTheDocument();
    expect(screen.getByText("A British and American filmmaker.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Full filmography on TMDB/ })).toHaveAttribute(
      "href",
      "https://www.themoviedb.org/person/525"
    );
    expect(screen.getByText("Nothing here yet")).toBeInTheDocument();
  });

  it("leaves out what is missing", async () => {
    getPerson.mockResolvedValue({ ...NOLAN, biography: null, knownFor: "Crew" });
    render(await PersonPage(props("525")));
    expect(screen.queryByText(/Known for/)).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: /About/ })).not.toBeInTheDocument();
  });

  it("answers 404 for a bad id without asking the API, and for nobody", async () => {
    for (const id of ["abc", "0", "-4", "1.5", "99999999999"]) {
      await expect(PersonPage(props(id))).rejects.toMatchObject(NOT_FOUND);
    }
    expect(getPerson).not.toHaveBeenCalled();

    getPerson.mockResolvedValue(null);
    await expect(PersonPage(props("999999999"))).rejects.toMatchObject(NOT_FOUND);
  });

  it("says so when the API fails", async () => {
    getPerson.mockRejectedValue(new Error("down"));
    render(await PersonPage(props("525")));
    expect(screen.getByText(/Could not load this person/)).toBeInTheDocument();
  });

  it("is named for the person and kept out of search engines", async () => {
    expect(await generateMetadata(props("525"))).toMatchObject({
      title: "Christopher Nolan · Klyvi",
      description: expect.stringContaining("Christopher Nolan"),
      robots: { index: false },
      alternates: { canonical: "/person/525" },
    });
    getPerson.mockResolvedValue(null);
    expect(await generateMetadata(props("999999999"))).toMatchObject({ robots: { index: false } });
  });
});
