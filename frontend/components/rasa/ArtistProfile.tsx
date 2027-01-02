"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ARTISTS, EV, DAYS, dayOf, byArtistId } from "@/lib/rasa/catalog";
import { fetchPublicArtistBySlug, resolveArtistImageUrl, type PublicArtist } from "@/lib/rasa/artists-api";
import { fmtMinutes } from "@/lib/rasa/time";
import { bookingPathForEvent, isAuditoriumTicketEvent } from "@/lib/rasa/booking-events";
import {
  programmeLinkForEvent,
  programmeLinkForLive,
  stashProgrammeFocus,
} from "@/lib/rasa/programme-link";
import { wrapTight, lnk, lab } from "@/lib/rasa/ui";
import { RasaImage } from "./RasaImage";
import { ContactRow } from "./ContactRow";

type Props = { id: string; section?: "artist" | "team" };

const WIDE_IMGS = new Set([
  "vk-1",
  "vk-2",
  "mal-3",
  "nim-stage",
  "nim-three",
  "banjo-hand",
  "banjo-live",
  "ws-action",
  "ws-stage",
  "Art of Drumming-01",
  "venkat-stage",
  "venkat-stage2",
  "quinten-b",
  "ghatam-pots",
  "ghatam-three-pots",
]);

const sessionWhen = new Intl.DateTimeFormat("en-IN", {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});

