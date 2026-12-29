import { present, shortDate, type Fact } from "@/lib/media-facts";
import { mediaHref } from "@/lib/media-href";
import type {
  LibraryEntry,
  Person,
  PersonResult,
  PersonTitle,
  RoleKind,
  TrackingStatus,
} from "@/lib/types";

/** What they are known for, in lower case. TMDB's "Crew" says nothing, so it
 *  is left out. */
function field(department: string | null): string | null {
  return department && department !== "Crew" ? department.toLowerCase() : null;
}

/** "Known for directing", under the name. */
export function knownForLine(department: string | null): string | null {
  const f = field(department);
  return f ? `Known for ${f}` : null;
}

/** "Acting, known for Drive and Barbie", under a name in search. */
export function searchLine(p: PersonResult): string | null {
  const what = field(p.department) ? p.department : null;
  const titles = [...new Set(p.knownFor)].slice(0, 2).join(" and ");
  if (!titles) return what;
  return what ? `${what}, known for ${titles}` : `Known for ${titles}`;
}

/** Whole years between two dates, both "2026-12-29". */
export function yearsBetween(from: string, to: string): number | null {
  const [y1, m1, d1] = from.slice(0, 10).split("-").map(Number);
  const [y2, m2, d2] = to.slice(0, 10).split("-").map(Number);
  if (![y1, m1, d1, y2, m2, d2].every(Number.isFinite)) return null;
  const years = y2 - y1 - (m2 < m1 || (m2 === m1 && d2 < d1) ? 1 : 0);
  return years >= 0 ? years : null;
}

/** Other names worth a line. Some people have dozens, one per alphabet. */
const OTHER_NAMES = 3;

/** The facts column. `today` is "2026-12-29". */
export function personFacts(p: Person, today: string): Fact[] {
  const born = shortDate(p.birthday);
  const died = shortDate(p.deathday);
  const age = p.birthday ? yearsBetween(p.birthday, p.deathday ?? today) : null;
  const aged = (date: string | null) =>
    date && age != null ? `${date} (age ${age})` : date;
  const links: { label: string; href: string }[] = [];
  if (p.imdbId && /^nm\d+$/.test(p.imdbId)) {
    links.push({ label: "IMDb", href: `https://www.imdb.com/name/${p.imdbId}/` });
  }
  links.push({ label: "TMDB", href: `https://www.themoviedb.org/person/${p.id}` });
  return present([
    { label: "Born", value: p.deathday ? born : aged(born) },
    { label: "Died", value: aged(died) },
    { label: "Birthplace", value: p.birthplace },
    { label: "Known for", value: field(p.knownFor) ? p.knownFor : null },
    ...workFacts(p, today),
    {
      label: "Also known as",
      value: p.alsoKnownAs.slice(0, OTHER_NAMES).join(", ") || null,
    },
    { label: "Links", value: null, links },
  ]);
}

/** "31 films, 7 series". */
function countText(titles: PersonTitle[]): string | null {
  const films = titles.filter((t) => t.mediaType === "movie").length;
  const series = titles.length - films;
  const parts = [
    films > 0 ? `${films} ${films === 1 ? "film" : "films"}` : null,
    series > 0 ? `${series} series` : null,
  ];
  return parts.filter(Boolean).join(", ") || null;
}

/**
 * Their work in a few lines, from the titles Klyvi holds. A talk show or an
 * awards night isn't their work, so it is counted and nothing more. When the
 * API sent only part of the list, the rest can't be known, so just the count.
 */
