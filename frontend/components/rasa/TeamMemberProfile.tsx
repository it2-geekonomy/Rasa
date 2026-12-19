"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { teamMemberFallbackBySlug } from "@/lib/rasa/team-page-catalog";
import {
  fetchTeamMemberBySlug,
  resolveTeamMemberImageUrl,
  type PublicTeamMember,
} from "@/lib/rasa/team-members-api";
import { bookingPathForEvent, isAuditoriumTicketEvent } from "@/lib/rasa/booking-events";
import {
  programmeLinkForEvent,
  programmeLinkForLive,
  stashProgrammeFocus,
} from "@/lib/rasa/programme-link";
import { EV } from "@/lib/rasa/catalog";
import { rasaDisplayImageUrl } from "@/lib/rasa/display-image";
import { wrapTight, lnk, lab } from "@/lib/rasa/ui";
import { RasaImage } from "./RasaImage";

const TEAM_PORTRAIT_DISPLAY_W = 520;
const TEAM_GALLERY_DISPLAY_W = 440;

const sessionWhen = new Intl.DateTimeFormat("en-IN", {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});

const PORTRAIT_WRAP =
  "relative mx-auto aspect-[4/5] w-full max-w-[17rem] overflow-hidden rounded-rasa md:mx-0 md:max-w-none";

type Props = { slug: string; initialMember?: PublicTeamMember | null };

