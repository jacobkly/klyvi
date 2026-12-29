"use client";

import * as React from "react";

import { MediaRail } from "@/components/klyvi/media-rail";
import { PersonFace } from "@/components/klyvi/person-face";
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
          <PersonFace
            key={c.id}
            id={c.id}
            name={c.name}
            photo={c.profilePath}
            detail={c.character}
            label={castLabel(c)}
          />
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
