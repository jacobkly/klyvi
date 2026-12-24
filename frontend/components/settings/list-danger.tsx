"use client";

import * as React from "react";
import { toast } from "sonner";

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
import {
  deleteTrackingScope,
  listTracking,
  resetScores,
} from "@/lib/api/tracking";
import { exportTracking } from "@/lib/api/users";
import { STATUS_LABELS, type MediaType } from "@/lib/types";

/** "12 films", "1 season". */
function countOf(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/**
 * A destructive action behind a confirmation that names exactly what is
 * destroyed. `onConfirm` returns the affected-row count for the toast, and
 * `failed` is the toast when it does not go through.
 *
 * A whole-list delete also passes `count`, read when the dialog opens so the
 * button can say how much goes ("Delete 12 films"), and `backup`, a download
 * of the list to keep before it goes.
 */
function DangerAction({
  trigger,
  title,
  description,
  confirmLabel,
  onConfirm,
  done,
  failed,
  count,
  backup,
}: {
  trigger: string;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => Promise<number>;
  done: (affected: number) => string;
  failed: string;
  count?: {
    load: () => Promise<number>;
    label: (n: number) => string;
    empty: string;
  };
  backup?: () => Promise<void>;
}) {
  const [open, setOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  // null while it loads, or when it could not be read. The button then
  // names the list instead of a number.
  const [n, setN] = React.useState<number | null>(null);

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (!next || !count) return;
    setN(null);
    count
      .load()
      .then(setN)
      .catch(() => setN(null));
  }

  function run() {
    setBusy(true);
    onConfirm()
      .then((affected) => {
        toast(done(affected));
        setOpen(false);
      })
      .catch(() => toast(failed))
      .finally(() => setBusy(false));
  }

  const empty = n === 0;
  const label = empty
    ? "Nothing to delete"
    : count && n != null
      ? count.label(n)
      : confirmLabel;

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogTrigger
        className={buttonVariants({ variant: "destructive", size: "sm" })}
      >
        {trigger}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>
            {empty && count ? count.empty : description}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {backup && !empty ? (
          <div>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                backup().catch(() =>
                  toast("Could not prepare the download. Try again")
                )
              }
            >
              Download a copy first
            </Button>
          </div>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            className={buttonVariants({ variant: "destructive" })}
            disabled={busy || empty}
            onClick={run}
          >
            {label}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/**
 * Clearing scores and deleting a whole list. They sit with the rest of the
 * account's data, next to Delete account, rather than among the everyday
 * list choices, so a slip on a nearby control cannot reach them.
 */
export function ListDangerZone() {
  return (
    <div className="rounded-lg border border-destructive/40 p-6">
      <p className="text-sm font-medium text-destructive">Reset list scores</p>
      <p className="mt-0.5 text-xs text-muted-foreground">
        Clears scores and keeps the entries.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <DangerAction
          trigger="Reset film scores"
          title="Reset every film score?"
          description={`This clears every score on every film entry (${STATUS_LABELS.completed}, ${STATUS_LABELS.watching}, all of them). The entries stay. There is no undo.`}
          confirmLabel="Reset scores"
          onConfirm={() => resetScores("movie" as MediaType)}
          done={(n) => `Cleared ${n} film ${n === 1 ? "score" : "scores"}`}
          failed="Could not reset the film scores. Try again"
        />
        <DangerAction
          trigger="Reset TV scores"
          title="Reset every TV score?"
          description="This clears every score on every tracked season. The entries stay. There is no undo."
          confirmLabel="Reset scores"
          onConfirm={() => resetScores("season" as MediaType)}
          done={(n) => `Cleared ${n} season ${n === 1 ? "score" : "scores"}`}
          failed="Could not reset the TV scores. Try again"
        />
      </div>

      <p className="mt-6 text-sm font-medium text-destructive">Delete list</p>
      <p className="mt-0.5 text-xs text-muted-foreground">
        Removes every entry, score, and note. This is the big one.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <DangerAction
          trigger="Delete film list"
          title="Delete your entire film list?"
          description="Every tracked film, every score, every note, gone permanently. Your account and TV list stay. There is no undo."
          confirmLabel="Delete film list"
          onConfirm={() => deleteTrackingScope("movie" as MediaType)}
          done={(n) => `Deleted ${n} film ${n === 1 ? "entry" : "entries"}`}
          failed="Could not delete the film list. Try again"
          count={{
            load: () =>
              listTracking({ mediaType: "movie" }).then((l) => l.length),
            label: (n) => `Delete ${countOf(n, "film", "films")}`,
            empty: "Your film list is already empty.",
          }}
          backup={() => exportTracking("csv")}
        />
        <DangerAction
          trigger="Delete TV list"
          title="Delete your entire TV list?"
          description="Every tracked season, every score, every note, gone permanently. Your account and film list stay. There is no undo."
          confirmLabel="Delete TV list"
          onConfirm={() => deleteTrackingScope("season" as MediaType)}
          done={(n) => `Deleted ${n} season ${n === 1 ? "entry" : "entries"}`}
          failed="Could not delete the TV list. Try again"
          count={{
            load: () =>
              listTracking({ mediaType: "season" }).then((l) => l.length),
            label: (n) => `Delete ${countOf(n, "season", "seasons")}`,
            empty: "Your TV list is already empty.",
          }}
          backup={() => exportTracking("csv")}
        />
      </div>
    </div>
  );
}
