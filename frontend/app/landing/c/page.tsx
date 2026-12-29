import { SiteFooter } from "@/components/klyvi/site-footer";
import { COPY } from "@/components/marketing/landing/copy";
import { CLOSING, SERIES } from "@/components/marketing/landing/films";
import { DISPLAY, MainButton } from "@/components/marketing/landing/hero-words";
import { LandingNav } from "@/components/marketing/landing/landing-nav";
import { MoodRoom } from "@/components/marketing/landing/mood-room";
import { RotatingHero } from "@/components/marketing/landing/rotating-hero";
import { SeasonRows } from "@/components/marketing/landing/seasons";
import { StillArt } from "@/components/marketing/landing/still-art";
import { Twenty } from "@/components/marketing/landing/twenty";
import { cn } from "@/lib/utils";

export const metadata = { title: "Landing C, One film tonight" };

const PAGE = "mx-auto w-full max-w-(--page-landing) px-4";
const NARROW = cn(DISPLAY, "font-stretch-[62%]");
const H2 = cn(NARROW, "text-5xl leading-none font-semibold lg:text-7xl ultrawide:text-8xl");

/** A still across the whole window, darkened from the bottom for the words
 *  on it. Dark in both themes, because the still is. */
function Still({ path, children }: { path: string; children: React.ReactNode }) {
  return (
    <section className="dark relative isolate flex min-h-svh flex-col justify-end bg-background text-foreground">
      <StillArt path={path} className="-z-20" />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-linear-to-t from-background via-background/80 via-65% to-background/30 lg:via-background/60 lg:via-50% lg:to-background/10"
      />
      {children}
    </section>
  );
}

export default function LandingCPage() {
  return (
    // The nav and the footer read the same width, so they widen with the page.
    <div className="flex flex-col [--page-landing:var(--page-landing-wide)]">
      <LandingNav />
      <main>
        <RotatingHero />
        <MoodRoom />

        <section className="py-16 lg:py-24">
          <div className={cn(PAGE, "grid gap-x-12 gap-y-4 lg:grid-cols-2 lg:items-end")}>
            <h2 className={H2}>{COPY.rateHeading.text}</h2>
            <p className="max-w-lg text-lg ultrawide:max-w-2xl ultrawide:text-2xl text-muted-foreground lg:justify-self-end">
              {COPY.rateLine}
            </p>
          </div>
          <Twenty className="mt-8 lg:mt-12" />
          <div className={cn(PAGE, "mt-16 grid gap-x-12 gap-y-4 lg:mt-24 lg:grid-cols-2 lg:items-end")}>
            <h2 className={H2}>{COPY.importHeading}</h2>
            <p className="max-w-lg text-lg ultrawide:max-w-2xl ultrawide:text-2xl text-muted-foreground lg:justify-self-end">
              {COPY.importLine}
            </p>
          </div>
        </section>

        <Still path={SERIES.backdropPath}>
          <div className={cn(PAGE, "grid gap-x-12 gap-y-8 pt-32 pb-12 lg:grid-cols-2 lg:items-end lg:pb-24")}>
            <div>
              <h2 className={H2}>{COPY.trackHeading}</h2>
              <p className="mt-4 max-w-lg text-lg ultrawide:max-w-2xl ultrawide:text-2xl text-foreground/90">{COPY.trackLine}</p>
              <p className="mt-4 text-sm text-foreground/80">
                {SERIES.title}, every season. The scores are yours to set.
              </p>
            </div>
            <SeasonRows className="rounded-lg bg-background/90 px-4 sm:px-6" />
          </div>
        </Still>

        <section className={cn(PAGE, "py-16 lg:py-32")}>
          <p className={cn(NARROW, "text-4xl leading-tight font-medium lg:text-7xl lg:leading-none")}>
            {COPY.terms}
          </p>
        </section>

        <Still path={CLOSING.backdropPath!}>
          <div className={cn(PAGE, "flex flex-col gap-6 py-8 lg:flex-row lg:items-end lg:justify-between lg:py-12")}>
            <h2 className={cn(NARROW, "text-(length:--landing-headline) leading-[0.9] font-semibold")}>
              {COPY.close}
            </h2>
            <MainButton className="max-sm:w-full lg:shrink-0" />
          </div>
        </Still>
      </main>
      <SiteFooter />
    </div>
  );
}
