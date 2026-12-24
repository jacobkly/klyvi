import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";

import { DetailError } from "@/components/media/detail-states";
import { PersonView } from "@/components/person/person-view";
import { getPerson } from "@/lib/api/catalog";
import { TMDB_IMAGE_BASE } from "@/lib/tmdb-image";

/** Deduped across generateMetadata and the page render. */
const load = cache(async (id: number) => {
  try {
    return { person: await getPerson(id), failed: false };
  } catch {
    return { person: null, failed: true };
  }
});

/** The id from the address, or null for anything that is not one. */
function personId(raw: string): number | null {
  return /^[1-9]\d{0,8}$/.test(raw) ? Number(raw) : null;
}

type Props = { params: Promise<{ id: string }> };

/** Kept out of search engines for now, whatever the page turns out to be. */
const robots = { index: false };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = personId((await params).id);
  const person = id ? (await load(id)).person : null;
  if (!person) return { title: "Klyvi", robots };
  const title = `${person.name} · Klyvi`;
  const description = `Films and series with ${person.name} on Klyvi. Pick one, see where to watch it, and find what to watch after it.`;
  // A link shared by hand still gets their face.
  const image = person.profilePath ? `${TMDB_IMAGE_BASE}h632${person.profilePath}` : null;
  return {
    title,
    description,
    robots,
    alternates: { canonical: `/person/${person.id}` },
    openGraph: {
      type: "website",
      siteName: "Klyvi",
      title,
      description,
      url: `/person/${person.id}`,
      ...(image ? { images: [{ url: image, alt: person.name }] } : {}),
    },
    twitter: {
      card: image ? "summary" : "summary_large_image",
      title,
      description,
      ...(image ? { images: [image] } : {}),
    },
  };
}

export default async function PersonPage({ params }: Props) {
  const id = personId((await params).id);
  if (!id) notFound();
  const { person, failed } = await load(id);
  if (failed) return <DetailError what="person" />;
  // notFound() answers 404 and renders ./not-found.tsx.
  if (!person) notFound();
  return <PersonView person={person} />;
}
