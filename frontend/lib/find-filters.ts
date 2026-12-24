/**
 * Find next's Advanced choices: genres, the subgenres under them, and an
 * era, read one way everywhere. The feed (GET /v1/reco/feed) takes film
 * genre ids and subgenre slugs, and series are read into the same genres, so
 * one list serves films and TV.
 */

import { DECADES, GENRES } from "@/lib/explore-filters";
import { DEFAULT_PREFS, type FindAdvanced } from "@/lib/local-prefs";
import type { FeedMedia, FeedMood, FeedNarrow } from "@/lib/types";

/** The feed takes at most this many genres. Each one must match, so a
 *  fourth almost never leaves a title. */
export const MAX_FIND_GENRES = 3;

type Subgenre = { value: string; label: string };

/** Each genre's subgenres, the slugs the feed takes. The API holds which
 *  TMDB keywords mark each one, the client only the labels. */
const SUBGENRES: Record<string, Subgenre[]> = {
  action: [
    { value: "martial-arts", label: "Martial arts" },
    { value: "superhero", label: "Superhero" },
    { value: "disaster", label: "Disaster" },
  ],
  adventure: [
    { value: "road-trip", label: "Road trip" },
    { value: "survival", label: "Survival" },
    { value: "treasure-hunt", label: "Treasure hunt" },
  ],
  animation: [
    { value: "stop-motion", label: "Stop motion" },
    { value: "anime", label: "Anime" },
  ],
  comedy: [
    { value: "satire", label: "Satire" },
    { value: "dark-comedy", label: "Dark comedy" },
    { value: "romantic-comedy", label: "Romantic comedy" },
    { value: "parody", label: "Parody" },
    { value: "mockumentary", label: "Mockumentary" },
    { value: "teen-comedy", label: "Teen comedy" },
  ],
  crime: [
    { value: "heist", label: "Heist" },
    { value: "neo-noir", label: "Neo-noir" },
    { value: "gangster", label: "Gangster" },
    { value: "courtroom", label: "Courtroom" },
    { value: "serial-killer", label: "Serial killer" },
  ],
  documentary: [
    { value: "true-crime", label: "True crime" },
    { value: "nature", label: "Nature" },
    { value: "music-documentary", label: "Music and concerts" },
  ],
  drama: [
    { value: "coming-of-age", label: "Coming of age" },
    { value: "biography", label: "Biography" },
    { value: "sports", label: "Sports" },
  ],
  fantasy: [
    { value: "fairy-tale", label: "Fairy tale" },
    { value: "sword-and-sorcery", label: "Sword and sorcery" },
  ],
  history: [{ value: "period-piece", label: "Period piece" }],
  horror: [
    { value: "slasher", label: "Slasher" },
    { value: "haunted-house", label: "Haunted house" },
    { value: "zombie", label: "Zombie" },
    { value: "vampire", label: "Vampire" },
    { value: "werewolf", label: "Werewolf" },
    { value: "found-footage", label: "Found footage" },
    { value: "folk-horror", label: "Folk horror" },
  ],
  music: [{ value: "musical", label: "Musical" }],
  mystery: [
    { value: "whodunit", label: "Whodunit" },
    { value: "detective", label: "Detective" },
  ],
  scifi: [
    { value: "time-travel", label: "Time travel" },
    { value: "space", label: "Space" },
    { value: "cyberpunk", label: "Cyberpunk" },
    { value: "dystopia", label: "Dystopia" },
    { value: "alien-invasion", label: "Alien invasion" },
  ],
  thriller: [
    { value: "psychological-thriller", label: "Psychological" },
    { value: "revenge", label: "Revenge" },
    { value: "conspiracy", label: "Conspiracy" },
    { value: "spy", label: "Spy" },
    { value: "erotic-thriller", label: "Erotic thriller" },
  ],
  western: [{ value: "spaghetti-western", label: "Spaghetti western" }],
};

