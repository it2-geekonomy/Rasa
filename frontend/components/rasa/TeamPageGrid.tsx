"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { TEAM_PAGE_FALLBACK, type TeamGridCard } from "@/lib/rasa/team-page-catalog";
import {
  fetchTeamPageMembers,
  resolveTeamMemberImageUrl,
  teamMemberCardLinkHref,
  type PublicTeamMember,
} from "@/lib/rasa/team-members-api";
import { rasaDisplayImageUrl } from "@/lib/rasa/display-image";
import { card, lnk } from "@/lib/rasa/ui";
import { RasaImage } from "./RasaImage";

const TEAM_GRID_DISPLAY_W = 320;

function mapApiMember(m: PublicTeamMember): TeamGridCard {
  const href = teamMemberCardLinkHref(m);
  const imageKey = m.imageKey?.trim() || null;
  return {
    key: m.slug,
    name: m.name,
    roleLabel: m.roleLabel,
    summary: m.cardSummary?.trim() || "",
    imageKey,
    // Grid uses imageKey when set — avoids R2 URL swapping after /team-page fetch (Dr BSA).
    profileImage: imageKey
      ? null
      : rasaDisplayImageUrl(resolveTeamMemberImageUrl(m.profileImage), TEAM_GRID_DISPLAY_W),
    imageObjectPosition: m.imageObjectPosition,
    href,
  };
}

function TeamGridCardView({ m }: { m: TeamGridCard }) {
  return (
    <div className={card}>
      {m.imageKey ? (
        <RasaImage
          img={m.imageKey}
          alt={m.name}
          className="mb-3 !aspect-[4/5] max-sm:mx-auto max-sm:max-w-[260px]"
          style={{ objectPosition: m.imageObjectPosition }}
          width={600}
          height={750}
        />
      ) : m.profileImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={m.profileImage}
          alt={m.name}
          className="mb-3 aspect-[4/5] w-full max-sm:mx-auto max-sm:max-w-[260px] rounded-rasa border border-line object-cover"
          style={{ objectPosition: m.imageObjectPosition }}
        />
      ) : null}
      <div className="font-lab text-sm font-semibold uppercase tracking-wider text-burg">{m.roleLabel}</div>
      <h3>{m.name}</h3>
      {m.summary ? <p>{m.summary}</p> : null}
      {m.href ? (
        <p className="text-[0.9rem] text-muted">
          <Link href={m.href} className={lnk}>
            See their page
          </Link>
        </p>
      ) : null}
    </div>
  );
}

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
        <RasaImage
          img="ajk-logo"
          alt="AJK Media logo"
          width={900}
          height={729}
          className="!h-auto !w-full !rounded-none"
        />
      </div>
      <h3>AJK Media</h3>
      <p>Social media coverage for RASA, part of the RASA team.</p>
    </div>
  );
}

type GridProps = { initialMembers?: PublicTeamMember[] | null };

/** Static roster in HTML first; optional SSR CMS list — no empty wait state. */
export function TeamPageGrid({ initialMembers = null }: GridProps) {
  const [liveMembers, setLiveMembers] = useState<PublicTeamMember[] | null>(initialMembers);

  useEffect(() => {
    if (initialMembers && initialMembers.length > 0) return;
    let cancel = false;
    fetchTeamPageMembers()
      .then((rows) => {
        if (!cancel && rows.length > 0) setLiveMembers(rows);
      })
      .catch(() => null);
    return () => {
      cancel = true;
    };
  }, [initialMembers]);

  const members = useMemo(() => {
    const source =
      liveMembers && liveMembers.length > 0
        ? [...liveMembers].sort((a, b) => a.sortOrder - b.sortOrder)
        : null;
    if (source) {
      return source.map(mapApiMember);
    }
    return TEAM_PAGE_FALLBACK;
  }, [liveMembers]);

  const firstRow = members.slice(0, 3);
  const restRow = members.slice(3);

  return (
    <div className="grid grid-cols-1 items-stretch gap-[18px] sm:grid-cols-2 lg:grid-cols-3">
      {firstRow.map((m) => (
        <TeamGridCardView key={m.key} m={m} />
      ))}
      <AnjaliCard />
      {restRow.map((m) => (
        <TeamGridCardView key={m.key} m={m} />
      ))}
      <AjkCard />
    </div>
  );
}