export function ArtistProfile({ id, section = "artist" }: Props) {
  const isTeam = section === "team";
  const backHref = isTeam ? "/team" : "/artists";
  const backLabel = isTeam ? "← Festival team" : "← All artists";
  const allLabel = isTeam ? "All team" : "All artists";
  const local = byArtistId(id);
  const [live, setLive] = useState<PublicArtist | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancel = false;
    setLoaded(false);
    fetchPublicArtistBySlug(id)
      .then((data) => {
        if (!cancel) setLive(data);
      })
      .catch(() => {
        if (!cancel) setLive(null);
      })
      .finally(() => {
        if (!cancel) setLoaded(true);
      });
    return () => {
      cancel = true;
    };
  }, [id]);

  const a = local ?? ARTISTS[0];
  const name = live?.name ?? local?.n ?? "";
  const role = live?.designation ?? local?.r ?? "";
  const bio = live?.biography
    ? live.biography.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean)
    : (local?.bio ?? []);
  const contact = live?.socialLinks
    ? {
        ig: live.socialLinks.ig ?? local?.ct?.ig,
        ig2: live.socialLinks.ig2 ?? local?.ct?.ig2,
        web: live.socialLinks.web ?? local?.ct?.web,
        ph: live.socialLinks.ph ?? local?.ct?.ph,
        phl: live.socialLinks.phl ?? local?.ct?.phl,
        em: live.socialLinks.em ?? local?.ct?.em,
      }
    : local?.ct;
  const cred = live?.socialLinks?.credit ?? local?.cred;

  const livePhotoUrls = (live?.photos ?? [])
    .map((p) => resolveArtistImageUrl(p.imageUrl))
    .filter((u): u is string => Boolean(u));

  const livePrimaryImg = resolveArtistImageUrl(live?.profileImage) ?? livePhotoUrls[0] ?? null;
  const liveGalleryImgs = livePhotoUrls.filter((u) => u !== livePrimaryImg);

  const useLiveMedia = Boolean(live && (livePrimaryImg || liveGalleryImgs.length > 0));
  const localGalleryKeys = !useLiveMedia && (local?.img.length ?? 0) > 1 ? local!.img.slice(1) : [];

  const evs = (local?.ev || [])
    .map((eid) => EV.find((e) => e.id === eid))
    .filter(Boolean)
    .sort(
      (x, y) =>
        DAYS.findIndex((d) => d.id === x!.d) - DAYS.findIndex((d) => d.id === y!.d) || x!.s - y!.s,
    );

  const liveSessions =
    live?.events?.flatMap((link) =>
      (link.event.sessions ?? []).map((s) => ({
        id: s.id,
        title: link.event.title,
        slug: link.event.slug,
        startAt: s.startAt,
        venue: s.venue?.name,
        bookingMode: link.event.bookingMode,
      })),
    ) ?? [];

  const showGallery = useLiveMedia ? liveGalleryImgs.length > 0 : localGalleryKeys.length > 0;
  const objectPos = local?.pos || "50% 30%";

  if (!local && !live) {
    return (
      <div className={wrapTight}>
        <p className="py-16 text-muted">{loaded ? "Profile not found." : "Loading profile…"}</p>
      </div>
    );
  }

  return (
    <>
      <div className="bg-plum text-white py-11 max-md:py-7">
        <div className="mx-auto max-w-[1240px] px-6 max-md:px-4">
          <ArtistHero name={name} role={role} backHref={backHref} backLabel={backLabel} />
        </div>
      </div>

      <div className={wrapTight}>
        <div
          className="flex flex-col gap-6 md:grid md:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] md:items-start md:gap-7"
          id="a-cols"
        >
          <div className="order-1 md:order-2 md:sticky md:top-24">
            <PortraitImage
              name={name}
              local={local}
              objectPos={objectPos}
              useLiveMedia={useLiveMedia}
              livePrimaryImg={livePrimaryImg}
              localKey={local?.img[0]}
            />
          </div>

          <div className="order-2 min-w-0 md:order-1">
            {bio.map((p) => (
              <p key={p.slice(0, 40)} className="mb-3 text-[0.98rem] leading-relaxed text-muted md:text-[1.05rem]">
                {p}
              </p>
            ))}
            {contact && Object.values(contact).some(Boolean) ? <ContactRow contact={contact} /> : null}
            {local?.logo ? (
              <a
                href={local.logo.href}
                target="_blank"
                rel="noopener noreferrer"
                className="my-3.5 inline-flex min-h-24 min-w-[min(240px,100%)] items-center justify-center rounded-rasa bg-white px-5 py-3"
                aria-label={`${local.logo.alt} (opens in a new tab)`}
              >
                <RasaImage img={local.logo.img} alt={local.logo.alt} width={600} height={260} className="!h-[72px] !w-auto !rounded-none" />
              </a>
            ) : null}
            {cred ? (
              <p className="text-[0.9rem] text-muted" dangerouslySetInnerHTML={{ __html: cred }} />
            ) : null}
            {liveSessions.length > 0 || evs.length > 0 ? (
              <>
                <h3 className="mt-6 font-display text-lg font-semibold text-plum md:mt-7 md:text-xl">At RASA</h3>
                <div className="my-4 grid gap-2">
                  {liveSessions.length > 0
                    ? liveSessions.map((s) => {
                        const prog =
                          s.bookingMode === "SEAT_BASED"
                            ? null
                            : programmeLinkForLive(s.slug, s.startAt);
                        return (
                        <Link
                          key={s.id}
                          href={
                            s.bookingMode === "SEAT_BASED"
                              ? `/booking?session=${s.id}`
                              : prog!.href
                          }
                          onPointerDown={
                            prog
                              ? (e) => {
                                  if (e.button !== 0) return;
                                  stashProgrammeFocus(prog.focusId, prog.day);
                                }
                              : undefined
                          }
                          className="flex min-h-12 items-center gap-3.5 rounded-[10px] border border-line bg-white px-3.5 py-2.5 no-underline max-md:flex-col max-md:items-start max-md:gap-1 md:bg-tint md:border-0"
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
                      })
                    : evs.map((e) => {
                        const prog = isAuditoriumTicketEvent(e!)
                          ? null
                          : programmeLinkForEvent(e!);
                        return (
                        <Link
                          key={e!.id}
                          href={
                            isAuditoriumTicketEvent(e!)
                              ? bookingPathForEvent(e!.id)
                              : prog!.href
                          }
                          onPointerDown={
                            prog
                              ? (e) => {
                                  if (e.button !== 0) return;
                                  stashProgrammeFocus(prog.focusId, prog.day);
                                }
                              : undefined
                          }
                          className="flex min-h-12 items-center gap-3.5 rounded-[10px] border border-line bg-white px-3.5 py-2.5 no-underline max-md:flex-col max-md:items-start max-md:gap-1 md:bg-tint md:border-0"
                        >
                          <b className="min-w-[130px] font-lab tracking-wide text-burg max-md:min-w-0">
                            {dayOf(e!.d).short} {dayOf(e!.d).num}, {e!.tl || fmtMinutes(e!.s)}
                          </b>
                          <span className="text-[0.95rem]">
                            {e!.t}
                            {e!.v ? `, ${e!.v}` : ""}
                          </span>
                        </Link>
                        );
                      })}
                </div>
              </>
            ) : null}
          </div>
        </div>

        {showGallery ? (
          <section className="mt-6 md:mt-5">
            <h3 className="mb-3 font-display text-lg font-semibold text-plum">Gallery</h3>
            <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-[repeat(auto-fill,minmax(220px,1fr))] md:gap-3.5">
              {useLiveMedia
                ? liveGalleryImgs.map((url, i) => (
                    <div key={url} className="aspect-[4/5] overflow-hidden rounded-rasa bg-white">
                      <img
                        src={url}
                        alt={`${local?.altn || name}, photo ${i + 2}`}
                        className="h-full w-full object-cover"
                        style={{ objectPosition: "50% 35%" }}
                        loading="lazy"
                        decoding="async"
                      />
                    </div>
                  ))
                : localGalleryKeys.map((k, i) => {
                    const wide = k === "Art of Drumming-01" || isWide(a, k);
                    return (
                      <div
                        key={k}
                        className={`relative overflow-hidden rounded-rasa bg-white ${
                          wide ? "col-span-2 aspect-[16/10] max-md:aspect-[3/2]" : "aspect-[4/5]"
                        }`}
                      >
                        <RasaImage
                          fill
                          img={k}
                          alt={`${a.altn || a.n}, photo ${i + 2}`}
                          className="rounded-none"
                          style={
                            k === "Art of Drumming-01"
                              ? { objectPosition: "50% 45%" }
                              : { objectPosition: "50% 35%" }
                          }
                          sizes={wide ? "(max-width: 768px) 95vw, 420px" : "(max-width: 768px) 45vw, 220px"}
                        />
                      </div>
                    );
                  })}
            </div>
          </section>
        ) : null}

        <p className="mt-3.5 text-[0.9rem] text-muted">
          <Link href={backHref} className={lnk}>
            {allLabel}
          </Link>
        </p>
      </div>
    </>
  );
}

