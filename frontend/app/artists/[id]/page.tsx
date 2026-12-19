import type { Metadata } from "next";
import { ARTISTS } from "@/lib/rasa/catalog";
import { ArtistProfile } from "@/components/rasa/ArtistProfile";
import { rasaArtistSeo } from "@/lib/rasa/metadata";
import { STANDALONE_ARTIST_SLUGS } from "@/lib/rasa/standalone-profiles";

type PageProps = { params: Promise<{ id: string }> };

export function generateStaticParams() {
  return [...ARTISTS.map((a) => ({ id: a.id })), ...STANDALONE_ARTIST_SLUGS.map((id) => ({ id }))];
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  return rasaArtistSeo(id);
}

export default async function ArtistPage({ params }: PageProps) {
  const { id } = await params;
  return <ArtistProfile id={id} />;
}