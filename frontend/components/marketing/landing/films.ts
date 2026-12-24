import type { Scored } from "@/lib/types";

/**
 * The films the landing directions show, held in the build so the page is
 * whole when the API is slow or away. Titles, years, runtimes, scores,
 * artwork and keywords are TMDB's, read through the Klyvi API on 2026-12-24.
 * The stories are Klyvi's own words. Each `liked` title is a sample taste,
 * and the page says so beside the picks.
 */

export type LandingMood = "any" | "short" | "slow" | "light" | "heavy" | "old";

function film(
  tmdbId: number,
  title: string,
  year: number,
  runtime: number,
  voteAverage: number,
  posterPath: string,
  backdropPath: string,
  genres: string[],
  overview: string | null = null,
  keywords: [id: number, name: string][] = [],
  liked?: string
): Scored {
  return {
    mediaId: tmdbId,
    mediaType: "movie",
    tmdbId,
    title,
    year,
    runtime,
    voteAverage,
    posterPath,
    backdropPath,
    genres,
    overview,
    seasonCount: null,
    reasons: [
      ...(liked ? [{ kind: "because" as const, id: tmdbId, name: liked }] : []),
      ...keywords.map(([id, name]) => ({ kind: "keyword" as const, id, name })),
    ],
  };
}

