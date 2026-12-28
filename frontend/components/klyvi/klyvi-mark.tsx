import { cn } from "@/lib/utils";

/**
 * The Klyvi mark: five pieces of popcorn in a striped bucket. It draws in
 * the accent the user picked, so it always sits next to the name or inside
 * a labelled link, never alone. The browser tab and home screen icons are
 * files, so they stay violet.
 * Under 28px the gaps between the pieces close up.
 */
export function KlyviMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="currentColor"
      aria-hidden="true"
      data-slot="klyvi-mark"
      className={cn("size-7 shrink-0 text-violet-text", className)}
    >
      <path d="M25.45 22.9A6.27 6.27 0 1 1 34.67 14.72A4.9 4.9 0 1 1 40.11 22.86A5.29 5.29 0 1 1 31.07 28.31A3.92 3.92 0 1 1 25.45 22.9Z" />
      <path d="M13.33 28.31A5.89 5.89 0 1 1 8.34 17.87A4.6 4.6 0 1 1 17.09 15.07A4.97 4.97 0 0 1 21.01 15.33A8.67 8.67 0 0 0 22.32 23.1A6.32 6.32 0 0 0 22.23 23.3A4.97 4.97 0 0 1 19.67 24.64A3.68 3.68 0 1 1 13.33 28.31Z" />
      <path d="M48.33 15.08A5.89 5.89 0 1 1 56.88 22.88A4.6 4.6 0 1 1 49.81 28.76A4.97 4.97 0 0 1 43.03 28.58A7.69 7.69 0 0 0 43.08 23.44A7.3 7.3 0 0 0 43.69 14.74A3.68 3.68 0 0 1 48.33 15.08Z" />
      <path d="M28.91 7.66A6.14 6.14 0 0 1 31.12 9.46A8.67 8.67 0 0 0 22.04 13.16A7.37 7.37 0 0 0 18.46 12.39A7 7 0 0 0 13.86 9.41A5.18 5.18 0 0 1 22.42 3.62A3.84 3.84 0 1 1 28.91 7.66Z" />
      <path d="M42.69 4.55A5.76 5.76 0 0 1 51.65 10.06A8.29 8.29 0 0 0 47.8 12.01A6.08 6.08 0 0 0 42.06 12.96A7.3 7.3 0 0 0 35.34 11.73A8.67 8.67 0 0 0 34.51 11.01A8.54 8.54 0 0 0 33.79 9.18A4.86 4.86 0 0 1 36.37 7.93A3.6 3.6 0 1 1 42.69 4.55Z" />
      <path d="M4.8 35.89Q4 33 7 33L20.57 33Q21.37 33 21.46 33.8L24.33 61.2Q24.41 62 23.61 62L16.5 62Q12 62 10.8 57.66ZM23.38 33.8Q23.31 33 24.11 33L39.89 33Q40.69 33 40.62 33.8L38.27 61.2Q38.21 62 37.41 62L26.59 62Q25.79 62 25.73 61.2ZM42.54 33.8Q42.63 33 43.43 33L57 33Q60 33 59.2 35.89L53.2 57.66Q52 62 47.5 62L40.39 62Q39.59 62 39.67 61.2Z" />
    </svg>
  );
}
