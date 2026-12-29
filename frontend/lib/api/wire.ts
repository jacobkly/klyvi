/**
 * Raw wire shapes from the Klyvi Go API, verified against the Go structs
 * in the klyvi repo's internal packages, not assumed.
 *
 * Everything is snake_case. The Go structs all carry json tags, including
 * the reco feed's Scored/Candidate, which were snake_cased in the contract
 * cleanup (they used to serialize Go-default PascalCase). A reason's name
 * is omitted when the catalog cannot resolve its id.
 *
 * JSONB columns (genres, keywords, credits, seasons) arrive as TMDB's own
 * nested payloads, stored verbatim server-side.
 */

// ---------- shared TMDB JSONB fragments ----------

export type WireGenre = { id: number; name: string };
export type WireKeyword = { id: number; name: string };

export type WireCredits = {
  cast?: {
    id: number;
    name: string;
    character?: string | null;
    profile_path?: string | null;
    order?: number;
  }[];
  crew?: {
    id: number;
    name: string;
    job?: string;
    profile_path?: string | null;
  }[];
};

/**
 * Keywords: the live API stores the EXTRACTED array (verified against a
 * running instance), but TMDB's own wrappers ({keywords: []} for movies,
 * {results: []} for TV) are kept accepted in case older cache rows carry
 * them.
 */
export type WireKeywords =
  | WireKeyword[]
  | { keywords?: WireKeyword[]; results?: WireKeyword[] };

export type WireCountry = { iso_3166_1: string; name: string };
export type WireSpokenLanguage = {
  iso_639_1: string;
  english_name?: string;
  name?: string;
};
/** TMDB's next_episode_to_air and last_episode_to_air, stored verbatim. */
export type WireEpisodeRef = {
  id?: number;
  name?: string | null;
  air_date: string | null;
  season_number: number;
  episode_number: number;
};

// ---------- catalog ----------

export type WireMovie = {
  movie_id: number;
  backdrop_path: string | null;
  genres: WireGenre[] | null;
  original_language: string | null;
  overview: string | null;
  poster_path: string | null;
  production_companies: { id: number; name: string }[] | null;
  release_date: string | null;
  runtime: number;
  // The rest of the cached detail row. Optional so older fixtures and any
  // row cached before a column existed still map.
  original_title?: string | null;
  production_countries?: WireCountry[] | null;
  spoken_languages?: WireSpokenLanguage[] | null;
  budget?: number;
  revenue?: number;
  imdb_id?: string | null;
  homepage?: string | null;
  /** The US age rating ("PG-13"). */
  certification?: string | null;
  /** TMDB's official YouTube trailer, as a video id. */
  trailer_key?: string | null;
  /** TMDB's collection object, kept raw by the API. */
  belongs_to_collection?: { id: number; name: string } | null;
  status: string | null;
  tagline: string | null;
  title: string | null;
  vote_average: number;
  vote_count: number;
  keywords: WireKeywords | null;
  credits: WireCredits | null;
};

export type WireTvSeries = {
  tv_id: number;
  backdrop_path: string | null;
  created_by:
    | { id: number; name: string; profile_path?: string | null }[]
    | null;
  original_name?: string | null;
  networks?: { id: number; name: string }[] | null;
  production_companies?: { id: number; name: string }[] | null;
  production_countries?: WireCountry[] | null;
  spoken_languages?: WireSpokenLanguage[] | null;
  type?: string | null;
  in_production?: boolean;
  homepage?: string | null;
  /** The US TV rating ("TV-MA"). */
  certification?: string | null;
  trailer_key?: string | null;
  imdb_id?: string | null;
  next_episode_to_air?: WireEpisodeRef | null;
  last_episode_to_air?: WireEpisodeRef | null;
  first_air_date: string | null;
  last_air_date: string | null;
  genres: WireGenre[] | null;
  number_of_episodes: number;
  number_of_seasons: number;
  name: string | null;
  original_language: string | null;
  overview: string | null;
  poster_path: string | null;
  seasons:
    | {
        season_number: number;
        air_date: string | null;
        poster_path: string | null;
        episode_count: number;
        name: string | null;
        overview: string | null;
      }[]
    | null;
  status: string | null;
  tagline: string | null;
  vote_average: number;
  vote_count: number;
  keywords: WireKeywords | null;
  credits: WireCredits | null;
};

export type WireTvSeason = {
  tv_id: number;
  season_number: number;
  air_date: string | null;
  name: string | null;
  overview: string | null;
  poster_path: string | null;
  vote_average: number;
  episodes: WireEpisode[] | null;
};

/** TMDB's episode as the API passes it through (crew and guests removed).
 *  Every field is optional: it is TMDB's shape, not one the API checks. */
export type WireEpisode = {
  episode_number?: number;
  name?: string | null;
  air_date?: string | null;
  runtime?: number | null;
  still_path?: string | null;
  overview?: string | null;
};

