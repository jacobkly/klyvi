/**
 * The people a user has hearted. Browser-side only, like tracking: the JWT
 * comes from the Supabase session. Titles keep their own favorite flag on the
 * tracking entry.
 */

import type { FavoritePerson } from "@/lib/types";

import { browserFetch } from "./http";
import { mapFavoritePeople } from "./map";
import type { WireFavoritePeople } from "./wire";

/** The most people the API keeps for one account. */
export const FAVORITE_PEOPLE_MAX = 500;

/** The newest heart first. */
export async function listFavoritePeople(signal?: AbortSignal): Promise<FavoritePerson[]> {
  const w = await browserFetch<WireFavoritePeople>("/v1/favorites/people", { signal });
  return mapFavoritePeople(w ?? { people: [] });
}

/** Safe to repeat, either way. */
export async function setFavoritePerson(id: number, favorite: boolean): Promise<void> {
  await browserFetch<void>(`/v1/favorites/people/${id}`, {
    method: favorite ? "PUT" : "DELETE",
  });
}
