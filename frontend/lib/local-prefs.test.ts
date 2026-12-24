import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  connectPrefs,
  DEFAULT_PREFS,
  disconnectPrefs,
  readAllPrefs,
  readPref,
  resetPrefs,
  retryPrefsSync,
  usePref,
  usePrefsSync,
  writePref,
} from "./local-prefs";

/** What connectPrefs sends the account blob through. */
type Push = (settings: Record<string, unknown>) => Promise<void>;

beforeEach(() => window.localStorage.clear());
afterEach(() => {
  disconnectPrefs();
  vi.useRealTimers();
});

describe("local prefs", () => {
  it("falls back to defaults when nothing is stored", () => {
    expect(readPref("textSize")).toBe(DEFAULT_PREFS.textSize);
    expect(readPref("scoringSystem")).toBe(DEFAULT_PREFS.scoringSystem);
  });

  it("round-trips a write", () => {
    writePref("textSize", "large");
    expect(readPref("textSize")).toBe("large");
    // Unrelated keys keep their defaults.
    expect(readPref("listOrder")).toBe(DEFAULT_PREFS.listOrder);
  });

  it("survives corrupted storage", () => {
    window.localStorage.setItem("klyvi:prefs", "{not json");
    expect(readPref("textSize")).toBe(DEFAULT_PREFS.textSize);
  });

  it("stops pushing keys it no longer knows, like the old notification switches", () => {
    window.localStorage.setItem(
      "klyvi:prefs",
      JSON.stringify({
        textSize: "large",
        notifications: { premieres: false },
        emails: { digest: true },
      })
    );

    const pushed = readAllPrefs();

    expect(pushed.textSize).toBe("large");
    expect(pushed).not.toHaveProperty("notifications");
    expect(pushed).not.toHaveProperty("emails");
  });

  it("puts only the named prefs back to their defaults", () => {
    writePref("textSize", "large");
    writePref("scoringSystem", "ten");
    resetPrefs(["textSize"]);
    expect(readPref("textSize")).toBe(DEFAULT_PREFS.textSize);
    expect(readPref("scoringSystem")).toBe("ten");
  });

  it("updates hook consumers when a pref changes", () => {
    const { result } = renderHook(() => usePref("themeAccent"));
    expect(result.current[0]).toBe("violet");
    act(() => result.current[1]("blue"));
    expect(result.current[0]).toBe("blue");
    expect(readPref("themeAccent")).toBe("blue");
  });
});

describe("account sync", () => {
  /** Lets a settled push promise run its follow-up. */
  const settle = () => act(async () => {});

  it("adopts the account's settings when nothing is waiting to be sent", () => {
    const push = vi.fn<Push>(async () => {});
    connectPrefs("u1", { textSize: "large" }, push);
    expect(readPref("textSize")).toBe("large");
    expect(push).not.toHaveBeenCalled();
  });

  it("pushes a change after a short pause and says it saved", async () => {
    vi.useFakeTimers();
    const push = vi.fn<Push>(async () => {});
    connectPrefs("u1", {}, push);
    const { result } = renderHook(() => usePrefsSync());

    act(() => writePref("textSize", "large"));
    expect(result.current.status).toBe("saving");
    expect(push).not.toHaveBeenCalled();

    await act(async () => vi.advanceTimersByTime(800));
    expect(push).toHaveBeenCalledTimes(1);
    expect(push.mock.calls[0][0]).toMatchObject({ textSize: "large" });
    expect(result.current.status).toBe("saved");
  });

  it("keeps a change the page closed on, and sends it on the next visit", () => {
    const push = vi.fn<Push>(async () => {});
    connectPrefs("u1", {}, push);
    writePref("textSize", "large");
    // The page goes away inside the pause, so the push never ran.
    disconnectPrefs();

    // Next load: the account still has the old value.
    connectPrefs("u1", { textSize: "default" }, push);
    expect(readPref("textSize")).toBe("large");
    expect(push).toHaveBeenCalledTimes(1);
    expect(push.mock.calls[0][0]).toMatchObject({ textSize: "large" });
  });

  it("does not hold on to another account's unsent change", () => {
    const push = vi.fn<Push>(async () => {});
    connectPrefs("u1", {}, push);
    writePref("textSize", "large");
    disconnectPrefs();

    connectPrefs("u2", { textSize: "small" }, push);
    expect(readPref("textSize")).toBe("small");
    expect(push).not.toHaveBeenCalled();
  });

  it("sends a waiting change at once when the page is hidden", () => {
    vi.useFakeTimers();
    const push = vi.fn<Push>(async () => {});
    connectPrefs("u1", {}, push);
    writePref("textSize", "large");

    window.dispatchEvent(new Event("pagehide"));
    expect(push).toHaveBeenCalledTimes(1);
    expect(push.mock.calls[0][0]).toMatchObject({ textSize: "large" });
  });

  it("says when a save failed, keeps the change, and tries again", async () => {
    vi.useFakeTimers();
    const push = vi
      .fn<(settings: Record<string, unknown>) => Promise<void>>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue(undefined);
    connectPrefs("u1", {}, push);
    const { result } = renderHook(() => usePrefsSync());

    act(() => writePref("textSize", "large"));
    await act(async () => vi.advanceTimersByTime(800));
    expect(result.current.status).toBe("failed");
    expect(readPref("textSize")).toBe("large");

    act(() => result.current.retry());
    await settle();
    expect(push).toHaveBeenCalledTimes(2);
    expect(result.current.status).toBe("saved");
  });

  it("tries a failed save again when the browser is back online", async () => {
    vi.useFakeTimers();
    const push = vi
      .fn<(settings: Record<string, unknown>) => Promise<void>>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue(undefined);
    connectPrefs("u1", {}, push);
    writePref("textSize", "large");
    await act(async () => vi.advanceTimersByTime(800));

    window.dispatchEvent(new Event("online"));
    await settle();
    expect(push).toHaveBeenCalledTimes(2);

    // Saved now, so a reload adopts the account again.
    disconnectPrefs();
    connectPrefs("u1", { textSize: "small" }, push);
    expect(readPref("textSize")).toBe("small");
  });

  it("sends a reset of several prefs as one change", async () => {
    vi.useFakeTimers();
    const push = vi.fn<Push>(async () => {});
    connectPrefs("u1", { textSize: "large", scoringSystem: "ten" }, push);

    resetPrefs(["textSize", "scoringSystem"]);
    await act(async () => vi.advanceTimersByTime(800));
    expect(push).toHaveBeenCalledTimes(1);
    expect(push.mock.calls[0][0]).toMatchObject({
      textSize: DEFAULT_PREFS.textSize,
      scoringSystem: DEFAULT_PREFS.scoringSystem,
    });
  });

  it("is off while signed out, and a retry then does nothing", () => {
    const { result } = renderHook(() => usePrefsSync());
    expect(result.current.status).toBe("off");
    retryPrefsSync();
    writePref("textSize", "large");
    expect(result.current.status).toBe("off");
  });
});
