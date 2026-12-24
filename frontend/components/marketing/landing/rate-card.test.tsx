import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { RateCard } from "./rate-card";

const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

describe("RateCard", () => {
  it("counts the films rated and skips the ones not seen", () => {
    render(<RateCard />);
    expect(screen.getByText("0 / 20")).toBeInTheDocument();
    expect(screen.getByText(/Inception/)).toBeInTheDocument();

    press("Not seen");
    expect(screen.getByText("0 / 20")).toBeInTheDocument();
    expect(screen.queryByText(/Inception/)).toBeNull();

    press("Liked it");
    press("Not for me");
    expect(screen.getByText("2 / 20")).toBeInTheDocument();
  });

  it("ends at 20 ratings", () => {
    render(<RateCard />);
    for (let i = 0; i < 20; i++) press("Liked it");
    expect(screen.getByRole("status")).toHaveTextContent("That is all it takes.");
    expect(screen.queryByRole("button")).toBeNull();
  });
});