function workFacts(p: Person, today: string): Fact[] {
  const label = "Titles on Klyvi";
  if (p.titleCount > p.titles.length) return [{ label, value: p.titleCount }];

  const work = p.titles.filter((t) => !asThemselves(t));
  const day = (t: PersonTitle) => t.releaseDate?.slice(0, 10) ?? "";
  const dated = arrange(work, "all", "oldest").filter((t) => t.releaseDate != null);
  const out = dated.filter((t) => day(t) <= today);
  const next = dated.find((t) => day(t) > today);
  const rated = arrange(work, "all", "rated").filter(
    (t) => t.voteAverage != null && t.voteCount >= ENOUGH_VOTES
  );
  const about = (name: string, t: PersonTitle | undefined, detail: string | null): Fact[] =>
    t && detail ? [{ label: name, value: `${t.title} (${detail})`, href: mediaHref(t) }] : [];
  // The best or the oldest of one title says nothing.
  const oldest = out.length > 1 ? out[0] : undefined;
  const newest = out.length > 1 ? out[out.length - 1] : undefined;
  const best = rated.length > 1 ? rated[0] : undefined;
  return [
    { label, value: countText(p.titles) },
    ...about("Highest rated", best, `${Math.round((best?.voteAverage ?? 0) * 10)} average`),
    ...about("Oldest on Klyvi", oldest, oldest ? day(oldest).slice(0, 4) : null),
    ...about("Newest on Klyvi", newest, newest ? day(newest).slice(0, 4) : null),
    ...about("Coming up", next, shortDate(next?.releaseDate ?? null)),
  ];
}

// ---------- their titles ----------

export const ROLE_LABELS: Record<RoleKind, string> = {
  acting: "Acting",
  directing: "Directing",
  writing: "Writing",
  crew: "Other crew",
};

export type RoleTab = "all" | RoleKind;

/** The kinds of work they have, in a fixed order. */
export function roleKinds(titles: PersonTitle[]): RoleKind[] {
  const has = new Set(titles.flatMap((t) => t.roles.map((r) => r.kind)));
  return (Object.keys(ROLE_LABELS) as RoleKind[]).filter((k) => has.has(k));
}

/** How many titles each tab holds. */
export function roleCounts(titles: PersonTitle[]): Record<RoleTab, number> {
  const count = (k: RoleKind) =>
    titles.filter((t) => t.roles.some((r) => r.kind === k)).length;
  return {
    all: titles.length,
    acting: count("acting"),
    directing: count("directing"),
    writing: count("writing"),
    crew: count("crew"),
  };
}

export const PERSON_SORTS = {
  popular: "Most popular",
  newest: "Newest first",
  oldest: "Oldest first",
  rated: "Highest rated",
  title: "A to Z",
} as const;

export type PersonSort = keyof typeof PERSON_SORTS;

/** Fewer votes than this and the average is a handful of fans, so the title
 *  goes below the ones with a real one. */
const ENOUGH_VOTES = 50;

function dateOf(t: PersonTitle): string | null {
  return t.releaseDate ?? (t.year != null ? `${t.year}` : null);
}

/** Dated titles first, whichever way they run. */
function byDate(direction: 1 | -1) {
  return (a: PersonTitle, b: PersonTitle) => {
    const x = dateOf(a);
    const y = dateOf(b);
    if (x == null || y == null) return x === y ? 0 : x == null ? 1 : -1;
    return direction * x.localeCompare(y);
  };
}

function byRating(a: PersonTitle, b: PersonTitle): number {
  const tier = (t: PersonTitle) =>
    t.voteAverage == null ? 0 : t.voteCount >= ENOUGH_VOTES ? 2 : 1;
  return tier(b) - tier(a) || (b.voteAverage ?? 0) - (a.voteAverage ?? 0);
}

const COMPARE: Record<
  Exclude<PersonSort, "popular">,
  (a: PersonTitle, b: PersonTitle) => number
> = {
  newest: byDate(-1),
  oldest: byDate(1),
  rated: byRating,
  title: (a, b) => a.title.localeCompare(b.title, "en"),
};

/** Filtered by role and sorted. The API sends the most popular first, and
 *  that order also breaks a tie. */
export function arrange(
  titles: PersonTitle[],
  tab: RoleTab,
  sort: PersonSort
): PersonTitle[] {
  const shown =
    tab === "all" ? titles : titles.filter((t) => t.roles.some((r) => r.kind === tab));
  return sort === "popular" ? shown : [...shown].sort(COMPARE[sort]);
}

/** What they did on a title, cut to the open tab: "Cobb, Producer". */
export function rolesText(t: PersonTitle, tab: RoleTab): string | undefined {
  const names = t.roles
    .filter((r) => r.name != null && (tab === "all" || r.kind === tab))
    .map((r) => r.name);
  return [...new Set(names)].join(", ") || undefined;
}

// ---------- you and them ----------

