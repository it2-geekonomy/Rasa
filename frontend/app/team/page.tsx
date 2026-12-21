import { PageHero } from "@/components/rasa/PageHero";
import { TeamPageGrid } from "@/components/rasa/TeamPageGrid";
import { rasaSeo } from "@/lib/rasa/metadata";
import { PageBody } from "@/components/rasa/motion/PageBody";
import { wrapTight } from "@/lib/rasa/ui";

export const metadata = rasaSeo("team");

/** Catalog + client refresh — no blocking API at build time (CI has no backend). */
export default function TeamPage() {
  return (
    <>
      <PageHero instant title="Team" lead="The people organising RASA." />
      <PageBody className={wrapTight}>
        <TeamPageGrid />
      </PageBody>
    </>
  );
}