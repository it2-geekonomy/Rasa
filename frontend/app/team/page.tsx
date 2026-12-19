import { PageHero } from "@/components/rasa/PageHero";
import { TeamPageGrid } from "@/components/rasa/TeamPageGrid";
import { rasaSeo } from "@/lib/rasa/metadata";
import { wrapTight } from "@/lib/rasa/ui";

export const metadata = rasaSeo("team");

export default function TeamPage() {
  return (
    <>
      <PageHero title="Team" lead="The people organising RASA." />
      {/* No ScrollSection here — grid stays visible immediately (no fade-in wait). */}
      <div className={wrapTight}>
        <TeamPageGrid />
      </div>
    </>
  );
}