const PORTRAIT_WRAP =
  "relative mx-auto aspect-[4/5] w-full max-w-[17rem] overflow-hidden rounded-rasa md:mx-0 md:max-w-none";

function PortraitImage({
  name,
  local,
  objectPos,
  useLiveMedia,
  livePrimaryImg,
  localKey,
}: {
  name: string;
  local: ReturnType<typeof byArtistId>;
  objectPos: string;
  useLiveMedia: boolean;
  livePrimaryImg: string | null;
  localKey?: string;
}) {
  if (useLiveMedia && livePrimaryImg) {
    return (
      <div className={PORTRAIT_WRAP}>
        <img
          src={livePrimaryImg}
          alt={local?.altn || name}
          className="h-full w-full object-cover"
          style={{ objectPosition: objectPos }}
        />
      </div>
    );
  }

  if (useLiveMedia) {
    return <PhotoPlaceholder />;
  }

  if (localKey) {
    return (
      <div className={PORTRAIT_WRAP}>
        <RasaImage
          fill
          img={localKey}
          alt={local?.altn || name}
          className="rounded-none"
          style={{ objectPosition: objectPos }}
          priority
          sizes="(max-width: 768px) 272px, 400px"
        />
      </div>
    );
  }

  return <PhotoPlaceholder />;
}

function ArtistHero({
  name,
  role,
  backHref,
  backLabel,
}: {
  name: string;
  role: string;
  backHref: string;
  backLabel: string;
}) {
  return (
    <>
      <div className={`${lab} text-[#f2c9d0]`}>
        <Link href={backHref} className="no-underline">
          {backLabel}
        </Link>
      </div>
      <h1 className="font-display text-[clamp(2rem,5vw,3.2rem)] font-semibold text-white">{name}</h1>
      <p className="mt-2.5 max-w-[720px] text-[1.05rem] text-[#eadcee]">{role}</p>
    </>
  );
}

function PhotoPlaceholder() {
  return (
    <div
      className={`${PORTRAIT_WRAP} grid place-items-center border border-dashed border-line bg-white text-center text-[0.85rem] text-muted`}
    >
      Photo to come
    </div>
  );
}

function isWide(a: NonNullable<ReturnType<typeof byArtistId>>, k: string) {
  const skip = ["lourd-5", "lourd-bw", "lourd-cert", "mal-9", "mal-5", "mal-7"];
  if (a.land && !skip.includes(k)) return true;
  return WIDE_IMGS.has(k);
}