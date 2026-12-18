import Link from "next/link";
import type { ReactNode } from "react";
import {
  resolveTeamMemberImageUrl,
  teamMemberPublicHref,
  type PublicTeamMember,
} from "@/lib/rasa/team-members-api";
import { card, lnk } from "@/lib/rasa/ui";
import { RasaImage } from "./RasaImage";

function CmsTeamCard({ m }: { m: PublicTeamMember }) {
  const href = teamMemberPublicHref(m);
  const uploaded = resolveTeamMemberImageUrl(m.profileImage);
  const summary = m.cardSummary?.trim() || "";
  const showLink =
    m.pageKind === "ARTIST_LINK" ||
    (m.pageKind === "TEAM_PROFILE" && m.slug === "dr-bs-ajaikumar");

  return (
    <div className={card}>
      {uploaded ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={uploaded}
          alt={m.name}
          className="mb-3 aspect-[4/5] w-full max-sm:mx-auto max-sm:max-w-[260px] rounded-rasa border border-line object-cover"
          style={{ objectPosition: m.imageObjectPosition }}
        />
      ) : m.imageKey ? (
        <RasaImage
          img={m.imageKey}
          alt={m.name}
          className="mb-3 !aspect-[4/5] max-sm:mx-auto max-sm:max-w-[260px]"
          style={{ objectPosition: m.imageObjectPosition }}
          width={600}
          height={750}
        />
      ) : null}
      <div className="font-lab text-sm font-semibold uppercase tracking-wider text-burg">{m.roleLabel}</div>
      <h3>{m.name}</h3>
      {summary ? <p>{summary}</p> : null}
      {href && showLink ? (
        <p className="text-[0.9rem] text-muted">
          <Link href={href} className={lnk}>
            See their page
          </Link>
        </p>
      ) : null}
    </div>
  );
}

export function TeamPageGrid({
  members,
  staticMiddle,
  staticTail,
}: {
  members: PublicTeamMember[];
  staticMiddle: ReactNode;
  staticTail: ReactNode;
}) {
  const sorted = [...members].sort((a, b) => a.sortOrder - b.sortOrder);
  const firstRow = sorted.slice(0, 3);
  const restRow = sorted.slice(3);

  return (
    <div className="grid grid-cols-1 items-stretch gap-[18px] sm:grid-cols-2 lg:grid-cols-3">
      {firstRow.map((m) => (
        <CmsTeamCard key={m.id} m={m} />
      ))}
      {staticMiddle}
      {restRow.map((m) => (
        <CmsTeamCard key={m.id} m={m} />
      ))}
      {staticTail}
    </div>
  );
}