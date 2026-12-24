"use client";

import * as React from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { resetPrefs, usePrefsSync, type Prefs } from "@/lib/local-prefs";
import { cn } from "@/lib/utils";

/** Section heading, one per settings pane, with a line on what the pane
 *  holds where its name alone does not say. */
export function SectionHeading({
  children,
  description,
}: {
  children: React.ReactNode;
  description?: string;
}) {
  return (
    <>
      <h1 className="text-xl font-semibold tracking-tight">{children}</h1>
      {description ? (
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      ) : null}
    </>
  );
}

/** The standard field column: capped width, consistent rhythm. */
export function FieldStack({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("mt-6 flex max-w-[440px] flex-col gap-6", className)}>
      {children}
    </div>
  );
}

/**
 * A settings row: title and description on the left, a control on the
 * right. The pattern the Lists toggle established; everything row-shaped
 * reuses it so the pane reads as one system.
 */
export function SettingRow({
  title,
  description,
  children,
}: {
  title: string;
  description?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <p className="text-sm font-medium text-foreground">{title}</p>
        {description ? (
          <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {children ? <div className="shrink-0">{children}</div> : null}
    </div>
  );
}

/**
 * Where this browser's choices stand against the account: saving, saved, or
 * kept here because the save failed, with a way to try again. Only the
 * failure is announced, so a screen reader is not told twice per toggle.
 */
export function PrefsSaveNote() {
  const { status, retry } = usePrefsSync();
  const failed = status === "failed";
  return (
    <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
      {status === "saving" ? <p>Saving to your account</p> : null}
      {status === "saved" ? (
        <p>Saved to your account, so every browser you sign in on matches.</p>
      ) : null}
      <p role="status">
        {failed ? "Kept on this browser. Could not save to your account." : null}
      </p>
      {failed ? (
        <Button
          variant="link"
          size="xs"
          className="hit-44 relative px-0"
          onClick={retry}
        >
          Try again
        </Button>
      ) : null}
    </div>
  );
}

/**
 * The foot of a preferences pane: where its choices stand, and a quiet way
 * back to the defaults for this pane alone.
 */
export function PrefsFooter({
  keys,
  done,
}: {
  keys: readonly (keyof Prefs)[];
  done: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <PrefsSaveNote />
      <Button
        variant="ghost"
        size="sm"
        className="hit-44 relative"
        onClick={() => {
          resetPrefs(keys);
          toast(done);
        }}
      >
        Reset to defaults
      </Button>
    </div>
  );
}