export function TeamMemberProfile({ slug, initialMember = null }: Props) {
  const local = teamMemberFallbackBySlug(slug);
  const [live, setLive] = useState<PublicTeamMember | null>(initialMember);
  const [fetchFailed, setFetchFailed] = useState(false);

  useEffect(() => {
    let cancel = false;
    fetchTeamMemberBySlug(slug)
      .then((data) => {
        if (!cancel) {
          setLive(data);
          setFetchFailed(false);
        }
      })
      .catch(() => {
        if (!cancel) setFetchFailed(true);
      });
    return () => {
      cancel = true;
    };
  }, [slug]);

  const cms = live ?? initialMember;

  if (fetchFailed && !local && !cms) {
    return (
      <div className={wrapTight}>
        <p className="text-muted">This team profile is not available.</p>
        <Link href="/team" className={lnk}>
          Back to team
        </Link>
      </div>
    );
  }

  const person = cms ?? local;
  if (!person) {
    return (
      <div className={wrapTight}>
        <p className="text-muted">This team profile is not available.</p>
        <Link href="/team" className={lnk}>
          Back to team
        </Link>
      </div>
    );
  }

  const name = cms?.name ?? local?.name ?? person.name;
  const role = cms?.roleLabel ?? local?.roleLabel ?? person.roleLabel;

  const bioSource = cms?.biography ?? local?.biography ?? "";
  const bioParagraphs = bioSource
    ? bioSource.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean)
    : (person.cardSummary?.trim() ? [person.cardSummary.trim()] : []);

  const headlineLines = (cms?.headline ?? local?.headline ?? "")
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);

  const livePhotoUrls = (cms?.photos ?? [])
    .map((p) => resolveTeamMemberImageUrl(p.imageUrl))
    .filter((u): u is string => Boolean(u));

  const portraitUploaded =
    resolveTeamMemberImageUrl(cms?.profileImage) ??
    resolveTeamMemberImageUrl(local?.profileImage) ??
    livePhotoUrls[0] ??
    null;

  const portraitDisplaySrc =
    portraitUploaded != null
      ? rasaDisplayImageUrl(portraitUploaded, TEAM_PORTRAIT_DISPLAY_W) ?? portraitUploaded
      : null;

  const galleryPhotos = (cms?.photos ?? [])
    .map((p) => {
      const url = resolveTeamMemberImageUrl(p.imageUrl);
      if (!url || url === portraitUploaded) return null;
      const src = rasaDisplayImageUrl(url, TEAM_GALLERY_DISPLAY_W) ?? url;
      return { id: p.id, src, fallback: url };
    })
    .filter((p): p is { id: string; src: string; fallback: string } => Boolean(p));

  const staticImageKey = cms?.imageKey ?? local?.imageKey ?? null;
  const imageKey =
    portraitDisplaySrc == null && staticImageKey ? staticImageKey : null;
  const objectPos = cms?.imageObjectPosition ?? local?.imageObjectPosition ?? "50% 30%";

  const liveSessions =
    cms?.events?.flatMap((link) =>
      (link.event.sessions ?? []).map((s) => ({
        id: s.id,
        title: link.event.title,
        slug: link.event.slug,
        startAt: s.startAt,
        venue: s.venue?.name,
        bookingMode: link.event.bookingMode,
      })),
    ) ?? [];

  return (
    <>
      <div className="bg-plum py-11 text-white max-md:py-7">
        <div className="mx-auto max-w-[1240px] px-6 max-md:px-4">
          <TeamHero name={name} role={role} headlineLines={headlineLines} />
        </div>
      </div>

      <div className={wrapTight}>
        <div
          className="flex flex-col gap-6 md:grid md:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] md:items-start md:gap-7"
          id="team-profile-cols"
        >
          <div className="order-1 md:order-2 md:sticky md:top-24 md:self-start">
            <TeamPortrait
              name={name}
              displaySrc={portraitDisplaySrc}
              fallbackSrc={portraitUploaded}
              imageKey={imageKey}
              objectPos={objectPos}
            />
          </div>

          <div className="order-2 min-w-0 md:order-1">
            {bioParagraphs.map((p) => (
              <p key={p.slice(0, 40)} className="mb-3 text-[0.98rem] leading-relaxed text-muted md:text-[1.05rem]">
                {p}
              </p>
            ))}

            {liveSessions.length > 0 ? (
              <>
                <h3 className="mt-6 font-display text-lg font-semibold text-plum md:mt-7 md:text-xl">At RASA</h3>
                <div className="my-4 grid gap-2">
                  {liveSessions.map((s) => {
                    const staticEv = EV.find((e) => e.id === s.slug);
                    const prog =
                      s.bookingMode === "SEAT_BASED" ? null : programmeLinkForLive(s.slug, s.startAt);
                    const useBooking =
                      s.bookingMode === "SEAT_BASED" || (staticEv && isAuditoriumTicketEvent(staticEv));
                    const staticProg =
                      staticEv && !isAuditoriumTicketEvent(staticEv) ? programmeLinkForEvent(staticEv) : null;
                    const href = useBooking
                      ? staticEv
                        ? bookingPathForEvent(staticEv.id)
                        : `/booking?session=${s.id}`
                      : (prog?.href ?? staticProg?.href ?? `/events/${s.slug}`);
                    const focus = prog ?? staticProg;

                    return (
                      <Link
                        key={s.id}
                        href={href}
                        onPointerDown={
                          focus
                            ? (e) => {
                                if (e.button !== 0) return;
                                stashProgrammeFocus(focus.focusId, focus.day);
                              }
                            : undefined
                        }
                        className="flex min-h-12 items-center gap-3.5 rounded-[10px] border border-line bg-white px-3.5 py-2.5 no-underline max-md:flex-col max-md:items-start max-md:gap-1 md:border-0 md:bg-tint"
                      >
                        <b className="min-w-[160px] font-lab tracking-wide text-burg max-md:min-w-0">
                          {sessionWhen.format(new Date(s.startAt))}
                        </b>
                        <span className="text-[0.95rem]">
                          {s.title}
                          {s.venue ? `, ${s.venue}` : ""}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </>
            ) : null}
          </div>
        </div>

        {galleryPhotos.length > 0 ? (
          <section className="mt-6 md:mt-5" id="team-profile-gallery">
            <h3 className="mb-3 font-display text-lg font-semibold text-plum">Gallery</h3>
            <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-[repeat(auto-fill,minmax(220px,1fr))] md:gap-3.5">
              {galleryPhotos.map((photo, i) => (
                <div key={photo.id} className="aspect-[4/5] overflow-hidden rounded-rasa bg-white">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photo.src}
                    alt={`${name}, photo ${i + 1}`}
                    className="h-full w-full object-cover"
                    style={{ objectPosition: "50% 35%" }}
                    loading="lazy"
                    decoding="async"
                    onError={(e) => {
                      const el = e.currentTarget;
                      if (photo.fallback && el.src !== photo.fallback) el.src = photo.fallback;
                    }}
                  />
                </div>
              ))}
            </div>
          </section>
        ) : null}

        <p className="mt-3.5 text-[0.9rem] text-muted">
          <Link href="/team" className={lnk}>
            All team
          </Link>
        </p>
      </div>
    </>
  );
}

function TeamHero({
  name,
  role,
  headlineLines,
}: {
  name: string;
  role: string;
  headlineLines: string[];
}) {
  return (
    <>
      <div className={`${lab} text-[#f2c9d0]`}>
        <Link href="/team" className="no-underline">
          ← Festival team
        </Link>
      </div>
      <h1 className="font-display text-[clamp(2rem,5vw,3.2rem)] font-semibold text-white">{name}</h1>
      <p className="mt-2.5 max-w-[720px] text-[1.05rem] text-[#eadcee]">{role}</p>
      {headlineLines.length > 0 ? (
        <div className="mt-2 max-w-[720px] space-y-0.5 text-[0.98rem] font-semibold leading-snug text-white/90">
          {headlineLines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      ) : null}
    </>
  );
}

function TeamPortrait({
  name,
  displaySrc,
  fallbackSrc,
  imageKey,
  objectPos,
}: {
  name: string;
  displaySrc: string | null;
  fallbackSrc: string | null;
  imageKey: string | null;
  objectPos: string;
}) {
  const [src, setSrc] = useState<string | null>(displaySrc);

  useEffect(() => {
    setSrc(displaySrc);
  }, [displaySrc]);

  if (src) {
    return (
      <div className={PORTRAIT_WRAP}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={name}
          className="h-full w-full object-cover"
          style={{ objectPosition: objectPos }}
          decoding="async"
          fetchPriority="high"
          onError={() => {
            if (fallbackSrc && src !== fallbackSrc) setSrc(fallbackSrc);
          }}
        />
      </div>
    );
  }

  if (imageKey) {
    return (
      <div className={PORTRAIT_WRAP}>
        <RasaImage
          fill
          img={imageKey}
          alt={name}
          className="rounded-none"
          style={{ objectPosition: objectPos }}
          priority
          sizes="(max-width: 768px) 272px, 400px"
        />
      </div>
    );
  }

  return (
    <div
      className={`${PORTRAIT_WRAP} grid place-items-center border border-dashed border-line bg-white text-center text-[0.85rem] text-muted`}
    >
      Photo to come
    </div>
  );
}