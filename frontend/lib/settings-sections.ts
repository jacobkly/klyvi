export type SectionId =
  | "profile"
  | "account"
  | "appearance"
  | "library"
  | "discovery"
  | "notifications"
  | "data"
  | "delete";

const IDS: SectionId[] = [
  "profile",
  "account",
  "appearance",
  "library",
  "discovery",
  "notifications",
  "data",
  "delete",
];

/** Names a link may still carry for a section that has moved. Lists split
 *  into Library and Discovery, and most of what it held is in Library. */
const MOVED = new Map<string, SectionId>([["lists", "library"]]);

/** The section a `?section=` value names, or Profile. Lives outside the
 *  client component so the server page can call it. */
export function readSection(value: string | null | undefined): SectionId {
  if (value == null) return "profile";
  return MOVED.get(value) ?? IDS.find((id) => id === value) ?? "profile";
}
