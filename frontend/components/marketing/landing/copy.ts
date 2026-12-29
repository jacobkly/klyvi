/**
 * The words on all three landing directions, so the owner compares looks and
 * not sentences. A claim with a number in it needs a `source` note, the same
 * rule lib/marketing-claims.ts keeps (copy.test.ts checks it).
 */

type Claim = { text: string; source?: string };

export const COPY = {
  headline: ["Stop scrolling.", "Start watching."],
  lead: "Klyvi learns what you like and tells you what to watch, with ",
  /** The end of the lead, set in violet: the reason is what Klyvi adds. */
  leadReason: "the reason for each pick.",
  mainButton: "Rate your first films",
  accountFirst: "You make an account first, then rate.",
  moodHeading: "Genre is a terrible way to pick a film. Try a mood.",
  /** Direction C's picker reads on from this line into the moods. */
  moodLine: "Tonight I'm in the mood for",
  sampleNote: "These are sample picks, not personal ones. Yours come from your own ratings.",
  rateHeading: {
    text: "Rate films you have seen. Klyvi starts with 20.",
    source: "The rating deck's TARGET, app/onboarding/rate/rate-deck.tsx",
  } satisfies Claim as Claim,
  /** Direction C explains the two ways to start, so each gets one line. */
  rateLine: "Each one takes a tap: liked it, not for me, or not seen.",
  importLine:
    "Add your export file, and Klyvi puts the titles in your library.",
  importHeading: "Already on Letterboxd or Trakt? Bring your history with you.",
  trackHeading: "Track it properly, season by season.",
  trackLine: "A great first season and a weak last one get their own scores.",
  terms: "Free forever. No ads. No card. Export your ratings any time.",
  close: "Know what to watch tonight.",
} as const;

export const MAIN_HREF = "/signup";