export type WireCollectionMovie = {
  collection_id: number;
  movie_id: number;
  name: string;
  poster_path: string | null;
  vote_average: number | null;
  position: number | null;
  /** Null when unknown, or for rows cached before the API kept it. */
  release_date?: string | null;
};

/** GET /v1/{movies,tv}/{id}/family: films and series in one franchise. */
export type WireFamilyTitle = {
  media_type: "movie" | "tv";
  tmdb_id: number;
  title: string;
  poster_path: string | null;
  release_date: string | null;
};

/** One entry of a providers list. */
export type WireWatchProvider = {
  provider_id: number;
  provider_name: string;
  logo_path: string | null;
};

/** GET /v1/{movies,tv}/{id}/providers?region=: one country's offers. */
export type WireWatchProviders = {
  region: string;
  regions: string[];
  link: string | null;
  stream: WireWatchProvider[];
  free: WireWatchProvider[];
  ads: WireWatchProvider[];
  rent: WireWatchProvider[];
  buy: WireWatchProvider[];
};

// ---------- tracking ----------

export type WireTrackingEntry = {
  id: number;
  user_id: string;
  media_id: number;
  media_type: "movie" | "season";
  status: string | null;
  score: number | null;
  episode_progress: number | null;
  notes: string | null;
  favorite: boolean;
  updated_at: string;
  // Display fields joined from the catalog; null when not yet cached.
  tmdb_id: number | null;
  title: string | null;
  poster_path: string | null;
  backdrop_path: string | null;
  release_year: number | null;
  /** YYYY-MM-DD: the film's release, or the season's air date. */
  release_date?: string | null;
  season_number: number | null;
  season_name: string | null;
  /** Episodes in the cached season. Null on movies and uncached seasons. */
  episode_count: number | null;
};

/** POST /v1/tracking/reset-scores and DELETE /v1/tracking. */
export type WireAffected = { affected: number };

/** GET /v1/tracking/watched: TMDB ids, always arrays. */
export type WireWatched = { movies: number[] | null; tv: number[] | null };

// ---------- interactions ----------

export type WireInteraction = {
  id: number;
  media_id: number;
  /** "tv" is a series-level feed signal on the whole show. */
  media_type: "movie" | "season" | "tv";
  kind: string;
  rating: number | null;
  source: string | null;
  created_at: string;
};

// ---------- reco feed (flat snake_case; Candidate is embedded in Scored) ----------

export type WireScored = {
  media_id: number;
  /** "movie" or "tv". The feed recommends whole series, never seasons. */
  media_type: string;
  tmdb_id: number;
  title: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_year: number;
  vote_average: number;
  /** "" when TMDB has no synopsis. */
  overview: string;
  /** Minutes, 0 when unknown and always 0 for a series. */
  runtime: number;
  /** Seasons in a series, 0 for a film. Optional to tolerate an older API. */
  season_count?: number;
  /** Names in TMDB order. The server sends [], null is tolerated. */
  genres: string[] | null;
  /** Debug/explainability passthrough; the frontend ignores it. */
  features?: unknown;
  score: number;
  /** name absent when the catalog can't resolve the id; Tier 0 sends []. */
  reasons: { kind: string; id: number; name?: string }[] | null;
};

// ---------- users ----------

export type WireUser = {
  id: string;
  username: string;
  /** Null until the user renames away from the auto-generated name, which
   *  is what makes their first change free. */
  username_changed_at: string | null;
  bio: string | null;
  avatar_url: string | null;
  banner_url: string | null;
  /** "YYYY-MM-DD" or null. */
  birthday: string | null;
  /** Opaque client-owned blob; `{}` for a fresh user. */
  settings: Record<string, unknown> | null;
  notify_premieres: boolean;
  notify_releases: boolean;
  is_active: boolean;
  created_at: string;
};

// ---------- notifications ----------

export type WireNotification = {
  id: number;
  kind: "season_premiere" | "film_release" | "policy";
  /** "tv" for a premiere, "movie" for a film, null for a policy notice. */
  media_type: "tv" | "movie" | null;
  /** Null for a policy notice. */
  tmdb_id: number | null;
  season_number: number | null;
  /** The title's name, or a policy notice's whole text. */
  title: string;
  /** Null when the title has since left the catalog cache. */
  poster_path: string | null;
  /** Plain "YYYY-MM-DD", no time zone. */
  event_date: string;
  /** The site path a policy notice opens, such as "/terms". Null otherwise. */
  link: string | null;
  created_at: string;
  read_at: string | null;
};

export type WireNotificationPage = {
  notifications: WireNotification[] | null;
  /** Covers every notice the user has, not just this page. */
  unread_count: number;
  has_more: boolean;
};

// ---------- rankings / stats / imports ----------

export type WireRanking = {
  rank: number;
  tmdb_id: number;
  media_id: number | null;
  title: string;
  year: number | null;
  poster_path: string | null;
  genres: string[] | null;
  score: number | null;
};

