import { AmbientArt } from "@/components/klyvi/ambient-art";
import { PersonPhoto } from "@/components/klyvi/person-photo";
import { BackdropHero } from "@/components/media/backdrop-hero";
import { FactsPreview, MetadataList } from "@/components/media/metadata-list";
import { FavoriteButton } from "@/components/person/favorite-button";
import { PersonBio } from "@/components/person/person-bio";
import { MineProvider } from "@/components/person/person-mine";
import { PersonTitles } from "@/components/person/person-titles";
import { YouAndThem } from "@/components/person/you-and-them";
import { knownForLine, personFacts } from "@/lib/person";
import type { Person } from "@/lib/types";

/** The title page's hero grid, with a face in the poster's place. */
export const PERSON_HERO =
  "grid grid-cols-[7rem_minmax(0,1fr)] gap-x-4 gap-y-5 [grid-template-areas:'photo_head'_'ctrl_ctrl'_'body_body'] sm:grid-cols-[11rem_minmax(0,1fr)] sm:grid-rows-[auto_auto_1fr] sm:gap-x-8 sm:gap-y-3 sm:[grid-template-areas:'photo_head'_'photo_body'_'ctrl_body'] lg:grid-cols-[13rem_minmax(0,1fr)_18rem] lg:[grid-template-areas:'photo_head_side'_'photo_body_side'_'ctrl_body_side'] xl:grid-cols-[13rem_minmax(0,1fr)_22rem] xl:gap-x-10";

/**
 * A person, laid out like a title: their face where the poster goes, the
 * backdrop of their best-known title, what you have seen of them where a title
 * says where to watch, and their work where a title has its cast.
 */
export function PersonView({ person }: { person: Person }) {
  const knownFor = knownForLine(person.knownFor);
  const today = new Date().toISOString().slice(0, 10);
  const facts = personFacts(person, today);
  return (
    <main className="mx-auto w-full max-w-[1400px]">
      <AmbientArt path={person.backdropPath ?? person.profilePath} />
      <MineProvider titles={person.titles}>
        <BackdropHero backdropPath={person.backdropPath}>
          <div className="px-4 md:px-6">
            <div className={PERSON_HERO}>
              <div className="[grid-area:photo]">
                <PersonPhoto
                  name={person.name}
                  path={person.profilePath}
                  size="page"
                  eager
                />
              </div>

              <div className="[grid-area:ctrl]">
                <FavoriteButton id={person.id} name={person.name} />
              </div>

              <div className="min-w-0 self-center [grid-area:head] sm:self-start sm:pt-10 lg:pt-16">
                <h1 className="text-2xl font-semibold tracking-tight text-balance break-words text-foreground sm:text-3xl lg:text-4xl">
                  {person.name}
                </h1>
                {knownFor ? (
                  <p className="mt-1.5 text-sm text-muted-foreground">{knownFor}</p>
                ) : null}
              </div>

              <div className="min-w-0 [grid-area:body] sm:mt-2">
                {person.biography ? (
                  <PersonBio name={person.name} text={person.biography} />
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No biography available for them yet.
                  </p>
                )}
                <FactsPreview items={facts} />
              </div>

              <div className="col-span-full mt-5 min-w-0 empty:hidden sm:mt-7 lg:col-span-1 lg:mt-0 lg:self-start lg:pt-4 lg:[grid-area:side]">
                <YouAndThem name={person.name} titles={person.titles} today={today} />
              </div>
            </div>

            <div className="mt-10 flex gap-10 pb-16">
              <aside className="hidden w-52 shrink-0 lg:block">
                <MetadataList items={facts} />
              </aside>
              <div className="min-w-0 flex-1">
                <PersonTitles
                  name={person.name}
                  titles={person.titles}
                  total={person.titleCount}
                />
              </div>
            </div>
          </div>
        </BackdropHero>
      </MineProvider>
    </main>
  );
}
