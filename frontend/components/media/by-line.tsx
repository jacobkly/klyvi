import Link from "next/link";
import * as React from "react";

import type { ByLine } from "@/lib/media-facts";
import { personHref } from "@/lib/media-href";

/** "Directed by X. Written by Y, Z", each name a link to their page. */
export function ByLineText({ lines }: { lines: ByLine[] }) {
  if (lines.length === 0) return null;
  return (
    <p data-testid="by-line" className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
      {lines.map((line, i) => (
        <React.Fragment key={line.verb}>
          {i > 0 ? ". " : null}
          {line.verb}{" "}
          {line.people.map((p, j) => (
            <React.Fragment key={p.id}>
              {j > 0 ? ", " : null}
              <Link
                href={personHref(p.id)}
                // A first view of a person costs the API a TMDB call, so
                // nobody is fetched until they are picked.
                prefetch={false}
                className="tap-target rounded-sm text-foreground underline decoration-foreground/30 underline-offset-4 outline-none hover:decoration-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {p.name}
              </Link>
            </React.Fragment>
          ))}
        </React.Fragment>
      ))}
    </p>
  );
}
