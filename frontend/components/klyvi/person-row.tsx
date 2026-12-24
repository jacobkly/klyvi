import { PersonPhoto } from "@/components/klyvi/person-photo";

/** A person as a row: their face, their name, and what they did. */
export function PersonRow({
  name,
  photo,
  detail,
}: {
  name: string;
  photo: string | null;
  /** The part, the jobs, or what they are known for. */
  detail: string | null;
}) {
  return (
    <div className="flex min-h-11 min-w-0 items-center gap-3">
      <PersonPhoto name={name} path={photo} size="row" />
      <div className="min-w-0">
        <p className="line-clamp-2 text-sm leading-snug font-medium text-foreground">
          {name}
        </p>
        {detail ? (
          <p className="line-clamp-2 text-xs leading-snug text-muted-foreground">
            {detail}
          </p>
        ) : null}
      </div>
    </div>
  );
}
