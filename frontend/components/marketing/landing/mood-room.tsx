"use client";

import Link from "next/link";
import * as React from "react";

import { useCardSwipe } from "@/components/find/use-card-swipe";
import { ReasonChips } from "@/components/klyvi/reason-chips";
import { Button } from "@/components/ui/button";
import { mediaHref } from "@/lib/media-href";
import { formatRuntime } from "@/lib/mock-media";
import { cn } from "@/lib/utils";

import { COPY } from "./copy";
import { MOODS, picksFor, type LandingMood } from "./films";
import { DISPLAY } from "./hero-words";
import { StillStack } from "./still-art";

const NARROW = cn(DISPLAY, "font-stretch-[62%]");
const LINE = "text-4xl leading-tight font-semibold lg:text-6xl ultrawide:text-8xl";

/**
 * The working demo, a room lit by the pick. It reads as one sentence: tonight
 * I'm in the mood for this, then the film and what it is about. The still behind
 * it is the picture, so there is no poster. The moods are Find next's own.
 */
export function MoodRoom() {
  const [mood, setMood] = React.useState<LandingMood>("any");
  const [index, setIndex] = React.useState(0);
  const [dir, setDir] = React.useState<1 | -1>(1);
  const picks = picksFor(mood);
  const pick = picks[index];
  const following = (index + 1) % picks.length;

  function goTo(next: number) {
    if (next < 0 || next >= picks.length) return;
    setDir(next > index ? 1 : -1);
    setIndex(next);
  }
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
      <StillStack path={pick.backdropPath!} ahead={picks[following].backdropPath ?? undefined} />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-linear-to-t from-background via-background/70 to-background/50"
      />
      <div className="mx-auto grid w-full max-w-(--page-landing) flex-1 content-between gap-x-12 gap-y-16 px-4 pt-24 pb-16 lg:grid-cols-2 lg:content-end lg:items-end lg:pb-24">
        <div>
          <h2 className={cn(NARROW, LINE)}>{COPY.moodLine}</h2>
          <div role="group" aria-label="Mood" className="mt-4 flex flex-col items-start lg:mt-6">
            {MOODS.map((m) => {
              const on = mood === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    setMood(m.id);
                    setIndex(0);
                    setDir(1);
                  }}
                  className={cn(
                    NARROW,
                    LINE,
                    "min-h-11 rounded-sm text-left underline decoration-transparent decoration-4 underline-offset-8 outline-none transition-colors duration-(--dur-base) focus-visible:ring-3 focus-visible:ring-ring",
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
                "animate-in fade-in-0 duration-(--dur-slow) motion-reduce:animate-none",
                dir === 1 ? "slide-in-from-right-4" : "slide-in-from-left-4"
              )}
            >
              <h3
                className={cn(
                  NARROW,
                  "text-5xl leading-none font-semibold lg:text-8xl ultrawide:text-9xl"
                )}
              >
                <Link
                  href={mediaHref(pick)}
                  className="rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
                >
                  {pick.title}
                </Link>
              </h3>
              <p data-numeric className="mt-4 text-base text-foreground/80 ultrawide:text-2xl">
                {pick.year}, {formatRuntime(pick.runtime!)}
              </p>
              <p className="mt-4 max-w-lg text-lg text-pretty ultrawide:max-w-3xl ultrawide:text-2xl">
                {pick.overview}
              </p>
              <ReasonChips reasons={pick.reasons.slice(0, 3)} size="lg" className="mt-6" />
            </div>
          </div>
          <Button
            variant="outline"
            size="touch"
            className="mt-8 max-sm:w-full"
            onClick={() => goTo(following)}
          >
            Show me another
          </Button>
          <p className="mt-6 text-sm text-foreground/80 ultrawide:text-lg">{COPY.sampleNote}</p>
        </div>
      </div>
    </section>
  );
}
