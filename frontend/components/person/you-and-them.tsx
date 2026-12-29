"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { ScoreValue } from "@/components/klyvi/score-value";
import { isWatched, useWatched } from "@/components/klyvi/watched-provider";
import { useMine } from "@/components/person/person-mine";
import { Skeleton } from "@/components/ui/skeleton";
import { mediaHref } from "@/lib/media-href";
import { youAndThem, type NextReason, type YouAndThem } from "@/lib/person";
import { tmdbImage } from "@/lib/tmdb-image";
import type { PersonTitle } from "@/lib/types";

const WHY: Record<NextReason, string> = {
  started: "You've started it",
  planned: "On your watchlist",
  popular: "The most popular one you haven't seen",
};

const LABEL = "text-xs text-muted-foreground";

/**
 * Where a title page says where to watch: how much of their work the reader
 * has seen, how they scored it, and the one to watch next. Signed out it still
 * has the place to start.
 */
export function YouAndThem({
  name,
  titles,
  today,
}: {
  name: string;
  titles: PersonTitle[];
  /** "2026-12-29", from the server so both renders agree. */
  today: string;
}) {
  const pathname = usePathname();
  const mine = useMine();
  const watched = useWatched();
  if (titles.length === 0) return null;

  const you = youAndThem(
    titles,
    mine.kind === "ready" ? mine.entries : [],
    (t) => mine.kind === "ready" && isWatched(watched, t.mediaType, t.tmdbId),
    today
  );

  return (
    <section aria-label={`You and ${name}`}>
      <h2 className="mb-3 text-xs font-medium tracking-[0.12em] uppercase text-muted-foreground">
        You and them
      </h2>
      {mine.kind === "loading" ? (
        <div aria-hidden="true" className="flex flex-col gap-4">
          <Skeleton className="h-10 w-full rounded-lg" />
          <Skeleton className="h-24 w-full rounded-lg" />
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {mine.kind === "ready" ? (
            <Seen you={you} unreleased={you.out < titles.length} />
          ) : mine.kind === "error" ? (
            <p className="text-sm text-muted-foreground">
              Could not check which of these you&apos;ve seen. Reload to try again.
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              <Link
                href={`/signin?next=${encodeURIComponent(pathname)}`}
                className="tap-target rounded-sm text-foreground underline decoration-foreground/30 underline-offset-4 outline-none hover:decoration-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                Sign in
              </Link>{" "}
              to see how much of their work you&apos;ve watched.
            </p>
          )}
          {you.next ? (
            <Next
              title={you.next.title}
              label={mine.kind === "ready" ? "Next in line" : "Where to start"}
              why={mine.kind === "ready" ? WHY[you.next.why] : "Their most popular title"}
            />
          ) : null}
        </div>
      )}
    </section>
  );
}

function Seen({ you, unreleased }: { you: YouAndThem; unreleased: boolean }) {
  if (you.out === 0) {
    return <p className="text-sm text-muted-foreground">None of their titles are out yet.</p>;
  }
  return (
    <div className="flex items-end gap-8">
      <div className="min-w-0 flex-1">
        <p className={LABEL}>{unreleased ? "Seen, of what's out" : "Seen"}</p>
        <p data-numeric className="mt-0.5 font-mono text-xl text-foreground">
          {you.seen}
          <span className="text-sm text-muted-foreground"> of {you.out}</span>
        </p>
        <div aria-hidden="true" className="mt-2 h-1 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-foreground"
            style={{ width: `${(you.seen / you.out) * 100}%` }}
          />
        </div>
      </div>
      {you.average != null ? (
        <div className="shrink-0 self-start">
          <p className={LABEL}>Your average</p>
          <p className="mt-0.5 font-mono text-xl text-foreground">
            <ScoreValue score={you.average} />
          </p>
        </div>
      ) : null}
    </div>
  );
}

function Next({ title, label, why }: { title: PersonTitle; label: string; why: string }) {
  return (
    <div>
      <p className={LABEL}>{label}</p>
      <Link
        href={mediaHref(title)}
        className="-mx-2 mt-1 flex items-center gap-3 rounded-lg p-2 outline-none hover:bg-muted focus-visible:bg-muted focus-visible:ring-3 focus-visible:ring-ring/30"
      >
        <span className="relative aspect-[2/3] w-14 shrink-0 overflow-hidden rounded-art bg-muted ring-1 ring-foreground/10">
          {title.posterPath ? (
            <Image
              src={tmdbImage(title.posterPath)}
              alt=""
              fill
              sizes="56px"
              className="object-cover"
            />
          ) : null}
        </span>
        <span className="min-w-0">
          <span className="line-clamp-2 text-sm font-medium text-foreground">{title.title}</span>
          {title.year != null ? (
            <span data-numeric className="block font-mono text-xs text-muted-foreground">
              {title.year}
            </span>
          ) : null}
          <span className="mt-1 block text-xs text-muted-foreground">{why}</span>
        </span>
      </Link>
    </div>
  );
}
