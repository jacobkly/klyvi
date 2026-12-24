import Image from "next/image";
import Link from "next/link";

import { ReasonChips } from "@/components/klyvi/reason-chips";
import { SiteFooter } from "@/components/klyvi/site-footer";
import { COPY } from "@/components/marketing/landing/copy";
import { TryStills } from "@/components/marketing/landing/direction-c";
import { DirectionLinks } from "@/components/marketing/landing/direction-links";
import { SERIES, filmOfTheDay } from "@/components/marketing/landing/films";
import { DISPLAY, HeroActions, Lead, MainButton } from "@/components/marketing/landing/hero-words";
import { ImportCard } from "@/components/marketing/landing/import-card";
import { LandingNav } from "@/components/marketing/landing/landing-nav";
import { RateCard } from "@/components/marketing/landing/rate-card";
import { SeasonRows } from "@/components/marketing/landing/seasons";
import { mediaHref } from "@/lib/media-href";
import { formatRuntime } from "@/lib/mock-media";
import { tmdbImage } from "@/lib/tmdb-image";
import type { Scored } from "@/lib/types";
import { cn } from "@/lib/utils";

export const metadata = { title: "Landing C, One film tonight" };

/** The film changes with the day, so the page is built again every hour. The
 *  choice is made on the server and never swaps under the visitor. */
export const revalidate = 3600;

const PAGE = "mx-auto w-full max-w-(--page-landing) px-4";
const NARROW = cn(DISPLAY, "font-stretch-[62%]");
const H2 = cn(NARROW, "text-[2.5rem] leading-none font-semibold lg:text-6xl");

/** A still across the whole window, darkened from the bottom for the words
 *  on it. Phones set the words higher, so they get a deeper shade: the
 *  brightest daily still has to leave the headline at 3:1 and the lead at
 *  4.5:1. Dark in both themes, because the still is. */
function Still({
  path,
  first = false,
  className,
  children,
}: {
  path: string | null;
  first?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const src = tmdbImage(path);
  return (
    <section className={cn("dark relative isolate bg-background text-foreground", className)}>
      {src ? (
        <Image
          src={src}
          alt=""
          fill
          priority={first}
          sizes="100vw"
          className="-z-20 object-cover"
        />
      ) : null}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-linear-to-t from-background via-background/80 via-65% to-background/30 lg:via-background/60 lg:via-50% lg:to-background/10"
      />
      {children}
    </section>
  );
}

/** Billing for the film on the screen: what it is, and the one reason. */
function Credit({ film }: { film: Scored }) {
  return (
    <div className="border-t border-foreground/30 pt-4 lg:w-80 lg:shrink-0">
      <p className="text-sm text-foreground/80">Tonight&apos;s sample pick</p>
      <Link
        href={mediaHref(film)}
        className={cn(
          NARROW,
          "mt-1 inline-block rounded-sm text-3xl leading-none font-semibold underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
        )}
      >
        {film.title}
      </Link>
      <p data-numeric className="mt-1 font-mono text-sm text-foreground/80">
        {film.year} · {film.runtime != null ? formatRuntime(film.runtime) : null}
      </p>
      <ReasonChips reasons={film.reasons} max={1} size="lg" className="mt-3 [&>li:nth-child(n+2)]:hidden" />
    </div>
  );
}

export default function LandingCPage() {
  const tonight = filmOfTheDay();
  const next = filmOfTheDay(1);

  return (
    <>
      <LandingNav />
      <main>
        <Still
          path={tonight.backdropPath}
          first
          className="-mt-17 flex min-h-[80svh] flex-col justify-end lg:min-h-[86svh]"
        >
          <div
            className={cn(
              PAGE,
              "flex flex-col gap-6 pt-24 pb-6 lg:flex-row lg:items-end lg:justify-between lg:gap-12 lg:pb-12"
            )}
          >
            <div>
              <h1
                className={cn(NARROW, "text-6xl leading-[0.9] font-semibold sm:text-8xl lg:text-9xl")}
              >
                {COPY.headline.map((line) => (
                  <span key={line} className="block">
                    {line}
                  </span>
                ))}
              </h1>
              <Lead className="mt-4 max-w-lg text-foreground/90 max-sm:text-base" />
              <HeroActions className="mt-6" />
            </div>
            <Credit film={tonight} />
          </div>
        </Still>

        <TryStills />

        <section className="border-t border-border">
          <div className={cn(PAGE, "grid gap-x-12 gap-y-6 py-12 lg:grid-cols-[4fr_8fr] lg:py-24")}>
            <h2 className={H2}>{COPY.rateHeading.text}</h2>
            <RateCard side />
            <h2 className={cn(H2, "max-lg:mt-4")}>{COPY.importHeading}</h2>
            <ImportCard />
          </div>
        </section>

        <Still path={SERIES.backdropPath}>
          <div className={cn(PAGE, "grid gap-x-12 gap-y-6 pt-32 pb-12 lg:grid-cols-[4fr_8fr] lg:items-end lg:pt-64")}>
            <div>
              <h2 className={H2}>{COPY.trackHeading}</h2>
              <p className="mt-4 text-foreground/90">{COPY.trackLine}</p>
              <p className="mt-4 text-sm text-foreground/80">
                {SERIES.title}, every season. The scores are yours to set.
              </p>
            </div>
            <SeasonRows className="rounded-lg bg-background/90 px-4 sm:px-6" />
          </div>
        </Still>

        <section className={cn(PAGE, "py-12 lg:py-24")}>
          <p className={cn(NARROW, "text-4xl leading-tight font-medium lg:text-right lg:text-7xl lg:leading-none")}>
            {COPY.terms}
          </p>
        </section>

        <Still path={next.backdropPath} className="flex min-h-80 flex-col justify-end lg:min-h-128">
          <div className={cn(PAGE, "flex flex-col gap-6 py-8 lg:flex-row lg:items-end lg:justify-between lg:py-12")}>
            <h2 className={cn(NARROW, "text-5xl leading-[0.9] font-semibold lg:text-8xl")}>
              {COPY.close}
            </h2>
            <MainButton className="max-sm:w-full" />
          </div>
        </Still>
      </main>
      <SiteFooter />
      <DirectionLinks here="c" />
    </>
  );
}
