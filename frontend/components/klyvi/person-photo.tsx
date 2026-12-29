import { TMDB_IMAGE_BASE } from "@/lib/tmdb-image";
import { cn } from "@/lib/utils";

/** The sizes a face comes in, with initials to match. */
const SIZES = {
  /** A row in a list or a search. */
  row: { box: "size-11 text-sm", tmdb: "w185" },
  /** A search result. */
  card: { box: "size-16 text-lg", tmdb: "w185" },
  /** A rail card. The rail sets its width. */
  rail: { box: "w-full text-xl", tmdb: "w185" },
  /** The person's own page. */
  page: { box: "w-full text-3xl", tmdb: "h632" },
};

/** "Christopher Nolan" is CN, "Zendaya" is Z. */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const ends = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return ends.map((w) => (Array.from(w)[0] ?? "").toUpperCase()).join("");
}

/**
 * A person's face in a circle, the one shape only people get. The initials
 * sit under the photo, so a missing, slow or broken one leaves them at the
 * same size. The name is always written beside it, so the photo itself says
 * nothing to a screen reader.
 */
export function PersonPhoto({
  name,
  path,
  size,
  eager = false,
  className,
}: {
  name: string;
  path: string | null;
  size: keyof typeof SIZES;
  /** In the first screen: load now. */
  eager?: boolean;
  className?: string;
}) {
  const { box, tmdb } = SIZES[size];
  return (
    <span
      data-slot="person-photo"
      className={cn(
        "relative flex aspect-square shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted font-medium text-muted-foreground ring-1 ring-foreground/10",
        box,
        className
      )}
    >
      <span aria-hidden="true">{initialsOf(name)}</span>
      {path ? (
        // Faces are cut to TMDB's own profile sizes, which the image loader
        // doesn't know.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`${TMDB_IMAGE_BASE}${tmdb}${path}`}
          alt=""
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          className="absolute inset-0 size-full object-cover object-[50%_20%]"
        />
      ) : null}
    </span>
  );
}
