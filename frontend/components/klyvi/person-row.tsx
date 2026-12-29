import Link from "next/link";

import { PersonPhoto } from "@/components/klyvi/person-photo";
import { personHref } from "@/lib/media-href";
import { cn } from "@/lib/utils";

/** A person as a row that opens their page: their face, their name, and what
 *  they did. */
export function PersonRow({
  id,
  name,
  photo,
  detail,
  label,
  size = "row",
  className,
}: {
  id: number;
  name: string;
  photo: string | null;
  /** The part, the jobs, or what they are known for. */
  detail: string | null;
  /** What a screen reader hears, when the text alone reads oddly. */
  label?: string;
  /** "card" is the bigger one search uses. */
  size?: "row" | "card";
  className?: string;
}) {
  return (
    <Link
      href={personHref(id)}
      // A first view of a person costs the API a TMDB call, so nobody is
      // fetched until they are picked.
      prefetch={false}
      aria-label={label}
      className={cn(
        "flex min-h-11 min-w-0 items-center gap-3 rounded-lg px-2 py-2 outline-none hover:bg-muted focus-visible:bg-muted focus-visible:ring-3 focus-visible:ring-ring/30 focus-visible:ring-inset",
        className
      )}
    >
      <PersonPhoto name={name} path={photo} size={size} />
      <div className="min-w-0">
        <p
          className={cn(
            "line-clamp-2 leading-snug font-medium text-foreground",
            size === "card" ? "text-[15px]" : "text-sm"
          )}
        >
          {name}
        </p>
        {detail ? (
          <p
            className={cn(
              "line-clamp-2 leading-snug text-muted-foreground",
              size === "card" ? "mt-0.5 text-[13px]" : "text-xs"
            )}
          >
            {detail}
          </p>
        ) : null}
      </div>
    </Link>
  );
}
