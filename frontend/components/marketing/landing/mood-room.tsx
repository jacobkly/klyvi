"use client";

import { Bookmark, Check, ChevronLeft, ChevronRight, EyeOff } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { useCardSwipe } from "@/components/find/use-card-swipe";
import { ReasonChips } from "@/components/klyvi/reason-chips";
import { Button } from "@/components/ui/button";
import { mediaHref } from "@/lib/media-href";
import { tmdbImage } from "@/lib/tmdb-image";
import { cn } from "@/lib/utils";

import { COPY } from "./copy";
import { MOODS } from "./films";
import { DISPLAY } from "./hero-words";
import { StillStack } from "./still-art";
import { useTryIt } from "./use-try-it";

const NARROW = cn(DISPLAY, "font-stretch-[62%]");
const STEP = "text-base text-foreground/80 ultrawide:text-2xl";

/**
 * Direction C's demo, a room lit by the pick. It reads as one sentence, from
 * the mood to the film to the reason: tonight I'm in the mood for this, so
 * watch that, because. The moods, picks and answers are Find next's own.
 */
export function MoodRoom() {
  const { mood, setMood, picks, pick, index, dir, goTo, act, hint, length } = useTryIt();
  const ahead = picks[index + 1]?.backdropPath ?? undefined;
  const { cardRef, swipe } = useCardSwipe({
    canPrev: index > 0,
    canNext: index < picks.length - 1,
    onStep: (by) => goTo(index + by),
  });

  return (
    <section
      data-landing-demo
      className="dark relative isolate flex min-h-svh flex-col overflow-x-clip bg-background text-foreground"
    >
      <StillStack path={pick.backdropPath!} ahead={ahead} />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-linear-to-t from-background via-background/80 to-background/70"
      />
      <div className="mx-auto flex w-full max-w-(--page-landing) flex-1 flex-col justify-between gap-8 px-4 pt-24 pb-16 lg:gap-12 lg:pb-24">
        <h2 className={cn(NARROW, "text-3xl leading-tight font-medium lg:text-5xl ultrawide:text-7xl")}>
          {COPY.moodHeading}
        </h2>

        <div className="grid gap-x-12 gap-y-8 lg:grid-cols-2 lg:items-end">
          <div>
            <p className={STEP}>Tonight I&apos;m in the mood for</p>
            <div role="group" aria-label="Mood" className="mt-2 flex flex-col items-start">
              {MOODS.map((m) => {
                const on = mood === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setMood(m.id)}
                    className={cn(
                      NARROW,
                      "min-h-11 rounded-sm text-left text-4xl leading-tight font-semibold underline decoration-transparent decoration-4 underline-offset-8 outline-none transition-colors duration-(--dur-base) focus-visible:ring-3 focus-visible:ring-ring lg:text-6xl ultrawide:text-8xl",
                      on
                        ? "text-foreground decoration-violet-text"
                        : "text-foreground/60 hover:text-foreground"
                    )}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="touch-pan-y" {...swipe}>
            <div ref={cardRef}>
              <div
                key={pick.mediaId}
                aria-live="polite"
                className={cn(
                  "grid grid-cols-[7rem_1fr] items-end gap-4 animate-in fade-in-0 duration-(--dur-slow) motion-reduce:animate-none sm:grid-cols-[12rem_1fr] sm:gap-8 ultrawide:grid-cols-[18rem_1fr]",
                  dir === 1 ? "slide-in-from-right-4" : "slide-in-from-left-4"
                )}
              >
                <div className="relative aspect-[2/3] overflow-hidden rounded-art bg-muted ring-1 ring-foreground/10">
                  <Image
                    src={tmdbImage(pick.posterPath)!}
                    alt=""
                    fill
                    draggable={false}
                    sizes="(max-width: 640px) 112px, (max-width: 1920px) 192px, 288px"
                    className="object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <p className={STEP}>So watch</p>
                  <h3
                    className={cn(
                      NARROW,
                      "mt-1 text-4xl leading-none font-semibold lg:text-6xl ultrawide:text-8xl"
                    )}
                  >
                    <Link
                      href={mediaHref(pick)}
                      className="rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
                    >
                      {pick.title}
                    </Link>
                  </h3>
                  <p data-numeric className="mt-2 font-mono text-sm text-foreground/80">
                    {pick.year} · {length}
                  </p>
                  <ReasonChips reasons={pick.reasons.slice(0, 2)} size="lg" className="mt-4" />
                </div>
              </div>
            </div>
            {/* Room kept for three lines, so the buttons hold still. */}
            <p className="mt-4 line-clamp-4 min-h-24 max-w-[65ch] text-base leading-6 text-foreground/90 lg:mt-6 ultrawide:min-h-32 ultrawide:text-xl ultrawide:leading-8">
              {pick.overview}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button
                size="touch"
                className="gap-2 max-sm:w-full"
                onClick={() => act("With an account, that saves it to your watchlist.")}
              >
                <Bookmark aria-hidden="true" data-icon="inline-start" />
                Add to watchlist
              </Button>
              <Button
                variant="ghost"
                size="touch"
                onClick={() => act("With an account, that asks how it was and rates it.")}
              >
                <Check aria-hidden="true" />
                Seen it
              </Button>
              <Button
                variant="ghost"
                size="touch"
                onClick={() => act("With an account, that hides it and Klyvi learns from it.")}
              >
                <EyeOff aria-hidden="true" />
                Not interested
              </Button>
              <div className="flex items-center gap-2 max-sm:w-full max-sm:justify-center sm:ml-auto">
                <Button
                  variant="ghost"
                  size="icon-touch"
                  aria-label="Previous pick"
                  disabled={index === 0}
                  onClick={() => goTo(index - 1)}
                >
                  <ChevronLeft aria-hidden="true" />
                </Button>
                <span data-numeric className="font-mono text-sm text-foreground/80">
                  {index + 1} of {picks.length}
                </span>
                <Button
                  variant="ghost"
                  size="icon-touch"
                  aria-label="Next pick"
                  disabled={index === picks.length - 1}
                  onClick={() => goTo(index + 1)}
                >
                  <ChevronRight aria-hidden="true" />
                </Button>
              </div>
            </div>
            {/* One reserved line, so an answer never moves the page. */}
            <p role="status" className="mt-4 min-h-10 text-sm text-foreground/80 sm:min-h-5">
              {hint ?? COPY.sampleNote}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
