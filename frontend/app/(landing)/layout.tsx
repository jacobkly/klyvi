import { Archivo } from "next/font/google";

/** The landing's headline face, loaded on this route only. */
const display = Archivo({
  variable: "--font-landing-display",
  subsets: ["latin"],
  axes: ["wdth"],
});

export default function LandingLayout({ children }: { children: React.ReactNode }) {
  return <div className={`${display.variable} flex min-h-dvh flex-col`}>{children}</div>;
}
