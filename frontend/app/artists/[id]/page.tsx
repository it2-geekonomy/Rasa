import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import { ARTISTS } from "@/lib/rasa/catalog";
import { ArtistProfile } from "@/components/rasa/ArtistProfile";
import { rasaArtistSeo } from "@/lib/rasa/metadata";
import { isStandaloneArtistSlug } from "@/lib/rasa/standalone-profiles";

type PageProps = { params: Promise<{ id: string }> };

export function generateStaticParams() {
  return ARTISTS.map((a) => ({ id: a.id }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  return rasaArtistSeo(id);
}

export default async function ArtistPage({ params }: PageProps) {
  const { id } = await params;
  if (isStandaloneArtistSlug(id)) permanentRedirect(`/team/${id}`);
  return <ArtistProfile id={id} />;
}