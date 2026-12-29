import type { Scored } from "@/lib/types";

/**
 * The picks Find next last showed, so coming back from a title's page lands
 * on the same pick. Kept in memory for this tab only.
 */
export type LastPicks = {
  userId: string | null;
  mood: string;
  count: 3 | 5 | 7;
  picks: Scored[];
  index: number;
  reserve: Scored[];
  size: number;
};

let last: LastPicks | null = null;

export function rememberPicks(p: LastPicks) {
  last = p;
}

/** The picks to show again, when this history entry is the step that had them. */
export function returningPicks(userId: string | null): LastPicks | null {
  if (!last || last.userId !== userId) return null;
  return window.history.state?.findStage === "picks" ? last : null;
}
