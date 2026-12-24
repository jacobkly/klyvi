"use client";

import * as React from "react";

import { useSession } from "@/components/auth/auth-provider";
import { ReasonChips } from "@/components/klyvi/reason-chips";
import { getFeed } from "@/lib/api/reco";
import type { Reason } from "@/lib/types";
import { useIsPhone } from "@/lib/use-is-phone";

/**
 * Why this title is one of your picks, in the hero of its page. Reasons only
 * come with the feed, so this shows for a title that is in yours right now
 * and stays away for every other one. A phone's hero has no room for it.
 */
export function TitleReasons({
  kind,
  tmdbId,
}: {
  /** Film and series ids overlap, so the id alone is not enough. */
  kind: "movie" | "tv";
  tmdbId: number;
}) {
  const { user } = useSession();
  const phone = useIsPhone();
  const headingId = React.useId();
  const [found, setFound] = React.useState<{ id: string; reasons: Reason[] } | null>(null);

  const id = `${kind}/${tmdbId}`;
  const asks = user != null && !phone;
  React.useEffect(() => {
    if (!asks) return;
    const ctl = new AbortController();
    getFeed({ signal: ctl.signal })
      .then((feed) => {
        const mine = feed.find(
          (p) =>
            p.tmdbId === tmdbId &&
            (p.mediaType === "movie") === (kind === "movie")
        );
        if (!ctl.signal.aborted) setFound({ id, reasons: mine?.reasons ?? [] });
      })
      // The reasons are an extra. The page stands without them.
      .catch(() => {});
    return () => ctl.abort();
  }, [asks, id, kind, tmdbId]);

  if (!asks || found?.id !== id || !found.reasons.some((r) => r.name)) return null;

  return (
    <section aria-labelledby={headingId}>
      <h2
        id={headingId}
        className="mb-3 text-xs font-medium tracking-[0.12em] uppercase text-muted-foreground"
      >
        Why it fits you
      </h2>
      <ReasonChips reasons={found.reasons} size="lg" wrap />
    </section>
  );
}
