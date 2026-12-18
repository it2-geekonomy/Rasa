"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  fetchTeamMemberBySlug,
  resolveTeamMemberImageUrl,
  type PublicTeamMember,
} from "@/lib/rasa/team-members-api";
import { lnk, wrapTight } from "@/lib/rasa/ui";
import { RasaImage } from "./RasaImage";

export function TeamMemberProfile({ slug }: { slug: string }) {
  const [person, setPerson] = useState<PublicTeamMember | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let cancel = false;
    fetchTeamMemberBySlug(slug)
      .then((data) => {
        if (!cancel) {
          setPerson(data);
          setMissing(false);
        }
      })
      .catch(() => {
        if (!cancel) setMissing(true);
      });
    return () => {
      cancel = true;
    };
  }, [slug]);

  if (missing) {
    return (
      <div className={wrapTight}>
        <p className="text-muted">This team profile is not available.</p>
        <Link href="/team" className={lnk}>
          Back to team
        </Link>
      </div>
    );
  }

  if (!person) {
    return <p className={`${wrapTight} text-muted`}>Loading…</p>;
  }

  const uploaded = resolveTeamMemberImageUrl(person.profileImage);
  const headlineLines = (person.headline ?? "")
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  const bioParagraphs = (person.biography ?? "")
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  const programmeLinks = Array.isArray(person.programmeLinks) ? person.programmeLinks : [];

  return (
    <>
      <div className="bg-plum py-10 text-white max-md:py-7">
        <div className="mx-auto max-w-[1240px] px-6 max-md:px-4">
          <p className="font-lab text-xs font-semibold tracking-[0.14em] text-white/80 uppercase">
            {person.roleLabel}
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight md:text-4xl">{person.name}</h1>
        </div>
      </div>

      <div className={wrapTight}>
        <div className="flex flex-col gap-8 md:grid md:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] md:items-start md:gap-10">
          <div className="min-w-0">
            <div className="border-l-4 border-burg bg-white py-5 pr-4 pl-5 shadow-sm md:py-6 md:pl-6">
              <h2 className="font-display text-2xl font-semibold text-[#1e3a5f] md:text-[1.65rem]">{person.name}</h2>
              {headlineLines.length > 0 ? (
                <div className="mt-3 space-y-1 text-[0.98rem] font-semibold leading-snug text-ink md:text-[1.05rem]">
                  {headlineLines.map((line) => (
                    <p key={line}>{line}</p>
                  ))}
                </div>
              ) : null}
            </div>

            {bioParagraphs.map((p) => (
              <p key={p.slice(0, 48)} className="mt-4 text-[0.98rem] leading-relaxed text-muted md:text-[1.05rem]">
                {p}
              </p>
            ))}

            {programmeLinks.length > 0 ? (
              <div className="mt-8">
                <h3 className="font-display text-lg font-semibold text-plum">On the programme</h3>
                <ul className="mt-3 grid gap-2">
                  {programmeLinks.map((link) => (
                    <li key={`${link.href}-${link.label}`}>
                      <Link href={link.href} className={lnk}>
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <p className="mt-8">
              <Link href="/team" className={lnk}>
                ← Back to team
              </Link>
            </p>
          </div>

          <div className="md:sticky md:top-24">
            {uploaded ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={uploaded}
                alt={person.name}
                className="aspect-[4/5] w-full max-w-md rounded-rasa border border-line object-cover"
                style={{ objectPosition: person.imageObjectPosition }}
              />
            ) : person.imageKey ? (
              <RasaImage
                img={person.imageKey}
                alt={person.name}
                width={600}
                height={750}
                className="!aspect-[4/5] w-full max-w-md rounded-rasa border border-line"
                style={{ objectPosition: person.imageObjectPosition }}
              />
            ) : null}
          </div>
        </div>
      </div>
    </>
  );
}