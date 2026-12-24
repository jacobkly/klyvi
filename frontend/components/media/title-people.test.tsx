import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type { CastMember, CrewMember } from "@/lib/mock-media";

import { CastRail } from "./cast-rail";
import { CrewList } from "./crew-list";

function cast(n: number): CastMember[] {
  return Array.from({ length: n }, (_, i) => ({
    id: i + 1,
    name: `Actor ${i + 1}`,
    character: `Part ${i + 1}`,
    profilePath: null,
  }));
}

function crew(n: number): CrewMember[] {
  return Array.from({ length: n }, (_, i) => ({
    id: i + 1,
    name: `Maker ${i + 1}`,
    jobs: ["Director", "Producer"],
    profilePath: null,
  }));
}

describe("CastRail", () => {
  it("shows twelve faces with their parts, and everyone behind See all", async () => {
    render(<CastRail cast={cast(20)} />);
    expect(screen.getByText("Actor 12")).toBeInTheDocument();
    expect(screen.getByText("Part 12")).toBeInTheDocument();
    expect(screen.queryByText("Actor 13")).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "See all" }));
    const list = await screen.findByRole("dialog", { name: "Cast 20" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(20);
    expect(
      within(list).getByRole("link", { name: "Actor 20, as Part 20" })
    ).toHaveAttribute("href", "/person/20");
  });

  it("makes each person one link, named with their part when there is one", () => {
    const [a, b] = cast(2);
    render(<CastRail cast={[a, { ...b, character: null }]} />);
    expect(screen.getAllByRole("link")).toHaveLength(2);
    expect(screen.getByRole("link", { name: "Actor 1, as Part 1" })).toHaveAttribute(
      "href",
      "/person/1"
    );
    expect(screen.getByRole("link", { name: "Actor 2" })).toBeInTheDocument();
  });

  it("offers no See all when the rail holds everyone", () => {
    render(<CastRail cast={cast(12)} />);
    expect(screen.queryByRole("button", { name: "See all" })).toBeNull();
  });

  it("says so when no cast is listed", () => {
    render(<CastRail cast={[]} />);
    expect(screen.getByRole("heading", { name: "Cast" })).toBeInTheDocument();
    expect(
      screen.getByText("Cast is not listed for this title.")
    ).toBeInTheDocument();
  });
});

describe("CrewList", () => {
  it("lists each person with their jobs, six before See all", async () => {
    render(<CrewList crew={crew(8)} />);
    expect(screen.getAllByText("Director, Producer")).toHaveLength(6);
    expect(
      screen.getByRole("link", { name: "Maker 1, Director, Producer" })
    ).toHaveAttribute("href", "/person/1");

    await userEvent.click(screen.getByRole("button", { name: "See all" }));
    const list = await screen.findByRole("dialog", { name: "Crew 8" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(8);
  });
});
