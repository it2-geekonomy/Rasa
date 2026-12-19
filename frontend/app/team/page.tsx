import { StaticPageHero } from "@/components/rasa/StaticPageHero";
import { TeamPageGrid } from "@/components/rasa/TeamPageGrid";
import { rasaSeo } from "@/lib/rasa/metadata";
import { PageBody } from "@/components/rasa/motion/PageBody";
import { wrapTight } from "@/lib/rasa/ui";

export const metadata = rasaSeo("team");

export default function TeamPage() {
  return (
    <>
      <StaticPageHero title="Team" lead="The people organising RASA." />
      <PageBody instant className={wrapTight}>
        <TeamPageGrid />
      </PageBody>
    </>
  );
}