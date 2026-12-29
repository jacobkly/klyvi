import { screen, waitFor } from "@testing-library/react";
import { expect } from "vitest";

/**
 * Waits for an open dialog to take focus. It does that one frame after it
 * opens, and on a slow machine that lands mid-typing and swallows a character.
 */
export async function dialogFocused() {
  await waitFor(() =>
    expect(screen.getByRole("dialog")).toContainElement(document.activeElement as HTMLElement)
  );
}
