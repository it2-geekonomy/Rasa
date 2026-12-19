import type { Metadata } from "next";
import { TeamMemberProfile } from "@/components/rasa/TeamMemberProfile";
import { getSiteOrigin } from "@/lib/rasa/metadata";

type PageProps = { params: Promise<{ slug: string }> };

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
  return <TeamMemberProfile slug={slug} />;
}