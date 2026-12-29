"use client";

import * as React from "react";

import { TMDB_IMAGE_BASE } from "@/lib/tmdb-image";
import { cn } from "@/lib/utils";

import { STILL_FOCUS } from "./still-focus";

/**
 * On a tall screen a still is as wide as its height asks for (16:9), far wider
 * than the window, and SIZES says so. Naming the window's width instead had
 * phones stretch a small file.
 */
const SIZES = "max(100vw, 178vh)";

/** Wide windows, and dense tablets and laptops, get the original (up to 3840
 *  wide). Phones stop at 1920 to spare their data. */
const WANTS_ORIGINAL =
  "(min-width: 2000px), (min-width: 768px) and (min-resolution: 1.5dppx)";

/**
 * A film still that fills its section. A plain img, because the app's image
 * loader stops at 1280 wide and this one can be a whole ultrawide monitor.
 * Its parent must be a .still-frame, which the crop is measured against.
 */
export function StillArt({
  path,
  first = false,
  className,
  ...img
}: { path: string; first?: boolean } & React.ComponentProps<"img">) {
  const [x, y] = STILL_FOCUS[path] ?? [0.5, 0.5];
  const at = (size: string) => `${TMDB_IMAGE_BASE}${size}${path}`;
  return (
    <picture>
      <source media={WANTS_ORIGINAL} srcSet={at("original")} />
      <img
        {...img}
        src={at("w1280")}
        srcSet={`${at("w780")} 780w, ${at("w1280")} 1280w, ${at("w1920_and_h1080_multi_faces")} 1920w`}
        sizes={SIZES}
        alt=""
        decoding="async"
        loading={first ? "eager" : "lazy"}
        fetchPriority={first ? "high" : undefined}
        className={cn("still-art absolute inset-0 size-full object-cover", className)}
        style={{ "--focus-x": x, "--focus-y": y } as React.CSSProperties}
      />
    </picture>
  );
}

/**
 * Stills that dissolve into each other. The one on screen stays until the next
 * has loaded, so a slow connection never shows an empty room.
 */
export function StillStack({
  path,
  ahead,
  first = false,
  manual = false,
}: {
  path: string;
  /** The one that comes next, fetched early. */
  ahead?: string;
  first?: boolean;
  /** Someone asked for the motion, so it plays whatever the setting. */
  manual?: boolean;
}) {
  const [start] = React.useState(path);
  const [seen, setSeen] = React.useState<string[]>([path]);
  const [ready, setReady] = React.useState<ReadonlySet<string>>(() => new Set([path]));
  const [shown, setShown] = React.useState(path);

  const wanted = [path, ...(ahead ? [ahead] : [])].filter((p) => !seen.includes(p));
  if (wanted.length > 0) setSeen([...seen, ...wanted]);
  if (shown !== path && ready.has(path)) setShown(path);

  // A still that fails counts as ready: a dark room beats the wrong film.
  const settle = (p: string) => setReady((cur) => (cur.has(p) ? cur : new Set(cur).add(p)));

  return (
    <div aria-hidden="true" className="still-frame absolute inset-0 -z-20 overflow-hidden">
      {seen.map((p) => (
        <StillArt
          key={p}
          path={p}
          first={first && p === start}
          loading={first ? "eager" : "lazy"}
          // A cached file can finish before React is listening.
          ref={(el) => {
            if (el?.complete && el.naturalWidth > 0) settle(p);
          }}
          onLoad={() => settle(p)}
          onError={() => settle(p)}
          data-manual={manual ? "" : undefined}
          data-shown={p === shown ? "" : undefined}
          className={cn("still-dissolve", p === shown ? "opacity-100" : "opacity-0")}
        />
      ))}
    </div>
  );
}
