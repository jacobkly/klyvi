"use client";

import * as React from "react";

import { useSession } from "@/components/auth/auth-provider";
import { listTracking } from "@/lib/api/tracking";
import type { LibraryEntry, PersonTitle } from "@/lib/types";

/** The API reads at most this many ids in one tracking request. */
const IDS_PER_REQUEST = 100;

export type MineState =
  | { kind: "loading" }
  | { kind: "signed-out" }
  | { kind: "error" }
  | { kind: "ready"; entries: LibraryEntry[] };

const MineContext = React.createContext<MineState>({ kind: "signed-out" });

/** The reader's own entries for this person's titles. */
export function useMine(): MineState {
  return React.useContext(MineContext);
}

/** Asks once for both the panel beside the bio and the grid under it. */
export function MineProvider({
  titles,
  children,
}: {
  titles: PersonTitle[];
  children: React.ReactNode;
}) {
  const { user, loading } = useSession();
  const userId = user?.id ?? null;
  /** Tagged with who asked, so signing out never leaves their marks behind. */
  const [answer, setAnswer] = React.useState<{
    userId: string;
    entries: LibraryEntry[] | null;
  } | null>(null);

  React.useEffect(() => {
    if (!userId || titles.length === 0) return;
    let live = true;
    const ids = [...new Set(titles.map((t) => t.tmdbId))];
    const requests = [];
    for (let i = 0; i < ids.length; i += IDS_PER_REQUEST) {
      requests.push(listTracking({ tmdbIds: ids.slice(i, i + IDS_PER_REQUEST) }));
    }
    Promise.all(requests).then(
      (pages) => {
        if (live) setAnswer({ userId, entries: pages.flat() });
      },
      () => {
        if (live) setAnswer({ userId, entries: null });
      }
    );
    return () => {
      live = false;
    };
  }, [userId, titles]);

  const state = React.useMemo<MineState>(() => {
    if (!userId) return { kind: loading ? "loading" : "signed-out" };
    if (answer?.userId !== userId) return { kind: "loading" };
    return answer.entries
      ? { kind: "ready", entries: answer.entries }
      : { kind: "error" };
  }, [userId, loading, answer]);

  return <MineContext.Provider value={state}>{children}</MineContext.Provider>;
}
