import type { Credit, MediaSummary } from "./types";

/**
 * Mock detail payloads matching the API's Movie / TV shapes (klyvi/docs/API.md)
 * until the client lands. One movie and one TV series with seasons, plus
 * deliberate gaps (no overview on one season, missing provider data) so the
 * missing-data copy paths render.
 */

export type CastMember = {
  id: number;
  name: string;
  /** Null when TMDB names no part. */
  character: string | null;
  profilePath: string | null;
};
/** One person behind the camera, with every job they had on the title. */
export type CrewMember = {
  id: number;
  name: string;
  jobs: string[];
  profilePath: string | null;
};
export type Keyword = { id: number; name: string };

export type MovieDetail = {
  tmdbId: number;
  title: string;
  year: number | null;
  posterPath: string | null;
  backdropPath: string | null;
  tagline: string | null;
  overview: string | null;
  runtime: number | null;
  releaseDate: string | null;
  status: string;
  language: string;
  studio: string | null;
  voteAverage: number | null;
  genres: string[];
  keywords: Keyword[];
  cast: CastMember[];
  director: string | null;
  crew: CrewMember[];
  /** TMDB's original_title. The facts show it only when it differs. */
  originalTitle: string | null;
  directors: Credit[];
  writers: Credit[];
  studios: string[];
  countries: string[];
  spokenLanguages: string[];
  /** In US dollars. Null when TMDB has none (it stores 0). */
  budget: number | null;
  revenue: number | null;
  imdbId: string | null;
  homepage: string | null;
  /** The TMDB collection it belongs to ("The Dark Knight Collection"). */
  collectionName: string | null;
  /** The US age rating: PG-13, TV-MA. */
  certification: string | null;
  /** TMDB's official YouTube trailer id, already checked. */
  trailerKey: string | null;
};

/** An episode named by number, for "S3 E4 on 12 Dec 2026". */
export type EpisodeRef = {
  season: number;
  episode: number;
  airDate: string | null;
};

export type SeasonInfo = {
  seasonNumber: number;
  year: number | null;
  posterPath: string | null;
  episodeCount: number;
};

export type TvDetail = Omit<
  MovieDetail,
  | "runtime"
  | "director"
  | "directors"
  | "writers"
  | "budget"
  | "revenue"
  | "collectionName"
> & {
  seasons: SeasonInfo[];
  networks: string[];
  /** TMDB's type: Scripted, Miniseries, Documentary and so on. */
  showType: string | null;
  inProduction: boolean;
  nextEpisode: EpisodeRef | null;
  lastEpisode: EpisodeRef | null;
  episodeRuntime: number | null;
  firstAirDate: string | null;
  lastAirDate: string | null;
  creators: Credit[];
};

export const MOCK_MOVIE: MovieDetail = {
  tmdbId: 496243,
  title: "Parasite",
  year: 2019,
  posterPath: "/7IiTTgloJzvGI1TAYymCfbfl3vT.jpg",
  backdropPath: "/hiKmpZMGZsrkA3cdce8a7Dpos1j.jpg",
  tagline: "Act like you own the place.",
  overview:
    "All unemployed, Ki-taek's family takes peculiar interest in the wealthy and glamorous Parks for their livelihood until they get entangled in an unexpected incident.",
  runtime: 132,
  releaseDate: "2019-05-30",
  status: "Released",
  language: "Korean",
  studio: "Barunson E&A",
  voteAverage: 8.5,
  genres: ["Comedy", "Thriller", "Drama"],
  keywords: [
    { id: 10453, name: "con artist" },
    { id: 12565, name: "psychological thriller" },
    { id: 13126, name: "dark comedy" },
    { id: 14602, name: "class differences" },
    { id: 17997, name: "basement" },
    { id: 33421, name: "social satire" },
  ],
  cast: [
    { id: 1, name: "Song Kang-ho", character: null, profilePath: null },
    { id: 2, name: "Lee Sun-kyun", character: null, profilePath: null },
    { id: 3, name: "Cho Yeo-jeong", character: null, profilePath: null },
    { id: 4, name: "Choi Woo-shik", character: null, profilePath: null },
    { id: 5, name: "Park So-dam", character: null, profilePath: null },
    { id: 6, name: "Jang Hye-jin", character: null, profilePath: null },
    { id: 7, name: "Lee Jung-eun", character: null, profilePath: null },
    { id: 8, name: "Park Myung-hoon", character: null, profilePath: null },
  ],
  director: "Bong Joon Ho",
  originalTitle: "기생충",
  directors: [{ id: 21684, name: "Bong Joon Ho" }],
  writers: [
    { id: 21684, name: "Bong Joon Ho" },
    { id: 1786343, name: "Han Jin-won" },
  ],
  studios: ["Barunson E&A"],
  countries: ["South Korea"],
  spokenLanguages: ["Korean", "English"],
  budget: 11400000,
  revenue: 262133000,
  imdbId: "tt6751668",
  homepage: null,
  collectionName: null,
  certification: "R",
  trailerKey: null,
  crew: [
    { id: 11, name: "Bong Joon Ho", jobs: ["Director", "Screenplay"], profilePath: null },
    { id: 12, name: "Han Jin-won", jobs: ["Screenplay"], profilePath: null },
    { id: 13, name: "Hong Kyung-pyo", jobs: ["Director of Photography"], profilePath: null },
    { id: 14, name: "Jung Jae-il", jobs: ["Original Music Composer"], profilePath: null },
  ],
};

