import type { Metadata } from "next";
import { Archivo } from "next/font/google";

/** The landing's headline face, loaded on these routes only. One variable
 *  file, and its width axis gives each direction its own voice. */
const display = Archivo({
  variable: "--font-landing-display",
  subsets: ["latin"],
  axes: ["wdth"],
});

/** Three candidates for the owner to choose from, so not for search yet. */
export const metadata: Metadata = {
  title: "Klyvi landing directions",
  robots: { index: false },
};

export default function LandingLayout({ children }: { children: React.ReactNode }) {
  return <div className={`${display.variable} flex min-h-dvh flex-col`}>{children}</div>;
}
