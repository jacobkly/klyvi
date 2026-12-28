import { cn } from "@/lib/utils";

/**
 * The Klyvi mark: five pieces of popcorn in a striped bucket. It draws in
 * the accent the user picked, so it always sits next to the name or inside
 * a labelled link, never alone. The browser tab and home screen icons are
 * files, so they stay violet.
 * Under 22px the gaps between the pieces close up.
 */
export function KlyviMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="currentColor"
      aria-hidden="true"
      data-slot="klyvi-mark"
      className={cn("size-5.5 shrink-0 text-violet-text", className)}
    >
      <path d="M25.45 22.3A6.27 6.27 0 1 1 34.67 14.12A4.9 4.9 0 1 1 40.11 22.26A5.29 5.29 0 1 1 31.07 27.71A3.92 3.92 0 1 1 25.45 22.3Z" />
      <path d="M13.33 27.71A5.89 5.89 0 1 1 8.34 17.27A4.6 4.6 0 1 1 17.09 14.47A4.97 4.97 0 0 1 20.46 14.49A9.27 9.27 0 0 0 21.63 22.57A6.92 6.92 0 0 0 21.34 23.39A4.97 4.97 0 0 1 19.67 24.04A3.68 3.68 0 1 1 13.33 27.71Z" />
      <path d="M48.33 14.48A5.89 5.89 0 1 1 56.88 22.28A4.6 4.6 0 1 1 49.81 28.16A4.97 4.97 0 0 1 43.51 28.39A8.29 8.29 0 0 0 43.75 22.97A7.9 7.9 0 0 0 44.2 13.84A3.68 3.68 0 0 1 48.33 14.48Z" />
      <path d="M28.91 7.36A6.14 6.14 0 0 1 30.08 8.1A9.27 9.27 0 0 0 21.84 11.81A7.97 7.97 0 0 0 18.77 11.19A7.6 7.6 0 0 0 13.44 8.15A5.18 5.18 0 0 1 22.42 3.32A3.84 3.84 0 1 1 28.91 7.36Z" />
      <path d="M42.69 4.25A5.76 5.76 0 0 1 51.69 8.84A8.89 8.89 0 0 0 47.67 10.74A6.68 6.68 0 0 0 42.07 11.61A7.9 7.9 0 0 0 35.5 10.45A9.27 9.27 0 0 0 34.91 9.96A9.14 9.14 0 0 0 34.26 8.49A4.86 4.86 0 0 1 36.37 7.63A3.6 3.6 0 1 1 42.69 4.25Z" />
      <path d="M4.8 35.89Q4 33 7 33L20.57 33Q21.37 33 21.46 33.8L24.33 61.2Q24.41 62 23.61 62L16.5 62Q12 62 10.8 57.66ZM23.38 33.8Q23.31 33 24.11 33L39.89 33Q40.69 33 40.62 33.8L38.27 61.2Q38.21 62 37.41 62L26.59 62Q25.79 62 25.73 61.2ZM42.54 33.8Q42.63 33 43.43 33L57 33Q60 33 59.2 35.89L53.2 57.66Q52 62 47.5 62L40.39 62Q39.59 62 39.67 61.2Z" />
    </svg>
  );
}
