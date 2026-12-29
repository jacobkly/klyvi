"use client";

import { Pause, Play } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { mediaHref } from "@/lib/media-href";
import { useReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

import { COPY } from "./copy";
import { HERO } from "./films";
import { DISPLAY, HERO_BUTTON_ID, MainButton } from "./hero-words";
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
  const because = film.reasons.find((r) => r.kind === "because")?.name;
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

      <div className="mx-auto grid w-full max-w-(--page-landing) flex-1 grid-rows-[1fr] gap-y-6 px-4 pt-24 pb-16 lg:pb-24">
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
          <p className="max-w-md text-lg leading-relaxed text-balance lg:text-xl ultrawide:max-w-3xl ultrawide:text-3xl">
            {COPY.lead}
            {COPY.leadReason}
          </p>
          <MainButton id={HERO_BUTTON_ID} className="mt-6 max-sm:w-full lg:mt-8" />
        </div>

        <section
          aria-roledescription="carousel"
          aria-label="Sample picks"
          className="contents"
        >
          <div className="row-start-3 flex items-center justify-between gap-4 lg:col-start-1 lg:row-start-1 lg:max-w-1/3 lg:self-start lg:justify-self-end lg:text-right">
            <div {...hold} aria-live={playing && !held ? "off" : "polite"} className="min-w-0">
              <Link
                href={mediaHref(film)}
                className="tap-target inline-flex items-end rounded-sm text-base font-semibold underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring lg:text-xl ultrawide:text-3xl"
              >
                {film.title}
              </Link>
              {because ? (
                <p className="still-accent text-sm lg:text-base ultrawide:text-2xl">
                  if you liked {because}
                </p>
              ) : null}
            </div>
            <Button
              variant="ghost"
              size="icon-touch"
              className="shrink-0"
              aria-label={playing ? "Pause the films" : "Play the films"}
              onClick={() => setChoice(!playing)}
            >
              {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
            </Button>
          </div>

          {/* One line along the bottom edge that fills as the films go by. A
              fifth of it belongs to each film, and pressing there goes to it. */}
          <ul
            {...hold}
            aria-label="Films on this screen"
            className="absolute inset-x-0 bottom-0 flex"
          >
            {HERO.map((f, i) => {
              const on = i === index;
              return (
                <li key={f.tmdbId} className="flex-1">
                  <button
                    type="button"
                    aria-label={f.title}
                    aria-current={on ? "true" : undefined}
                    onClick={() => {
                      setIndex(i);
                      setChoice(false);
                    }}
                    className="group flex h-11 w-full items-end outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset"
                  >
                    <span className="block h-0.5 w-full bg-foreground/20 transition-colors duration-(--dur-base) group-hover:bg-foreground/50">
                      {i < index ? <span className="block h-full bg-foreground" /> : null}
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
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </section>
  );
}
