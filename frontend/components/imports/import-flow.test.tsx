import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ImportFlow, SOURCE_HELP } from "./import-flow";

describe("ImportFlow", () => {
  it("asks Letterboxd users for ratings.csv by default", () => {
    render(<ImportFlow />);

    expect(screen.getByText(SOURCE_HELP.letterboxd.hint)).toBeTruthy();
    expect(screen.getByLabelText("Choose an export file").getAttribute("accept")).toBe(
      ".csv"
    );
  });

  it("hands over to onStart instead of uploading when it is given", () => {
    const onStart = vi.fn();
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    render(<ImportFlow onStart={onStart} />);
    fireEvent.change(screen.getByLabelText("Choose an export file"), {
      target: { files: [new File(["a"], "ratings.csv", { type: "text/csv" })] },
    });
    fireEvent.click(screen.getByRole("button", { name: "Import" }));
    expect(onStart).toHaveBeenCalledOnce();
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});

describe("SOURCE_HELP", () => {
  it("asks Trakt users for the ZIP from Settings, Data", () => {
    expect(SOURCE_HELP.trakt.hint).toContain("ZIP");
    expect(SOURCE_HELP.trakt.accept).toBe(".zip,.json");
  });

  it("names the optional TV columns of a CSV", () => {
    for (const column of ["type", "season", "tmdb_id"]) {
      expect(SOURCE_HELP.csv.hint).toContain(column);
    }
  });

  it("keeps UI copy free of em dashes and semicolons", () => {
    for (const help of Object.values(SOURCE_HELP)) {
      expect(`${help.hint} ${help.result}`).not.toMatch(/[—;]/);
    }
  });
});
