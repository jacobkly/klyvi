"use client";

import * as React from "react";

import type { ScoringSystem } from "@/lib/score";
import { PREFS_STORAGE_KEY, type ThemeSettings } from "@/lib/theme";
import type { FeedMedia, FeedMood } from "@/lib/types";

/**
 * The settings panes' preferences. One JSON blob under one key, typed keys,
 * defaults in one place, and a change event so every subscribed control
 * stays live. It is the local copy of the account's settings: seeded from
 * the server on sign-in, and each change is pushed back (debounced), so a
 * second browser gets the same choices. A change that has not reached the
 * account yet is marked, so a reload sends it instead of losing it.
 */

/** The orders Explore can put a list in. */
export type ExploreSort = "popular" | "rating" | "votes" | "newest" | "oldest" | "title";

/** Explore's genres, years and sort, kept between visits. With no search
 *  typed they browse the catalog, and with one they narrow it. A stored
 *  value from an older build goes through normalizeExploreFilters. */
export type ExploreFilters = {
  /** Genre values from lib/explore-filters, all of which a title needs. */
  genres: string[];
  /** "all", a decade's first year ("1990"), "before1970" or "custom". */
  decade: string;
  /** The custom span, read only when decade is "custom". Null is open. */
  yearFrom: number | null;
  yearTo: number | null;
  sort: ExploreSort;
  /** Films or series in the catalog grid. Set by its tabs, not a filter. */
  media: "movie" | "tv";
};

/** What a watched title does in a browse or top list. */
export type WatchedFilter = "show" | "dim" | "hide";

/** The Filters panel on the browse and top lists, kept between visits. */
export type BrowseFilters = { watched: WatchedFilter; anime: boolean };

/** Find next's two views: a mood and go, or the mood with genres,
 *  subgenres and an era. */
export type FindMode = "simple" | "advanced";

/** Find next's Advanced choices, kept between visits. A stored value from
 *  an older build goes through normalizeFindAdvanced (lib/find-filters). */
export type FindAdvanced = {
  /** Any mood but "old", which the era covers. */
  mood: FeedMood;
  /** TMDB film genre ids, all of which a title needs. */
  genres: number[];
  /** Subgenre slugs under the picked genres, one of which a title needs. */
  subgenres: string[];
  /** "all", a decade's first year ("1990") or "before1970". */
  era: string;
};

export type Prefs = ThemeSettings & {
  scoringSystem: ScoringSystem;
  listOrder: "updated" | "title" | "score" | "added";
  combineLists: boolean;
  /** Library layout the user last chose; remembered so it does not reset. */
  libraryView: "grid" | "list" | "compact";
  /** Films, TV or both in Find, the last choice, kept the same way. */
  findMedia: FeedMedia;
  /** Which Find next view opens, the last one used. */
  findMode: FindMode;
  findAdvanced: FindAdvanced;
  exploreFilters: ExploreFilters;
  browseFilters: BrowseFilters;
  /** Has swiped between picks, so Find stops saying it can be done. */
  swipedPicks: boolean;
  /** Which tracking updates create activity feed entries, keyed by status. */
  activityFeed: Record<string, boolean>;
};

export const DEFAULT_PREFS: Prefs = {
  themeMode: "dark",
  themeAccent: "violet",
  textSize: "default",
  reduceMotion: false,
  scoringSystem: "hundred",
  // Score first: the best of what you have watched at the top, the order a
  // taste library wants and the one the library used before this setting.
  listOrder: "score",
  combineLists: true,
  libraryView: "grid",
  findMedia: "all",
  findMode: "simple",
  findAdvanced: { mood: "any", genres: [], subgenres: [], era: "all" },
  exploreFilters: {
    genres: [],
    decade: "all",
    yearFrom: null,
    yearTo: null,
    sort: "popular",
    media: "movie",
  },
  // Watched titles dimmed by default: still there to find, but the unseen
  // ones stand out. Anime out by default: the lists are mostly live action,
  // and anime crowds the TV lists when it is in.
  browseFilters: { watched: "dim", anime: false },
  swipedPicks: false,
  activityFeed: {},
};

