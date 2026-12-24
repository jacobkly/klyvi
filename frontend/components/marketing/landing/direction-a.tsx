"use client";

import Image from "next/image";

import { tmdbImage } from "@/lib/tmdb-image";
import { cn } from "@/lib/utils";

import { COPY } from "./copy";
import { FILMS } from "./films";
import { DISPLAY, HeroActions, Lead } from "./hero-words";
import { MoodChips, TryPanel } from "./try-panel";
import { useTryIt } from "./use-try-it";

/**
 * Direction A, "The pick". The first screen is the product: the words and the
 * moods on the left drive a real Find next panel on the right. Phones stack
 * them in the same order.
 */
export function PickHero() {
  const tryIt = useTryIt();
  return (
    <section className="relative isolate overflow-x-clip">
      <PosterField />
      <div className="mx-auto grid w-full max-w-(--page-landing) gap-x-12 gap-y-6 px-4 pt-8 pb-12 lg:grid-cols-[5fr_8fr] lg:items-start lg:pt-16 lg:pb-24">
        <div className="flex flex-col">
          <h1
            className={cn(
              DISPLAY,
              "text-[2.5rem] leading-[1.02] font-bold tracking-tight sm:text-6xl lg:text-[3.5rem]"
            )}
          >
            {COPY.headline.map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </h1>
          <Lead className="mt-4 max-w-md max-sm:text-base" />
          <HeroActions className="mt-6" />
          <h2 className="mt-8 text-xl leading-snug font-semibold text-balance lg:mt-16">
            {COPY.moodHeading}
          </h2>
          <MoodChips tryIt={tryIt} className="mt-4" />
        </div>
        <TryPanel tryIt={tryIt} className="min-w-0" />
      </div>
    </section>
  );
}

/** A touch of B: a few posters, dim and crooked, behind the panel's glass.
 *  Still, clear of the words, and left off phones where it would sit under them. */
function PosterField() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-y-0 right-0 -z-10 hidden w-3/5 overflow-hidden mask-b-from-40% mask-b-to-95% mask-l-from-60% mask-l-to-100% opacity-15 lg:block dark:opacity-20"
    >
      <div className="grid -translate-y-16 -rotate-6 scale-110 grid-cols-5 gap-4">
        {FILMS.slice(0, 20).map((f) => (
          <div key={f.tmdbId} className="relative aspect-[2/3] overflow-hidden rounded-art bg-muted">
            <Image
              src={tmdbImage(f.posterPath)!}
              alt=""
              fill
              sizes="185px"
              className="object-cover"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
