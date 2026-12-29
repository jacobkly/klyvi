"use client";

import * as React from "react";
import { Heart } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";

import { useSession } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";
import {
  FAVORITE_PEOPLE_MAX,
  listFavoritePeople,
  setFavoritePerson,
} from "@/lib/api/favorites";
import { ApiError } from "@/lib/api/http";
import { cn } from "@/lib/utils";

/**
 * The heart under a person's photo. It turns at once and turns back if the
 * write fails. Quick taps run one at a time, and only the last one's answer
 * may turn it back. Signed out, it leads to sign in and back here.
 */
export function FavoriteButton({ id, name }: { id: number; name: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user } = useSession();
  const userId = user?.id ?? null;
  const [favorite, setFavorite] = React.useState(false);
  /** What the server last had, to fall back to. */
  const saved = React.useRef(false);
  const queue = React.useRef<Promise<unknown>>(Promise.resolve());
  /** Counts taps, so a slow first answer never undoes one. */
  const taps = React.useRef(0);

  React.useEffect(() => {
    if (!userId) return;
    let live = true;
    listFavoritePeople()
      .then((people) => {
        if (!live || taps.current > 0) return;
        saved.current = people.some((p) => p.id === id);
        setFavorite(saved.current);
      })
      // The heart stays empty. Tapping it is safe either way.
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [userId, id]);

  function toggle() {
    if (!userId) {
      router.push(`/signin?next=${encodeURIComponent(pathname)}`);
      return;
    }
    const next = !favorite;
    const tap = ++taps.current;
    setFavorite(next);
    queue.current = queue.current.then(async () => {
      try {
        await setFavoritePerson(id, next);
        saved.current = next;
      } catch (err) {
        if (tap !== taps.current) return;
        setFavorite(saved.current);
        toast.error(
          err instanceof ApiError && err.status === 409
            ? `You can have ${FAVORITE_PEOPLE_MAX} favorite people. Remove one first.`
            : "Could not update that. Try again"
        );
      }
    });
  }

  const on = userId != null && favorite;
  return (
    <Button
      variant="outline"
      size="touch"
      className={cn("w-full", on && "text-violet-text hover:text-violet-text")}
      aria-label={`Favorite ${name}`}
      aria-pressed={on}
      onClick={toggle}
    >
      <Heart aria-hidden="true" className={cn(on && "fill-current")} />
      Favorite
    </Button>
  );
}
