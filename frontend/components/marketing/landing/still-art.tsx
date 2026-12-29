"use client";

import * as React from "react";

import { TMDB_IMAGE_BASE } from "@/lib/tmdb-image";
import { cn } from "@/lib/utils";

/**
 * A film still that fills its section. A plain img, because the app's image
 * loader stops at 1280 wide and this one can be a whole ultrawide monitor:
 * phones still get the 780 file, and only windows past 2200px get the original.
 */
export function StillArt({
  path,
  first = false,
  className,
  ...img
}: { path: string; first?: boolean } & React.ComponentProps<"img">) {
  const at = (size: string) => `${TMDB_IMAGE_BASE}${size}${path}`;
  return (
    <picture>
      <source media="(min-width: 2200px)" srcSet={at("original")} />
      <img
        {...img}
        src={at("w1280")}
        srcSet={`${at("w780")} 780w, ${at("w1280")} 1280w, ${at("w1920_and_h1080_multi_faces")} 1920w`}
        sizes="100vw"
        alt=""
        decoding="async"
        loading={first ? "eager" : "lazy"}
        fetchPriority={first ? "high" : undefined}
        className={cn("absolute inset-0 size-full object-cover", className)}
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
    <div aria-hidden="true" className="absolute inset-0 -z-20 overflow-hidden">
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
