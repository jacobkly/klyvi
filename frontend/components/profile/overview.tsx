"use client";

import Link from "next/link";
import * as React from "react";

import { ActivityHeatmap } from "@/components/profile/activity-heatmap";
import { useProfile } from "@/components/profile/profile-shell";
import {
  statsProgress,
  statsRemainingText,
} from "@/components/profile/stats-threshold";
import { PersonFace } from "@/components/klyvi/person-face";
import { PosterCard } from "@/components/klyvi/poster-card";
import { TasteTags } from "@/components/klyvi/taste-tags";
import { SectionHeader } from "@/components/klyvi/section-header";
import { Skeleton } from "@/components/ui/skeleton";
import { recentActivity } from "@/lib/library-filter";
import { mediaHref } from "@/lib/media-href";
import { usePref } from "@/lib/local-prefs";
import { formatScore, type ScoringSystem } from "@/lib/score";
import {
  STATUS_LABELS,
  type LibraryEntry,
  type TrackingStatus,
} from "@/lib/types";

/** Days with something logged before the heatmap says anything. Below this it
 *  is a wall of empty squares. */
const HEATMAP_MIN_DAYS = 7;

/** "Completed Dune: Part Two", "Rated Parasite 94", "Rated Up: liked it". */
function activityLine(e: LibraryEntry, system: ScoringSystem): string {
  // A show's seasons share its title, so the line names the season (#75).
  const name =
    e.mediaType === "season" && e.seasonNumber != null
      ? `${e.title} Season ${e.seasonNumber}`
      : e.title;
  if (e.score != null) {
    return system === "smiley"
      ? `Rated ${name}: ${formatScore(e.score, system).toLowerCase()}`
      : `Rated ${name} ${formatScore(e.score, system)}`;
  }
  return `${STATUS_LABELS[e.status]}: ${name}`;
}

function relativeTime(iso: string): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "";
  const days = Math.floor((Date.now() - t) / 86_400_000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  return months === 1 ? "a month ago" : `${months} months ago`;
}

