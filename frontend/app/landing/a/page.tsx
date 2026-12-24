import { SiteFooter } from "@/components/klyvi/site-footer";
import { COPY } from "@/components/marketing/landing/copy";
import { PickHero } from "@/components/marketing/landing/direction-a";
import { DirectionLinks } from "@/components/marketing/landing/direction-links";
import { SERIES } from "@/components/marketing/landing/films";
import { DISPLAY, MainButton } from "@/components/marketing/landing/hero-words";
import { ImportCard } from "@/components/marketing/landing/import-card";
import { LandingNav } from "@/components/marketing/landing/landing-nav";
import { RateCard } from "@/components/marketing/landing/rate-card";
import { SeasonRows } from "@/components/marketing/landing/seasons";
import { cn } from "@/lib/utils";

export const metadata = { title: "Landing A, The pick" };

const PAGE = "mx-auto w-full max-w-(--page-landing) px-4";
const H2 = cn(DISPLAY, "text-3xl leading-tight font-bold tracking-tight lg:text-4xl");

export default function LandingAPage() {
  return (
    <>
      <LandingNav />
      <main>
        <PickHero />

        <section className={cn(PAGE, "grid gap-10 pb-12 lg:grid-cols-[7fr_5fr] lg:pb-24")}>
          <div>
            <h2 className={H2}>{COPY.rateHeading.text}</h2>
            <RateCard side className="mt-6" />
          </div>
          <div className="lg:flex lg:flex-col lg:justify-end">
            <h2 className="text-xl leading-snug font-semibold text-balance">{COPY.importHeading}</h2>
            <ImportCard className="mt-4" />
          </div>
        </section>

        <section className="border-t border-border">
          <div className={cn(PAGE, "grid gap-x-12 gap-y-6 py-12 lg:grid-cols-[4fr_8fr] lg:py-24")}>
            <div>
              <h2 className={H2}>{COPY.trackHeading}</h2>
              <p className="mt-4 text-muted-foreground">{COPY.trackLine}</p>
              <p className="mt-4 text-sm text-muted-foreground">
                {SERIES.title}, every season. The scores are yours to set.
              </p>
            </div>
            <SeasonRows />
          </div>
        </section>

        <section className="bg-card">
          <p
            className={cn(
              PAGE,
              DISPLAY,
              "py-12 text-2xl leading-snug font-semibold lg:py-16 lg:text-[2.75rem] lg:leading-tight"
            )}
          >
            {COPY.terms}
          </p>
        </section>

        <section
          className={cn(
            PAGE,
            "flex flex-col gap-6 py-12 lg:flex-row lg:items-end lg:justify-between lg:py-32"
          )}
        >
          <h2
            className={cn(
              DISPLAY,
              "text-4xl leading-[1.02] font-bold tracking-tight lg:max-w-2xl lg:text-7xl"
            )}
          >
            {COPY.close}
          </h2>
          <MainButton className="max-sm:w-full" />
        </section>
      </main>
      <SiteFooter />
      <DirectionLinks here="a" />
    </>
  );
}
