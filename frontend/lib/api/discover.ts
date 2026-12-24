/** GET /v1/discover/{movie,tv}: the catalog by genre, years and sort. Public,
 *  so plain apiFetch, from a server component or the browser alike. */

import type { ExploreSort } from "@/lib/local-prefs";

import type { ListPage } from "./catalog";
import { apiFetch } from "./http";
import { mapSearchResults } from "./map";
import type { WireSearchResponse } from "./wire";

export type DiscoverQuery = {
  /** The kind's TMDB genre ids, all of which a title needs. */
  genres: number[];
  /** The first and last release year. Null is an open end. */
  yearFrom: number | null;
  yearTo: number | null;
  sort: ExploreSort;
  /** False leaves anime out, which can make a page short, so a paged list
   *  goes by `totalPages`, not by a short page. */
  anime: boolean;
};

/** One page of the catalog for a query. Defaults are left out of the URL,
 *  so a plain query shares the API's cache with every other. */
export async function discoverPage(
  kind: "movie" | "tv",
  q: DiscoverQuery,
  page: number,
  signal?: AbortSignal
): Promise<ListPage> {
  const p = new URLSearchParams();
  if (q.genres.length > 0) p.set("genres", q.genres.join(","));
  if (q.yearFrom != null) p.set("year_from", String(q.yearFrom));
  if (q.yearTo != null) p.set("year_to", String(q.yearTo));
  if (q.sort !== "popular") p.set("sort", q.sort);
  if (page > 1) p.set("page", String(page));
  if (!q.anime) p.set("anime", "false");
  const qs = p.toString();
  const w = await apiFetch<WireSearchResponse>(
    `/v1/discover/${kind}${qs ? `?${qs}` : ""}`,
    { signal }
  );
  const mapped = mapSearchResults(w, kind);
  return {
    items: kind === "movie" ? mapped.movies : mapped.tv,
    page: w.page || page,
    totalPages: w.total_pages || page,
  };
}