export const MOCK_TV: TvDetail = {
  tmdbId: 95396,
  title: "Severance",
  year: 2022,
  posterPath: "/lFf6LLrQjYldcZItzOkGmMMigP7.jpg",
  backdropPath: "/is9bmV6uYXu7LjZGJczxrjJDlv8.jpg",
  tagline: null,
  overview:
    "Mark leads a team of office workers whose memories have been surgically divided between their work and personal lives. When a mysterious colleague appears outside of work, it begins a journey to discover the truth about their jobs.",
  releaseDate: "2022-02-17",
  status: "Returning Series",
  language: "English",
  studio: "Red Hour",
  voteAverage: 8.3,
  genres: ["Drama", "Mystery", "Sci-Fi"],
  keywords: [
    { id: 1, name: "workplace" },
    { id: 2, name: "memory" },
    { id: 3, name: "corporate dystopia" },
    { id: 4, name: "double life" },
  ],
  cast: [
    { id: 1, name: "Adam Scott", character: null, profilePath: null },
    { id: 2, name: "Britt Lower", character: null, profilePath: null },
    { id: 3, name: "Zach Cherry", character: null, profilePath: null },
    { id: 4, name: "John Turturro", character: null, profilePath: null },
    { id: 5, name: "Patricia Arquette", character: null, profilePath: null },
    { id: 6, name: "Tramell Tillman", character: null, profilePath: null },
  ],
  creators: [{ id: 2115600, name: "Dan Erickson" }],
  originalTitle: "Severance",
  studios: ["Red Hour"],
  countries: ["United States of America"],
  spokenLanguages: ["English"],
  homepage: null,
  imdbId: "tt11280740",
  certification: "TV-MA",
  trailerKey: null,
  networks: ["Apple TV+"],
  showType: "Scripted",
  inProduction: true,
  nextEpisode: null,
  lastEpisode: null,
  crew: [
    { id: 11, name: "Dan Erickson", jobs: ["Creator"], profilePath: null },
    { id: 12, name: "Ben Stiller", jobs: ["Director"], profilePath: null },
    { id: 13, name: "Theodore Shapiro", jobs: ["Original Music Composer"], profilePath: null },
  ],
  episodeRuntime: 50,
  firstAirDate: "2022-02-17",
  lastAirDate: "2025-03-20",
  seasons: [
    { seasonNumber: 1, year: 2022, posterPath: "/lFf6LLrQjYldcZItzOkGmMMigP7.jpg", episodeCount: 9 },
    { seasonNumber: 2, year: 2025, posterPath: "/lFf6LLrQjYldcZItzOkGmMMigP7.jpg", episodeCount: 10 },
  ],
};

export function summaryOf(d: MovieDetail): MediaSummary {
  return {
    mediaId: -1,
    mediaType: "movie",
    tmdbId: d.tmdbId,
    title: d.title,
    posterPath: d.posterPath,
    year: d.year,
  };
}

/** "2h 12m" / "48m" per the number rules in 06-copy.md. */
export function formatRuntime(minutes: number | null): string | null {
  if (minutes == null) return null;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

/** "1 season" / "8 seasons", a numeral per the number rules in 06-copy.md. */
export function formatSeasons(count: number | null): string | null {
  if (count == null) return null;
  return count === 1 ? "1 season" : `${count} seasons`;
}

/** "4 November 2023", no ordinal. Takes a bare date or the API's full
 *  timestamp ("2023-11-04T00:00:00Z"); only the date part is read. */
export function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso.slice(0, 10) + "T00:00:00Z");
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}
