"use client";

import Image from "next/image";
import { Check } from "lucide-react";

import { tmdbImage } from "@/lib/tmdb-image";
import { cn } from "@/lib/utils";

import { COPY } from "./copy";
import { MOODS } from "./films";
import { DISPLAY } from "./hero-words";
import { TryPanel } from "./try-panel";
import { useTryIt } from "./use-try-it";

/**
 * Direction C's demo. After one film has had the whole screen, the moods come
 * as six stills, the way Find next shows them, and the panel takes the full
 * width of the page.
 */
export function TryStills() {
  const tryIt = useTryIt();
  return (
    <section className="mx-auto w-full max-w-(--page-landing) px-4 pt-8 pb-12 lg:pt-12 lg:pb-24">
      <h2
        className={cn(
          DISPLAY,
          "text-3xl leading-tight font-semibold font-stretch-[75%] lg:text-[2.75rem]"
        )}
      >
        {COPY.moodHeading}
      </h2>
      <div
        id="landing-moods"
        role="group"
        aria-label="Mood"
        className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:mt-6 lg:grid-cols-6 lg:gap-3"
      >
        {MOODS.map((m) => {
          const on = tryIt.mood === m.id;
          return (
            <button
              key={m.id}
              type="button"
              aria-pressed={on}
              onClick={() => tryIt.setMood(m.id)}
              className={cn(
                "dark relative isolate flex h-16 items-end overflow-hidden rounded-lg bg-card p-3 text-left text-sm font-semibold text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring lg:h-24",
                on && "ring-2 ring-violet-text"
              )}
            >
              <Image
                src={tmdbImage(m.art)!}
                alt=""
                fill
                sizes="(max-width: 640px) 50vw, 185px"
                className={cn("-z-20 object-cover", !on && "opacity-70")}
              />
              <span
                aria-hidden="true"
                className="absolute inset-0 -z-10 bg-linear-to-t from-background/90 to-background/20"
              />
              {m.label}
              {on ? (
                <span
                  aria-hidden="true"
                  className="absolute top-2 right-2 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground"
                >
                  <Check className="size-3" strokeWidth={3} />
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      <TryPanel tryIt={tryIt} className="mt-4 lg:mt-6" />
    </section>
  );
}
