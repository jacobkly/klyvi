"use client";

import * as React from "react";
import { RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import {
  AnimeSwitch,
  useBrowseFilters,
  WatchedChoice,
} from "@/components/explore/browse-filters";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { resetPrefs, type Prefs } from "@/lib/local-prefs";

import { FieldStack, PrefsSaveNote, SectionHeading, SettingRow } from "./section";

/** The filters other screens remember between visits. */
const FILTER_KEYS = [
  "exploreFilters",
  "findMedia",
  "findAdvanced",
  "browseFilters",
] as const satisfies readonly (keyof Prefs)[];

/**
 * Redo asks first, since it starts the rating deck over, and says plainly
 * what happens to the taste Klyvi has already learned.
 */
function RedoTaste() {
  const router = useRouter();
  return (
    <AlertDialog>
      <AlertDialogTrigger
        className={buttonVariants({ variant: "outline", size: "sm" })}
      >
        <RotateCcw aria-hidden="true" data-icon="inline-start" />
        Redo
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Redo your taste?</AlertDialogTitle>
          <AlertDialogDescription>
            You&apos;ll go through the rating deck again from the first card.
            Your new answers add to what Klyvi already knows from your ratings
            and library. Nothing is erased, and your library is not touched.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => router.push("/onboarding/rate?redo=1")}
          >
            Start the deck
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/**
 * How Klyvi finds things for you. Watched and Anime are the same saved
 * choice the Filters button on the top lists and View more edits, so a
 * change in either place shows in both.
 */
export function DiscoverySection() {
  const { filters, save } = useBrowseFilters();

  return (
    <section>
      <SectionHeading description="How Klyvi finds things for you.">
        Discovery
      </SectionHeading>
      <FieldStack>
        <SettingRow
          title="Redo my taste"
          description="Rate a fresh deck. Nothing is erased."
        >
          <RedoTaste />
        </SettingRow>

        <WatchedChoice
          label="Watched titles"
          hint="How the top lists, View more and Explore show what you have seen. Their Filters button changes this too."
          value={filters.watched}
          onChange={(watched) => save({ ...filters, watched })}
        />

        <AnimeSwitch
          description="Japanese animation in the lists. Off keeps the TV lists mostly live action."
          checked={filters.anime}
          onCheckedChange={(anime) => save({ ...filters, anime })}
        />

        <SettingRow
          title="Remembered filters"
          description="Explore, Find and the top lists keep the filters you last used."
        >
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              resetPrefs(FILTER_KEYS);
              toast("Filters forgotten");
            }}
          >
            Forget filters
          </Button>
        </SettingRow>

        <PrefsSaveNote />
      </FieldStack>
    </section>
  );
}
