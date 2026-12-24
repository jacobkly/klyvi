"use client";

import Image from "next/image";
import * as React from "react";
import { Check, Minus, X } from "lucide-react";

import { useCardSwipe } from "@/components/find/use-card-swipe";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { tmdbImage } from "@/lib/tmdb-image";
import { cn } from "@/lib/utils";

import { FILMS } from "./films";

const TARGET = 20;

/** Well-known films first, so the first card is one most people can answer. */
const ORDER = [27205, 155, 13, 680, 550];
const DECK = [
  ...ORDER.map((id) => FILMS.find((f) => f.tmdbId === id)!),
  ...FILMS.filter((f) => !ORDER.includes(f.tmdbId)),
];

type Verdict = "liked" | "disliked" | "not_seen";

/**
 * The onboarding deck's card, with its three answers and its count. It works
 * here so a visitor can see how little it asks, and it keeps nothing.
 */
export function RateCard({ side = false, className }: { side?: boolean; className?: string }) {
  const [index, setIndex] = React.useState(0);
  const [rated, setRated] = React.useState(0);
  const film = DECK[index];
  const done = rated >= TARGET || !film;

  function answer(verdict: Verdict) {
    setIndex((i) => i + 1);
    if (verdict !== "not_seen") setRated((r) => r + 1);
  }

  const { cardRef, swipe } = useCardSwipe({
    canPrev: true,
    canNext: true,
    onStep: (by) => answer(by === -1 ? "liked" : "disliked"),
  });

  return (
    <div
      role="group"
      aria-label="Rate a film"
      className={cn("rounded-lg border bg-card p-4 sm:p-6", className)}
    >
      <div className="flex items-center gap-3">
        <Progress value={(rated / TARGET) * 100} aria-label="Films rated" className="h-1.5 flex-1" />
        <span data-numeric className="font-mono text-sm text-muted-foreground">
          {rated} / {TARGET}
        </span>
      </div>

      {done ? (
        <p role="status" className="py-16 text-center text-lg text-foreground">
          That is all it takes. Do it once with an account and Klyvi keeps it.
        </p>
      ) : (
        <div
          className={cn(
            "mt-4 grid grid-cols-[7rem_1fr] items-center gap-4 sm:mt-6 sm:flex",
            side ? "sm:items-end sm:gap-8" : "sm:flex-col sm:gap-6"
          )}
        >
          <div className="touch-pan-y" {...swipe}>
            <div ref={cardRef}>
              <div
                key={film.tmdbId}
                className={cn(
                  "relative aspect-[2/3] w-28 overflow-hidden rounded-art bg-muted ring-1 ring-foreground/10",
                  side ? "sm:w-56" : "sm:w-60",
                  index > 0 &&
                    "animate-in fade-in-0 slide-in-from-bottom-2 duration-(--dur-base) motion-reduce:animate-none"
                )}
              >
                <Image
                  src={tmdbImage(film.posterPath)!}
                  alt=""
                  fill
                  draggable={false}
                  sizes="240px"
                  className="object-cover"
                />
              </div>
            </div>
          </div>
          <div className={cn("contents sm:block", side ? "sm:flex-1" : "sm:w-full sm:text-center")}>
            <div>
              <p className="text-sm text-muted-foreground">Have you seen this?</p>
              {/* Two lines kept, so a long title never moves the buttons. */}
              <p aria-live="polite" className="mt-1 min-h-14 text-lg font-semibold text-foreground">
                {film.title}{" "}
                <span data-numeric className="font-mono text-sm font-normal text-muted-foreground">
                  {film.year}
                </span>
              </p>
            </div>
            {/* Columns as wide as their words, so the longest keeps its padding. */}
            <div
              className={cn(
                "col-span-2 grid grid-cols-[auto_auto_auto] gap-2 sm:mt-4",
                side && "sm:max-lg:grid-cols-1"
              )}
            >
              <Button
                variant="outline"
                size="touch"
                className="gap-1 px-2"
                onClick={() => answer("disliked")}
              >
                <X aria-hidden="true" className="max-sm:hidden" />
                Not for me
              </Button>
              <Button
                variant="ghost"
                size="touch"
                className="gap-1 px-2 text-muted-foreground"
                onClick={() => answer("not_seen")}
              >
                <Minus aria-hidden="true" className="max-sm:hidden" />
                Not seen
              </Button>
              <Button
                size="touch"
                className="gap-1 px-2"
                onClick={() => answer("liked")}
              >
                <Check aria-hidden="true" className="max-sm:hidden" />
                Liked it
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
