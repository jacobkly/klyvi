"use client";

import Image from "next/image";
import * as React from "react";

import { tmdbImage } from "@/lib/tmdb-image";
import { cn } from "@/lib/utils";

type Layer = { id: number; src: string };

/**
 * The artwork as the room's light: a blurred, dimmed copy of an image fixed
 * behind the page, fading to the background toward the bottom. It gives the
 * glass bars and panels something to catch. Decorative, so it is hidden from
 * screen readers, and it steps aside for people who ask for less
 * transparency. A new image fades in over the last one, so the room never
 * goes dark between two.
 */
export function AmbientArt({ path }: { path: string | null | undefined }) {
  const src = tmdbImage(path);
  const [layers, setLayers] = React.useState<Layer[]>(src ? [{ id: 0, src }] : []);
  const top = layers.at(-1);
  if (src && src !== top?.src) {
    setLayers([...layers.slice(-1), { id: (top?.id ?? -1) + 1, src }]);
  }
  if (!src) return null;
  return (
    <div
      aria-hidden="true"
      data-slot="ambient-art"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden motion-safe:animate-in motion-safe:fade-in motion-safe:duration-(--dur-slow) [@media(prefers-reduced-transparency:reduce)]:hidden"
    >
      <div className="absolute inset-0 scale-125 opacity-30 blur-3xl saturate-150">
        {layers.map((l) => (
          <Art key={l.id} src={l.src} first={l.id === 0} />
        ))}
      </div>
      <div className="absolute inset-0 bg-gradient-to-b from-background/50 via-background/65 to-background/90" />
    </div>
  );
}

/** The first image is there from the server's HTML on. A later one waits for
 *  its file, then fades in. */
function Art({ src, first }: { src: string; first: boolean }) {
  const [ready, setReady] = React.useState(first);
  return (
    <Image
      src={src}
      alt=""
      fill
      sizes="40vw"
      onLoad={() => setReady(true)}
      className={cn(
        "object-cover motion-safe:transition-opacity motion-safe:duration-(--dur-slow)",
        ready ? "opacity-100" : "opacity-0"
      )}
    />
  );
}
