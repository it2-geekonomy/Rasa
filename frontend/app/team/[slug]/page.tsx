import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArtistProfile } from "@/components/rasa/ArtistProfile";
import { rasaArtistSeo } from "@/lib/rasa/metadata";
import { isStandaloneArtistSlug, STANDALONE_ARTIST_SLUGS } from "@/lib/rasa/standalone-profiles";

type PageProps = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return STANDALONE_ARTIST_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  return rasaArtistSeo(slug);
}

export default async function TeamMemberPage({ params }: PageProps) {
  const { slug } = await params;
  if (!isStandaloneArtistSlug(slug)) notFound();
  return <ArtistProfile id={slug} section="team" />;
}
