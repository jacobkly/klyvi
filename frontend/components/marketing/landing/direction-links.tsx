import Link from "next/link";

const ALL = [
  ["a", "A, The pick"],
  ["b", "B, The wall that sorts itself"],
  ["c", "C, One film tonight"],
] as const;

/** For the owner while a direction is being chosen: the other two, from the
 *  foot of each. Goes when one is picked. */
export function DirectionLinks({ here }: { here: "a" | "b" | "c" }) {
  return (
    <nav aria-label="Landing directions" className="border-t border-border">
      <ul className="mx-auto flex w-full max-w-(--page-landing) flex-wrap gap-x-6 gap-y-1 px-4 py-4 text-sm md:px-6">
        {ALL.map(([id, name]) => (
          <li key={id}>
            <Link
              href={`/landing/${id}`}
              aria-current={id === here ? "page" : undefined}
              className="tap-target inline-flex items-center text-muted-foreground underline-offset-4 hover:underline aria-[current=page]:text-foreground"
            >
              {name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
