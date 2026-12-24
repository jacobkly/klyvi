"use client";

import * as React from "react";
import Link from "next/link";

import { MediaRail } from "@/components/klyvi/media-rail";
import { PersonPhoto } from "@/components/klyvi/person-photo";
import { SectionHeader } from "@/components/klyvi/section-header";
import { PeopleDialog } from "@/components/media/people-dialog";
import { personHref } from "@/lib/media-href";
import type { CastMember } from "@/lib/mock-media";

/** How many faces the rail holds before "See all" takes over. */
const IN_RAIL = 12;

/** The cast as a row of faces, the first twelve, with the rest one tap away. */
export function CastRail({ cast }: { cast: CastMember[] }) {
  const [open, setOpen] = React.useState(false);

  if (cast.length === 0) {
    return (
      <section className="mb-10">
        <SectionHeader title="Cast" className="mb-4" />
        <p className="text-sm text-muted-foreground">
          Cast is not listed for this title.
        </p>
      </section>
    );
  }

  return (
    <div className="mb-10">
      <MediaRail
        title="Cast"
        items="people"
        action={
          cast.length > IN_RAIL
            ? { label: "See all", onClick: () => setOpen(true) }
            : undefined
        }
      >
        {cast.slice(0, IN_RAIL).map((c) => (
          <CastCard key={c.id} person={c} />
        ))}
      </MediaRail>
      <PeopleDialog
        title="Cast"
        people={cast.map((c) => ({
          ...c,
          detail: c.character,
          label: castLabel(c),
        }))}
        open={open}
        onOpenChange={setOpen}
      />
    </div>
  );
}

/** "Tom Hardy, as Eames", or just the name when the part has none. */
function castLabel(c: CastMember): string {
  return c.character ? `${c.name}, as ${c.character}` : c.name;
}

function CastCard({ person }: { person: CastMember }) {
  return (
    <Link
      href={personHref(person.id)}
      // A first view of a person costs the API a TMDB call, so nobody is
      // fetched until they are picked.
      prefetch={false}
      aria-label={castLabel(person)}
      className="group/person block text-center outline-none"
    >
      <PersonPhoto
        name={person.name}
        path={person.profilePath}
        size="rail"
        className="transition-transform duration-(--dur-base) ease-(--ease-enter) group-focus-visible/person:ring-3 group-focus-visible/person:ring-ring/50 pointer-fine:group-hover/person:-translate-y-0.5"
      />
      <p className="mt-2 line-clamp-2 text-xs leading-snug font-medium text-foreground">
        {person.name}
      </p>
      {person.character ? (
        <p className="mt-0.5 line-clamp-2 text-xs leading-snug text-muted-foreground">
          {person.character}
        </p>
      ) : null}
    </Link>
  );
}
