"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  fetchTeamPageMembers,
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
      {href ? (
        <p className="text-[0.9rem] text-muted">
          <Link href={href} className={lnk}>
            See their page
          </Link>
        </p>
      ) : null}
    </div>
  );
}

/** Optional slots (Anjali, AJK) passed from server page. */
export function TeamPageGrid({
  staticMiddle,
  staticTail,
}: {
  staticMiddle: React.ReactNode;
  staticTail: React.ReactNode;
}) {
  const [cms, setCms] = useState<PublicTeamMember[] | null>(null);

  useEffect(() => {
    let cancel = false;
    fetchTeamPageMembers()
      .then((rows) => {
        if (!cancel) setCms(rows);
      })
      .catch(() => {
        if (!cancel) setCms([]);
      });
    return () => {
      cancel = true;
    };
  }, []);

  if (cms === null) {
    return <p className="text-sm text-muted">Loading team…</p>;
  }

  const firstRow = cms.slice(0, 3);
  const restRow = cms.slice(3);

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