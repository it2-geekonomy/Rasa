import { PageHero } from "@/components/rasa/PageHero";
import { TeamPageGrid } from "@/components/rasa/TeamPageGrid";
import { rasaSeo } from "@/lib/rasa/metadata";
import { PageBody } from "@/components/rasa/motion/PageBody";
import { RasaImage } from "@/components/rasa/RasaImage";
import { fetchTeamPageMembers } from "@/lib/rasa/team-members-api";
import { wrapTight, card } from "@/lib/rasa/ui";

export const metadata = rasaSeo("team");

function AnjaliCard() {
  return (
    <div className={card}>
      <RasaImage
        img="anjali"
        alt="Anjali Ajaikumar"
        className="mb-3 !aspect-[4/5] max-sm:mx-auto max-sm:max-w-[260px]"
        style={{ objectPosition: "50% 25%" }}
        width={938}
        height={1172}
      />
      <div className="font-lab text-sm font-semibold uppercase tracking-wider text-burg">Organizer</div>
      <h3>Anjali Ajaikumar</h3>
      <details>
        <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 font-bold text-plum">
          About Anjali
        </summary>
        <p className="text-muted">
          Anjali Ajaikumar is a healthcare leader, strategist and social entrepreneur, serving as Director at
          Healthcare Global Enterprises Ltd. (HCG) and Milann Fertility &amp; Birthing Hospital, and as a Board
          Member and Trustee at Bharath Hospital of Oncology, Mysuru.
        </p>
      </details>
    </div>
  );
}

function AjkCard() {
  return (
    <div className={card}>
      <div className="mb-3 grid aspect-[4/5] w-full place-items-center rounded-rasa border border-line bg-white p-[18px] max-sm:mx-auto max-sm:max-w-[260px]">
        <RasaImage img="ajk-logo" alt="AJK Media logo" width={900} height={729} className="!h-auto !w-full !rounded-none" />
      </div>
      <h3>AJK Media</h3>
      <p>Social media coverage for RASA, part of the RASA team.</p>
    </div>
  );
}

export default async function TeamPage() {
  let members: Awaited<ReturnType<typeof fetchTeamPageMembers>> = [];
  try {
    members = await fetchTeamPageMembers();
  } catch {
  }

  return (
    <>
      <PageHero title="Team" lead="The people organising RASA." />
      <PageBody className={wrapTight}>
        <TeamPageGrid members={members} staticMiddle={<AnjaliCard />} staticTail={<AjkCard />} />
      </PageBody>
    </>
  );
}