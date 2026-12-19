import type { Metadata } from "next";
import { TeamMemberProfile } from "@/components/rasa/TeamMemberProfile";
import { getSiteOrigin } from "@/lib/rasa/metadata";
import { fetchTeamMemberBySlug, type PublicTeamMember } from "@/lib/rasa/team-members-api";

type PageProps = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return [{ slug: "dr-bs-ajaikumar" }];
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const origin = getSiteOrigin();
  return {
    title: `Team · RASA 2027`,
    description: "Festival team profile at RASA.",
    alternates: { canonical: `${origin}/team/${slug}` },
  };
}

export default async function TeamMemberPage({ params }: PageProps) {
  const { slug } = await params;
  let initialMember: PublicTeamMember | null = null;
  try {
    initialMember = await fetchTeamMemberBySlug(slug);
  } catch {
    // Catalog + client fetch still cover missing SSR.
  }
  return <TeamMemberProfile slug={slug} initialMember={initialMember} />;
}