import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { PersonBio } from "./person-bio";

describe("PersonBio", () => {
  it("opens and closes a long bio", async () => {
    render(<PersonBio name="Ann Lee" text={"Born to act. ".repeat(60)} />);
    const more = screen.getByRole("button", { name: "Read more" });
    expect(more).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(more);
    const less = screen.getByRole("button", { name: "Read less" });
    expect(less).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(less);
    expect(screen.getByRole("button", { name: "Read more" })).toBeInTheDocument();
  });

  it("offers nothing more for a short one", () => {
    render(<PersonBio name="Ann Lee" text="An actor." />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