const KEY = PREFS_STORAGE_KEY;
const EVENT = "klyvi:prefs-changed";

// Snapshot cache keyed by the raw string, so useSyncExternalStore gets a
// stable object identity between writes instead of a fresh parse per read.
let cachedRaw: string | null | undefined;
let cachedBlob: Partial<Prefs> = {};

function readAll(): Partial<Prefs> {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    return {};
  }
  if (raw === cachedRaw) return cachedBlob;
  cachedRaw = raw;
  if (raw == null) {
    cachedBlob = {};
    return cachedBlob;
  }
  try {
    cachedBlob = JSON.parse(raw) as Partial<Prefs>;
  } catch {
    cachedBlob = {};
  }
  return cachedBlob;
}

export function readPref<K extends keyof Prefs>(key: K): Prefs[K] {
  const stored = readAll()[key];
  return (stored ?? DEFAULT_PREFS[key]) as Prefs[K];
}

/**
 * The whole blob, stored values over defaults. What we push to the server.
 * Only known keys, so a key retired since this browser last saved stops being
 * sent.
 */
export function readAllPrefs(): Prefs {
  const stored: Partial<Prefs> = readAll();
  const all: Prefs = { ...DEFAULT_PREFS };
  for (const key of Object.keys(DEFAULT_PREFS) as (keyof Prefs)[]) {
    if (stored[key] !== undefined) {
      (all as Record<keyof Prefs, unknown>)[key] = stored[key];
    }
  }
  return all;
}

// Server sync. The auth provider connects it on sign-in, so this module
// stays free of an import cycle and works untouched in tests that never do.

/** Where the account copy stands. "off" while signed out. */
export type PrefsSyncStatus = "off" | "saving" | "saved" | "failed";

type Push = (settings: Record<string, unknown>) => Promise<unknown>;

/** Holds the id of the account whose change has not been saved yet. */
const UNSYNCED_KEY = "klyvi:prefs-unsynced";
const SYNC_EVENT = "klyvi:prefs-sync";
const PUSH_DELAY_MS = 800;

let sync: { userId: string; push: Push } | null = null;
let pushTimer: ReturnType<typeof setTimeout> | null = null;
let syncStatus: PrefsSyncStatus = "off";
// Bumped on every local change, so a push that finishes knows whether a
// newer one is still waiting.
let changes = 0;
// Pushes run one after another, so an older blob never lands last.
let inflight: Promise<void> | null = null;

function setSyncStatus(next: PrefsSyncStatus): void {
  if (syncStatus === next) return;
  syncStatus = next;
  window.dispatchEvent(new Event(SYNC_EVENT));
}

function unsyncedFor(): string | null {
  try {
    return window.localStorage.getItem(UNSYNCED_KEY);
  } catch {
    return null;
  }
}

function setUnsynced(userId: string | null): void {
  try {
    if (userId == null) window.localStorage.removeItem(UNSYNCED_KEY);
    else window.localStorage.setItem(UNSYNCED_KEY, userId);
  } catch {
    // Without storage the marker cannot outlive the page. The push below
    // still runs.
  }
}

function cancelTimer(): void {
  if (pushTimer != null) clearTimeout(pushTimer);
  pushTimer = null;
}

function pushNow(): void {
  cancelTimer();
  const current = sync;
  if (!current) return;
  setSyncStatus("saving");
  const run = async () => {
    if (sync !== current) return;
    const sent = changes;
    try {
      await current.push(readAllPrefs());
    } catch {
      if (sync === current) setSyncStatus("failed");
      return;
    }
    // A change made while this one was in flight has its own push coming.
    if (sync !== current || changes !== sent || pushTimer != null) return;
    setUnsynced(null);
    setSyncStatus("saved");
  };
  // With nothing in flight the request starts now, inside the caller. That
  // matters on pagehide, where a later start may never happen.
  const next = inflight ? inflight.then(run) : run();
  inflight = next;
  void next.finally(() => {
    if (inflight === next) inflight = null;
  });
}

