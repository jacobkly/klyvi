import type { Scored } from "@/lib/types";

/**
 * The films the landing page shows, held in the build so the page is whole
 * when the API is slow or away. No film appears twice, so each part of the page
 * has its own (films.test.ts).
 *
 * Titles, years, runtimes, scores, artwork and keywords are TMDB's, read
 * through the Klyvi API on 2026-12-24, 2026-12-28 and 2026-12-31. The
 * stories are Klyvi's own words. Each `liked` title is a sample taste, and the
 * page says so beside the picks.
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

/** The films that take turns on the first screen. Each has a still that holds
 *  a whole window, wide or tall. */
export const HERO: Scored[] = [
  film(157336, "Interstellar", 2014, 169, 8.5, "/yQvGrMoipbRoddT0ZR8tPoR7NfX.jpg", "/8sNiAPPYU14PUepFNeSNGUTiHW.jpg", ["Adventure", "Drama", "Sci-Fi"],
    "A pilot leaves his children on a dying Earth to look for a new one through a wormhole.",
    [[3417, "wormhole"], [240303, "father daughter relationship"]],
    "Gravity"
  ),
  film(64690, "Drive", 2011, 100, 7.6, "/602vevIURmpDfzbnv5Ubi6wIkQm.jpg", "/hoyAALgfmjMEK7O1wZ4r8wT91RP.jpg", ["Drama", "Thriller", "Crime"],
    "A stunt driver who drives getaways at night falls for his neighbour, and tries to help her husband out of a debt.",
    [[161974, "getaway driver"], [207268, "neo-noir"]],
    "Collateral"
  ),
  film(531428, "Portrait of a Lady on Fire", 2019, 121, 8.1, "/2LquGwEhbg3soxSCs9VNyh5VJd9.jpg", "/ivJ5UzT6IzucLVfbZwCCwiJJoBz.jpg", ["Drama", "Romance"],
    "A painter is hired to paint a bride in secret, and falls in love with her.",
    [[160279, "18th century"], [437, "painter"]],
    "Carol"
  ),
  film(872585, "Oppenheimer", 2023, 181, 8, "/8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg", "/neeNHeXjMF5fXoCJRsOmkNGC7q.jpg", ["Drama", "History", "War"],
    "The physicist who ran the project to build the atomic bomb has to live with having done it.",
    [[285777, "manhattan project"], [198423, "moral dilemma"]],
    "The Imitation Game"
  ),
  film(530915, "1917", 2019, 119, 8, "/iZf0KyrE25z1sage4SYFLCCrMi9.jpg", "/2lBOQK06tltt8SQaswgb8d657Mv.jpg", ["War", "Drama", "History"],
    "Two young soldiers have one day to cross enemy land with a message that could save 1,600 men.",
    [[4776, "race against time"], [2504, "world war i"]],
    "Dunkirk"
  ),
  film(414906, "The Batman", 2022, 177, 7.7, "/74xTEgt7R36Fpooo50r9T25onhq.jpg", "/rvtdN5XkWAfGX6xDuPL6yYS2seK.jpg", ["Crime", "Mystery", "Thriller"],
    "A killer leaves riddles for Batman across a rotten Gotham.",
    [[7002, "vigilante"], [207268, "neo-noir"]],
    "Zodiac"
  ),
  film(313369, "La La Land", 2016, 129, 7.9, "/uDO8zWDhfWwoFdKS4fzkUJt0Rf0.jpg", "/nlPCdZlHtRNcF6C9hzUH4ebmV1w.jpg", ["Comedy", "Drama", "Romance"],
    "An actress and a jazz pianist fall in love in Los Angeles while both of them are still waiting to be noticed.",
    [[4344, "musical"], [5823, "jazz club"]],
    "Singin' in the Rain"
  ),
];

/** Find next's own moods, with five sample picks that fit each
 *  (films.test.ts holds them to it). */
