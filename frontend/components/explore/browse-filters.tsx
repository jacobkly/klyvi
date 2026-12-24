"use client";

import Link from "next/link";
import * as React from "react";

import { useSession } from "@/components/auth/auth-provider";
import { FilterField, FilterPanel } from "@/components/klyvi/filter-panel";
import { isWatched } from "@/components/klyvi/watched-provider";
import { buttonVariants } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  DEFAULT_PREFS,
  usePref,
  type BrowseFilters,
  type WatchedFilter,
} from "@/lib/local-prefs";
import type { Watched } from "@/lib/types";
import { cn } from "@/lib/utils";

const WATCHED_OPTIONS: { value: WatchedFilter; label: string }[] = [
  { value: "show", label: "Show" },
  { value: "dim", label: "Dim" },
  { value: "hide", label: "Hide" },
];

const DEFAULTS = DEFAULT_PREFS.browseFilters;

/** A stored value from an older build or another browser, made whole. */
function normalize(raw: unknown): BrowseFilters {
  const r = (raw ?? {}) as Partial<BrowseFilters>;
  return {
    watched: WATCHED_OPTIONS.some((o) => o.value === r.watched)
      ? (r.watched as WatchedFilter)
      : DEFAULTS.watched,
    anime: typeof r.anime === "boolean" ? r.anime : DEFAULTS.anime,
  };
}

/** The lists' filters, live across the app: the rails and top lists on
 *  Explore, View more and the full top lists. Signed out there is no
 *  library to judge by, so the watched choice reads as the default. */
export function useBrowseFilters(): {
  filters: BrowseFilters;
  /** Saves a panel's choices. Signed out the panel has no watched choice,
   *  so only anime is saved and the stored watched choice waits for the
   *  reader to sign back in. */
  save: (next: BrowseFilters) => void;
  signedIn: boolean;
} {
  const [raw, setFilters] = usePref("browseFilters");
  const { user } = useSession();
  const signedIn = user != null;
  const filters = React.useMemo(() => {
    const f = normalize(raw);
    return signedIn ? f : { ...f, watched: DEFAULTS.watched };
  }, [raw, signedIn]);
  const save = React.useCallback(
    (next: BrowseFilters) => {
      const stored = normalize(raw);
      const target = signedIn ? next : { ...stored, anime: next.anime };
      // Nothing changed: write nothing, so an untouched choice keeps
      // following the default.
      if (target.watched === stored.watched && target.anime === stored.anime) return;
      setFilters(target);
    },
    [raw, setFilters, signedIn]
  );
  return { filters, save, signedIn };
}

/** The titles a list shows: all of them, unless watched ones are hidden. */
export function visibleTitles<T>(
  items: T[],
  watched: WatchedFilter,
  seen: Watched,
  idOf: (item: T) => { mediaType: string; tmdbId: number }
): T[] {
  if (watched !== "hide") return items;
  return items.filter((item) => {
    const { mediaType, tmdbId } = idOf(item);
    return !isWatched(seen, mediaType, tmdbId);
  });
}

/** How many of the lists' filters differ from the defaults. */
export function countBrowseFilters(f: BrowseFilters): number {
  return (f.watched !== DEFAULTS.watched ? 1 : 0) + (f.anime !== DEFAULTS.anime ? 1 : 0);
}

/** Show, dim or hide watched titles, the same in every Filters panel and
 *  in Settings, which says more about it. */
export function WatchedChoice({
  value,
  onChange,
  label = "Watched",
  hint = "Titles you have seen through.",
}: {
  value: WatchedFilter;
  onChange: (next: WatchedFilter) => void;
  label?: string;
  hint?: string;
}) {
  return (
    <FilterField label={label} hint={hint}>
      <ToggleGroup
        value={[value]}
        onValueChange={(v: unknown[]) => {
          // Pressing the chosen one again empties the group. Ignore that,
          // so one choice is always on.
          const next = WATCHED_OPTIONS.find((o) => o.value === v.at(-1));
          if (next) onChange(next.value);
        }}
        spacing={0}
        variant="outline"
        // Named by the field around it, so it is not read out twice.
        className="w-full"
      >
        {WATCHED_OPTIONS.map((o) => (
          <ToggleGroupItem key={o.value} value={o.value} className="flex-1 max-lg:h-11">
            {o.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </FilterField>
  );
}

/** The anime switch, the same in every Filters panel and in Settings. */
export function AnimeSwitch({
  checked,
  onCheckedChange,
  description = "Japanese animated films and series.",
}: {
  checked: boolean;
  onCheckedChange: (on: boolean) => void;
  description?: string;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4">
      <span>
        <span className="block text-sm font-medium text-foreground">Anime</span>
        <span className="block text-xs text-muted-foreground">{description}</span>
      </span>
      <Switch checked={checked} onCheckedChange={onCheckedChange} />
    </label>
  );
}

/** Watched (signed in only) and anime, for any panel that edits the lists. */
export function BrowseFilterFields({
  value,
  onChange,
  signedIn,
}: {
  value: BrowseFilters;
  onChange: (next: BrowseFilters) => void;
  signedIn: boolean;
}) {
  return (
    <>
      {signedIn ? (
        <WatchedChoice
          value={value.watched}
          onChange={(watched) => onChange({ ...value, watched })}
        />
      ) : null}
      <AnimeSwitch
        checked={value.anime}
        onCheckedChange={(anime) => onChange({ ...value, anime })}
      />
    </>
  );
}

/** The Filters button on a browse or top list. Signed in, it points to
 *  Settings, where the same choices sit, so they are not only found here. */
export function BrowseFiltersButton({ className }: { className?: string }) {
  const { filters, save, signedIn } = useBrowseFilters();
  return (
    <FilterPanel
      value={filters}
      defaults={DEFAULTS}
      onSave={save}
      count={countBrowseFilters}
      className={className}
      footer={
        signedIn ? (
          <Link
            href="/settings?section=discovery"
            className={cn(buttonVariants({ variant: "link", size: "sm" }), "tap-target px-0")}
          >
            Also in Settings
          </Link>
        ) : null
      }
    >
      {(draft, setDraft) => (
        <BrowseFilterFields value={draft} onChange={setDraft} signedIn={signedIn} />
      )}
    </FilterPanel>
  );
}