export const FILMS: Scored[] = [
  film(27205, "Inception", 2010, 148, 8.4, "/ljsZTbVsrQSqZgWeep2B1QiDKuh.jpg", "/8ZTVqvKDQ8emSGUEMjsS4yHAwrp.jpg", ["Action", "Sci-Fi", "Crime"]),
  film(129, "Spirited Away", 2001, 125, 8.5, "/jUo8cNmU400WtZiJss45HNXlQ2e.jpg", "/mSDsSDwaP3E7dEfUPWy4J0djt4O.jpg", ["Animation", "Family", "Fantasy"]),
  film(38, "Eternal Sunshine of the Spotless Mind", 2004, 108, 8.1, "/5MwkWH9tYHv3mV9OdYTMR5qreIz.jpg", "/95qi5TJMIBI5VzWHia88Pbrye7Z.jpg", ["Sci-Fi", "Drama", "Romance"]),
  film(76341, "Mad Max: Fury Road", 2015, 121, 7.6, "/ulcAi4dKpAjHwYGS08vNyx9H6I9.jpg", "/uT895WNwm0aIJRtGizcQhrejWUo.jpg", ["Action", "Adventure", "Sci-Fi"]),
  film(545611, "Everything Everywhere All at Once", 2022, 140, 7.7, "/u68AjlvlutfEIcpmbYpKcdi09ut.jpg", "/fIwiFha3WPu5nHkBeMQ4GzEk0Hv.jpg", ["Action", "Adventure", "Sci-Fi"]),
  film(508442, "Soul", 2020, 101, 8.1, "/hm58Jw4Lw8OIeECIq5qyPYhAeRJ.jpg", "/rQaHA74pevnGsxcKGaoZVGWe9TC.jpg", ["Animation", "Drama", "Family"]),
  film(290098, "The Handmaiden", 2016, 145, 8.2, "/dLlH4aNHdnmf62umnInL8xPlPzw.jpg", "/eUKJrORgXWAMFoBwTqJgwqSFprs.jpg", ["Thriller", "Drama", "Romance"]),
  film(77, "Memento", 2000, 113, 8.2, "/nzlv62aC0octS5AklAiWpXLX9Z0.jpg", "/7Wev9JMo6R5XAfz2KDvXb7oPMmy.jpg", ["Mystery", "Thriller"]),
  film(11324, "Shutter Island", 2010, 138, 8.2, "/nrmXQ0zcZUL8jFLrakWc90IR8z9.jpg", "/rbZvGN1A1QyZuoKzhCw8QPmf2q0.jpg", ["Thriller", "Mystery", "Crime"]),
  film(493922, "Hereditary", 2018, 128, 7.3, "/4GFPuL14eXi66V96xBWY73Y9PfR.jpg", "/pS9Aub8MPyQbENblGD8mHeaqMuv.jpg", ["Horror", "Mystery", "Thriller"]),
  film(245891, "John Wick", 2014, 101, 7.5, "/wXqWR7dHncNRbxoEGybEy7QTe9h.jpg", "/ff2ti5DkA9UYLzyqhQfI2kZqEuh.jpg", ["Action", "Thriller"]),
  film(324857, "Spider-Man: Into the Spider-Verse", 2018, 117, 8.4, "/iiZZdoQBEYBv6id8su7ImL0oCbD.jpg", "/1ntePsIqeklfmrQJqZPncCydsqY.jpg", ["Animation", "Action", "Adventure"]),
  film(496243, "Parasite", 2019, 133, 8.5, "/7IiTTgloJzvGI1TAYymCfbfl3vT.jpg", "/TU9NIjwzjoKPwQHoHshkFcQUCG.jpg", ["Comedy", "Thriller", "Drama"],
    "One poor family talks its way, job by job, into the house of a rich one. Then somebody rings the doorbell.",
    [[10123, "dark comedy"], [10453, "con artist"], [14514, "class differences"]],
    "Get Out"
  ),
  film(693134, "Dune: Part Two", 2024, 167, 8.1, "/6izwz7rsy95ARzTR3poZ8H6c5pp.jpg", "/24Ov8wnusgnzXwjV1eDm0Lzo5da.jpg", ["Sci-Fi", "Adventure"],
    "Paul Atreides joins the Fremen of the desert to fight the house that destroyed his own, and starts to look like the prophet they were promised.",
    [[4238, "chosen one"], [161176, "space opera"], [18034, "desert"]],
    "Blade Runner 2049"
  ),
  film(329865, "Arrival", 2016, 116, 7.6, "/pEzNVQfdzYDzVK0XqxERIw2x2se.jpg", "/8MUZz7oPXQftFTslZpRP3CVMOoq.jpg", ["Drama", "Sci-Fi", "Mystery"],
    "Twelve ships land around the world and nobody knows why. A linguist is asked to learn how to talk to them before somebody shoots.",
    [[211248, "first contact"], [220414, "linguistics"], [220800, "time-manipulation"]],
    "Interstellar"
  ),
  film(244786, "Whiplash", 2014, 107, 8.4, "/7fn624j5lj3xTme2SgiLCeuedmO.jpg", "/fRGxZuo7jJUWQsVg9PREb98Aclp.jpg", ["Drama", "Music", "Thriller"],
    "A young drummer wins a place in the best band at his school. Its conductor will do anything to make him great, or break him.",
    [[1523, "obsession"], [1416, "jazz"], [164657, "perfectionist"]],
    "Black Swan"
  ),
  film(120467, "The Grand Budapest Hotel", 2014, 100, 8.0, "/eWdyYQreja6JGCzqHWXpWHDrrPo.jpg", "/xHDynIimfsgj0ZOs0j5ma8v1vmM.jpg", ["Comedy", "Drama"],
    "A hotel concierge is left a priceless painting, accused of murder, and helped out of all of it by his lobby boy.",
    [[612, "hotel"], [14604, "theft"], [214548, "1930s"]],
    "Moonrise Kingdom"
  ),
  film(419430, "Get Out", 2017, 104, 7.6, "/tFXcEccSQMf3lfhfXKSU9iRBpa3.jpg", "/bBQHALHRAaaORlPNXv7fNcRXYdx.jpg", ["Mystery", "Thriller", "Horror"],
    "Chris goes to meet his girlfriend's parents for the weekend. Everyone is friendly, and something is badly wrong.",
    [[12565, "psychological thriller"], [8201, "satire"], [3363, "hypnosis"]],
    "Parasite"
  ),
  film(1417, "Pan's Labyrinth", 2006, 118, 7.8, "/khBQ6nN5FLfg9XgPXIZDkABJjqo.jpg", "/6G6nqSW9S7EHA9HrYl0Z8uo2H7f.jpg", ["Fantasy", "Drama", "War"],
    "Spain, 1944. A girl moves in with her cruel stepfather and finds a labyrinth, and a faun who says she is a princess.",
    [[210586, "dark fairy tale"], [156597, "magic realism"]],
    "The Shape of Water"
  ),
  film(153, "Lost in Translation", 2003, 102, 7.4, "/3jCLmYDIIiSMPujbwygNpqdpM8N.jpg", "/6ITVHoipvxAS8luzKtHTbPaHLtT.jpg", ["Drama", "Comedy", "Romance"],
    "An actor past his best and a young woman left alone in a hotel keep each other company through a few sleepless nights in Tokyo.",
    [[9957, "loneliness"], [167982, "unlikely friendship"], [281659, "wistful"]],
    "Her"
  ),
  film(152601, "Her", 2013, 126, 7.8, "/eCOtqtfvn7mxGl6nfmq4b1exJRc.jpg", "/1YnZchmaGc8dchgRPDpR1KGrixA.jpg", ["Romance", "Sci-Fi", "Drama"],
    "A lonely writer buys a new operating system for his computer. She is called Samantha, and they fall in love.",
    [[244256, "near future"], [9957, "loneliness"], [34265, "heartbreak"]],
    "Lost in Translation"
  ),
  film(376867, "Moonlight", 2016, 112, 7.4, "/qLnfEmPrDjJfPyyddLJPkXmshkp.jpg", "/jm1oD3eB08LImSwL1LrzF9AJQ5b.jpg", ["Drama"],
    "Three chapters in the life of Chiron, growing up in Miami with a secret, a mother in trouble, and one good friend.",
    [[10683, "coming of age"], [194226, "masculinity"]],
    "Lady Bird"
  ),
  film(334541, "Manchester by the Sea", 2016, 138, 7.6, "/o9VXYOuaJxCEKOxbA86xqtwmqYn.jpg", "/fjk4eE8Ypke4YLv5A3ArDH4GzYH.jpg", ["Drama"],
    "A caretaker who keeps to himself has to go back to his home town to look after his nephew, and face why he left.",
    [[9872, "grief"], [6203, "loss"]],
    "Moonlight"
  ),
  film(335984, "Blade Runner 2049", 2017, 164, 7.6, "/gajva2L0rPYkEWjzgFlBXCAVBE5.jpg", "/gNdLJU9TxrpGx4dkZidjys3fyy0.jpg", ["Sci-Fi", "Drama"],
    "A young blade runner digs up a secret that could end what is left of order, and goes looking for the man who vanished with it.",
    [[277551, "slow burn"], [178657, "tech noir"], [4565, "dystopia"]],
    "Arrival"
  ),
  film(313369, "La La Land", 2016, 129, 7.9, "/uDO8zWDhfWwoFdKS4fzkUJt0Rf0.jpg", "/nlPCdZlHtRNcF6C9hzUH4ebmV1w.jpg", ["Comedy", "Drama", "Romance"],
    "An actress and a jazz pianist fall in love in Los Angeles while both of them are still waiting to be noticed.",
    [[4344, "musical"], [5823, "jazz club"], [3734, "ambition"]],
    "Whiplash"
  ),
  film(391713, "Lady Bird", 2017, 94, 7.2, "/gl66K7zRdtNYGrxyS2YDUP5ASZd.jpg", "/gDcu0DkF7atjWbJtfpw43yZrNoq.jpg", ["Drama", "Comedy"],
    "In her last year of school in Sacramento, a girl who calls herself Lady Bird fights with her mother and plans her escape.",
    [[10683, "coming of age"], [157303, "first love"], [240315, "mother daughter relationship"]],
    "Moonlight"
  ),
  film(372058, "Your Name.", 2016, 106, 8.5, "/vfJFJPepRKapMd5G2ro7klIRysq.jpg", "/mMtUybQ6hL24FXo0F3Z4j2KG7kZ.jpg", ["Animation", "Romance", "Drama"],
    "A girl in the mountains and a boy in Tokyo keep waking up in each other's bodies. They start leaving notes.",
    [[33721, "body swap"], [165086, "star crossed lovers"], [4379, "time travel"]],
    "Spirited Away"
  ),
  film(238, "The Godfather", 1972, 175, 8.7, "/3bhkrj58Vtu7enYsRolD1fZdja1.jpg", "/tSPT36ZKlP2WVHJLM4cQPLSzv3b.jpg", ["Drama", "Crime"],
    "The head of a crime family is shot, and the son who wanted nothing to do with the business steps in.",
    [[10291, "organized crime"], [165725, "rise to power"], [33421, "crime family"]],
    "Goodfellas"
  ),
  film(273481, "Sicario", 2015, 122, 7.4, "/lz8vNyXeidqqOdJW9ZjnDAMb5Vr.jpg", "/meeileDF37uB8ykIs4iFb713ABO.jpg", ["Action", "Crime", "Thriller"],
    "An FBI agent joins a task force at the Mexican border and slowly works out what it is really there to do.",
    [[198423, "moral dilemma"], [2286, "border"], [15218, "special forces"]],
    "No Country for Old Men"
  ),
  film(13223, "Gran Torino", 2008, 116, 8.0, "/zUybYvxWdAJy5hhYovsXtHSWI1l.jpg", "/sO2coXOiWWZL0sr6RsWTS3tu0J9.jpg", ["Drama"],
    "A retired car worker who likes nobody catches the boy next door trying to steal his 1972 Gran Torino.",
    [[167982, "unlikely friendship"]],
    "Unforgiven"
  ),
  film(155, "The Dark Knight", 2008, 152, 8.5, "/qJ2tW6WMUDux911r6m7haRef0WH.jpg", "/cfT29Im5VDvjE0RpyKOSdCKZal7.jpg", ["Action", "Thriller", "Crime"],
    "Batman and Gotham's new district attorney are winning against the mob. Then the mob hires the Joker.",
    [[7002, "vigilante"], [10291, "organized crime"], [207268, "neo-noir"]],
    "Heat"
  ),
  film(62, "2001: A Space Odyssey", 1968, 149, 8, "/ve72VxNqjGM69Uky4WTo2bK6rfq.jpg", "/w5IDXtifKntw0ajv2co7jFlTQDM.jpg", ["Sci-Fi", "Mystery", "Adventure"],
    "A black slab is found buried on the moon. A ship is sent to Jupiter to find out who left it, with a computer called HAL in charge.",
    [[4040, "space mission"], [298590, "ai rebellion"], [212737, "philosophical"]],
    "Arrival"
  ),
  film(680, "Pulp Fiction", 1994, 154, 8.5, "/vQWk5YBFWF4bZaofAbv0tShwBvQ.jpg", "/suaEOtk1N1sgg2MTM7oZd2cfVp3.jpg", ["Thriller", "Crime", "Comedy"],
    "Two hitmen, a boxer, a gangster's wife and a pair of diner robbers cross paths in Los Angeles, told out of order.",
    [[171366, "multiple storylines"], [10123, "dark comedy"], [157171, "nonlinear timeline"]],
    "Fargo"
  ),
  film(550, "Fight Club", 1999, 139, 8.4, "/jSziioSwPVrOy9Yow3XhWIBDjq1.jpg", "/c6OLXfKAk5BKeR6broC8pYiCquX.jpg", ["Drama", "Thriller"],
    "An office worker who cannot sleep meets a soap maker called Tyler. They start a club, and it gets away from them.",
    [[9181, "alter ego"], [1541, "nihilism"], [4142, "insomnia"]],
    "Se7en"
  ),
  film(13, "Forrest Gump", 1994, 142, 8.5, "/Cw4hIUIAmSYfK9QfaUW5igp9La.jpg", "/66Kn4XWhkuPkJxOJyPEx4U2CUfN.jpg", ["Comedy", "Drama", "Romance"],
    "A kind man from Alabama runs, fights and stumbles through thirty years of American history, thinking of one girl.",
    [[6054, "friendship"], [2957, "vietnam war"], [1228, "1970s"]],
    "Big Fish"
  ),
];