export type FindGenre = {
  /** The TMDB film genre id the feed takes. */
  id: number;
  label: string;
  /** Whether series are filed under it. History, Horror, Music, Romance
   *  and Thriller are film genres only. */
  tv: boolean;
  subgenres: Subgenre[];
};

/** Explore's genres in Explore's order and words, less the two the feed
 *  cannot narrow to: Kids is a series genre only, and a TV movie is a format
 *  rather than a kind of story. */
export const FIND_GENRES: FindGenre[] = GENRES.filter(
  (g) => g.movie.length > 0 && g.value !== "tvmovie"
).map((g) => ({
  id: g.movie[0],
  label: g.label,
  tv: g.tv.length > 0,
  subgenres: SUBGENRES[g.value] ?? [],
}));

const BY_ID = new Map(FIND_GENRES.map((g) => [g.id, g]));

export function findGenre(id: number): FindGenre | undefined {
  return BY_ID.get(id);
}

/** The moods Advanced offers. Twentieth century is left out, since the era
 *  says the same and more. */
export const ADVANCED_MOODS: FeedMood[] = ["any", "short", "slow", "light", "heavy"];

/** Explore's decades, less its custom span. */
export const FIND_ERAS = DECADES.filter((d) => d.value !== "custom");

/** The years an era spans, each end only when it is closed. */
export function eraSpan(era: string): { from?: number; to?: number } {
  if (era === "before1970") return { to: 1969 };
  if (!FIND_ERAS.some((e) => e.value === era) || era === "all") return {};
  const from = Number(era);
  return { from, to: from + 9 };
}

/** The choices with these genres, and only the subgenres that sit under
 *  one of them. */
export function withGenres(adv: FindAdvanced, genres: number[]): FindAdvanced {
  const under = new Set(
    genres.flatMap((id) => findGenre(id)?.subgenres.map((s) => s.value) ?? [])
  );
  return { ...adv, genres, subgenres: adv.subgenres.filter((s) => under.has(s)) };
}

const DEFAULTS = DEFAULT_PREFS.findAdvanced;

/** A stored value from an older build or another browser, made whole. */
export function normalizeFindAdvanced(raw: unknown): FindAdvanced {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<Record<keyof FindAdvanced, unknown>>;
  const mood = ADVANCED_MOODS.find((m) => m === r.mood) ?? DEFAULTS.mood;
  const era = FIND_ERAS.find((e) => e.value === r.era)?.value ?? DEFAULTS.era;
  const genres: number[] = [];
  for (const id of Array.isArray(r.genres) ? r.genres : []) {
    if (typeof id === "number" && BY_ID.has(id) && !genres.includes(id)) genres.push(id);
  }
  const subgenres: string[] = [];
  for (const s of Array.isArray(r.subgenres) ? r.subgenres : []) {
    if (typeof s === "string" && !subgenres.includes(s)) subgenres.push(s);
  }
  return withGenres({ mood, era, genres: [], subgenres }, genres.slice(0, MAX_FIND_GENRES));
}

/** The choices that can hold for this media. TV drops the films-only mood
 *  and genres, with their subgenres. The same object when nothing has to
 *  go, so a caller can skip the write. */
export function forMedia(adv: FindAdvanced, media: FeedMedia): FindAdvanced {
  if (media !== "tv") return adv;
  const genres = adv.genres.filter((id) => findGenre(id)?.tv !== false);
  const mood = adv.mood === "short" ? "any" : adv.mood;
  if (genres.length === adv.genres.length && mood === adv.mood) return adv;
  return withGenres({ ...adv, mood }, genres);
}

/** The feed's narrow for the choices. The mood goes as its own parameter. */
export function narrowOf(adv: FindAdvanced): FeedNarrow {
  const out: FeedNarrow = {};
  if (adv.genres.length > 0) out.genres = adv.genres;
  if (adv.subgenres.length > 0) out.subgenres = adv.subgenres;
  return { ...out, ...eraSpan(adv.era) };
}
