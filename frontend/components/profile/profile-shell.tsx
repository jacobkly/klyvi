"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as React from "react";
import { Settings as SettingsIcon } from "lucide-react";

import { useSession } from "@/components/auth/auth-provider";
import { AccountLinks } from "@/components/profile/account-links";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { listFavoritePeople } from "@/lib/api/favorites";
import { listInteractions } from "@/lib/api/interactions";
import { getFeed } from "@/lib/api/reco";
import { listTracking } from "@/lib/api/tracking";
import { getMyStats } from "@/lib/api/users";
import { tasteTags } from "@/lib/taste";
import type {
  FavoritePerson,
  Interaction,
  LibraryEntry,
  Reason,
  UserStats,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import { tmdbImage } from "@/lib/tmdb-image";

/** One section's data: undefined while it loads, null when it failed. */
export type Loaded<T> = T | null | undefined;

export type ProfileData = {
  entries: LibraryEntry[];
  /** The taste tags from the feed (lib/taste, as on home), the slowest call. */
  taste: Loaded<Reason[]>;
  /** Server-aggregated stats. */
  stats: Loaded<UserStats>;
  /** How many titles the user has rated, likes included. */
  rated?: Loaded<RatedCount>;
  /** The people they have hearted, the newest first. */
  people?: Loaded<FavoritePerson[]>;
};

/** `more` is set when the history was cut short, so the count is a floor. */
export type RatedCount = { count: number; more: boolean };

/** The most rows GET /v1/interactions sends. */
const RATED_ROWS_MAX = 1000;

/**
 * Titles rated anywhere. A like or a "not for me" is a rating that leaves no
 * score in the library, so the library alone counts too few. A title rated
 * twice counts once.
 */
function countRated(entries: LibraryEntry[], ratings: Interaction[]): RatedCount {
  const titles = new Set([
    ...entries
      .filter((e) => e.score != null)
      .map((e) => `${e.mediaType}-${e.mediaId}`),
    ...ratings.map((r) => `${r.mediaType}-${r.mediaId}`),
  ]);
  return { count: titles.size, more: ratings.length >= RATED_ROWS_MAX };
}

/** The best-rated title with art. With no scores yet, the latest title the
 *  user has started or seen, then the latest one they plan to. */
function bannerEntry(entries: LibraryEntry[]): LibraryEntry | undefined {
  const rank = (e: LibraryEntry) =>
    e.score ?? (e.status === "planning" ? -2 : -1);
  return entries
    .filter((e) => e.backdropPath)
    .sort(
      (a, b) => rank(b) - rank(a) || b.updatedAt.localeCompare(a.updatedAt)
    )[0];
}

const ProfileContext = React.createContext<ProfileData | null>(null);

/** Profile data once the library is in. Null before that, or if it failed. */
export function useProfile(): ProfileData | null {
  return React.useContext(ProfileContext);
}

function formatBirthday(iso: string): string | null {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return null;
  return new Date(t).toLocaleDateString(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

const TABS = [
  { href: "/profile", label: "Overview" },
  { href: "/profile/stats", label: "Stats" },
];

/**
 * The profile chrome shared by both tabs: full-bleed banner built from the
 * user's own library (the posters are the light source, so the
 * banner is artwork, not decoration), overlapping avatar, identity line,
 * and the tab row.
 *
 * The identity is the session's profile, never a second fetch. The library,
 * the feed, and the stats load separately: the tabs wait only for the
 * library, and the feed and stats fill their own sections as they land.
 */
export function ProfileShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { profile: me, loading: sessionLoading } = useSession();
  const [entries, setEntries] = React.useState<Loaded<LibraryEntry[]>>();
  const [taste, setTaste] = React.useState<Loaded<Reason[]>>();
  const [stats, setStats] = React.useState<Loaded<UserStats>>();
  const [ratings, setRatings] = React.useState<Loaded<Interaction[]>>();
  const [people, setPeople] = React.useState<Loaded<FavoritePerson[]>>();
  /** Bumped by the error state's Try again to refetch everything. */
  const [attempt, setAttempt] = React.useState(0);

  React.useEffect(() => {
    let live = true;
    listTracking().then(
      (v) => {
        if (live) setEntries(v);
      },
      () => {
        if (live) setEntries(null);
      }
    );
    getFeed().then(
      (v) => {
        if (live) setTaste(tasteTags(v));
      },
      () => {
        if (live) setTaste(null);
      }
    );
    getMyStats().then(
      (v) => {
        if (live) setStats(v);
      },
      () => {
        if (live) setStats(null);
      }
    );
    listInteractions({ kind: "rated", limit: RATED_ROWS_MAX }).then(
      (v) => {
        if (live) setRatings(v);
      },
      () => {
        if (live) setRatings(null);
      }
    );
    listFavoritePeople().then(
      (v) => {
        if (live) setPeople(v);
      },
      () => {
        if (live) setPeople(null);
      }
    );
    return () => {
      live = false;
    };
  }, [attempt]);

  function retry() {
    setEntries(undefined);
    setTaste(undefined);
    setStats(undefined);
    setRatings(undefined);
    setPeople(undefined);
    setAttempt((n) => n + 1);
  }

  const data = React.useMemo<ProfileData | null>(
    () =>
      entries
        ? {
            entries,
            taste,
            stats,
            rated: ratings ? countRated(entries, ratings) : ratings,
            people,
          }
        : null,
    [entries, taste, stats, ratings, people]
  );

  // The session's profile usually lands first. If it has not by the time
  // the library has, it failed, and the fallback name stands in rather than
  // a skeleton that never resolves.
  const identityReady =
    me != null || (!sessionLoading && entries !== undefined);
  const avatarSrc = me?.avatarUrl ?? null;
  const birthdayLine = me?.birthday ? formatBirthday(me.birthday) : null;
  // A set banner_url wins; otherwise one from the library stands in.
  // bannerUrl is a full URL, the backdrop is a TMDB path. Chosen only once
  // the identity is known, so a set banner never swaps in over artwork.
  const best = bannerEntry(entries ?? []);
  const bannerSrc = identityReady
    ? (me?.bannerUrl ?? tmdbImage(best?.backdropPath))
    : null;
  // Nothing to show, now that everything has loaded: the banner folds away
  // instead of leaving a blank band.
  const noBanner = identityReady && entries !== undefined && !bannerSrc;

  return (
    <main className="flex-1">
      {/* Banner: real artwork, dimmed so the identity line holds contrast. */}
      <div
        className={cn(
          "relative w-full overflow-hidden",
          noBanner ? "h-12" : "h-40 bg-card sm:h-52"
        )}
      >
        {bannerSrc ? (
          <>
            <Image
              src={bannerSrc}
              alt=""
              fill
              priority
              sizes="100vw"
              className="object-cover opacity-50"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-background/20 to-background" />
          </>
        ) : null}
      </div>

      <div className="mx-auto w-full max-w-[1400px] px-4 md:px-6">
        <div className="-mt-8 flex flex-wrap items-end justify-between gap-4">
          {identityReady ? (
            <div className="flex items-start gap-4">
              <Avatar className="size-24 ring-4 ring-background">
                {avatarSrc ? <AvatarImage src={avatarSrc} alt="" /> : null}
                <AvatarFallback className="text-2xl">
                  {(me?.username?.charAt(0) ?? "K").toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 pt-10">
                <h1 className="text-2xl font-semibold tracking-tight break-words">
                  {me?.username ?? "Your profile"}
                </h1>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {me?.bio ?? "Your taste, in one place."}
                  {birthdayLine ? (
                    <span className="text-muted-foreground/80">
                      {me?.bio ? " · " : ""}
                      Born {birthdayLine}
                    </span>
                  ) : null}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-4">
              <Skeleton className="size-24 rounded-full ring-4 ring-background" />
              <div className="pt-10">
                <Skeleton className="h-7 w-44 rounded-lg" />
                <Skeleton className="mt-2 h-4 w-32 rounded-lg" />
              </div>
            </div>
          )}
          <Link
            href="/settings"
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "hidden gap-2 md:inline-flex"
            )}
          >
            <SettingsIcon aria-hidden="true" data-icon="inline-start" />
            Settings
          </Link>
        </div>

        <AccountLinks />

        <nav aria-label="Profile" className="mt-6 flex gap-2">
          {TABS.map((t) => {
            const isActive = pathname === t.href;
            return (
              <Link
                key={t.href}
                href={t.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "tap-target inline-flex items-center rounded-full px-4 py-1.5 text-sm outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/30",
                  isActive
                    ? "bg-muted font-medium text-foreground"
                    : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                )}
              >
                {t.label}
              </Link>
            );
          })}
        </nav>

        {entries === undefined ? (
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-20 rounded-lg" />
            ))}
          </div>
        ) : data === null ? (
          <div className="py-16 text-center">
            <p className="text-[15px] font-semibold text-foreground">
              Could not load your profile.
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Something went wrong on Klyvi&apos;s end.
            </p>
            <Button className="mt-5" onClick={retry}>
              Try again
            </Button>
          </div>
        ) : (
          <ProfileContext.Provider value={data}>
            {children}
          </ProfileContext.Provider>
        )}
      </div>
    </main>
  );
}
