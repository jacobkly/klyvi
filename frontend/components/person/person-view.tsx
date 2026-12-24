import { ExternalLink } from "lucide-react";

import { PersonPhoto } from "@/components/klyvi/person-photo";
import { PersonBio } from "@/components/person/person-bio";
import { PersonTitles } from "@/components/person/person-titles";
import type { Person } from "@/lib/types";

/** The page's frame, shared with its skeleton. Clears the Back button, which
 *  the shell draws over the top of a details page. */
export const PERSON_PAGE =
  "mx-auto grid w-full max-w-[1400px] grid-cols-1 gap-10 px-4 pt-24 pb-16 md:grid-cols-[11rem_minmax(0,1fr)] md:gap-8 md:px-6 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-10";

/** Photo beside the name on a phone, above it in the side column. */
export const PERSON_HEAD =
  "grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-4 md:grid-cols-1";

/** "Known for directing". TMDB's "Crew" says nothing, so it is left out. */
function knownForLine(department: string | null): string | null {
  if (!department || department === "Crew") return null;
  return `Known for ${department.toLowerCase()}`;
}

/**
 * A person: who they are in a narrow column, and their titles beside it. No
 * birthday, age, birthplace or gender, by choice. With no bio or photo the
 * column just gets shorter.
 */
export function PersonView({ person }: { person: Person }) {
  const knownFor = knownForLine(person.knownFor);
  return (
    <main className={PERSON_PAGE}>
      <div className="flex min-w-0 flex-col gap-4">
        <div className={PERSON_HEAD}>
          <PersonPhoto name={person.name} path={person.profilePath} size="page" eager />
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight text-balance break-words text-foreground">
              {person.name}
            </h1>
            {knownFor ? (
              <p className="mt-1 text-sm text-muted-foreground">{knownFor}</p>
            ) : null}
          </div>
        </div>
        {person.biography ? (
          <PersonBio name={person.name} text={person.biography} />
        ) : null}
        <a
          href={`https://www.themoviedb.org/person/${person.id}`}
          target="_blank"
          rel="noopener noreferrer"
          className="tap-target self-start text-sm text-muted-foreground underline underline-offset-2 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/30"
        >
          Full filmography on TMDB{" "}
          <ExternalLink aria-hidden="true" className="inline size-3.5 align-[-0.125em]" />
        </a>
      </div>
      <PersonTitles
        name={person.name}
        titles={person.titles}
        total={person.titleCount}
      />
    </main>
  );
}
