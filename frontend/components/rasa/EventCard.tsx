"use client";

import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";
import { duration, easeOut } from "@/lib/rasa/motion";
import type { FestivalEvent } from "@/lib/rasa/types";
import { ARTISTS, TLAB } from "@/lib/rasa/catalog";
import { IMG } from "@/lib/rasa/img-map";
import { fmtMinutes } from "@/lib/rasa/time";
import { lnk } from "@/lib/rasa/ui";
import { parseBannerImages } from "@/lib/rasa/banner-images";
import { whatsappHrefForWorkshop } from "@/lib/rasa/booking-events";
import { RasaImage } from "./RasaImage";
import { WhatsAppIconLink } from "./WhatsAppIconLink";
import { useBookingCart } from "@/contexts/booking-cart-context";
import { usePlan } from "@/contexts/plan-context";
import { useToast } from "@/contexts/toast-context";

function venueClass(v?: string, t?: string) {
  if (/art (show|exhibition)/i.test(t || "")) return "v-art bg-white";
  if (v === "Amphitheatre") return "v-amph bg-[#f4dce0]";
  if (v === "Auditorium") return "v-aud bg-[#ece1ed]";
  return "v-other bg-white";
}

function typeBorder(ty: string) {
  if (ty === "work") return "border-l-burg";
  if (ty === "well") return "border-l-[#b27ab5]";
  if (ty === "art") return "border-l-[#c9a8cb]";
  return "border-l-plum";
}

type Props = {
  event: FestivalEvent;
  bannerImage?: string | null;
  liveArtists?: Array<{ slug: string; name: string }>;
  liveTeamMembers?: Array<{
    slug: string;
    name: string;
    pageKind: "TEAM_PROFILE" | "ARTIST_LINK";
    artistSlug: string | null;
  }>;
  defaultOpen?: boolean;
  /** Opens the seat card or workshop sheet for tickets. */
  onPickTickets?: () => void;
  sessionId?: string | null;
  unitPrice?: number;
  maxTickets?: number | null;
  totalCapacity?: number | null;
  isSeatBased?: boolean;
};

