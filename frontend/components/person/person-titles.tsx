"use client";

import * as React from "react";
import { Film } from "lucide-react";

import { EmptyState } from "@/components/klyvi/empty-state";
import { PosterCard } from "@/components/klyvi/poster-card";
import { SectionHeader } from "@/components/klyvi/section-header";
import { PERSON_GRID } from "@/components/person/person-grid";
import { useMine } from "@/components/person/person-mine";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  arrange,
  mineByTitle,
  PERSON_SORTS,
  ROLE_LABELS,
  roleCounts,
  roleKinds,
  rolesText,
  titleKey,
  type Mine,
  type PersonSort,
  type RoleTab,
} from "@/lib/person";
import type { PersonTitle } from "@/lib/types";

/** Posters in the first screen of a wide window. */
const FIRST_ROW = 6;

const NONE: Map<string, Mine> = new Map();

/** How many titles a tab holds, beside its name. */
function Count({ n }: { n: number }) {
  return (
    <span data-numeric className="font-mono text-xs text-muted-foreground">
      {n}
    </span>
  );
}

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
  const [tab, setTab] = React.useState<RoleTab>("all");
  const [sort, setSort] = React.useState<PersonSort>("popular");
  const state = useMine();
  const mine = React.useMemo(
    () => (state.kind === "ready" ? mineByTitle(state.entries) : NONE),
    [state]
  );

  const kinds = roleKinds(titles);
  const counts = roleCounts(titles);
  const shown = arrange(titles, tab, sort);

  return (
    <section>
      <SectionHeader title="Films and series" className="mb-4" />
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
            <div className="mb-4 flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-2">
              {kinds.length > 1 ? (
                <Tabs
                  value={tab}
                  onValueChange={(v) => setTab(v as RoleTab)}
                  className="min-w-0 max-w-full"
                >
                  {/* The padding keeps the underline inside the scroller. */}
                  <div className="no-scrollbar overflow-x-auto overscroll-x-contain pb-1.5">
                    <TabsList variant="line" aria-label="What they did">
                      <TabsTrigger value="all">
                        All <Count n={counts.all} />
                      </TabsTrigger>
                      {kinds.map((k) => (
                        <TabsTrigger key={k} value={k}>
                          {ROLE_LABELS[k]} <Count n={counts[k]} />
                        </TabsTrigger>
                      ))}
                    </TabsList>
                  </div>
                </Tabs>
              ) : (
                <p className="text-sm text-muted-foreground">
                  <span data-numeric className="font-mono">
                    {titles.length}
                  </span>{" "}
                  titles
                </p>
              )}
              <Select
                value={sort}
                onValueChange={(v) => setSort(v as PersonSort)}
                items={PERSON_SORTS}
                modal={false}
              >
                <SelectTrigger aria-label="Sort by" className="hit-44 relative">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(PERSON_SORTS).map(([key, label]) => (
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
              const m = mine.get(titleKey(t));
              // Sorted by rating, the card says the rating.
              const average =
                sort === "rated" && t.voteAverage != null
                  ? `${Math.round(t.voteAverage * 10)} average`
                  : null;
              return (
                <li key={titleKey(t)}>
                  <PosterCard
                    media={t}
                    variant="below"
                    kind={t.mediaType === "tv" ? "Series" : undefined}
                    status={m?.status}
                    score={m?.score}
                    note={
                      [average, rolesText(t, tab)].filter(Boolean).join(" · ") || undefined
                    }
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