function schedulePush(): void {
  if (!sync) return;
  changes += 1;
  setUnsynced(sync.userId);
  setSyncStatus("saving");
  cancelTimer();
  pushTimer = setTimeout(pushNow, PUSH_DELAY_MS);
}

// A page that is closing or going to the background sends what is waiting
// now rather than at the end of the pause.
function flushPending(): void {
  if (pushTimer != null) pushNow();
}

function onVisibility(): void {
  if (document.visibilityState === "hidden") flushPending();
}

function onOnline(): void {
  if (syncStatus === "failed") pushNow();
}

/** Try a failed save again. Does nothing while signed out. */
export function retryPrefsSync(): void {
  pushNow();
}

function writeBlob(next: Partial<Prefs>): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Quota or privacy mode: the control still works for the session
    // through the event below, it just will not survive a reload.
  }
  window.dispatchEvent(new Event(EVENT));
}

export function writePref<K extends keyof Prefs>(
  key: K,
  value: Prefs[K]
): void {
  writeBlob({ ...readAll(), [key]: value });
  // User-initiated: mirror it to the server (debounced).
  schedulePush();
}

/** Put the named prefs back to their defaults, as one change. */
export function resetPrefs(keys: readonly (keyof Prefs)[]): void {
  const next: Partial<Prefs> = { ...readAll() };
  for (const key of keys) delete next[key];
  writeBlob(next);
  schedulePush();
}

/**
 * Adopt the server's settings blob. Only known keys are taken, and this does
 * not push back (it is server truth arriving, not a user change), so it
 * cannot loop with schedulePush.
 */
function seed(settings: Record<string, unknown>): void {
  const known = Object.keys(DEFAULT_PREFS) as (keyof Prefs)[];
  const merged: Partial<Prefs> = { ...readAll() };
  for (const k of known) {
    if (k in settings) {
      (merged as Record<string, unknown>)[k] = settings[k];
    }
  }
  writeBlob(merged);
}

/**
 * Start syncing with the signed-in account. Its settings are adopted, unless
 * this browser holds a change of that account's that never reached it (the
 * page closed inside the pause, or the save failed). Then the local copy is
 * the newer one, so it is kept and sent.
 */
export function connectPrefs(
  userId: string,
  settings: Record<string, unknown>,
  push: Push
): void {
  cancelTimer();
  sync = { userId, push };
  window.addEventListener("pagehide", flushPending);
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("online", onOnline);

  const pending = unsyncedFor();
  if (pending === userId) {
    pushNow();
    return;
  }
  // Another account's leftover is not this one's to send.
  if (pending != null) setUnsynced(null);
  seed(settings);
  setSyncStatus("saved");
}

/** Stop syncing, on sign-out. A change still waiting stays marked. */
export function disconnectPrefs(): void {
  cancelTimer();
  sync = null;
  window.removeEventListener("pagehide", flushPending);
  document.removeEventListener("visibilitychange", onVisibility);
  window.removeEventListener("online", onOnline);
  setSyncStatus("off");
}

function subscribe(listener: () => void): () => void {
  window.addEventListener(EVENT, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(EVENT, listener);
    window.removeEventListener("storage", listener);
  };
}

function subscribeSync(listener: () => void): () => void {
  window.addEventListener(SYNC_EVENT, listener);
  return () => window.removeEventListener(SYNC_EVENT, listener);
}

/** Where the account copy stands, and a way to try a failed save again. */
export function usePrefsSync(): { status: PrefsSyncStatus; retry: () => void } {
  const status = React.useSyncExternalStore(
    subscribeSync,
    () => syncStatus,
    () => "off" as const
  );
  return { status, retry: retryPrefsSync };
}

/** Read-write hook for one preference, live across the app. */
export function usePref<K extends keyof Prefs>(
  key: K
): [Prefs[K], (value: Prefs[K]) => void] {
  const value = React.useSyncExternalStore(
    subscribe,
    () => readPref(key),
    () => DEFAULT_PREFS[key]
  );
  const set = React.useCallback(
    (v: Prefs[K]) => writePref(key, v),
    [key]
  );
  return [value, set];
}
