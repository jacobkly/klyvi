import Link from "next/link";

const DIRECTIONS = [
  ["/landing/a", "A, The pick", "Words on the left, a working Find next on the right."],
  ["/landing/b", "B, The wall that sorts itself", "Pick a mood and five films rise out of a crooked wall, each with its reason."],
  ["/landing/c", "C, One film tonight", "One still fills the first screen, with one pick and one reason."],
] as const;

export default function LandingIndexPage() {
  return (
    <main className="mx-auto w-full max-w-(--page-landing) px-4 py-16">
      <h1 className="text-2xl font-semibold tracking-tight">Three landing directions</h1>
      <p className="mt-2 text-muted-foreground">The same words in all three. The switch at the bottom of each page moves between them.</p>
      <ul className="mt-8 divide-y divide-border border-y border-border">
        {DIRECTIONS.map(([href, name, line]) => (
          <li key={href}>
            <Link
              href={href}
              className="grid gap-1 rounded-sm py-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 sm:grid-cols-[18rem_1fr]"
            >
              <span className="font-medium">{name}</span>
              <span className="text-muted-foreground">{line}</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