export function ProfileOverview() {
  const data = useProfile();
  const [activityFeed] = usePref("activityFeed");
  const [scoringSystem] = usePref("scoringSystem");
  if (!data) return null;
  const { entries, taste, stats, rated } = data;

  const scored = entries.filter((e) => e.score != null);
  const mean = scored.length
    ? Math.round(scored.reduce((n, e) => n + (e.score ?? 0), 0) / scored.length)
    : null;

  const kpis: { label: string; value: string }[] = [
    { label: "Tracked", value: String(entries.length) },
    {
      label: "Rated",
      value: rated ? `${rated.count}${rated.more ? "+" : ""}` : "–",
    },
    { label: "Mean score", value: mean != null ? String(mean) : "–" },
    {
      label: "Completed",
      value: String(entries.filter((e) => e.status === "completed").length),
    },
    {
      label: "Days watched",
      value: stats ? stats.kpis.daysWatched.toFixed(1) : "–",
    },
    {
      label: "Days planned",
      value: stats ? stats.kpis.daysPlanned.toFixed(1) : "–",
    },
  ];

  const statuses: TrackingStatus[] = [
    "watching",
    "rewatching",
    "paused",
    "completed",
    "planning",
    "dropped",
  ];

  const highlights = [...scored]
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
    .slice(0, 8);

  const favorites = entries
    .filter((e) => e.favorite)
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1))
    .slice(0, 8);

  const people = (data.people ?? []).slice(0, 8);

  const activity = recentActivity(entries, activityFeed, 8);

  // The genre overview is a preview of Stats, so it waits for the same
  // threshold the Stats tab does.
  const progress = statsProgress(entries);
  const activeDays = stats?.activity.filter((d) => d.count > 0).length ?? 0;
  const showHeatmap = activeDays >= HEATMAP_MIN_DAYS;
  const topGenres = stats?.genres.slice(0, 5) ?? [];
  const maxGenre = Math.max(1, ...topGenres.map((g) => g.count));

  return (
    <div className="grid gap-x-10 gap-y-10 py-8 lg:grid-cols-[1fr_360px]">
      <div className="min-w-0">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {kpis.map((k) => (
            <div
              key={k.label}
              className="rounded-lg bg-card p-4 ring-1 ring-foreground/10"
            >
              <p data-numeric className="font-mono text-2xl text-violet-text">
                {k.value}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{k.label}</p>
            </div>
          ))}
        </div>

        {stats === undefined ? (
          <section className="mt-10">
            <SectionHeader title="Activity" className="mb-4" />
            <Skeleton className="h-28 rounded-lg" />
          </section>
        ) : stats && showHeatmap ? (
          <section className="mt-10">
            <SectionHeader title="Activity" className="mb-4" />
            <ActivityHeatmap activity={stats.activity} />
          </section>
        ) : null}

        {!progress.unlocked ? (
          <section className="mt-10">
            <SectionHeader title="Stats" className="mb-4" />
            <p className="text-sm text-muted-foreground">
              {statsRemainingText(progress.remaining)} and your stats fill in.
            </p>
          </section>
        ) : topGenres.length > 0 ? (
          <section className="mt-10">
            <SectionHeader
              title="Genre overview"
              action={{ label: "Full stats", href: "/profile/stats" }}
              className="mb-4"
            />
            <div className="flex flex-col gap-2">
              {topGenres.map((g) => (
                <div key={g.name} className="flex items-center gap-3">
                  <span className="w-28 shrink-0 text-sm text-muted-foreground">
                    {g.name}
                  </span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-chart-3"
                      style={{ width: `${(g.count / maxGenre) * 100}%` }}
                      aria-hidden="true"
                    />
                  </div>
                  <span
                    data-numeric
                    className="w-8 shrink-0 text-right font-mono text-xs text-muted-foreground"
                  >
                    {g.count}
                  </span>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {entries.length > 0 ? (
          <section className="mt-10">
            <SectionHeader
              title="Favorites"
              action={
                favorites.length > 0
                  ? { label: "View all", href: "/library/favorites" }
                  : undefined
              }
              className="mb-4"
            />
            {favorites.length > 0 ? (
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
                {favorites.map((e) => (
                  <PosterCard key={e.mediaId} media={e} variant="compact" />
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Tap the heart on a title you track and it shows up here.
              </p>
            )}
          </section>
        ) : null}

        {people.length > 0 ? (
          <section className="mt-10">
            <SectionHeader
              title="Favorite people"
              action={{ label: "View all", href: "/library/favorites" }}
              className="mb-4"
            />
            <ul className="grid grid-cols-4 gap-3 sm:grid-cols-6 md:grid-cols-8">
              {people.map((p) => (
                <li key={p.id}>
                  <PersonFace id={p.id} name={p.name} photo={p.profilePath} />
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {highlights.length > 0 ? (
          <section className="mt-10">
            <SectionHeader
              title="Highest rated"
              action={{ label: "View library", href: "/library" }}
              className="mb-4"
            />
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
              {highlights.map((e) => (
                <PosterCard key={e.mediaId} media={e} variant="compact" />
              ))}
            </div>
          </section>
        ) : null}
      </div>

      <aside className="min-w-0">
        <section>
          <SectionHeader title="Your taste" className="mb-4" />
          {taste === undefined ? (
            <div className="flex flex-wrap gap-1.5">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-5 w-20 rounded-full" />
              ))}
            </div>
          ) : taste && taste.length > 0 ? (
            <TasteTags tags={taste} />
          ) : (
            <p className="text-sm text-muted-foreground">
              Klyvi cannot describe your taste yet. Rate a few films and the
              picture forms here.
            </p>
          )}
        </section>

        <section className="mt-10">
          <SectionHeader title="Breakdown" className="mb-4" />
          {entries.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nothing tracked yet. The breakdown appears with your first
              entry.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {statuses.map((s) => {
                const count = entries.filter((e) => e.status === s).length;
                const pct = entries.length
                  ? Math.round((count / entries.length) * 100)
                  : 0;
                return (
                  <div key={s} className="flex items-center gap-3">
                    <span className="w-24 shrink-0 text-sm text-muted-foreground">
                      {STATUS_LABELS[s]}
                    </span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: `var(--status-${s === "rewatching" ? "watching" : s})`,
                        }}
                        aria-hidden="true"
                      />
                    </div>
                    <span
                      data-numeric
                      className="w-8 shrink-0 text-right font-mono text-xs text-muted-foreground"
                    >
                      {count}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="mt-10">
          <SectionHeader title="Recent activity" className="mb-4" />
          {activity.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Track something and it shows up here.
            </p>
          ) : (
            <ol aria-label="Recent activity" className="flex flex-col gap-2.5">
              {activity.map((e) => (
                <li
                  key={`${e.mediaId}-${e.updatedAt}`}
                  className="flex items-baseline justify-between gap-3"
                >
                  <Link
                    href={mediaHref(e)}
                    className="min-w-0 truncate rounded-sm text-sm text-foreground outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/30"
                  >
                    {activityLine(e, scoringSystem)}
                  </Link>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {relativeTime(e.updatedAt)}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </aside>
    </div>
  );
}
