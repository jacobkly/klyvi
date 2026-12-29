import type { Reason, Scored } from "@/lib/types";

/**
 * What "Your taste" shows, on home and on the profile alike: the genres and
 * keywords that recur across the feed's picks, most common first. A title or
 * a person behind a pick is a reason, not a taste, so both stay out. One
 * mention is noise, so a tag needs two. A tie keeps the order the tags were
 * first seen in, so the same feed always gives the same tags.
 */
export function tasteTags(picks: Scored[], max = 6): Reason[] {
  const seen = new Map<string, { reason: Reason; count: number }>();
  for (const p of picks) {
    for (const r of p.reasons) {
      if (r.kind === "because" || r.kind === "person" || !r.name) continue;
      const key = `${r.kind}:${r.id}`;
      const cur = seen.get(key);
      if (cur) cur.count++;
      else seen.set(key, { reason: r, count: 1 });
    }
  }
  return [...seen.values()]
    .filter((x) => x.count >= 2)
    .sort((a, b) => b.count - a.count)
    .slice(0, max)
    .map((x) => x.reason);
}

/** Ratings at which the API scores the feed from a saved taste profile
 *  (Tier 2, docs/API.md). */
export const TIER_THRESHOLD = 20;

/**
 * What Klyvi says about picks made from few ratings. Home and Find next both
 * read it, so one account never hears two stories. Null once there are enough
 * ratings, or when the count is unknown.
 */
export function earlyPicksNote(
  rated: number | null | undefined
): { title: string; detail: string } | null {
  if (rated == null || rated >= TIER_THRESHOLD) return null;
  const left = TIER_THRESHOLD - rated;
  return {
    title: rated === 0 ? "No ratings yet." : "Early picks.",
    detail: `${left}${rated === 0 ? "" : " more"} ${left === 1 ? "rating" : "ratings"} and Klyvi knows you better.`,
  };
}
