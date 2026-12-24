import Image from "next/image";
import type { ReactNode } from "react";

import { tmdbImage } from "@/lib/tmdb-image";

/**
 * The cinematic detail header: full-bleed backdrop with a scrim into the page
 * background and a mask over both, since the page behind it is lit by the art
 * and a flat scrim would end in a line. It has an overlapping poster slot, and the title block beside it. When
 * there is no backdrop the layout closes up quietly (06-copy.md: no copy).
 */
function BackdropHero({
  backdropPath,
  children,
}: {
  backdropPath: string | null;
  children: ReactNode;
}) {
  return (
    <div className="relative">
      {backdropPath ? (
        <div className="absolute inset-x-0 top-0 h-72 overflow-hidden [mask-image:linear-gradient(to_bottom,black_50%,transparent)] sm:h-96 lg:h-[32rem]">
          <Image
            src={tmdbImage(backdropPath)}
            alt=""
            fill
            priority
            sizes="100vw"
            className="object-cover object-top opacity-60"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-background/55 to-background" />
        </div>
      ) : null}
      <div
        className={
          backdropPath
            ? "relative pt-44 sm:pt-60 lg:pt-80"
            : "relative pt-[calc(var(--top-bar-height,0px)+1.5rem)] md:pt-24"
        }
      >
        {children}
      </div>
    </div>
  );
}

export { BackdropHero };
