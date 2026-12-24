import { PosterCardSkeleton } from "@/components/klyvi/skeletons";
import { PERSON_GRID } from "@/components/person/person-grid";
import { PERSON_HEAD, PERSON_PAGE } from "@/components/person/person-view";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <main className={PERSON_PAGE}>
      <div className="flex min-w-0 flex-col gap-4">
        <div className={PERSON_HEAD}>
          <Skeleton className="aspect-square w-full rounded-full" />
          <div>
            <Skeleton className="h-7 w-40 max-w-full rounded-lg" />
            <Skeleton className="mt-2 h-4 w-28 rounded-lg" />
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-full rounded-lg" />
          <Skeleton className="h-4 w-full rounded-lg" />
          <Skeleton className="h-4 w-full rounded-lg" />
          <Skeleton className="h-4 w-2/3 rounded-lg" />
        </div>
      </div>
      <div>
        <Skeleton className="h-4 w-24 rounded-lg" />
        <div className="my-4 h-11" />
        <div className={PERSON_GRID}>
          {Array.from({ length: 12 }).map((_, i) => (
            <PosterCardSkeleton key={i} variant="below" />
          ))}
        </div>
      </div>
    </main>
  );
}
