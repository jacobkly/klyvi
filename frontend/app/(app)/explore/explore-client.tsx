"use client";

import * as React from "react";
import { Search, SearchX, X } from "lucide-react";

import {
  BrowseFilterFields,
  countBrowseFilters,
  useBrowseFilters,
  visibleTitles,
} from "@/components/explore/browse-filters";
import { CatalogGrid } from "@/components/explore/catalog-grid";
import { EmptyState } from "@/components/klyvi/empty-state";
import { FilterField, FilterPanel } from "@/components/klyvi/filter-panel";
import { PosterCard } from "@/components/klyvi/poster-card";
import { useWatched } from "@/components/klyvi/watched-provider";
import { MediaRail } from "@/components/klyvi/media-rail";
import { SectionHeader } from "@/components/klyvi/section-header";
import { RankingList } from "@/components/explore/ranking-list";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DEFAULT_PREFS,
  usePref,
  type BrowseFilters,
  type ExploreFilters,
  type WatchedFilter,
} from "@/lib/local-prefs";
import {
  DECADES,
  GENRES,
  MAX_GENRES,
  MAX_YEAR,
  MIN_YEAR,
  SORTS,
  countExploreFilters,
  filterSearch,
  isBrowsingCatalog,
  normalizeExploreFilters,
  type CatalogKind,
} from "@/lib/explore-filters";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PosterCardSkeleton } from "@/components/klyvi/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { getMovieList, getTvList, type AnimeOption } from "@/lib/api/catalog";
import { search as apiSearch } from "@/lib/api/search";
import type { SearchResults } from "@/lib/api/map";
import type { MediaSummary, PersonResult } from "@/lib/types";
import { cn } from "@/lib/utils";

type ResultTab = "all" | "movie" | "tv" | "person";

type Rail = {
  title: string;
  slug: string;
  load: (signal: AbortSignal, opts: AnimeOption) => Promise<MediaSummary[]>;
};

const RAILS: Rail[] = [
  {
    title: "Trending this week",
    slug: "trending-films",
    load: (s, o) => getMovieList("trending", s, 1, o),
  },
  {
    title: "Popular films",
    slug: "popular-films",
    load: (s, o) => getMovieList("popular", s, 1, o),
  },
  {
    title: "Top rated",
    slug: "top-rated-films",
    load: (s, o) => getMovieList("top_rated", s, 1, o),
  },
  {
    title: "Popular TV",
    slug: "popular-tv",
    load: (s, o) => getTvList("popular", s, 1, o),
  },
];

type RailState =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "ready"; items: MediaSummary[] };

type SearchState =
  | { kind: "idle" }
  | { kind: "searching" }
  | { kind: "error" }
  | { kind: "ready"; results: SearchResults };

/**
 * Explore is the app's single search surface: the top bar and cmd+K land
 * here. Empty query shows browse rails from the TMDB list passthroughs,
 * each loading on its own, or the whole catalog in one grid once a genre,
 * year or sort is set. Typing runs a debounced multi search, and the tabs
 * pick a bucket from the one response rather than re-querying.
 */
type Filters = ExploreFilters;
const NO_FILTERS: Filters = DEFAULT_PREFS.exploreFilters;

/** What the Filters panel on Explore edits: genre, year and sort, and the
 *  lists' watched and anime choices, which View more and the top lists
 *  share. */
type PanelValue = { explore: Filters; browse: BrowseFilters };
const PANEL_DEFAULTS: PanelValue = {
  explore: NO_FILTERS,
  browse: DEFAULT_PREFS.browseFilters,
};

function countPanel(v: PanelValue): number {
  return countExploreFilters(v.explore) + countBrowseFilters(v.browse);
}

