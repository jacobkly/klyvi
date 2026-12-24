"use client";

import * as React from "react";

import { MediaRail } from "@/components/klyvi/media-rail";
import { PersonPhoto } from "@/components/klyvi/person-photo";
import { SectionHeader } from "@/components/klyvi/section-header";
import { PeopleDialog } from "@/components/media/people-dialog";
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
        people={cast.map((c) => ({ ...c, detail: c.character }))}
        open={open}
        onOpenChange={setOpen}
      />
    </div>
  );
}

function CastCard({ person }: { person: CastMember }) {
  return (
    <div className="text-center">
      <PersonPhoto name={person.name} path={person.profilePath} size="rail" />
      <p className="mt-2 line-clamp-2 text-xs leading-snug font-medium text-foreground">
        {person.name}
      </p>
      {person.character ? (
        <p className="mt-0.5 line-clamp-2 text-xs leading-snug text-muted-foreground">
          {person.character}
        </p>
      ) : null}
    </div>
  );
}
