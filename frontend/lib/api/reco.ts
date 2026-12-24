/** GET /v1/reco/feed: the personalized feed, up to 30 Scored items. */

import type { FeedMedia, FeedMood, FeedNarrow, Scored } from "@/lib/types";

import { browserFetch } from "./http";
import { mapScored } from "./map";
import type { WireScored } from "./wire";

/** `media` narrows the feed to films or series. `mood` ranks it for one mood,
 *  topped up with popular titles of that mood when the user's taste runs
 *  short, so a set always fills. `narrow` takes it further, to genres,
 *  subgenres and years, filled the same way. The defaults, `all`, `any` and
 *  no narrow, send nothing, so they share the API's cache entry with a plain
 *  request. */
export async function getFeed({
  media = "all",
  mood = "any",
  narrow,
  signal,
}: {
  media?: FeedMedia;
  mood?: FeedMood;
  narrow?: FeedNarrow;
  signal?: AbortSignal;
} = {}): Promise<Scored[]> {
  const q = new URLSearchParams();
  if (media !== "all") q.set("media", media);
  if (mood !== "any") q.set("mood", mood);
  if (narrow?.genres?.length) q.set("genres", narrow.genres.join(","));
  if (narrow?.subgenres?.length) q.set("subgenres", narrow.subgenres.join(","));
  if (narrow?.from != null) q.set("from", String(narrow.from));
  if (narrow?.to != null) q.set("to", String(narrow.to));
  const query = q.toString();
  const path = query ? `/v1/reco/feed?${query}` : "/v1/reco/feed";
  const rows = await browserFetch<WireScored[] | null>(path, { signal });
  return (rows ?? []).map(mapScored);
}
