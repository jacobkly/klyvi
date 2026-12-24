import { ReasonChips } from "@/components/klyvi/reason-chips";
import type { Reason } from "@/lib/types";

/**
 * The "Your taste" chips and the line under them. Home and the profile both
 * render this, so the two never describe the taste differently.
 */
export function TasteTags({
  tags,
  className,
}: {
  tags: Reason[];
  className?: string;
}) {
  return (
    <div className={className}>
      <ReasonChips reasons={tags} max={6} label="Taste tags" />
      <p className="mt-3 text-xs text-muted-foreground">
        The genres and themes that keep turning up in your picks. They sharpen
        as you rate.
      </p>
    </div>
  );
}
