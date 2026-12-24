import type { PersonResult } from "@/lib/types";

/** Letters only, so "joao" finds "João" and case never matters. */
function plain(s: string): string {
  return s.normalize("NFD").replace(/\p{M}/gu, "").trim().replace(/\s+/g, " ").toLowerCase();
}

/** Is the search the first person's full name? One word is not enough: "Up"
 *  or "Prince" is more often a title. */
export function namesPerson(query: string, people: PersonResult[]): boolean {
  const q = plain(query);
  return q.includes(" ") && people.length > 0 && plain(people[0].name) === q;
}
