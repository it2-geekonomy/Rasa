import { PageHero } from "@/components/rasa/PageHero";
import { TeamPageGrid } from "@/components/rasa/TeamPageGrid";
import { rasaSeo } from "@/lib/rasa/metadata";
import { PageBody } from "@/components/rasa/motion/PageBody";
import { wrapTight } from "@/lib/rasa/ui";
import { fetchTeamPageMembers, type PublicTeamMember } from "@/lib/rasa/team-members-api";

export const metadata = rasaSeo("team");

export default async function TeamPage() {
  let initialMembers: PublicTeamMember[] | null = null;
  try {
    const rows = await fetchTeamPageMembers();
    if (rows.length > 0) initialMembers = rows;
  } catch {
    // Catalog fallback in TeamPageGrid.
  }

  return (
    <>
      <PageHero instant title="Team" lead="The people organising RASA." />
      <PageBody className={wrapTight}>
        <TeamPageGrid initialMembers={initialMembers} />
      </PageBody>
    </>
  );
}