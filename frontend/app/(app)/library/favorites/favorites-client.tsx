"use client";

import * as React from "react";
import { Heart } from "lucide-react";

import { EmptyState } from "@/components/klyvi/empty-state";
import { PersonFace } from "@/components/klyvi/person-face";
import { PosterCard } from "@/components/klyvi/poster-card";
import { SectionHeader } from "@/components/klyvi/section-header";
import { LibraryNav } from "@/components/library/library-nav";
import { Button } from "@/components/ui/button";
import { PosterCardSkeleton } from "@/components/klyvi/skeletons";
import { listFavoritePeople } from "@/lib/api/favorites";
import { listTracking } from "@/lib/api/tracking";
import type { FavoritePerson, LibraryEntry } from "@/lib/types";

type State =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "ready"; favorites: LibraryEntry[]; people: FavoritePerson[] | null };

/**
 * Favorites: the entries the user has marked, from the tracking list's
 * `favorite` flag, sorted highest-rated first, unrated last. Then the people
 * they have hearted, the newest first. Null when only the people failed.
 */
export function FavoritesClient() {
  const [state, setState] = React.useState<State>({ kind: "loading" });
  /** Bumped by the error state's Try again to refetch. */
  const [attempt, setAttempt] = React.useState(0);

  React.useEffect(() => {
    let live = true;
    Promise.all([listTracking(), listFavoritePeople().catch(() => null)])
      .then(([entries, people]) => {
        if (!live) return;
        setState({
          kind: "ready",
          people,
          favorites: entries
            .filter((e) => e.favorite)
            .sort((a, b) => (b.score ?? -1) - (a.score ?? -1)),
        });
      })
      .catch(() => {
        if (live) setState({ kind: "error" });
      });
    return () => {
      live = false;
    };
  }, [attempt]);

  function retry() {
    setState({ kind: "loading" });
    setAttempt((n) => n + 1);
  }

  if (state.kind === "loading") {
    return (
      <main className="mx-auto w-full max-w-[1400px] px-4 py-8 md:px-6">
        <LibraryNav active="favorites" />
        <h1 className="text-3xl font-semibold tracking-tight">Favorites</h1>
        <div className="mt-8 grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
          {Array.from({ length: 8 }).map((_, i) => (
            <PosterCardSkeleton key={i} variant="compact" />
          ))}
        </div>
      </main>
    );
  }

  if (state.kind === "error") {
    return (
      <main className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col px-4 py-8 md:px-6">
        <LibraryNav active="favorites" />
        <h1 className="text-3xl font-semibold tracking-tight">Favorites</h1>
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <p className="text-[15px] font-semibold text-foreground">
            Could not load your favorites.
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Something went wrong on Klyvi&apos;s end.
          </p>
          <Button className="mt-5" onClick={retry}>
            Try again
          </Button>
        </div>
      </main>
    );
  }

  const { favorites, people } = state;
  /** Headings only when there is something to tell apart. */
  const both = favorites.length > 0 && (people == null || people.length > 0);

  return (
    <main className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col px-4 py-8 md:px-6">
      <LibraryNav active="favorites" />
        <h1 className="text-3xl font-semibold tracking-tight">Favorites</h1>

      {favorites.length === 0 && people?.length === 0 ? (
        <div className="flex flex-1 items-center justify-center">
          <EmptyState
            icon={Heart}
            title="No favorites yet"
            body="Tap the heart on a film, a season or a person and it lands here."
            action={{ label: "Find something to watch", href: "/find" }}
          />
        </div>
      ) : (
        <>
          {favorites.length > 0 ? (
            <section className="mt-8">
              {both ? <SectionHeader title="Films and series" className="mb-4" /> : null}
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
                {favorites.map((e) => (
                  <PosterCard
                    key={e.mediaId}
                    media={e}
                    variant="below"
                    score={e.score}
                  />
                ))}
              </div>
            </section>
          ) : null}
          {people == null ? (
            <section className="mt-8">
              <SectionHeader title="People" className="mb-4" />
              <p className="text-sm text-muted-foreground">
                Could not load the people. Reload to try again.
              </p>
            </section>
          ) : people.length > 0 ? (
            <section className="mt-8">
              <SectionHeader title="People" className="mb-4" />
              <ul className="grid grid-cols-3 gap-x-3 gap-y-6 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-9">
                {people.map((p) => (
                  <li key={p.id}>
                    <PersonFace id={p.id} name={p.name} photo={p.profilePath} />
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      )}
    </main>
  );
}
