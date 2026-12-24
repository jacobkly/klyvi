import type { Reason, Scored } from "@/lib/types";

/**
 * What "Your taste" shows, on home and on the profile alike: the genres and
 * keywords that recur across the feed's picks, most common first. A title a
 * pick was chosen because of is a reason, not a taste, so it stays out. One
 * mention is noise, so a tag needs two. A tie keeps the order the tags were
 * first seen in, so the same feed always gives the same tags.
 */
export function tasteTags(picks: Scored[], max = 6): Reason[] {
  const seen = new Map<string, { reason: Reason; count: number }>();
  for (const p of picks) {
    for (const r of p.reasons) {
      if (r.kind === "because" || !r.name) continue;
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