export function titleKey(t: { mediaType: string; tmdbId: number }): string {
  return `${t.mediaType === "movie" ? "movie" : "tv"}:${t.tmdbId}`;
}

export type Mine = { status: TrackingStatus; score: number | null };

/**
 * Your status on each title. A film carries its status and score. A series is
 * tracked by season, so it shows the season you touched last, and a finished
 * season says nothing here, since the show may have more. The check for a
 * show seen through comes from PosterCard itself.
 */
export function mineByTitle(entries: LibraryEntry[]): Map<string, Mine> {
  const out = new Map<string, Mine>();
  const newestFirst = [...entries].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const seen = new Set<number>();
  for (const e of newestFirst) {
    if (e.mediaType === "movie") {
      out.set(titleKey(e), { status: e.status, score: e.score });
    } else if (!seen.has(e.tmdbId)) {
      seen.add(e.tmdbId);
      if (e.status !== "completed") {
        out.set(titleKey(e), { status: e.status, score: null });
      }
    }
  }
  return out;
}

/** Why a title is the one to watch next. */
export type NextReason = "started" | "planned" | "popular";

export type YouAndThem = {
  /** Titles of theirs that are out, and how many you have seen through. */
  out: number;
  seen: number;
  /** Your average over the titles of theirs you scored, 0 to 100. */
  average: number | null;
  scored: number;
  next: { title: PersonTitle; why: NextReason } | null;
};

/** A talk show or an awards night, where they turn up as themselves. */
function asThemselves(t: PersonTitle): boolean {
  return (
    t.roles.length > 0 &&
    t.roles.every(
      (r) => r.kind === "acting" && /^(self|himself|herself|themselves)\b/i.test(r.name ?? "")
    )
  );
}

/**
 * What the reader has seen of someone. `titles` run from the most popular,
 * `seen` says whether one is seen through, and `today` is "2026-12-29".
 *
 * Next in line is what they have started, then what is on their watchlist,
 * then the most popular one they haven't touched. Paused and dropped titles
 * are never put forward, nor is one that isn't out.
 */
export function youAndThem(
  titles: PersonTitle[],
  entries: LibraryEntry[],
  seen: (t: PersonTitle) => boolean,
  today: string
): YouAndThem {
  const byTitle = new Map<string, LibraryEntry[]>();
  for (const e of entries) {
    byTitle.set(titleKey(e), [...(byTitle.get(titleKey(e)) ?? []), e]);
  }
  const mine = mineByTitle(entries);
  const out = titles.filter((t) => t.releaseDate != null && t.releaseDate.slice(0, 10) <= today);
  const isSeen = (t: PersonTitle) =>
    seen(t) ||
    (t.mediaType === "movie" &&
      ["completed", "rewatching"].includes(mine.get(titleKey(t))?.status ?? ""));

  // Seasons of one show count as one title.
  const scores = titles.flatMap((t) => {
    const own = (byTitle.get(titleKey(t)) ?? []).flatMap((e) =>
      e.score != null ? [e.score] : []
    );
    return own.length > 0 ? [mean(own)] : [];
  });

  const reasonFor = (t: PersonTitle): NextReason | null => {
    const status = mine.get(titleKey(t))?.status;
    if (status === "paused" || status === "dropped") return null;
    if (status === "planning") {
      // A later season on the watchlist of a show already under way.
      const under = (byTitle.get(titleKey(t)) ?? []).some((e) => e.status !== "planning");
      return under ? "started" : "planned";
    }
    if (byTitle.has(titleKey(t))) return "started";
    return asThemselves(t) ? null : "popular";
  };
  const open = out
    .filter((t) => !isSeen(t))
    .flatMap((title) => {
      const why = reasonFor(title);
      return why ? [{ title, why }] : [];
    });
  const next =
    (["started", "planned", "popular"] as const)
      .map((why) => open.find((o) => o.why === why))
      .find((o) => o != null) ?? null;

  return {
    out: out.length,
    seen: out.filter(isSeen).length,
    average: scores.length > 0 ? mean(scores) : null,
    scored: scores.length,
    next,
  };
}

function mean(ns: number[]): number {
  return ns.reduce((a, b) => a + b, 0) / ns.length;
}
