"use client";

import { Pause, Play } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { ReasonChips } from "@/components/klyvi/reason-chips";
import { Button } from "@/components/ui/button";
import { mediaHref } from "@/lib/media-href";
import { formatRuntime } from "@/lib/mock-media";
import { useReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

import { COPY } from "./copy";
import { HERO } from "./films";
import { DISPLAY, HeroActions, Lead } from "./hero-words";
import { StillStack } from "./still-art";

/**
 * Direction C's first screen: one film fills the window, at any size, and five
 * take turns. The headline stands at opposite corners with the film between.
 *
 * It moves for more than five seconds, so it has a pause button (WCAG 2.2.2)
 * and waits while a pointer or the keyboard is on the film's own controls.
 * Choosing a film stops it there. Reduced motion starts it still, and Play
 * sets it going anyway.
 */
export function RotatingHero() {
  const reduced = useReducedMotion();
  const [index, setIndex] = React.useState(0);
  // Null until someone uses the button. Their choice then beats the default.
  const [choice, setChoice] = React.useState<boolean | null>(null);
  const [held, setHeld] = React.useState(false);
  const playing = choice ?? !reduced;
  const manual = choice === true;
  const film = HERO[index];
  const next = HERO[(index + 1) % HERO.length];
  const hold = {
    onPointerEnter: (e: React.PointerEvent) => e.pointerType === "mouse" && setHeld(true),
    onPointerLeave: () => setHeld(false),
    onFocus: () => setHeld(true),
    onBlur: () => setHeld(false),
  };

  return (
    <section className="dark relative isolate -mt-17 flex min-h-svh flex-col bg-background text-foreground">
      <StillStack path={film.backdropPath!} ahead={next.backdropPath!} first manual={manual} />
      <div aria-hidden="true" className="hero-scrim absolute inset-0 -z-10" />

      <div className="mx-auto grid w-full max-w-(--page-landing) flex-1 grid-rows-[1fr_auto] gap-y-4 px-4 pt-24 pb-4 lg:pb-6">
        <h1
          className={cn(
            DISPLAY,
            "col-start-1 row-start-1 flex flex-col justify-between gap-8 text-(length:--landing-headline) leading-[0.9] font-semibold font-stretch-[62%] whitespace-nowrap"
          )}
        >
          <span className="block">{COPY.headline[0]} </span>
          <span className="block text-right">{COPY.headline[1]}</span>
        </h1>

        <div className="row-start-2 lg:col-start-1 lg:row-start-1 lg:max-w-1/3 lg:self-end">
          <Lead className="text-foreground/90 max-sm:text-base ultrawide:text-2xl" />
          <HeroActions className="mt-4 [&_p]:text-foreground/80" />
        </div>

        <section
          aria-roledescription="carousel"
          aria-label="Sample picks"
          className="contents"
        >
          <div
            {...hold}
            aria-live={playing && !held ? "off" : "polite"}
            className="row-start-3 max-lg:flex max-lg:justify-between max-lg:gap-x-4 max-lg:gap-y-2 max-sm:flex-col sm:max-lg:items-end lg:col-start-1 lg:row-start-1 lg:max-w-1/3 lg:self-start lg:justify-self-end lg:text-right"
          >
            <div className="min-w-0">
              <p className="text-sm text-foreground/80 ultrawide:text-lg">Sample pick</p>
              <Link
                href={mediaHref(film)}
                className="tap-target inline-block max-w-full truncate rounded-sm text-lg font-semibold underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring lg:text-2xl ultrawide:text-4xl"
              >
                {film.title}
              </Link>
              <p data-numeric className="font-mono text-sm text-foreground/80 max-lg:hidden ultrawide:text-lg">
                {film.year} · {film.runtime != null ? formatRuntime(film.runtime) : null}
              </p>
            </div>
            <ReasonChips
              reasons={film.reasons.slice(0, 1)}
              size="lg"
              className="lg:mt-3 lg:justify-end"
            />
          </div>

          <div className="row-start-4 flex items-center gap-2 lg:row-start-2 lg:gap-4">
            <Button
              variant="ghost"
              size="icon-touch"
              className="shrink-0"
              aria-label={playing ? "Pause the films" : "Play the films"}
              onClick={() => setChoice(!playing)}
            >
              {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
            </Button>
            <ul {...hold} aria-label="Films on this screen" className="flex flex-1 gap-2 lg:gap-4">
              {HERO.map((f, i) => {
                const on = i === index;
                return (
                  <li key={f.tmdbId} className="min-w-0 flex-1">
                    <button
                      type="button"
                      aria-current={on ? "true" : undefined}
                      onClick={() => {
                        setIndex(i);
                        setChoice(false);
                      }}
                      className={cn(
                        "group flex h-11 w-full flex-col justify-center gap-2 rounded-sm text-left text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring",
                        on ? "text-foreground" : "text-foreground/80 hover:text-foreground"
                      )}
                    >
                      <span className="block h-0.5 w-full overflow-hidden rounded-full bg-foreground/30 group-hover:bg-foreground/60">
                        {on ? (
                          <span
                            key={playing ? "running" : "still"}
                            data-clock=""
                            data-held={held ? "" : undefined}
                            data-manual={manual ? "" : undefined}
                            onAnimationEnd={() => setIndex((index + 1) % HERO.length)}
                            className={cn("block h-full bg-foreground", playing && "still-clock")}
                          />
                        ) : null}
                      </span>
                      <span className="block truncate max-lg:sr-only">{f.title}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      </div>
    </section>
  );
}
