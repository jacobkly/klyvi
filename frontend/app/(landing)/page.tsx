import { SiteFooter } from "@/components/klyvi/site-footer";
import { COPY } from "@/components/marketing/landing/copy";
import { CLOSING, SERIES } from "@/components/marketing/landing/films";
import { DISPLAY, MainButton } from "@/components/marketing/landing/hero-words";
import { LandingNav } from "@/components/marketing/landing/landing-nav";
import { MoodRoom } from "@/components/marketing/landing/mood-room";
import { RotatingHero } from "@/components/marketing/landing/rotating-hero";
import { SeasonScores } from "@/components/marketing/landing/seasons";
import { StillArt } from "@/components/marketing/landing/still-art";
import { Twenty } from "@/components/marketing/landing/twenty";
import { cn } from "@/lib/utils";

export const metadata = {
  title: "Klyvi · Know what to watch right now",
  description:
    "Klyvi learns what you actually like and tells you what to watch right now, with the reason it picked it.",
  alternates: { canonical: "/" },
};

const PAGE = "mx-auto w-full max-w-(--page-landing) px-4";
const NARROW = cn(DISPLAY, "font-stretch-[62%]");
const H2 = cn(NARROW, "text-5xl leading-none font-semibold lg:text-7xl ultrawide:text-8xl");
const LINE = "mt-6 max-w-lg text-lg ultrawide:max-w-3xl ultrawide:text-2xl";

/** A still as a band across the page, darkened from the bottom for the words
 *  on it. Dark in both themes, because the still is. */
function Still({
  path,
  className,
  children,
}: {
  path: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={cn(
        "dark relative isolate flex flex-col justify-end bg-background text-foreground",
        className
      )}
    >
      <div aria-hidden="true" className="still-frame absolute inset-0 -z-20 overflow-hidden">
        <StillArt path={path} />
      </div>
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-linear-to-t from-background via-background/70 to-background/20"
      />
      {children}
    </section>
  );
}

/** The landing page. Its words live in copy.ts and its films in films.ts, so it
 *  needs nothing from the API. */
export default function LandingPage() {
  return (
    // The nav and the footer read the same width, so they widen with the page.
    <div className="flex flex-col [--page-landing:var(--page-landing-wide)]">
      <LandingNav />
      <main>
        <RotatingHero />
        <MoodRoom />

        <section className="pt-24 lg:pt-(--landing-room)">
          <div className={PAGE}>
            <h2 className={H2}>{COPY.rateHeading.text}</h2>
            <p className={cn(LINE, "text-muted-foreground")}>{COPY.rateLine}</p>
          </div>
          <Twenty className="mt-12 lg:mt-24" />
        </section>

        <section className={cn(PAGE, "py-24 lg:py-(--landing-room)")}>
          <h2 className={H2}>{COPY.importHeading}</h2>
          <p className={cn(LINE, "text-muted-foreground")}>{COPY.importLine}</p>
        </section>

        <Still
          path={SERIES.backdropPath}
          className="min-h-(--landing-band)"
        >
          <div className={cn(PAGE, "grid gap-x-24 gap-y-12 pt-(--landing-room) pb-16 lg:grid-cols-2 lg:items-end lg:pb-24")}>
            <div>
              <h2 className={H2}>{COPY.trackHeading}</h2>
              <p className={cn(LINE, "text-foreground/90")}>{COPY.trackLine}</p>
            </div>
            <SeasonScores className="ultrawide:w-full ultrawide:max-w-3xl ultrawide:justify-self-end" />
          </div>
        </Still>

        <section className={cn(PAGE, "py-24 lg:py-(--landing-room)")}>
          <p className={cn(NARROW, "text-4xl leading-tight font-medium lg:text-6xl")}>{COPY.terms}</p>
        </section>

        <Still
          path={CLOSING.backdropPath!}
          className="min-h-(--landing-band-short)"
        >
          <div className={cn(PAGE, "flex flex-col gap-8 pt-(--landing-room) pb-16 lg:flex-row lg:items-end lg:justify-between")}>
            <h2 className={H2}>{COPY.close}</h2>
            <MainButton className="max-sm:w-full lg:shrink-0" />
          </div>
        </Still>
      </main>
      <SiteFooter />
    </div>
  );
}