const BY_ID = new Map(FILMS.map((f) => [f.tmdbId, f]));

export function filmById(id: number): Scored {
  const found = BY_ID.get(id);
  if (!found) throw new Error(`No landing film ${id}`);
  return found;
}

/** Find next's own moods and what each one means there, with five sample
 *  picks that fit it (films.test.ts holds them to it). */
export const MOODS: {
  id: LandingMood;
  label: string;
  hint: string;
  /** The still Find next puts on this mood's tile. */
  art: string;
  picks: number[];
}[] = [
  {
    id: "any",
    art: "/dyJvKsNs2KP8qQnAXbRwDjblViy.jpg",
    label: "Anything",
    hint: "Your best matches",
    picks: [496243, 693134, 329865, 244786, 120467],
  },
  {
    id: "short",
    art: "/wRcm3iwi4BeMN59U4fjO7u3dOVI.jpg",
    label: "Under 2 hours",
    hint: "Fits in an evening",
    picks: [419430, 244786, 1417, 329865, 391713],
  },
  {
    id: "slow",
    art: "/fWrq3u16gaBJ6nYNWcR3XaOhQPq.jpg",
    label: "Slow burn",
    hint: "Quiet drama over action",
    picks: [335984, 153, 376867, 152601, 334541],
  },
  {
    id: "light",
    art: "/jK65srQczOKTpW62wPxwwKztGgE.jpg",
    label: "Something light",
    hint: "Comedy and romance",
    picks: [120467, 313369, 391713, 372058, 153],
  },
  {
    id: "heavy",
    art: "/9UAKA6ceZi6TgQwTAAMt7DWwYPI.jpg",
    label: "Heavy",
    hint: "Drama, crime, war",
    picks: [273481, 238, 334541, 155, 13223],
  },
  {
    id: "old",
    art: "/87wqeMeUeMRLjsE1IWNKJcPlpuC.jpg",
    label: "Twentieth century",
    hint: "Made before 2000",
    picks: [62, 680, 238, 550, 13],
  },
];

