"use client";

import * as React from "react";

import { PersonRow } from "@/components/klyvi/person-row";
import { DialogTitle } from "@/components/ui/dialog";
import { ResponsiveDialog } from "@/components/ui/responsive-dialog";

export type ListedPerson = {
  id: number;
  name: string;
  profilePath: string | null;
  /** The part they play, or their jobs. */
  detail: string | null;
  /** What a screen reader hears: "Tom Hardy, as Eames". */
  label: string;
};

/** Everyone in a title's cast or crew, as rows, behind "See all". */
export function PeopleDialog({
  title,
  people,
  open,
  onOpenChange,
}: {
  title: string;
  people: ListedPerson[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <DialogTitle>
        {title}{" "}
        <span data-numeric className="font-mono text-sm text-muted-foreground">
          {people.length}
        </span>
      </DialogTitle>
      <ul className="-mx-2 flex flex-col gap-1 md:max-h-[60dvh] md:overflow-y-auto md:overscroll-contain">
        {people.map((p) => (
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
    </ResponsiveDialog>
  );
}
