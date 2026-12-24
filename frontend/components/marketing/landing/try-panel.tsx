"use client";

import * as React from "react";

import { PickPanel } from "@/components/find/find-panels";
import { useCardSwipe } from "@/components/find/use-card-swipe";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";

import { COPY } from "./copy";
import { MOODS, type LandingMood } from "./films";
import type { TryIt } from "./use-try-it";

const MOODS_ID = "landing-moods";

/** The moods as a row of chips. The chosen one is violet, with a ring and
 *  aria-pressed so colour is not the only sign. */
export function MoodChips({ tryIt, className }: { tryIt: TryIt; className?: string }) {
  return (
    <ToggleGroup
      id={MOODS_ID}
      tabIndex={-1}
      value={[tryIt.mood]}
      onValueChange={(v: unknown[]) => {
        // Pressing the chosen mood again empties the group. One stays on.
        const next = MOODS.find((m) => m.id === v.at(-1));
        if (next) tryIt.setMood(next.id as LandingMood);
      }}
      variant="outline"
      aria-label="Mood"
      className={cn("w-full flex-wrap outline-none", className)}
    >
      {MOODS.map((m) => (
        <ToggleGroupItem
          key={m.id}
          value={m.id}
          className="h-11 px-4 aria-pressed:border-violet-text aria-pressed:text-violet-text"
        >
          {m.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

/** Find next's own panel, driven by sample picks. The posters and "More about
 *  it" open the real title pages. The other buttons say what they do. */
export function TryPanel({ tryIt, className }: { tryIt: TryIt; className?: string }) {
  const { picks, index, dir, goTo, act, say, length } = tryIt;
  const [swiped, setSwiped] = React.useState(false);
  const { cardRef, swipe } = useCardSwipe({
    canPrev: index > 0,
    canNext: index < picks.length - 1,
    onStep: (by) => {
      setSwiped(true);
      goTo(index + by);
    },
  });

  return (
    <div data-landing-demo className={className}>
      <div className="glass overflow-hidden rounded-lg border py-4 md:py-0">
        <PickPanel
          cardRef={cardRef}
          swipe={swipe}
          swipeHint={!swiped}
          headingAs="p"
          heading="Sample picks for tonight"
          picks={picks}
          index={index}
          dir={dir}
          length={length}
          shrinking={false}
          ratingsNote={null}
          chipSize="lg"
          onGo={goTo}
          onSave={() => act("With an account, that saves it to your watchlist.")}
          onMore={() => {}}
          onSeen={() => act("With an account, that asks how it was and rates it.")}
          onDismiss={() => act("With an account, that hides it and Klyvi learns from it.")}
          onNewSet={() => say("With an account, that brings a fresh set.")}
          onChangeMood={() => {
            const chips = document.getElementById(MOODS_ID);
            chips?.scrollIntoView({ block: "center" });
            chips?.querySelector<HTMLElement>("[aria-pressed='true']")?.focus({
              preventScroll: true,
            });
          }}
        />
      </div>
      {/* One reserved line, so an answer never moves the page. */}
      <p role="status" className="mt-3 min-h-10 text-sm text-muted-foreground sm:min-h-5">
        {tryIt.hint ?? COPY.sampleNote}
      </p>
    </div>
  );
}
