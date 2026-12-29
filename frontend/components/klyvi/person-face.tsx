import Link from "next/link";

import { PersonPhoto } from "@/components/klyvi/person-photo";
import { personHref } from "@/lib/media-href";

/** A person as a face with their name under it, for rails and grids. The
 *  column sets its width. */
export function PersonFace({
  id,
  name,
  photo,
  detail = null,
  label,
}: {
  id: number;
  name: string;
  photo: string | null;
  /** The part they played, or nothing. */
  detail?: string | null;
  /** What a screen reader hears, when the text alone reads oddly. */
  label?: string;
}) {
  return (
    <Link
      href={personHref(id)}
      // A first view of a person costs the API a TMDB call, so nobody is
      // fetched until they are picked.
      prefetch={false}
      aria-label={label}
      className="group/person block text-center outline-none"
    >
      <PersonPhoto
        name={name}
        path={photo}
        size="rail"
        className="transition-transform duration-(--dur-base) ease-(--ease-enter) group-focus-visible/person:ring-3 group-focus-visible/person:ring-ring/50 pointer-fine:group-hover/person:-translate-y-0.5"
      />
      <p className="mt-2 line-clamp-2 text-xs leading-snug font-medium text-foreground">
        {name}
      </p>
      {detail ? (
        <p className="mt-0.5 line-clamp-2 text-xs leading-snug text-muted-foreground">
          {detail}
        </p>
      ) : null}
    </Link>
  );
}
