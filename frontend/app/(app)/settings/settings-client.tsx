"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { useSession } from "@/components/auth/auth-provider";
import { AccountSection } from "@/components/settings/account-section";
import { AppearanceSection } from "@/components/settings/appearance-section";
import { DataSection } from "@/components/settings/data-section";
import { DeleteSection } from "@/components/settings/delete-section";
import { DiscoverySection } from "@/components/settings/discovery-section";
import { LibrarySection } from "@/components/settings/library-section";
import { NotificationsSection } from "@/components/settings/notifications-section";
import { ProfileSection } from "@/components/settings/profile-section";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button, buttonVariants } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { usePref } from "@/lib/local-prefs";
import { readSection, type SectionId } from "@/lib/settings-sections";
import { cn } from "@/lib/utils";

const SECTIONS: {
  group: string;
  items: { id: SectionId; label: string }[];
}[] = [
  {
    group: "Account",
    items: [
      { id: "profile", label: "Profile" },
      { id: "account", label: "Account" },
    ],
  },
  {
    group: "Preferences",
    items: [
      { id: "appearance", label: "Appearance" },
      { id: "library", label: "Library" },
      { id: "discovery", label: "Discovery" },
      { id: "notifications", label: "Notifications" },
    ],
  },
  {
    group: "Data",
    items: [
      { id: "data", label: "Your data" },
      { id: "delete", label: "Delete account" },
    ],
  },
];

/** The url a section lives at. The page itself opens Profile on a wide
 *  screen and the list of sections on a phone, so the phone's list names
 *  Profile outright. */
function sectionHref(id: SectionId | null): string {
  return id == null ? "/settings" : `/settings?section=${id}`;
}

/** The rail's link for a section. Profile is the page itself. */
function railHref(id: SectionId): string {
  return sectionHref(id === "profile" ? null : id);
}

/** The section the url names, or none when it names none. */
function sectionInUrl(): SectionId | null {
  const value = new URLSearchParams(window.location.search).get("section");
  return value == null ? null : readSection(value);
}

/** A click the browser should handle itself: a new tab, a new window. */
function isModified(e: React.MouseEvent): boolean {
  return e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;
}

/** Stands in for a section that needs the profile, until it arrives. */
function SectionSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-6">
      <span className="sr-only">Loading your settings</span>
      <Skeleton className="h-7 w-40 rounded-lg" />
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex flex-col gap-2">
          <Skeleton className="h-4 w-32 rounded-lg" />
          <Skeleton className="h-9 w-full max-w-[440px] rounded-lg" />
        </div>
      ))}
    </div>
  );
}

const LIST_ROW =
  "flex min-h-12 w-full items-center gap-3 px-4 text-left text-[15px] outline-none transition-colors hover:bg-muted active:bg-muted focus-visible:bg-muted focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring/30";

/** Where focus goes once a section change has drawn: the open section's
 *  heading, a row of the phone list, or whichever of those fits a step
 *  through history. */
type FocusTarget = "pane" | "history" | SectionId;

/**
 * Settings shell, modelled on the GitHub reference: identity block above a
 * grouped rail, active item carrying a filled row plus a 2px violet bar,
 * sections split into components/settings/*. On a phone the page is a
 * grouped list of the sections instead, and each one opens on its own with
 * a way back to the list.
 */
