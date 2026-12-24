"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";

import { titleCase } from "@/components/klyvi/reason-chips";
import { mediaHref } from "@/lib/media-href";
import { MOTION, useReducedMotion } from "@/lib/motion";
import { tmdbImage } from "@/lib/tmdb-image";
import type { Scored } from "@/lib/types";
import { cn } from "@/lib/utils";

import { COPY } from "./copy";
import { FILMS } from "./films";
import { DISPLAY, HeroActions, Lead } from "./hero-words";
import { MoodChips, TryPanel } from "./try-panel";
import { useTryIt } from "./use-try-it";

/**
 * Direction B, "The wall that sorts itself". Choosing a mood pulls five films
 * out of a dim, crooked wall. They straighten, light up and say why, and the
 * Find next panel under the wall holds the same five.
 */
export function WallHero() {
  const tryIt = useTryIt();
  return (
    <section className="overflow-x-clip pb-12 lg:pb-24">
      <div className="mx-auto w-full max-w-(--page-landing) px-4 pt-8 lg:pt-12">
        <h1
          className={cn(
            DISPLAY,
            "text-5xl leading-[0.95] font-bold tracking-tight font-stretch-[75%] md:flex md:justify-between md:text-[5rem] lg:text-[6.5rem]"
          )}
        >
          {COPY.headline.map((line) => (
            <span key={line} className="block whitespace-nowrap">
              {line}{" "}
            </span>
          ))}
        </h1>
        <div className="mt-4 grid gap-x-12 gap-y-6 lg:mt-6 lg:grid-cols-2">
          <Lead className="max-w-lg max-sm:text-base" />
          <HeroActions className="lg:justify-self-end" />
        </div>
        <div className="mt-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <h2 className="text-xl leading-snug font-semibold text-balance lg:max-w-72">
            {COPY.moodHeading}
          </h2>
          <MoodChips tryIt={tryIt} className="lg:w-auto" />
        </div>
      </div>

      <Wall picks={tryIt.picks} current={tryIt.pick.tmdbId} />

      <div className="relative mx-auto w-full max-w-(--page-landing) px-4">
        <TryPanel tryIt={tryIt} />
      </div>
    </section>
  );
}

/** Small fixed angles, so the unsorted posters look tossed and every build
 *  tosses them the same way. */
const TILT = [-5, 3, -2, 6, -4, 2, 5, -3, 4, -6];

/** How many unsorted posters stay above the picks, one row at md and up. */
const ABOVE = 10;

function Wall({ picks, current }: { picks: Scored[]; current: number }) {
  const reduced = useReducedMotion();
  const chosen = new Set(picks.map((p) => p.tmdbId));
  const rest = FILMS.filter((f) => !chosen.has(f.tmdbId));
  const order = [...rest.slice(0, ABOVE), ...picks, ...rest.slice(ABOVE, ABOVE + 20)];

  return (
    <div
      data-landing-wall
      className="relative mx-auto mt-4 w-full max-w-(--page-landing) overflow-hidden px-4 pb-6 max-md:mask-b-from-70% md:mt-0 md:mask-y-from-80%"
    >
      <ul
        aria-label="Films for this mood"
        className="grid grid-flow-dense grid-cols-4 gap-2 -mb-20 md:-mt-20 md:grid-cols-10 md:gap-3"
      >
        {order.map((film, i) => {
          const at = picks.indexOf(film);
          const on = at >= 0;
          return (
            <motion.li
              key={film.tmdbId}
              layout={reduced ? false : "position"}
              transition={reduced ? { duration: 0 } : MOTION.panel}
              aria-hidden={on ? undefined : true}
              data-chosen={on ? "" : undefined}
              className={cn(
                on && at === 0 && "col-span-2 row-span-2",
                on && at > 0 && "md:col-span-2 md:row-span-2",
                !on && i < ABOVE && "max-md:hidden",
                !on && i >= ABOVE + 13 && "max-md:hidden"
              )}
            >
              {on ? (
                <Risen film={film} lead={at === 0} current={film.tmdbId === current} />
              ) : (
                <div
                  style={{ rotate: `${TILT[i % TILT.length]}deg` }}
                  className="relative aspect-[2/3] overflow-hidden rounded-art bg-muted opacity-20"
                >
                  <Image
                    src={tmdbImage(film.posterPath)!}
                    alt=""
                    fill
                    sizes="104px"
                    className="object-cover"
                  />
                </div>
              )}
            </motion.li>
          );
        })}
      </ul>
    </div>
  );
}

/** A film that made the shortlist, with the first keyword that put it there. */
function Risen({ film, lead, current }: { film: Scored; lead: boolean; current: boolean }) {
  const why = film.reasons.find((r) => r.kind === "keyword")?.name;
  return (
    <Link
      href={mediaHref(film)}
      className={cn(
        "relative block aspect-[2/3] overflow-hidden rounded-art bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring",
        current ? "ring-2 ring-violet-text" : "ring-1 ring-foreground/10"
      )}
    >
      <Image
        src={tmdbImage(film.posterPath)!}
        alt={film.title}
        fill
        loading="eager"
        sizes="(max-width: 768px) 185px, 220px"
        className="object-cover"
      />
      {why ? (
        <span
          className={cn(
            "absolute inset-x-1 bottom-1 rounded-sm bg-background/90 px-1.5 py-1 text-center leading-tight font-medium text-violet-text md:inset-x-2 md:bottom-2 md:text-sm",
            lead ? "text-sm" : "text-xs"
          )}
        >
          {titleCase(why)}
        </span>
      ) : null}
    </Link>
  );
}
