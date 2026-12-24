"use client";

import * as React from "react";
import { SearchX } from "lucide-react";

import { PagedGrid } from "@/components/explore/browse-client";
import { EmptyState } from "@/components/klyvi/empty-state";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { discoverPage, type DiscoverQuery } from "@/lib/api/discover";
import {
  describeCatalog,
  genreQuery,
  yearRange,
  type CatalogKind,
} from "@/lib/explore-filters";
import type { ExploreFilters, WatchedFilter } from "@/lib/local-prefs";

/** TMDB serves no list past page 500, and the API clamps there. */
const LAST_PAGE = 500;

function orList(words: string[]): string {
  if (words.length <= 1) return words.join("");
  return `${words.slice(0, -1).join(", ")} or ${words.at(-1)}`;
}

/**
 * Explore with a filter set and no search: the whole catalog by genre,
 * years and sort, films or series, in one grid that loads as it scrolls.
 * It stands in for the rails until the filters are cleared.
 */
export function CatalogGrid({
  filters,
  anime,
  watched,
  onMedia,
  onClear,
}: {
  filters: ExploreFilters;
  anime: boolean;
  watched: WatchedFilter;
  onMedia: (kind: CatalogKind) => void;
  onClear: () => void;
}) {
  const kind = filters.media;
  const other: CatalogKind = kind === "movie" ? "tv" : "movie";
  const { ids, missing } = genreQuery(filters.genres, kind);
  const { from, to } = yearRange(filters);
  const query: DiscoverQuery = {
    genres: ids,
    yearFrom: from,
    yearTo: to,
    sort: filters.sort,
    anime,
  };

  let body: React.ReactNode;
  if (missing.length > 0) {
    // A title needs every genre picked, so one the catalog lacks leaves
    // nothing. Say which, and offer the catalog that has it.
    const others = other === "movie" ? "films" : "series";
    const otherHasThem = genreQuery(filters.genres, other).missing.length === 0;
    body = (
      <EmptyState
        icon={SearchX}
        title={`${kind === "movie" ? "Films" : "Series"} have no ${orList(missing)} genre`}
        body={
          missing.length === 1
            ? `TMDB files ${missing[0]} under ${others} only. Switch, or take it out in Filters.`
            : `TMDB files these under ${others} only. Switch, or take them out in Filters.`
        }
        action={
          otherHasThem
            ? { label: other === "movie" ? "Show films" : "Show TV", onClick: () => onMedia(other) }
            : { label: "Clear filters", onClick: onClear }
        }
        className="mt-4"
      />
    );
  } else {
    body = (
      <CatalogPages
        // A new query starts a new list, from its first page.
        key={JSON.stringify([kind, query])}
        kind={kind}
        query={query}
        watched={watched}
        onClear={onClear}
      />
    );
  }

  return (
    <section aria-label="Catalog" className="mt-6">
      <div className="flex items-center justify-between gap-3">
        <Tabs value={kind} onValueChange={(v) => onMedia(v as CatalogKind)}>
          <TabsList variant="line">
            <TabsTrigger value="movie">Films</TabsTrigger>
            <TabsTrigger value="tv">TV</TabsTrigger>
          </TabsList>
        </Tabs>
        <Button variant="ghost" size="sm" className="relative hit-44" onClick={onClear}>
          Clear filters
        </Button>
      </div>
      <p aria-live="polite" className="mt-4 mb-4 text-sm text-muted-foreground">
        {describeCatalog(filters, kind)}
      </p>
      {body}
    </section>
  );
}

function CatalogPages({
  kind,
  query,
  watched,
  onClear,
}: {
  kind: CatalogKind;
  query: DiscoverQuery;
  watched: WatchedFilter;
  onClear: () => void;
}) {
  // Fixed for the life of this list: a new query keys a new one.
  const [q] = React.useState(query);
  const fetchPage = React.useCallback(
    async (page: number, signal?: AbortSignal) => {
      const p = await discoverPage(kind, q, page, signal);
      return { items: p.items, last: page >= Math.min(p.totalPages, LAST_PAGE) };
    },
    [kind, q]
  );
  return (
    <PagedGrid
      fetchPage={fetchPage}
      watched={watched}
      empty={{
        title: "Nothing matches these filters",
        body: "Try fewer genres or a wider span of years.",
      }}
      action={{ label: "Clear filters", onClick: onClear }}
    />
  );
}
