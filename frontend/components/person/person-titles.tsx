"use client";

import * as React from "react";
import { Film } from "lucide-react";

import { useSession } from "@/components/auth/auth-provider";
import { EmptyState } from "@/components/klyvi/empty-state";
import { PosterCard } from "@/components/klyvi/poster-card";
import { SectionHeader } from "@/components/klyvi/section-header";
import { PERSON_GRID } from "@/components/person/person-grid";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { listTracking } from "@/lib/api/tracking";
import type { LibraryEntry, PersonTitle, TrackingStatus } from "@/lib/types";

type Kind = "all" | "movie" | "tv";
type Sort = "popular" | "newest";
const SORTS: Record<Sort, string> = { popular: "Most popular", newest: "Newest" };

/** Posters in the first screen of a wide window. */
const FIRST_ROW = 6;

/** The API reads at most this many ids in one tracking request. */
const IDS_PER_REQUEST = 100;

type Mine = { status: TrackingStatus; score: number | null };

function keyOf(t: { mediaType: string; tmdbId: number }): string {
  return `${t.mediaType}:${t.tmdbId}`;
}

/** Filtered and sorted. The API sends the most popular first, and that order
 *  also breaks a tie within a year. A title with no year goes last. */
export function arrange(titles: PersonTitle[], kind: Kind, sort: Sort): PersonTitle[] {
  const shown = kind === "all" ? titles : titles.filter((t) => t.mediaType === kind);
  if (sort === "popular") return shown;
  return [...shown].sort((a, b) => (b.year ?? 0) - (a.year ?? 0));
}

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
      out.set(keyOf(e), { status: e.status, score: e.score });
    } else if (!seen.has(e.tmdbId)) {
      seen.add(e.tmdbId);
      if (e.status !== "completed") {
        out.set(`tv:${e.tmdbId}`, { status: e.status, score: null });
      }
    }
  }
  return out;
}

function useMine(titles: PersonTitle[]): Map<string, Mine> {
  const { user } = useSession();
  const userId = user?.id ?? null;
  const [mine, setMine] = React.useState<Map<string, Mine>>(new Map());

  React.useEffect(() => {
    if (!userId || titles.length === 0) return;
    let cancelled = false;
    const ids = [...new Set(titles.map((t) => t.tmdbId))];
    const requests = [];
    for (let i = 0; i < ids.length; i += IDS_PER_REQUEST) {
      requests.push(listTracking({ tmdbIds: ids.slice(i, i + IDS_PER_REQUEST) }));
    }
    Promise.all(requests)
      .then((pages) => {
        if (!cancelled) setMine(mineByTitle(pages.flat()));
      })
      // Statuses are a layer on the grid. Without them it still reads.
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [userId, titles]);

  return userId ? mine : EMPTY;
}

const EMPTY: Map<string, Mine> = new Map();

/** Everything the person made or was in that Klyvi holds: the main thing on
 *  their page. */
export function PersonTitles({
  name,
  titles,
  total,
}: {
  name: string;
  titles: PersonTitle[];
  /** All of them. More than `titles` when the API stopped at its cap. */
  total: number;
}) {
  const [kind, setKind] = React.useState<Kind>("all");
  const [sort, setSort] = React.useState<Sort>("popular");
  const mine = useMine(titles);

  const films = titles.filter((t) => t.mediaType === "movie").length;
  const mixed = films > 0 && films < titles.length;
  const shown = arrange(titles, kind, sort);

  return (
    <section>
      <SectionHeader title="On Klyvi" className="mb-4" />
      {titles.length === 0 ? (
        <EmptyState
          icon={Film}
          title="Nothing here yet"
          body={`Klyvi does not hold a film or series with ${name} so far.`}
          action={{ label: "Explore the catalog", href: "/explore" }}
        />
      ) : (
        <>
          {/* Controls only where they would change something. */}
          {titles.length > 1 ? (
            <div className="mb-4 flex min-h-11 flex-wrap items-center justify-between gap-3">
              {mixed ? (
                <Tabs value={kind} onValueChange={(v) => setKind(v as Kind)}>
                  <TabsList variant="line" aria-label="Show">
                    <TabsTrigger value="all">All</TabsTrigger>
                    <TabsTrigger value="movie">Films</TabsTrigger>
                    <TabsTrigger value="tv">Series</TabsTrigger>
                  </TabsList>
                </Tabs>
              ) : (
                <p className="text-sm text-muted-foreground">
                  <span data-numeric className="font-mono">
                    {titles.length}
                  </span>{" "}
                  {films > 0 ? "films" : "series"}
                </p>
              )}
              <Select
                value={sort}
                onValueChange={(v) => setSort(v as Sort)}
                items={SORTS}
                modal={false}
              >
                <SelectTrigger aria-label="Sort by" className="hit-44 relative">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(SORTS).map(([key, label]) => (
                    <SelectItem key={key} value={key}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}

          <ul aria-label={`Titles with ${name}`} className={PERSON_GRID}>
            {shown.map((t, i) => {
              const m = mine.get(keyOf(t));
              return (
                <li key={keyOf(t)}>
                  <PosterCard
                    media={t}
                    variant="below"
                    kind={t.mediaType === "tv" ? "Series" : undefined}
                    status={m?.status}
                    score={m?.score}
                    note={t.roles.join(", ") || undefined}
                    eager={i < FIRST_ROW}
                  />
                </li>
              );
            })}
          </ul>

          {total > titles.length ? (
            <p className="mt-6 text-sm text-muted-foreground">
              These are the{" "}
              <span data-numeric className="font-mono">
                {titles.length}
              </span>{" "}
              most popular of{" "}
              <span data-numeric className="font-mono">
                {total}
              </span>
              .
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}
