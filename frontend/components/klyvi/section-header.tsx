import Link from "next/link";

import { cn } from "@/lib/utils";

/** The link at the header's far end, or a button when it opens something on
 *  this page. */
type SectionAction = { label: string; href: string } | { label: string; onClick: () => void };

const ACTION =
  "tap-target inline-flex shrink-0 items-center rounded-full text-xs font-medium text-violet-text outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/30";

/**
 * The overline section header used everywhere content is grouped: rails,
 * dashboard modules, detail-page sections. Enforces the rhythm from the
 * Letterboxd reference: small-caps muted label, hairline rule running to the
 * right edge, optional action link at the far end.
 */
function SectionHeader({
  title,
  action,
  className,
}: {
  title: string;
  action?: SectionAction;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center gap-4", className)}>
      <h2 className="min-w-0 wrap-break-word text-xs font-medium tracking-[0.12em] uppercase text-muted-foreground">
        {title}
      </h2>
      <div className="h-px min-w-4 flex-1 bg-border" aria-hidden="true" />
      {!action ? null : "href" in action ? (
        <Link href={action.href} className={ACTION}>
          {action.label}
        </Link>
      ) : (
        <button type="button" onClick={action.onClick} className={ACTION}>
          {action.label}
        </button>
      )}
    </div>
  );
}

export { SectionHeader };
export type { SectionAction };