export function picksFor(mood: LandingMood): Scored[] {
  const found = MOODS.find((m) => m.id === mood) ?? MOODS[0];
  return found.picks.map(filmById);
}

/** Breaking Bad's seasons, as TMDB lists them. */
export const SERIES = {
  tmdbId: 1396,
  title: "Breaking Bad",
  backdropPath: "/tsRy63Mu5cu8etL1X7ZLyf7UP1M.jpg",
  seasons: [
    { number: 1, year: 2008, episodes: 7, posterPath: "/1BP4xYv9ZG4ZVHkL7ocOziBbSYH.jpg" },
    { number: 2, year: 2009, episodes: 13, posterPath: "/e3oGYpoTUhOFK0BJfloru5ZmGV.jpg" },
    { number: 3, year: 2010, episodes: 13, posterPath: "/ffP8Q8ew048YofHRnFVM18B2fPG.jpg" },
    { number: 4, year: 2011, episodes: 13, posterPath: "/5ewrnKp4TboU4hTLT5cWO350mHj.jpg" },
    { number: 5, year: 2012, episodes: 16, posterPath: "/r3z70vunihrAkjILQKWHX0G2xzO.jpg" },
  ],
};

/** Direction C's hero, one film a day. Each has a still that holds a screen. */
export const DAILY = [329865, 693134, 335984, 496243, 313369, 62, 120467];

/** The film for a day, `ahead` days on. UTC, so every visitor gets the same. */
export function filmOfTheDay(ahead = 0, now = Date.now()): Scored {
  const day = Math.floor(now / 86_400_000) + ahead;
  return filmById(DAILY[day % DAILY.length]);
}