export const MOODS: { id: LandingMood; label: string; picks: Scored[] }[] = [
  {
    id: "any",
    label: "Anything",
    picks: [
      film(329865, "Arrival", 2016, 116, 7.6, "/pEzNVQfdzYDzVK0XqxERIw2x2se.jpg", "/8MUZz7oPXQftFTslZpRP3CVMOoq.jpg", ["Drama", "Sci-Fi", "Mystery"],
        "Twelve ships land around the world and nobody knows why. A linguist is asked to learn how to talk to them before somebody shoots.",
        [[211248, "first contact"], [220414, "linguistics"], [220800, "time-manipulation"]],
        "Contact"
      ),
      film(244786, "Whiplash", 2014, 107, 8.4, "/7fn624j5lj3xTme2SgiLCeuedmO.jpg", "/fRGxZuo7jJUWQsVg9PREb98Aclp.jpg", ["Drama", "Music", "Thriller"],
        "A young drummer wins a place in the best band at his school. Its conductor will do anything to make him great, or break him.",
        [[1523, "obsession"], [1416, "jazz"], [164657, "perfectionist"]],
        "Black Swan"
      ),
      film(496243, "Parasite", 2019, 133, 8.5, "/7IiTTgloJzvGI1TAYymCfbfl3vT.jpg", "/TU9NIjwzjoKPwQHoHshkFcQUCG.jpg", ["Comedy", "Thriller", "Drama"],
        "One poor family talks its way, job by job, into the house of a rich one. Then somebody rings the doorbell.",
        [[10123, "dark comedy"], [10453, "con artist"], [14514, "class differences"]],
        "Shoplifters"
      ),
      film(693134, "Dune: Part Two", 2024, 167, 8.1, "/6izwz7rsy95ARzTR3poZ8H6c5pp.jpg", "/24Ov8wnusgnzXwjV1eDm0Lzo5da.jpg", ["Sci-Fi", "Adventure"],
        "Paul Atreides joins the Fremen of the desert to fight the house that destroyed his own, and starts to look like the prophet they were promised.",
        [[4238, "chosen one"], [161176, "space opera"], [18034, "desert"]],
        "Lawrence of Arabia"
      ),
      film(37165, "The Truman Show", 1998, 103, 8.2, "/vuza0WqY239yBXOadKlGwJsZJFE.jpg", "/rmiG2uwcNoGFmBKMoa1pIcf514L.jpg", ["Comedy", "Drama"],
        "A man finds out that his whole life is a television show.",
        [[3979, "hidden camera"], [3972, "simulated reality"]],
        "Groundhog Day"
      ),
    ],
  },
  {
    id: "short",
    label: "Under 2 hours",
    picks: [
      film(264660, "Ex Machina", 2015, 108, 7.6, "/dmJW8IAKHKxFNiUnoDR7JfsK7Rp.jpg", "/uqOuJ50EtTj7kkDIXP8LCg7G45D.jpg", ["Drama", "Sci-Fi"],
        "A young programmer is flown to his boss's house in the mountains to decide whether a robot can think.",
        [[161219, "consciousness"], [172658, "isolated house"]],
        "Gattaca"
      ),
      film(419430, "Get Out", 2017, 104, 7.6, "/tFXcEccSQMf3lfhfXKSU9iRBpa3.jpg", "/bBQHALHRAaaORlPNXv7fNcRXYdx.jpg", ["Mystery", "Thriller", "Horror"],
        "Chris goes to meet his girlfriend's parents for the weekend. Everyone is friendly, and something is badly wrong.",
        [[12565, "psychological thriller"], [8201, "satire"], [3363, "hypnosis"]],
        "Rosemary's Baby"
      ),
      film(1417, "Pan's Labyrinth", 2006, 118, 7.8, "/khBQ6nN5FLfg9XgPXIZDkABJjqo.jpg", "/6G6nqSW9S7EHA9HrYl0Z8uo2H7f.jpg", ["Fantasy", "Drama", "War"],
        "Spain, 1944. A girl moves in with her cruel stepfather and finds a labyrinth, and a faun who says she is a princess.",
        [[210586, "dark fairy tale"], [156597, "magic realism"]],
        "The Shape of Water"
      ),
      film(242582, "Nightcrawler", 2014, 118, 7.7, "/j9HrX8f7GbZQm1BrBiR40uFQZSb.jpg", "/aCnpRvVBqltC8ZuVP67C4fdUCb4.jpg", ["Crime", "Drama", "Thriller"],
        "A man with no job starts filming crime scenes for the morning news, and gets too good at it.",
        [[164186, "character study"], [211062, "ethics"]],
        "Taxi Driver"
      ),
      film(666277, "Past Lives", 2023, 106, 7.7, "/k3waqVXSnvCZWfJYNtdamTgTtTA.jpg", "/7HR38hMBl23lf38MAN63y4pKsHz.jpg", ["Drama", "Romance"],
        "Two childhood friends from Seoul meet again in New York, many years and one husband later.",
        [[209157, "childhood sweetheart"], [10855, "fate"]],
        "Before Sunrise"
      ),
    ],
  },
  {
    id: "slow",
    label: "Slow burn",
    picks: [
      film(152601, "Her", 2013, 126, 7.8, "/eCOtqtfvn7mxGl6nfmq4b1exJRc.jpg", "/1YnZchmaGc8dchgRPDpR1KGrixA.jpg", ["Romance", "Sci-Fi", "Drama"],
        "A lonely writer buys a new operating system for his computer. She is called Samantha, and they fall in love.",
        [[244256, "near future"], [9957, "loneliness"], [34265, "heartbreak"]],
        "Marriage Story"
      ),
      film(843, "In the Mood for Love", 2000, 99, 8.1, "/8BgGbbWiLNhPtkMkN0gGTnbtvBv.jpg", "/ffQFnAUm2Uu4RU0nijpjPRf9TBT.jpg", ["Drama", "Romance"],
        "Two neighbours in 1960s Hong Kong work out that his wife and her husband are having an affair.",
        [[7879, "secret love"], [208992, "1960s"]],
        "Chungking Express"
      ),
      film(376867, "Moonlight", 2016, 112, 7.4, "/qLnfEmPrDjJfPyyddLJPkXmshkp.jpg", "/jm1oD3eB08LImSwL1LrzF9AJQ5b.jpg", ["Drama"],
        "Three chapters in the life of Chiron, growing up in Miami with a secret, a mother in trouble, and one good friend.",
        [[10683, "coming of age"], [194226, "masculinity"]],
        "Aftersun"
      ),
      film(335984, "Blade Runner 2049", 2017, 164, 7.6, "/gajva2L0rPYkEWjzgFlBXCAVBE5.jpg", "/gNdLJU9TxrpGx4dkZidjys3fyy0.jpg", ["Sci-Fi", "Drama"],
        "A young blade runner digs up a secret that could end what is left of order, and goes looking for the man who vanished with it.",
        [[277551, "slow burn"], [178657, "tech noir"], [4565, "dystopia"]],
        "Blade Runner"
      ),
      film(153, "Lost in Translation", 2003, 102, 7.4, "/3jCLmYDIIiSMPujbwygNpqdpM8N.jpg", "/6ITVHoipvxAS8luzKtHTbPaHLtT.jpg", ["Drama", "Comedy", "Romance"],
        "An actor past his best and a young woman left alone in a hotel keep each other company through a few sleepless nights in Tokyo.",
        [[9957, "loneliness"], [167982, "unlikely friendship"], [281659, "wistful"]],
        "Paterson"
      ),
    ],
  },
  {
    id: "light",
    label: "Something light",
    picks: [
      film(2062, "Ratatouille", 2007, 111, 7.9, "/t3vaWRPSf6WjDSamIkKDs1iQWna.jpg", "/zeoaHdXRDd5IoUiMVsNhwTZm78B.jpg", ["Animation", "Comedy", "Family"],
        "A rat who loves food teams up with a kitchen boy who can't cook, in a famous restaurant in Paris.",
        [[1918, "cooking"], [167982, "unlikely friendship"]],
        "Chef"
      ),
      film(194, "Amélie", 2001, 122, 7.9, "/nSxDa3M9aMvGVLoItzWTepQ5h5d.jpg", "/6n53UI4mX9QMfe2S0Pgt8mGebY1.jpg", ["Comedy", "Romance"],
        "A shy waitress in Paris decides to fix the lives of the people around her, in secret.",
        [[9799, "romcom"], [259376, "playful"]],
        "Midnight in Paris"
      ),
      film(120467, "The Grand Budapest Hotel", 2014, 100, 8, "/eWdyYQreja6JGCzqHWXpWHDrrPo.jpg", "/xHDynIimfsgj0ZOs0j5ma8v1vmM.jpg", ["Comedy", "Drama"],
        "A hotel concierge is left a priceless painting, accused of murder, and helped out of all of it by his lobby boy.",
        [[612, "hotel"], [14604, "theft"], [214548, "1930s"]],
        "Moonrise Kingdom"
      ),
      film(372058, "Your Name.", 2016, 106, 8.5, "/vfJFJPepRKapMd5G2ro7klIRysq.jpg", "/mMtUybQ6hL24FXo0F3Z4j2KG7kZ.jpg", ["Animation", "Romance", "Drama"],
        "A girl in the mountains and a boy in Tokyo keep waking up in each other's bodies. They start leaving notes.",
        [[33721, "body swap"], [165086, "star crossed lovers"], [4379, "time travel"]],
        "A Silent Voice"
      ),
      film(391713, "Lady Bird", 2017, 94, 7.2, "/gl66K7zRdtNYGrxyS2YDUP5ASZd.jpg", "/gDcu0DkF7atjWbJtfpw43yZrNoq.jpg", ["Drama", "Comedy"],
        "In her last year of school in Sacramento, a girl who calls herself Lady Bird fights with her mother and plans her escape.",
        [[10683, "coming of age"], [157303, "first love"], [240315, "mother daughter relationship"]],
        "Frances Ha"
      ),
    ],
  },
  {
    id: "heavy",
    label: "Heavy",
    picks: [
      film(273481, "Sicario", 2015, 122, 7.4, "/lz8vNyXeidqqOdJW9ZjnDAMb5Vr.jpg", "/meeileDF37uB8ykIs4iFb713ABO.jpg", ["Action", "Crime", "Thriller"],
        "An FBI agent joins a task force at the Mexican border and slowly works out what it is really there to do.",
        [[198423, "moral dilemma"], [2286, "border"], [15218, "special forces"]],
        "No Country for Old Men"
      ),
      film(146233, "Prisoners", 2013, 153, 8.1, "/uhviyknTT5cEQXbn6vWIqfM4vGm.jpg", "/3RFmTz5h2UuFWEV4oH00XICBR9y.jpg", ["Drama", "Thriller", "Crime"],
        "Two girls go missing on Thanksgiving. One father decides the police are too slow.",
        [[5340, "investigation"], [381632, "suspense mystery"]],
        "Mystic River"
      ),
      film(334541, "Manchester by the Sea", 2016, 138, 7.6, "/o9VXYOuaJxCEKOxbA86xqtwmqYn.jpg", "/fjk4eE8Ypke4YLv5A3ArDH4GzYH.jpg", ["Drama"],
        "A caretaker who keeps to himself has to go back to his home town to look after his nephew, and face why he left.",
        [[9872, "grief"], [6203, "loss"]],
        "Ordinary People"
      ),
      film(7345, "There Will Be Blood", 2007, 158, 8.1, "/fa0RDkAlCec0STeMNAhPaF89q6U.jpg", "/9UAKA6ceZi6TgQwTAAMt7DWwYPI.jpg", ["Drama"],
        "A silver miner strikes oil in California and lets nothing stand between him and more of it.",
        [[5332, "greed"], [41500, "oil industry"]],
        "Citizen Kane"
      ),
      film(155, "The Dark Knight", 2008, 152, 8.5, "/qJ2tW6WMUDux911r6m7haRef0WH.jpg", "/cfT29Im5VDvjE0RpyKOSdCKZal7.jpg", ["Action", "Thriller", "Crime"],
        "Batman and Gotham's new district attorney are winning against the mob. Then the mob hires the Joker.",
        [[7002, "vigilante"], [10291, "organized crime"], [207268, "neo-noir"]],
        "Heat"
      ),
    ],
  },
  {
    id: "old",
    label: "Twentieth century",
    picks: [
      film(348, "Alien", 1979, 117, 8.2, "/vfrQk5IPloGg1v9Rzbh2Eg3VGyM.jpg", "/AmR3JG1VQVxU8TfAvljUhfSFUOx.jpg", ["Horror", "Sci-Fi"],
        "The crew of a cargo ship answers a signal from an empty planet and brings something back on board.",
        [[11322, "female protagonist"], [9951, "alien"]],
        "The Thing"
      ),
      film(238, "The Godfather", 1972, 175, 8.7, "/3bhkrj58Vtu7enYsRolD1fZdja1.jpg", "/tSPT36ZKlP2WVHJLM4cQPLSzv3b.jpg", ["Drama", "Crime"],
        "The head of a crime family is shot, and the son who wanted nothing to do with the business steps in.",
        [[10291, "organized crime"], [165725, "rise to power"], [33421, "crime family"]],
        "Once Upon a Time in America"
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
    ],
  },
];

export function picksFor(mood: LandingMood): Scored[] {
  return (MOODS.find((m) => m.id === mood) ?? MOODS[0]).picks;
}

/** The twenty posters. Only the poster shows, so they need no story. */
export const WALL: Scored[] = [
  film(27205, "Inception", 2010, 148, 8.4, "/ljsZTbVsrQSqZgWeep2B1QiDKuh.jpg", "/8ZTVqvKDQ8emSGUEMjsS4yHAwrp.jpg", ["Action", "Sci-Fi", "Crime"]),
  film(129, "Spirited Away", 2001, 125, 8.5, "/jUo8cNmU400WtZiJss45HNXlQ2e.jpg", "/mSDsSDwaP3E7dEfUPWy4J0djt4O.jpg", ["Animation", "Family", "Fantasy"]),
  film(603, "The Matrix", 1999, 136, 8.3, "/dXNAPwY7VrqMAo51EKhhCJfaGb5.jpg", "/tlm8UkiQsitc8rSuIAscQDCnP8d.jpg", ["Action", "Sci-Fi"]),
  film(76341, "Mad Max: Fury Road", 2015, 121, 7.6, "/ulcAi4dKpAjHwYGS08vNyx9H6I9.jpg", "/uT895WNwm0aIJRtGizcQhrejWUo.jpg", ["Action", "Adventure", "Sci-Fi"]),
  film(545611, "Everything Everywhere All at Once", 2022, 140, 7.7, "/u68AjlvlutfEIcpmbYpKcdi09ut.jpg", "/fIwiFha3WPu5nHkBeMQ4GzEk0Hv.jpg", ["Action", "Adventure", "Sci-Fi"]),
  film(769, "GoodFellas", 1990, 145, 8.5, "/9OkCLM73MIU2CrKZbqiT8Ln1wY2.jpg", "/6qgSKYgkHLL0vAVbsqRfo8KmZgL.jpg", ["Drama", "Crime"]),
  film(508442, "Soul", 2020, 101, 8.1, "/hm58Jw4Lw8OIeECIq5qyPYhAeRJ.jpg", "/rQaHA74pevnGsxcKGaoZVGWe9TC.jpg", ["Animation", "Drama", "Family"]),
  film(128, "Princess Mononoke", 1997, 134, 8.3, "/cMYCDADoLKLbB83g4WnJegaZimC.jpg", "/gl0jzn4BupSbL2qMVeqrjKkF9Js.jpg", ["Adventure", "Fantasy", "Animation"]),
  film(290098, "The Handmaiden", 2016, 145, 8.2, "/dLlH4aNHdnmf62umnInL8xPlPzw.jpg", "/eUKJrORgXWAMFoBwTqJgwqSFprs.jpg", ["Thriller", "Drama", "Romance"]),
  film(77, "Memento", 2000, 113, 8.2, "/nzlv62aC0octS5AklAiWpXLX9Z0.jpg", "/7Wev9JMo6R5XAfz2KDvXb7oPMmy.jpg", ["Mystery", "Thriller"]),
  film(120, "The Lord of the Rings: The Fellowship of the Ring", 2001, 179, 8.5, "/6oom5QYQ2yQTMJIbnvbkBL9cHo6.jpg", "/oiwc338EoBgS4sEI2ixAny4KQKg.jpg", ["Adventure", "Fantasy", "Action"]),
  film(493922, "Hereditary", 2018, 128, 7.3, "/4GFPuL14eXi66V96xBWY73Y9PfR.jpg", "/pS9Aub8MPyQbENblGD8mHeaqMuv.jpg", ["Horror", "Mystery", "Thriller"]),
  film(38, "Eternal Sunshine of the Spotless Mind", 2004, 108, 8.1, "/5MwkWH9tYHv3mV9OdYTMR5qreIz.jpg", "/95qi5TJMIBI5VzWHia88Pbrye7Z.jpg", ["Sci-Fi", "Drama", "Romance"]),
  film(324857, "Spider-Man: Into the Spider-Verse", 2018, 117, 8.4, "/iiZZdoQBEYBv6id8su7ImL0oCbD.jpg", "/1ntePsIqeklfmrQJqZPncCydsqY.jpg", ["Animation", "Action", "Adventure"]),
  film(546554, "Knives Out", 2019, 131, 7.8, "/pThyQovXQrw2m0s9x82twj48Jq4.jpg", "/4HWAQu28e2yaWrtupFPGFkdNU7V.jpg", ["Comedy", "Crime", "Mystery"]),
  film(98, "Gladiator", 2000, 155, 8.2, "/aDb548BOkFfI4nFm0kx8A3Ezh7H.jpg", "/Ar7QuJ7sJEiC0oP3I8fKBKIQD9u.jpg", ["Action", "Drama", "Adventure"]),
  film(14836, "Coraline", 2009, 100, 8, "/4jeFXQYytChdZYE9JYO7Un87IlW.jpg", "/hofnlIyF6bePkgQOpcuRWLvzf15.jpg", ["Animation", "Family", "Fantasy"]),
  film(245891, "John Wick", 2014, 101, 7.5, "/wXqWR7dHncNRbxoEGybEy7QTe9h.jpg", "/ff2ti5DkA9UYLzyqhQfI2kZqEuh.jpg", ["Action", "Thriller"]),
  film(694, "The Shining", 1980, 144, 8.2, "/uAR0AWqhQL1hQa69UDEbb2rE5Wx.jpg", "/AdKA2F1SzYPhSZdEbjH1Zh75UVQ.jpg", ["Horror", "Thriller"]),
  film(11324, "Shutter Island", 2010, 138, 8.2, "/nrmXQ0zcZUL8jFLrakWc90IR8z9.jpg", "/rbZvGN1A1QyZuoKzhCw8QPmf2q0.jpg", ["Thriller", "Mystery", "Crime"]),
];

/** Breaking Bad's seasons, as TMDB lists them. */
export const SERIES = {
  tmdbId: 1396,
  title: "Breaking Bad",
  backdropPath: "/tsRy63Mu5cu8etL1X7ZLyf7UP1M.jpg",
  seasons: [
    { number: 1, year: 2008, episodes: 7 },
    { number: 2, year: 2009, episodes: 13 },
    { number: 3, year: 2010, episodes: 13 },
    { number: 4, year: 2011, episodes: 13 },
    { number: 5, year: 2012, episodes: 16 },
  ],
};

/** The still the page ends on. */
export const CLOSING: Scored =
  film(62, "2001: A Space Odyssey", 1968, 149, 8, "/ve72VxNqjGM69Uky4WTo2bK6rfq.jpg", "/w5IDXtifKntw0ajv2co7jFlTQDM.jpg", ["Sci-Fi", "Mystery", "Adventure"],
    "A black slab is found buried on the moon. A ship is sent to Jupiter to find out who left it, with a computer called HAL in charge.",
    [[4040, "space mission"], [298590, "ai rebellion"], [212737, "philosophical"]],
    "Solaris"
  );