export function SettingsClient({
  initialSection = null,
}: {
  /** The section the url names. None is the page itself: Profile on a wide
   *  screen, the list on a phone. */
  initialSection?: SectionId | null;
}) {
  // The session already holds the profile, so Settings reads it from there
  // rather than fetching its own. Saves return the new row, which goes back
  // into the session, so greetings update without a reload.
  const {
    user,
    profile: me,
    profileFailed: loadFailed,
    reloadProfile: retry,
    setProfile: onProfileSaved,
  } = useSession();
  const [section, setSection] = React.useState<SectionId | null>(initialSection);
  const current = section ?? "profile";
  const [themeMode] = usePref("themeMode");
  const listRef = React.useRef<HTMLElement>(null);
  const paneRef = React.useRef<HTMLDivElement>(null);
  const focusAfter = React.useRef<FocusTarget | null>(null);
  const shown = React.useRef(section);
  // A section opened from the phone list has the list right behind it in
  // history, so its Back steps back rather than stacking a new entry.
  const fromList = React.useRef(false);

  // Each section has its own url, so a link, a reload and Back all land on
  // it. The links are real, so a new tab or a copied link works too. A plain
  // click swaps the section here instead of loading the page again.
  const go = (next: SectionId | null) => {
    if (next === section) return;
    fromList.current = false;
    setSection(next);
    window.history.pushState(null, "", sectionHref(next));
  };
  const follow = (e: React.MouseEvent<HTMLAnchorElement>, act: () => void) => {
    if (isModified(e)) return;
    e.preventDefault();
    act();
  };
  const backToList = () => {
    focusAfter.current = section;
    if (fromList.current) {
      fromList.current = false;
      window.history.back();
    } else {
      go(null);
    }
  };

  React.useEffect(() => {
    const onPop = () => {
      fromList.current = false;
      focusAfter.current ??= "history";
      setSection(sectionInUrl());
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // An old link, such as one to Lists, lands on the section that took its
  // place, and the address says so.
  React.useEffect(() => {
    const named = new URLSearchParams(window.location.search).get("section");
    if (named != null && named !== section) {
      window.history.replaceState(null, "", sectionHref(section));
    }
    // Only the url the page arrived at.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // On a phone a change swaps the whole screen, so it starts at the top and
  // focus moves with it: into the section opened, or back to the row it was
  // opened from. A click in the rail leaves focus where it is.
  React.useEffect(() => {
    const left = shown.current;
    shown.current = section;
    const target = focusAfter.current;
    focusAfter.current = null;
    if (target == null || left === section) return;
    window.scrollTo(0, 0);
    const into =
      target === "history" ? (section == null ? left : "pane") : target;
    if (into === "pane") {
      const heading = paneRef.current?.querySelector<HTMLElement>("h1");
      if (heading) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      } else {
        paneRef.current?.focus({ preventScroll: true });
      }
    } else if (into != null) {
      listRef.current
        ?.querySelector<HTMLElement>(`[data-section="${into}"]`)
        ?.focus({ preventScroll: true });
    }
  }, [section]);

  const avatarSrc = me?.avatarUrl ?? null;

  // The profile and notification forms start from the loaded profile. Shown
  // blank after a failed load, a save would overwrite the real one, and shown
  // before it arrives, they would claim choices nobody has read yet.
  const loadError = (
    <div className="flex flex-col items-start gap-3 py-8">
      <p role="alert" className="text-[15px] font-semibold text-foreground">
        Could not load your settings.
      </p>
      <p className="text-sm text-muted-foreground">
        Klyvi did not answer in time. Nothing you saved before is lost.
      </p>
      <Button variant="secondary" onClick={retry}>
        Try again
      </Button>
    </div>
  );
  const needsProfile = (body: React.ReactNode) =>
    loadFailed ? loadError : me ? body : <SectionSkeleton />;

  const sections: Record<SectionId, React.ReactNode> = {
    profile: needsProfile(<ProfileSection me={me} onSaved={onProfileSaved} />),
    account: (
      <AccountSection
        onOpenData={() => {
          focusAfter.current = "pane";
          go("data");
        }}
      />
    ),
    appearance: <AppearanceSection />,
    library: <LibrarySection />,
    discovery: <DiscoverySection />,
    notifications: needsProfile(
      <NotificationsSection me={me} onSaved={onProfileSaved} />
    ),
    data: <DataSection />,
    delete: <DeleteSection />,
  };

  const rail = (
    <nav aria-label="Settings" className="flex flex-col gap-6">
      {SECTIONS.map((s) => (
        <div key={s.group}>
          <p className="mb-2 px-3 text-xs text-muted-foreground">{s.group}</p>
          <div className="flex flex-col gap-1">
            {s.items.map((item) => {
              const isActive = current === item.id;
              return (
                <a
                  key={item.id}
                  href={railHref(item.id)}
                  onClick={(e) =>
                    follow(e, () => go(item.id === "profile" ? null : item.id))
                  }
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "tap-target relative flex min-h-9 w-full items-center rounded-lg px-3 text-left text-sm outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/30",
                    isActive
                      ? "bg-muted font-medium text-foreground before:absolute before:top-2 before:bottom-2 before:left-0 before:w-0.5 before:rounded-full before:bg-violet-text"
                      : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                  )}
                >
                  {item.label}
                </a>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  // Phones: the sections as a grouped list, each row opening one.
  const list = (
    <nav
      ref={listRef}
      aria-label="Settings sections"
      className={cn(
        "flex flex-col gap-6 md:hidden",
        section != null && "hidden"
      )}
    >
      {SECTIONS.map((s) => (
        <div key={s.group}>
          <p className="mb-2 px-4 text-xs text-muted-foreground">{s.group}</p>
          <ul className="divide-y divide-border overflow-hidden rounded-lg bg-card ring-1 ring-foreground/5 dark:ring-foreground/10">
            {s.items.map((item) => (
              <li key={item.id}>
                <a
                  href={sectionHref(item.id)}
                  data-section={item.id}
                  onClick={(e) =>
                    follow(e, () => {
                      go(item.id);
                      fromList.current = true;
                      focusAfter.current = "pane";
                    })
                  }
                  className={cn(
                    LIST_ROW,
                    item.id === "delete" ? "text-destructive" : "text-foreground"
                  )}
                >
                  <span className="flex-1">{item.label}</span>
                  {/* A space, so the row reads "Appearance Dark". */}{" "}
                  {item.id === "appearance" ? (
                    <span className="text-sm text-muted-foreground">
                      {themeMode === "light" ? "Light" : "Dark"}
                    </span>
                  ) : null}
                  <ChevronRight
                    aria-hidden="true"
                    className="size-4 text-muted-foreground"
                  />
                </a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );

  return (
    <main className="mx-auto w-full max-w-[1400px] px-4 py-8 md:px-6">
      {section == null ? (
        <h1 className="mb-6 text-xl font-semibold tracking-tight md:hidden">
          Settings
        </h1>
      ) : null}

      {/* The name and email wait for the account rather than standing in
          with a placeholder that then swaps. On a phone they head the list,
          not each section. */}
      <div
        className={cn(
          "mb-8 flex items-center gap-3",
          section != null && "max-md:hidden"
        )}
      >
        <Avatar className="size-10">
          {avatarSrc ? <AvatarImage src={avatarSrc} alt="" /> : null}
          <AvatarFallback>
            {me ? me.username.charAt(0).toUpperCase() : null}
          </AvatarFallback>
        </Avatar>
        <div className="flex min-w-0 flex-col gap-1">
          {me ? (
            <p className="truncate text-sm font-semibold text-foreground">
              {me.username}
            </p>
          ) : (
            <Skeleton aria-hidden="true" className="h-4 w-32 rounded-lg" />
          )}
          {user?.email ? (
            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
          ) : (
            <Skeleton aria-hidden="true" className="h-3 w-40 rounded-lg" />
          )}
        </div>
      </div>

      {list}

      <div className="flex gap-12">
        <aside className="hidden w-56 shrink-0 md:block">{rail}</aside>

        <div
          ref={paneRef}
          tabIndex={-1}
          className={cn(
            "min-w-0 flex-1 outline-none",
            section == null && "max-md:hidden"
          )}
        >
          <a
            href="/settings"
            onClick={(e) => follow(e, backToList)}
            className={cn(
              buttonVariants({ variant: "link", size: "sm" }),
              "tap-target mb-4 min-h-11 gap-1 px-0 md:hidden"
            )}
          >
            <ChevronLeft aria-hidden="true" data-icon="inline-start" />
            Settings
          </a>
          {sections[current]}
          <Separator className="mt-12 md:hidden" />
        </div>
      </div>
    </main>
  );
}
