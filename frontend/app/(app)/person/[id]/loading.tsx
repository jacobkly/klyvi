import { PosterCardSkeleton } from "@/components/klyvi/skeletons";
import { PERSON_GRID } from "@/components/person/person-grid";
import { PERSON_HERO } from "@/components/person/person-view";
import { Skeleton } from "@/components/ui/skeleton";

/** The person page arriving: face, heart, name, bio, panel, then the grid. */
export default function Loading() {
  return (
    <main className="mx-auto w-full max-w-[1400px] px-4 pt-44 sm:pt-60 md:px-6 lg:pt-80">
      <div className={PERSON_HERO}>
        <Skeleton className="aspect-square w-full rounded-full [grid-area:photo]" />
        <Skeleton className="h-11 w-full rounded-full [grid-area:ctrl]" />
        <div className="min-w-0 self-center [grid-area:head] sm:self-start sm:pt-10 lg:pt-16">
          <Skeleton className="h-9 w-64 max-w-full rounded-lg" />
          <Skeleton className="mt-2 h-4 w-32 rounded-lg" />
        </div>
        <div className="flex min-w-0 flex-col gap-2 [grid-area:body] sm:mt-2">
          <Skeleton className="h-4 w-full max-w-[60ch] rounded-lg" />
          <Skeleton className="h-4 w-full max-w-[60ch] rounded-lg" />
          <Skeleton className="h-4 w-full max-w-[52ch] rounded-lg" />
          <Skeleton className="h-4 w-2/3 max-w-[40ch] rounded-lg" />
        </div>
        <div className="col-span-full mt-5 sm:mt-7 lg:col-span-1 lg:mt-0 lg:pt-4 lg:[grid-area:side]">
          <Skeleton className="h-3 w-28 rounded-lg" />
          <Skeleton className="mt-3 h-36 w-full rounded-lg" />
        </div>
      </div>
      <div className="mt-10 flex gap-10 pb-16">
        <Skeleton className="hidden h-72 w-52 shrink-0 rounded-lg lg:block" />
        <div className="min-w-0 flex-1">
          <Skeleton className="h-4 w-32 rounded-lg" />
          <div className="my-4 h-11" />
          <div className={PERSON_GRID}>
            {Array.from({ length: 12 }).map((_, i) => (
              <PosterCardSkeleton key={i} variant="below" />
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
