"use client";

import * as React from "react";

import { PersonRow } from "@/components/klyvi/person-row";
import { SectionHeader } from "@/components/klyvi/section-header";
import { PeopleDialog } from "@/components/media/people-dialog";
import type { CrewMember } from "@/lib/mock-media";

/** How many people show before "See all" takes over. */
const SHOWN = 6;

/** The crew by person: each one once, with every job they had. */
export function CrewList({ crew }: { crew: CrewMember[] }) {
  const [open, setOpen] = React.useState(false);
  const people = crew.map((c) => ({
    ...c,
    detail: c.jobs.join(", "),
    label: [c.name, ...c.jobs].join(", "),
  }));

  return (
    <section className="mb-10">
      <SectionHeader
        title="Crew"
        action={
          crew.length > SHOWN
            ? { label: "See all", onClick: () => setOpen(true) }
            : undefined
        }
        className="mb-4"
      />
      <ul className="-mx-2 grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2 xl:grid-cols-3">
        {people.slice(0, SHOWN).map((p) => (
          <li key={p.id}>
            <PersonRow
              id={p.id}
              name={p.name}
              photo={p.profilePath}
              detail={p.detail}
              label={p.label}
            />
          </li>
        ))}
      </ul>
      <PeopleDialog title="Crew" people={people} open={open} onOpenChange={setOpen} />
    </section>
  );
}
