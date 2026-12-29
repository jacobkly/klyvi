import Image from "next/image";

import { tmdbImage } from "@/lib/tmdb-image";
import { cn } from "@/lib/utils";

import { FILMS } from "./films";

const TWENTY = FILMS.slice(0, 20);

/**
 * How Klyvi starts, in one look: a wall of twenty posters. Nothing to press.
 * A poster lights up as the pointer passes and fades slowly after it. Touch
 * has no pointer to follow, so there they are all lit. Dark in both themes,
 * so the unlit ones sink back instead of washing out.
 */
export function Twenty({ className }: { className?: string }) {
  return (
    <ul
      aria-label="Twenty films to start with"
      className={cn(
        "dark grid grid-cols-5 bg-background lg:grid-cols-10 ultrawide:grid-cols-20",
        className
      )}
    >
      {TWENTY.map((f) => (
        <li key={f.tmdbId} className="relative aspect-[2/3]">
          <Image
            src={tmdbImage(f.posterPath)!}
            alt={f.title}
            fill
            sizes="(max-width: 1023px) 20vw, (max-width: 1920px) 10vw, 5vw"
            className="object-cover opacity-50 transition-opacity duration-(--dur-dissolve) hover:opacity-100 hover:duration-(--dur-fast) pointer-coarse:opacity-100"
          />
        </li>
      ))}
    </ul>
  );
}