/** One item of GET /v1/{movies,tv}/{id}/similar. */
export type WireSimilar = {
  tmdb_id: number;
  /** null for a title from TMDB's list that the catalog has not cached. */
  media_id: number | null;
  media_type: string;
  title: string;
  /** 0 when unknown. */
  year: number;
  /** "" when TMDB has no poster. */
  poster_path: string | null;
  /** Similarity 0..1, 0 for a title from TMDB's list. The UI ignores it. */
  score: number;
  /** The server sends [], null is tolerated. */
  reasons: { kind: string; id: number; name?: string }[] | null;
};

export type WireStats = {
  kpis: {
    total_films: number;
    total_seasons: number;
    episodes_watched: number;
    days_watched: number;
    days_planned: number;
    mean_score: number;
    score_stddev: number;
  };
  score_distribution: { band: string; titles: number; hours: number }[] | null;
  release_years: { year: number; titles: number; hours: number }[] | null;
  watch_years: { year: number; titles: number; hours: number }[] | null;
  genres:
    | {
        name: string;
        count: number;
        /** Null when none of the genre's titles is scored. */
        mean_score: number | null;
        hours: number;
      }[]
    | null;
  formats: { label: string; pct: number }[] | null;
  countries: { label: string; pct: number }[] | null;
  activity: { date: string; count: number }[] | null;
};

export type WireImportJob = {
  id: string;
  source: string;
  status: string;
  total: number;
  matched: number;
  unmatched: number;
  /** Rows that could not be matched (title + year), always an array server-
   *  side (never null), capped at 200. Added in the imports contract update. */
  unmatched_titles: { title: string; year: number }[] | null;
  error: string | null;
  created_at: string;
  updated_at: string;
};

export type WireBatchResult = { accepted: number; rejected: number };

/** GET /v1/users/username-available. Reason is null when available. */
export type WireUsernameAvailability = {
  username: string;
  available: boolean;
  reason: "invalid" | "reserved" | "taken" | null;
};

// ---------- onboarding ----------

export type WirePoolEntry = {
  tmdb_id: number;
  title: string;
  poster_path: string;
  release_year: number;
  dimension: string;
};

// ---------- people ----------

export type WirePersonTitle = {
  media_type: "movie" | "tv";
  tmdb_id: number;
  title: string;
  year: number | null;
  release_date: string | null;
  poster_path: string | null;
  popularity: number;
  vote_average: number | null;
  vote_count: number;
  /** Characters, then crew jobs. An unnamed part has a null name. */
  roles:
    | { kind: "acting" | "directing" | "writing" | "crew"; name: string | null }[]
    | null;
};

/** GET /v1/people/{id}. */
export type WirePerson = {
  id: number;
  name: string;
  known_for_department: string | null;
  biography: string | null;
  profile_path: string | null;
  /** The backdrop of their most popular title that has one. */
  backdrop_path: string | null;
  birthday: string | null;
  deathday: string | null;
  place_of_birth: string | null;
  also_known_as: string[] | null;
  imdb_id: string | null;
  /** All their catalog titles. `titles` stops at the 200 most popular. */
  title_count: number;
  titles: WirePersonTitle[] | null;
};

/** GET /v1/favorites/people, the newest heart first. */
export type WireFavoritePeople = {
  people:
    | {
        id: number;
        name: string;
        profile_path: string | null;
        known_for_department: string | null;
        favorited_at: string;
      }[]
    | null;
};

// ---------- TMDB search passthrough ----------

export type WireSearchResult = {
  id: number;
  media_type?: "movie" | "tv" | "person";
  // movie
  title?: string;
  release_date?: string;
  // tv
  name?: string;
  first_air_date?: string;
  // shared
  poster_path?: string | null;
  genre_ids?: number[];
  vote_average?: number;
  vote_count?: number;
  // person
  profile_path?: string | null;
  known_for_department?: string;
  known_for?: { title?: string; name?: string }[];
};

export type WireSearchResponse = {
  page: number;
  results: WireSearchResult[];
  total_pages: number;
  total_results: number;
};

/** POST /v1/errors body. Only message is required; the API scrubs and trims. */
export type WireErrorReport = {
  kind?: string;
  message: string;
  stack?: string;
  page?: string;
  digest?: string;
};

/** One stored error group, from GET /v1/admin/errors (admins only). */
export type WireErrorGroup = {
  id: number;
  /** "api" for a 5xx or a panic, "web" for a client report. */
  source: "api" | "web";
  kind: string;
  message: string;
  stack: string | null;
  /** The route pattern, or the page path with ids as ":id". */
  route: string | null;
  method: string | null;
  status: number | null;
  /** Who hit it last, if signed in. */
  user_id: string | null;
  count: number;
  first_seen: string;
  last_seen: string;
  resolved_at: string | null;
};

export type WireErrorGroupPage = {
  errors: WireErrorGroup[] | null;
  /** Covers every group, whatever the filter. */
  counts: { open: number; resolved: number };
  has_more: boolean;
};