export function EventCard({
  event: e,
  bannerImage,
  liveArtists,
  liveTeamMembers,
  defaultOpen,
  onPickTickets,
  sessionId,
  unitPrice,
  maxTickets,
  totalCapacity,
  isSeatBased,
}: Props) {
  const [open, setOpen] = useState(defaultOpen ?? false);
  const [preview, setPreview] = useState<{ src: string; alt: string } | null>(null);

  useEffect(() => {
    if (defaultOpen) setOpen(true);
  }, [defaultOpen]);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!preview) return;
    const prevBody = document.body.style.overflow;
    const prevHtml = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") setPreview(null);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevBody;
      document.documentElement.style.overflow = prevHtml;
      window.removeEventListener("keydown", onKey);
    };
  }, [preview]);
  const { lineForEvent, setCapacitySession, removeLine } = useBookingCart();
  const { toast } = useToast();
  const cartLine = lineForEvent(e.id);
  const inCart = Boolean(cartLine);
  const ticketCount = isSeatBased
    ? cartLine?.seats.length ?? 0
    : cartLine?.quantity ?? 0;
  const artistLinks =
    liveArtists !== undefined
      ? liveArtists.map((a) => ({ href: `/artists/${a.slug}`, name: a.name }))
      : (e.a || [])
          .map((id) => ARTISTS.find((a) => a.id === id))
          .filter((a): a is NonNullable<typeof a> => Boolean(a))
          .map((a) => ({ href: `/artists/${a.id}`, name: a.n }));

  const teamLinks = (liveTeamMembers ?? []).flatMap((m) => {
    const href =
      m.pageKind === "ARTIST_LINK" && m.artistSlug
        ? `/artists/${m.artistSlug}`
        : `/team/${m.slug}`;
    return [{ href, name: m.name }];
  });

  const peopleLinks = [...artistLinks, ...teamLinks];

  if (e.ty === "brk") {
    return (
      <div className="px-1.5 pb-3.5 text-muted italic">
        {fmtMinutes(e.s)} to {fmtMinutes(e.e)}: Break
      </div>
    );
  }

  const moreDefault = e.x
    ? e.x
    : "<p>Details coming soon.</p>";

  const isSoldOut = !isSeatBased && maxTickets === 0;

  return (
    <article
      id={`ev-${e.id}`}
      className={`relative mb-2.5 grid grid-cols-[96px_1fr_auto] items-start gap-3.5 overflow-hidden rounded-rasa border border-line border-l-[6px] p-4 pl-4 max-md:mb-2 max-md:grid-cols-[3.9rem_1fr_auto] max-md:gap-2 max-md:rounded-xl max-md:p-2.5 max-md:pl-2.5 ${typeBorder(e.ty)} ${venueClass(e.v, e.t)}`}
    >
      {isSoldOut ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-9 top-3.5 z-10 w-32 rotate-45 bg-burg py-1 text-center font-lab text-[0.65rem] font-extrabold tracking-[0.14em] text-white uppercase shadow-md"
        >
          Sold Out
        </div>
      ) : null}
      <div className="font-lab text-[1.05rem] font-semibold leading-snug tracking-wide text-plum max-md:text-[0.82rem]">
        {e.tl || fmtMinutes(e.s)}
        {e.tl ? (
          e.ts ? (
            <small className="mt-0 block text-[0.85rem] font-medium text-muted max-md:text-[0.72rem]">{e.ts}</small>
          ) : null
        ) : (
          <small className="block text-[0.85rem] font-medium text-muted max-md:text-[0.72rem]">to {fmtMinutes(e.e)}</small>
        )}
      </div>
      <div>
        <button
          type="button"
          className="min-h-11 w-full p-0 text-left max-md:min-h-0"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <span className="block text-[1.05rem] font-bold leading-snug max-md:text-[0.94rem]">{e.t}</span>
          {e.w ? <span className="block text-[0.95rem] text-muted max-md:text-xs">{e.w}</span> : null}
          <span className="mt-1.5 flex flex-wrap gap-1.5 max-md:mt-1 max-md:gap-1">
            {e.v ? (
              <span className="inline-block rounded-full bg-tint2 px-3 py-0.5 text-[0.85rem] font-medium text-plum max-md:px-2 max-md:py-0.5 max-md:text-[0.72rem]">
                {e.v}
              </span>
            ) : null}
            <span className="inline-block rounded-full border border-line bg-white px-3 py-0.5 text-[0.85rem] font-medium text-plum max-md:px-2 max-md:py-0.5 max-md:text-[0.72rem]">
              {TLAB[e.ty]}
            </span>
            {!isSeatBased && totalCapacity != null && maxTickets != null ? (
              <span
                className={`inline-block rounded-full px-3 py-0.5 text-[0.82rem] font-semibold max-md:px-2 max-md:py-0.5 max-md:text-[0.7rem] ${
                  maxTickets === 0
                    ? "bg-burg/10 text-burg"
                    : "bg-emerald-50 text-emerald-800 border border-emerald-200"
                }`}
              >
                {maxTickets === 0
                  ? `Sold out (0 of ${totalCapacity} slots)`
                  : `${maxTickets} of ${totalCapacity} slots available`}
              </span>
            ) : null}
            {e.pair ? (
              <span className="inline-block max-w-full rounded-2xl border border-plum bg-white px-3.5 py-1.5 text-left text-[0.85rem] font-medium text-plum max-md:px-2.5 max-md:py-1 max-md:text-xs">
                {e.pair}
              </span>
            ) : null}
          </span>
        </button>
        {(() => {
          const waHref = whatsappHrefForWorkshop(e.id);
          if (!waHref) return null;
          return (
            <div className="mt-2.5 flex flex-wrap items-center gap-2 max-md:mt-1.5">
              <WhatsAppIconLink href={waHref} label={`WhatsApp for ${e.t}`} size="sm" />
            </div>
          );
        })()}
        <AnimatePresence initial={false}>
          {open ? (
            <motion.div
              key="more"
              initial={reduced ? false : { height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={reduced ? undefined : { height: 0, opacity: 0 }}
              transition={{ duration: duration.fast, ease: easeOut }}
              className="overflow-hidden"
            >
          <div className="mt-2.5 border-t border-dashed border-line pt-2.5 text-[0.95rem] text-muted">
            <div dangerouslySetInnerHTML={{ __html: moreDefault }} />
            <p className="mt-1.5">
              <b>
                {e.dl || (e.nt ? "Open for all" : `${fmtMinutes(e.s)}–${fmtMinutes(e.e)}`)}
              </b>
              {e.v ? ` in the ${e.v}` : ""}.
              {e.price ? <> <b>{e.price}</b>.</> : null}
              {e.seats ? ` ${e.seats}.` : null}
            </p>
            {peopleLinks.length ? (
              <p className="mt-1.5">
                {peopleLinks.map((a, i) => (
                  <span key={`${a.href}-${a.name}`}>
                    {i > 0 ? " · " : ""}
                    <Link href={a.href} className={lnk}>
                      {a.name}
                    </Link>
                  </span>
                ))}
              </p>
            ) : null}
            {(() => {
              const bannerList =
                e.id === "u1"
                  ? ["/images/Dance Fitness1.jpg"]
                  : parseBannerImages(bannerImage);
              if (bannerList.length > 0) {
                return (
                  <>
                    <div className="mt-2.5 flex flex-wrap gap-3">
                      {bannerList.map((url, idx) => {
                        const alt = `${e.t}${idx > 0 ? ` (${idx + 1})` : ""}`;
                        return (
                          <button
                            key={`${url}-${idx}`}
                            type="button"
                            onClick={() => setPreview({ src: url, alt })}
                            className="group block w-full max-w-[300px] cursor-zoom-in overflow-hidden rounded-xl border border-line p-0 text-left"
                            aria-label={`View full poster for ${alt}`}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={url}
                              alt={alt}
                              className="h-auto w-full object-contain transition-transform duration-300 group-hover:scale-[1.02]"
                              loading="lazy"
                            />
                          </button>
                        );
                      })}
                    </div>
                    <p className="mt-1.5 text-[0.9rem] text-muted">Tap a poster to enlarge it.</p>
                  </>
                );
              }
              if (bannerImage === undefined && e.img?.length) {
                return (
                  <>
                    <div className="mt-2.5 flex flex-wrap gap-3">
                      {e.img.map((k, i) => {
                        const src = IMG[k as keyof typeof IMG];
                        const alt = e.imgalt?.[i] || e.t;
                        return (
                          <button
                            key={k}
                            type="button"
                            onClick={() => src && setPreview({ src, alt })}
                            className="group block max-w-[300px] flex-[0_1_300px] cursor-zoom-in overflow-hidden rounded-rasa p-0 text-left"
                            aria-label={`View full poster for ${alt}`}
                          >
                            <RasaImage
                              img={k}
                              alt={`${alt}. Tap to enlarge.`}
                              className="h-auto w-full !bg-transparent !object-contain transition-transform duration-300 group-hover:scale-[1.02]"
                              width={300}
                              height={375}
                            />
                          </button>
                        );
                      })}
                    </div>
                    <p className="mt-1.5 text-[0.9rem] text-muted">Tap a poster to enlarge it.</p>
                  </>
                );
              }
              return null;
            })()}
          </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
      <div className="justify-self-end">
        {isSeatBased ? (
          <button
            type="button"
            disabled={!onPickTickets}
            className={`inline-flex min-h-9 items-center whitespace-nowrap rounded-full border-2 px-3.5 py-1 text-xs font-bold shadow-xs transition max-md:min-h-8 max-md:px-2.5 max-md:text-[11px] disabled:cursor-wait disabled:opacity-60 ${
              inCart
                ? "border-burg bg-burg text-white hover:bg-burg/90"
                : "border-plum bg-white text-plum hover:bg-tint"
            }`}
            onClick={() => onPickTickets?.()}
          >
            {inCart
              ? `${ticketCount} seat${ticketCount === 1 ? "" : "s"}`
              : "Get tickets"}
          </button>
        ) : !isSeatBased && sessionId ? (
          maxTickets === 0 && ticketCount === 0 ? null : (
          <div
            className={`inline-flex items-center gap-1 rounded-full border-2 p-0.5 shadow-xs transition ${
              ticketCount > 0
                ? "border-burg bg-burg/5 text-plum"
                : "border-plum/40 bg-white text-plum"
            }`}
            role="group"
            aria-label={`Tickets for ${e.t}`}
          >
            <button
              type="button"
              disabled={ticketCount === 0}
              className="flex size-7 items-center justify-center rounded-full bg-white text-base font-bold text-burg shadow-xs transition hover:bg-burg hover:text-white disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-white disabled:hover:text-burg max-md:size-6 max-md:text-xs"
              onClick={() => {
                if (ticketCount <= 1) {
                  removeLine(e.id);
                  toast(`Removed "${e.t}" from cart`);
                } else {
                  setCapacitySession(e.id, sessionId, ticketCount - 1, unitPrice ?? 0, e.t);
                  toast(`Updated tickets: ${ticketCount - 1}`);
                }
              }}
              aria-label={`Decrease tickets for ${e.t}`}
            >
              −
            </button>
            <span
              className={`min-w-6 text-center font-display text-sm font-bold tabular-nums max-md:min-w-5 max-md:text-xs ${
                ticketCount > 0 ? "text-burg" : "text-plum"
              }`}
            >
              {ticketCount}
            </span>
            <button
              type="button"
              disabled={ticketCount >= (maxTickets != null ? Math.min(maxTickets, 50) : 50)}
              className="flex size-7 items-center justify-center rounded-full bg-white text-base font-bold text-burg shadow-xs transition hover:bg-burg hover:text-white disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-white disabled:hover:text-burg max-md:size-6 max-md:text-xs"
              onClick={() => {
                const limit = maxTickets != null ? Math.min(maxTickets, 50) : 50;
                if (ticketCount >= limit) return;
                const next = Math.min(limit, ticketCount + 1);
                setCapacitySession(e.id, sessionId, next, unitPrice ?? 0, e.t);
                toast(
                  ticketCount === 0
                    ? (unitPrice ?? 0) === 0
                      ? `Added 1 free ticket for "${e.t}" to cart`
                      : `Added 1 ticket for "${e.t}" to cart`
                    : `Updated tickets: ${next}`,
                );
              }}
              aria-label={`Increase tickets for ${e.t}`}
            >
              +
            </button>
          </div>
          )
        ) : null}
      </div>
      <AnimatePresence>
        {preview ? (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={preview.alt}
            initial={reduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduced ? undefined : { opacity: 0 }}
            transition={{ duration: duration.fast, ease: easeOut }}
            className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
            onClick={() => setPreview(null)}
          >
            <motion.div
              initial={reduced ? false : { scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={reduced ? undefined : { scale: 0.96, opacity: 0 }}
              transition={{ duration: duration.fast, ease: easeOut }}
              className="relative flex max-h-[92dvh] max-w-[94vw] flex-col items-center gap-3"
              onClick={(ev) => ev.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setPreview(null)}
                aria-label="Close full poster"
                className="self-end rounded-full bg-white/95 px-3.5 py-1.5 text-sm font-bold text-plum shadow-lg hover:bg-white"
              >
                ✕ Close
              </button>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={preview.src}
                alt={preview.alt}
                className="max-h-[82dvh] w-auto max-w-[92vw] rounded-rasa object-contain shadow-2xl"
              />
              <p className="text-center font-display text-base font-semibold text-white">
                {preview.alt}
              </p>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </article>
  );
}
