import type { Metadata } from "next";
import { ArtistProfile } from "@/components/rasa/ArtistProfile";
import { TeamMemberProfile } from "@/components/rasa/TeamMemberProfile";
import { getSiteOrigin, rasaArtistSeo } from "@/lib/rasa/metadata";
import { isStandaloneArtistSlug, STANDALONE_ARTIST_SLUGS } from "@/lib/rasa/standalone-profiles";

type PageProps = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return STANDALONE_ARTIST_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  if (isStandaloneArtistSlug(slug)) {
    return rasaArtistSeo(slug);
  }
  const origin = getSiteOrigin();
  return {
    title: `Team · RASA 2027`,
    description: "Festival team profile at RASA.",
    alternates: { canonical: `${origin}/team/${slug}` },
  };
}

export default async function TeamMemberPage({ params }: PageProps) {
  const { slug } = await params;
  if (isStandaloneArtistSlug(slug)) {
    return <ArtistProfile id={slug} section="team" />;
  }
  return <TeamMemberProfile slug={slug} />;
}