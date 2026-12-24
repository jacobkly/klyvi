import { SiteFooter } from "@/components/klyvi/site-footer";
import { COPY } from "@/components/marketing/landing/copy";
import { WallHero } from "@/components/marketing/landing/direction-b";
import { DirectionLinks } from "@/components/marketing/landing/direction-links";
import { DISPLAY, MainButton } from "@/components/marketing/landing/hero-words";
import { ImportCard } from "@/components/marketing/landing/import-card";
import { LandingNav } from "@/components/marketing/landing/landing-nav";
import { RateCard } from "@/components/marketing/landing/rate-card";
import { SeasonPosters } from "@/components/marketing/landing/seasons";
import { cn } from "@/lib/utils";

export const metadata = { title: "Landing B, The wall that sorts itself" };

const PAGE = "mx-auto w-full max-w-(--page-landing) px-4";
const H2 = cn(
  DISPLAY,
  "text-4xl leading-none font-bold tracking-tight font-stretch-[75%] lg:text-6xl"
);

export default function LandingBPage() {
  return (
    <>
      <LandingNav />
      <main>
        <WallHero />

        <section className="border-y border-border">
          <div className={cn(PAGE, "grid gap-x-16 gap-y-8 py-12 lg:grid-cols-[5fr_7fr] lg:py-24")}>
            <h2 className={cn(H2, "lg:col-start-2")}>{COPY.rateHeading.text}</h2>
            <RateCard className="lg:col-start-1 lg:row-span-2 lg:row-start-1" />
            <div className="lg:self-end">
              <h2 className="text-xl leading-snug font-semibold text-balance">
                {COPY.importHeading}
              </h2>
              <ImportCard className="mt-4" />
            </div>
          </div>
        </section>

        <section className={cn(PAGE, "py-12 lg:py-24")}>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <h2 className={cn(H2, "lg:max-w-2xl")}>{COPY.trackHeading}</h2>
            <p className="text-muted-foreground lg:max-w-72">{COPY.trackLine}</p>
          </div>
          <SeasonPosters className="mt-6 lg:mt-12" />
        </section>

        <section className={PAGE}>
          <p className="border-t border-border py-8 text-lg text-foreground lg:text-xl">
            {COPY.terms}
          </p>
        </section>

        <section className={cn(PAGE, "pt-4 pb-12 lg:pt-12 lg:pb-24")}>
          <h2
            className={cn(
              DISPLAY,
              "text-5xl leading-[0.95] font-bold tracking-tight font-stretch-[75%] lg:text-[6.5rem]"
            )}
          >
            {COPY.close}
          </h2>
          <MainButton className="mt-8 max-sm:w-full" />
        </section>
      </main>
      <SiteFooter />
      <DirectionLinks here="b" />
    </>
  );
}