export function ExploreClient({
  autofocus,
  initialQuery = "",
}: {
  autofocus?: boolean;
  /** From `?q=`, so Back, reload and a shared link keep the search (#24). */
  initialQuery?: string;
}) {
  const [query, setQuery] = React.useState(initialQuery);
  const [tab, setTab] = React.useState<ResultTab>("all");
  // Remembered with the other preferences, so they follow the account. A
  // value an older build stored is read in today's shape.
  const [storedFilters, commitFilters] = usePref("exploreFilters");
  const filters = React.useMemo(
    () => normalizeExploreFilters(storedFilters),
    [storedFilters]
  );
  const { filters: browse, save: saveBrowse, signedIn } = useBrowseFilters();
  const anime = browse.anime;
  const panelValue: PanelValue = { explore: filters, browse };
  const savePanel = (v: PanelValue) => {
    // The films or series tab is the grid's, so the panel leaves it be.
    commitFilters(normalizeExploreFilters({ ...v.explore, media: filters.media }));
    saveBrowse(v.browse);
  };
  const setMedia = (media: CatalogKind) => commitFilters({ ...filters, media });
  const clearFilters = () => commitFilters({ ...NO_FILTERS, media: filters.media });

  /** The last search to settle, tagged with the query and attempt it
   *  answered. Idle and searching are derived from it during render. */
  const [settled, setSettled] = React.useState<{
    key: string;
    state: SearchState;
  } | null>(null);
  /** Bumped by the error state's Try again to rerun the same query. */
  const [retryNonce, setRetryNonce] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (autofocus) inputRef.current?.focus();
  }, [autofocus]);

  // ---------- search ----------
  const q = query.trim();
  const active = q.length >= 2;

  const searchKey = `${retryNonce}:${q}`;

  // The settled query goes in the URL with replaceState: no history entry
  // per keystroke, but Back from a result returns to it. `focus` is dropped
  // once there's a query, so a reload doesn't steal focus from the results.
  React.useEffect(() => {
    const t = setTimeout(() => {
      const sp = new URLSearchParams(window.location.search);
      if (active) {
        sp.set("q", q);
        sp.delete("focus");
      } else {
        sp.delete("q");
      }
      const qs = sp.toString();
      const next = window.location.pathname + (qs ? `?${qs}` : "");
      if (next !== window.location.pathname + window.location.search) {
        window.history.replaceState(window.history.state, "", next);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [q, active]);

  React.useEffect(() => {
    if (!active) return;
    const ac = new AbortController();
    const t = setTimeout(() => {
      apiSearch(q, "multi", ac.signal)
        .then((results) =>
          setSettled({ key: searchKey, state: { kind: "ready", results } })
        )
        .catch((e) => {
          if (e instanceof DOMException && e.name === "AbortError") return;
          setSettled({ key: searchKey, state: { kind: "error" } });
        });
    }, 300);
    return () => {
      clearTimeout(t);
      ac.abort();
    };
  }, [q, active, searchKey]);

  const searchState: SearchState = !active
    ? { kind: "idle" }
    : settled?.key === searchKey
      ? settled.state
      : { kind: "searching" };

  const filterCount = countExploreFilters(filters);
  /** No search, and a filter set: the catalog grid stands in for the rails. */
  const browsing = !active && isBrowsingCatalog(filters);

  // Clears the query only. With filters set, that lands on the catalog grid.
  function clearSearch() {
    setQuery("");
    inputRef.current?.focus();
  }

  // What the current tab shows, filters applied.
  const view =
    searchState.kind === "ready"
      ? {
          movies: filterSearch(searchState.results.movies, "movie", filters),
          tv: filterSearch(searchState.results.tv, "tv", filters),
          people: searchState.results.people,
        }
      : null;
  const visibleCount = view
    ? tab === "all"
      ? view.movies.length + view.tv.length + view.people.length
      : tab === "movie"
        ? view.movies.length
        : tab === "tv"
          ? view.tv.length
          : view.people.length
    : 0;


  return (
    <main className="mx-auto w-full max-w-[1400px] px-4 py-8 md:px-6">
      <h1 className="text-3xl font-semibold tracking-tight">Explore</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Find a title by name, or browse the catalog.
      </p>

      {/* Search field: prominent, since this is the only search surface. */}
      <div className="mt-6 flex w-full flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground"
            strokeWidth={2}
          />
          <Input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search titles"
            aria-label="Search films, TV, and people"
            className="h-11 pr-11 pl-10 text-base max-lg:rounded-full"
          />
          {query ? (
            <button
              type="button"
              onClick={clearSearch}
              aria-label="Clear search"
              className="hit-44 absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-1.5 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/30"
            >
              <X aria-hidden="true" className="size-4" strokeWidth={2} />
            </button>
          ) : null}
        </div>

        <FilterPanel
          value={panelValue}
          defaults={PANEL_DEFAULTS}
          onSave={savePanel}
          count={countPanel}
          iconOnly
        >
          {(draft, setDraft) => (
            <ExploreFilterFields value={draft} onChange={setDraft} signedIn={signedIn} />
          )}
        </FilterPanel>
      </div>

      {q.length === 1 ? (
        <p className="mt-3 text-xs text-muted-foreground">Keep typing.</p>
      ) : null}

      {/* ---------- browse ----------
          Hidden, not unmounted, during a search or while the catalog grid
          shows: clearing either brings the rails back as they were, with no
          refetch. The watched choice dims or hides here, as on View more
          and the top lists. Search results only mark what is watched, since
          a search is for one title. */}
      <div
        hidden={active || browsing}
        data-dim-watched={browse.watched === "dim" ? "" : undefined}
        className="mt-10 flex flex-col gap-10"
      >
        {RAILS.map((rail, i) => (
          <CatalogRail
            // A fresh fetch, with its skeleton, when anime goes in or out.
            key={`${rail.slug}:${anime}`}
            rail={rail}
            anime={anime}
            watched={browse.watched}
            first={i === 0}
          />
        ))}

        {/* The first ten of each top list, films and series side by side on
            a wide screen, one after the other on a phone. */}
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-6">
          <section>
            <SectionHeader
              title="Top films"
              action={{ label: "View all", href: "/explore/top-100-films" }}
              className="mb-4"
            />
            <RankingList kind="movies" limit={10} />
          </section>
          <section>
            <SectionHeader
              title="Top series"
              action={{ label: "View all", href: "/explore/top-100-tv" }}
              className="mb-4"
            />
            <RankingList kind="tv" limit={10} />
          </section>
        </div>
      </div>

      {browsing ? (
        // ---------- catalog ----------
        <CatalogGrid
          filters={filters}
          anime={anime}
          watched={browse.watched}
          onMedia={setMedia}
          onClear={clearFilters}
        />
      ) : null}

      {active ? (
        // ---------- results ----------
        <div className="mt-6">
          <Tabs value={tab} onValueChange={(v) => setTab(v as ResultTab)}>
            <TabsList variant="line">
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="movie">Films</TabsTrigger>
              <TabsTrigger value="tv">TV</TabsTrigger>
              <TabsTrigger value="person">People</TabsTrigger>
            </TabsList>
          </Tabs>

          {searchState.kind === "searching" ? (
            <div className="mt-6 grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7">
              {Array.from({ length: 7 }).map((_, i) => (
                <Skeleton key={i} className="aspect-[2/3] rounded-art" />
              ))}
            </div>
          ) : searchState.kind === "error" ? (
            <div className="mt-12 text-center">
              <p className="text-[15px] font-semibold text-foreground">
                Search is not responding.
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Something went wrong on Klyvi&apos;s end.
              </p>
              <Button
                className="mt-5"
                onClick={() => setRetryNonce((n) => n + 1)}
              >
                Try again
              </Button>
            </div>
          ) : view && visibleCount === 0 ? (
            <EmptyState
              icon={SearchX}
              title={`Nothing found for "${q}"`}
              body={
                filterCount > 0
                  ? "Nothing matches with these filters. Loosen them, or check the spelling."
                  : "Check the spelling, or try a shorter search."
              }
              action={
                filterCount > 0
                  ? { label: "Clear filters", onClick: clearFilters }
                  : { label: "Clear search", onClick: clearSearch }
              }
              className="mt-4"
            />
          ) : view ? (
            <>
              <p
                data-numeric
                className="mt-4 font-mono text-xs text-muted-foreground"
              >
                {visibleCount} {visibleCount === 1 ? "result" : "results"}
              </p>

              {(tab === "all" || tab === "movie") && view.movies.length > 0 ? (
                <ResultGrid
                  heading={tab === "all" ? "Films" : null}
                  items={view.movies}
                />
              ) : null}

              {(tab === "all" || tab === "tv") && view.tv.length > 0 ? (
                <ResultGrid
                  heading={tab === "all" ? "TV" : null}
                  items={view.tv}
                />
              ) : null}

              {(tab === "all" || tab === "person") &&
              view.people.length > 0 ? (
                <PeopleGrid
                  heading={tab === "all" ? "People" : null}
                  people={view.people}
                />
              ) : null}
            </>
          ) : null}
        </div>
      ) : null}
    </main>
  );
}

/**
 * One browse rail. It owns its fetch and skeleton, so a slow list does not
 * hold back the others and a failed one says so in place while the rest
 * stay up.
 */
/** Cards the first rail shows on a wide screen before it scrolls. */
const FIRST_SCREEN = 7;

function CatalogRail({
  rail,
  anime,
  watched,
  first,
}: {
  rail: Rail;
  anime: boolean;
  watched: WatchedFilter;
  first: boolean;
}) {
  const [state, setState] = React.useState<RailState>({ kind: "loading" });
  /** Bumped by Try again to refetch just this rail. */
  const [attempt, setAttempt] = React.useState(0);

  React.useEffect(() => {
    const ac = new AbortController();
    rail
      .load(ac.signal, { anime })
      .then((items) => setState({ kind: "ready", items }))
      .catch((e) => {
        if (e instanceof DOMException && e.name === "AbortError") return;
        setState({ kind: "error" });
      });
    return () => ac.abort();
  }, [rail, anime, attempt]);

  const seen = useWatched();
  const action = { label: "View more", href: `/explore/browse/${rail.slug}` };
  const items =
    state.kind === "ready" ? visibleTitles(state.items, watched, seen, (m) => m) : [];

  if (state.kind === "ready" && items.length === 0) {
    return (
      <section>
        <SectionHeader title={rail.title} action={action} className="mb-4" />
        <p className="rounded-lg bg-card p-6 text-center text-sm text-muted-foreground ring-1 ring-foreground/10">
          {state.items.length > 0
            ? "You have seen every title on this list. Show watched titles in Filters to see them again."
            : "This list is empty right now. It refreshes as the catalog does."}
        </p>
      </section>
    );
  }

  if (state.kind === "error") {
    return (
      <section>
        <SectionHeader title={rail.title} action={action} className="mb-4" />
        <div className="rounded-lg bg-card p-6 text-center ring-1 ring-foreground/10">
          <p className="text-sm text-muted-foreground">
            Could not load this list right now.
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => {
              setState({ kind: "loading" });
              setAttempt((n) => n + 1);
            }}
          >
            Try again
          </Button>
        </div>
      </section>
    );
  }

  return (
    <MediaRail title={rail.title} action={action}>
      {state.kind === "loading"
        ? Array.from({ length: 7 }).map((_, i) => (
            <PosterCardSkeleton key={i} variant="below" />
          ))
        : items.map((m, i) => (
            <PosterCard
              key={`${m.mediaType}-${m.tmdbId}`}
              media={m}
              variant="below"
              eager={first && i < FIRST_SCREEN}
            />
          ))}
    </MediaRail>
  );
}

/** One choice from a row of chips. Pressing the chosen chip again keeps
 *  it, so the row always has one on. */
function ChipChoice<V extends string>({
  label,
  options,
  value,
  onChange,
  children,
}: {
  label: string;
  options: { value: V; label: string }[];
  value: V;
  onChange: (next: V) => void;
  /** More controls for the same field, under the chips. */
  children?: React.ReactNode;
}) {
  return (
    <FilterField label={label}>
      <ToggleGroup
        value={[value]}
        onValueChange={(v: unknown[]) => {
          const next = options.find((o) => o.value === v.at(-1));
          if (next) onChange(next.value);
        }}
        variant="outline"
        size="sm"
        // Named by the field around it, so it is not read out twice.
        className="w-full flex-wrap"
      >
        {options.map((o) => (
          <ToggleGroupItem
            key={o.value}
            value={o.value}
            className={CHIP}
          >
            {o.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {children}
    </FilterField>
  );
}

/** Chip classes shared by every row in the panel: a clear edge when on,
 *  and the 44px floor on touch screens. */
const CHIP = "aria-pressed:border-foreground/40 max-lg:h-11 max-lg:px-4";

/** Any number of genres, all of which a title needs. Any genre clears
 *  them, and stays on while none is picked. */
function GenreChoice({
  value,
  onChange,
}: {
  value: string[];
  onChange: (next: string[]) => void;
}) {
  const full = value.length >= MAX_GENRES;
  return (
    <FilterField label="Genre" hint="A title needs every genre you pick.">
      <ToggleGroup
        multiple
        value={value.length === 0 ? ["all"] : value}
        onValueChange={(v: unknown[]) => {
          const picked = v.filter((x): x is string => typeof x === "string");
          if (picked.at(-1) === "all") return onChange([]);
          onChange(picked.filter((x) => GENRES.some((g) => g.value === x)));
        }}
        variant="outline"
        size="sm"
        // Named by the field around it, so it is not read out twice.
        className="w-full flex-wrap"
      >
        <ToggleGroupItem value="all" className={CHIP}>
          Any genre
        </ToggleGroupItem>
        {GENRES.map((g) => (
          <ToggleGroupItem
            key={g.value}
            value={g.value}
            disabled={full && !value.includes(g.value)}
            className={CHIP}
          >
            {g.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </FilterField>
  );
}

/** One end of a custom span of years: four digits or empty. */
function YearInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number | null;
  onChange: (next: number | null) => void;
}) {
  const id = React.useId();
  const [touched, setTouched] = React.useState(false);
  const wrong = value != null && (value < MIN_YEAR || value > MAX_YEAR);
  // A year half typed is not wrong yet, only once four digits are in or
  // the field is left.
  const shown = wrong && (value >= 1000 || touched);
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        maxLength={4}
        placeholder="Any"
        value={value == null ? "" : String(value)}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
          onChange(digits ? Number(digits) : null);
        }}
        onBlur={() => setTouched(true)}
        aria-invalid={shown || undefined}
        className="max-lg:h-11"
      />
    </div>
  );
}

/** The custom span under the year chips. Either end may stay open. */
function YearSpan({
  from,
  to,
  onChange,
}: {
  from: number | null;
  to: number | null;
  onChange: (patch: { yearFrom?: number | null; yearTo?: number | null }) => void;
}) {
  const wrong = [from, to].some(
    (y) => y != null && y >= 1000 && (y < MIN_YEAR || y > MAX_YEAR)
  );
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-3">
        <YearInput label="From" value={from} onChange={(yearFrom) => onChange({ yearFrom })} />
        <YearInput label="To" value={to} onChange={(yearTo) => onChange({ yearTo })} />
      </div>
      <p className={cn("text-xs", wrong ? "text-destructive" : "text-muted-foreground")}>
        {wrong
          ? `Years run from ${MIN_YEAR} to ${MAX_YEAR}.`
          : "Leave one end empty to keep it open."}
      </p>
    </div>
  );
}

/** The Filters on Explore: genre, year and sort, which browse the catalog
 *  or narrow a search, then the lists' watched and anime choices, the same
 *  as on View more. */
function ExploreFilterFields({
  value,
  onChange,
  signedIn,
}: {
  value: PanelValue;
  onChange: (next: PanelValue) => void;
  signedIn: boolean;
}) {
  const set = (patch: Partial<Filters>) =>
    onChange({ ...value, explore: { ...value.explore, ...patch } });
  return (
    <>
      <p className="-mb-2 text-xs text-muted-foreground">
        With no search, these browse the whole catalog. With one, they narrow
        what it finds.
      </p>
      <GenreChoice
        value={value.explore.genres}
        onChange={(genres) => set({ genres })}
      />
      <ChipChoice
        label="Year"
        options={DECADES}
        value={value.explore.decade}
        onChange={(decade) => set({ decade })}
      >
        {value.explore.decade === "custom" ? (
          <YearSpan
            from={value.explore.yearFrom}
            to={value.explore.yearTo}
            onChange={set}
          />
        ) : null}
      </ChipChoice>
      <ChipChoice
        label="Sort by"
        options={SORTS}
        value={value.explore.sort}
        onChange={(sort) => set({ sort })}
      />
      <Separator />
      <p className="-mb-2 text-xs text-muted-foreground">
        {signedIn
          ? "Watched and anime apply to the lists, not to a search."
          : "Anime applies to the lists, not to a search."}
      </p>
      <BrowseFilterFields
        value={value.browse}
        onChange={(browse) => onChange({ ...value, browse })}
        signedIn={signedIn}
      />
    </>
  );
}

function ResultGrid({
  heading,
  items,
}: {
  heading: string | null;
  items: MediaSummary[];
}) {
  return (
    <section className="mt-5">
      {heading ? (
        <h2 className="mb-3 text-xs font-medium tracking-[0.12em] uppercase text-muted-foreground">
          {heading}
        </h2>
      ) : null}
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7">
        {items.map((m) => (
          <PosterCard
            key={`${m.mediaType}-${m.tmdbId}`}
            media={m}
            variant="below"
          />
        ))}
      </div>
    </section>
  );
}

/**
 * People render as a quiet list, not poster cards: there is no person detail
 * page yet, so these rows are informational rather than navigational.
 */
function PeopleGrid({
  heading,
  people,
}: {
  heading: string | null;
  people: PersonResult[];
}) {
  return (
    <section className="mt-5">
      {heading ? (
        <h2 className="mb-3 text-xs font-medium tracking-[0.12em] uppercase text-muted-foreground">
          People
        </h2>
      ) : null}
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {people.map((p) => (
          <li
            key={p.tmdbId}
            className="flex items-center gap-3 rounded-lg bg-card px-3 py-2.5 ring-1 ring-foreground/10"
          >
            <Avatar className="size-10">
              {p.profilePath ? (
                <AvatarImage
                  src={`https://image.tmdb.org/t/p/w185${p.profilePath}`}
                  alt=""
                />
              ) : null}
              <AvatarFallback className="text-xs">
                {p.name.charAt(0)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-foreground">
                {p.name}
              </p>
              {p.knownFor.length > 0 ? (
                <p className="truncate text-xs text-muted-foreground">
                  {p.knownFor.slice(0, 3).join(", ")}
                </p>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
