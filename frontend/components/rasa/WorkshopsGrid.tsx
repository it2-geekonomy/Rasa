"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { DAYS, EV, dayOf, ARTISTS } from "@/lib/rasa/catalog";
import { fmtMinutes } from "@/lib/rasa/time";
import { card, gridAnimItem, lnk } from "@/lib/rasa/ui";
import { duration, easeOut } from "@/lib/rasa/motion";
import { ScrollStagger } from "@/components/rasa/motion/ScrollStagger";
import { publicApi } from "@/lib/public-api";
import { PROGRAMME_WORKSHOP_SLUG, whatsappHrefForWorkshop } from "@/lib/rasa/booking-events";
import { WhatsAppIconLink } from "@/components/rasa/WhatsAppIconLink";
import { parseBannerImages } from "@/lib/rasa/banner-images";
import { formatInr } from "@/lib/rasa/booking-pricing";
import type { DayId } from "@/lib/rasa/types";
import { ga4ItemFromEventId, ga4SelectItem, ga4ViewItemList } from "@/lib/rasa/ga4-ecommerce";
import { programmeBrowseHref, stashProgrammeFocus } from "@/lib/rasa/programme-link";
import { publicProfileHref } from "@/lib/rasa/standalone-profiles";
import { WorkshopBookingSheet } from "@/components/rasa/booking/WorkshopBookingSheet";
import { CartCheckoutModal } from "@/components/rasa/booking/CartCheckoutModal";
import { PlanSidebar } from "@/components/rasa/PlanSidebar";
import { useBookingCart } from "@/contexts/booking-cart-context";

type PosterPreview = {
  src: string;
  alt: string;
  title: string;
};

type PublishedWorkshopRow = {
  id: string;
  title: string;
  slug: string;
  bookingMode: string;
  shortDescription: string | null;
  description: string | null;
  bannerImage: string | null;
  sessions: Array<{
    id: string;
    startAt: string;
    endAt: string | null;
    capacity: number | null;
    remaining?: number | null;
    price: string | number;
    venue: { name: string };
  }>;
  artists: Array<{
    artist: { slug: string; name: string };
  }>;
};

type WorkshopCardItem = {
  id: string;
  slug: string;
  sessionId: string;
  day: DayId;
  startMinutes: number;
  endMinutes: number;
  title: string;
  subtitle: string;
  venue: string;
  description: string;
  price: number;
  priceLabel: string;
  capacityLabel: string | null;
  soldOut: boolean;
  posterUrl: string | null;
  artists: Array<{ slug: string; name: string }>;
};

const SLUG_TO_WORKSHOP_ID: Record<string, string> = Object.fromEntries(
  Object.entries(PROGRAMME_WORKSHOP_SLUG).map(([id, slug]) => [slug, id]),
);

function istDayAndMinutes(iso: string): { day: DayId; minutes: number } {
  const ist = new Date(Date.parse(iso) + 330 * 60 * 1000);
  const dateStr = ist.toISOString().slice(0, 10);
  const minutes = ist.getUTCHours() * 60 + ist.getUTCMinutes();
  const day: DayId = dateStr === "2027-01-08" ? "fri" : dateStr === "2027-01-09" ? "sat" : "sun";
  return { day, minutes };
}

export function WorkshopsGrid() {
  const [wsday, setWsday] = useState("all");
  const [preview, setPreview] = useState<PosterPreview | null>(null);
  const [workshops, setWorkshops] = useState<WorkshopCardItem[]>([]);
  const [comboSession, setComboSession] = useState<{ sessionId: string; price: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [bookingItem, setBookingItem] = useState<WorkshopCardItem | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const { lineForEvent } = useBookingCart();
  const reduced = useReducedMotion();

  useEffect(() => {
    let cancel = false;
    publicApi<PublishedWorkshopRow[]>("/events/published")
      .then((rows) => {
        if (cancel) return;
        const items: WorkshopCardItem[] = [];
        let combo: { sessionId: string; price: number } | null = null;

        for (const row of rows) {
          if (row.bookingMode !== "CAPACITY_BASED") continue;
          const session = row.sessions[0];
          if (!session) continue;

          if (row.slug === "salsa-jive-combo") {
            combo = { sessionId: session.id, price: Number(session.price) };
            continue;
          }

          const catalogId = SLUG_TO_WORKSHOP_ID[row.slug];
          const staticMatch = catalogId ? EV.find((e) => e.id === catalogId) : undefined;
          const start = istDayAndMinutes(session.startAt);
          const end = session.endAt ? istDayAndMinutes(session.endAt).minutes : start.minutes + 60;
          const price = Number(session.price ?? 0);
          const banners = parseBannerImages(row.bannerImage);

          const priceLabel =
            price > 0 ? `${formatInr(price)} per person` : "Free";

          const capacityLabel =
            session.capacity != null
              ? `Limited to ${session.capacity} participants`
              : null;

          const artists = row.artists.map((a) => ({ slug: a.artist.slug, name: a.artist.name }));

          items.push({
            id: catalogId ?? row.slug,
            slug: row.slug,
            sessionId: session.id,
            day: start.day,
            startMinutes: start.minutes,
            endMinutes: end,
            title: row.title,
            subtitle: row.shortDescription ?? "",
            venue: session.venue?.name ?? "",
            description: row.description ?? "",
            price,
            priceLabel,
            capacityLabel,
            soldOut: session.remaining === 0,
            posterUrl:
              row.slug === "dance-fitness"
                ? "/images/Dance Fitness2.jpg"
                : banners[0] ?? null,
            artists,
          });
        }

        items.sort((a, b) => {
          const dayOrder = { fri: 0, sat: 1, sun: 2 };
          return (
            dayOrder[a.day] - dayOrder[b.day] ||
            a.startMinutes - b.startMinutes ||
            a.title.localeCompare(b.title)
          );
        });

        setComboSession(combo);
        setWorkshops(items);
        if (items.length) {
          ga4ViewItemList(
            "workshops_page",
            "Festival workshops",
            items.map((w) => ga4ItemFromEventId(w.id, { price: w.price, quantity: 1 })),
          );
        }
      })
      .catch(() => null)
      .finally(() => {
        if (!cancel) setLoading(false);
      });
    return () => {
      cancel = true;
    };
  }, []);

  useEffect(() => {
    if (!preview) return;
    const prevBody = document.body.style.overflow;
    const prevHtml = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPreview(null);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevBody;
      document.documentElement.style.overflow = prevHtml;
      window.removeEventListener("keydown", onKey);
    };
  }, [preview]);

  const list = workshops.filter((e) => wsday === "all" || e.day === wsday);
  const dayOpts: [string, string][] = [
    ["all", "All days"],
    ...DAYS.filter((d) => workshops.some((e) => e.day === d.id)).map(
      (d) => [d.id, d.long] as [string, string],
    ),
  ];

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Day">
        {dayOpts.map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={
              wsday === id
                ? "min-h-11 rounded-full border-2 border-burg bg-burg px-4 py-2 font-bold text-white"
                : "min-h-11 rounded-full border-2 border-line bg-white px-4 py-2 font-medium"
            }
            aria-pressed={wsday === id}
            onClick={() => setWsday(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div>
          {loading && workshops.length === 0 ? (
            <p className="text-sm text-muted">Loading workshops…</p>
          ) : (
            <ScrollStagger className="grid grid-cols-1 items-stretch gap-5 sm:grid-cols-2">
              {list.map((e) => {
                const waHref = whatsappHrefForWorkshop(e.slug) ?? whatsappHrefForWorkshop(e.id);
                const cartLine = lineForEvent(e.id);
                const ticketCount = cartLine?.seats.length ?? 0;
            return (
              <div key={e.id} data-scroll-item className={gridAnimItem}>
                <div className={`${card} relative flex h-full min-h-0 flex-col gap-2 overflow-hidden`}>
                  {e.soldOut ? (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -right-9 top-4 z-10 w-32 rotate-45 bg-burg py-1 text-center font-lab text-[0.68rem] font-extrabold tracking-[0.14em] text-white uppercase shadow-md"
                    >
                      Sold Out
                    </div>
                  ) : null}
                  {e.posterUrl ? (
                    <button
                      type="button"
                      onClick={() => setPreview({ src: e.posterUrl!, alt: e.title, title: e.title })}
                      className="group mb-1 block w-full cursor-zoom-in overflow-hidden rounded-rasa p-0 text-left"
                      aria-label={`View full poster for ${e.title}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={e.posterUrl}
                        alt={e.title}
                        className="aspect-[16/9] h-auto w-full object-cover object-[50%_40%] transition-transform duration-300 group-hover:scale-[1.02]"
                        loading="lazy"
                      />
                    </button>
                  ) : null}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-lab text-xs font-semibold uppercase tracking-wider text-burg">
                      {dayOf(e.day).short} {dayOf(e.day).num} · {fmtMinutes(e.startMinutes)}–{fmtMinutes(e.endMinutes)}
                    </span>
                    <span className="rounded-full bg-tint2 px-2.5 py-0.5 text-xs font-medium text-plum">
                      {e.venue}
                    </span>
                  </div>
                  <h3 className="font-display text-xl font-semibold leading-snug text-plum">{e.title}</h3>
                  {e.subtitle ? <p className="text-sm font-medium text-ink/80">{e.subtitle}</p> : null}
                  {e.description ? (
                    <p className="text-[0.92rem] leading-relaxed text-muted">{e.description}</p>
                  ) : null}
                  <div className="pt-1">
                    <div className="font-display text-xl font-bold leading-snug text-burg">
                      {e.priceLabel}
                    </div>
                    {e.capacityLabel ? (
                      <p className="mt-0.5 text-xs text-muted">{e.capacityLabel}</p>
                    ) : null}
                  </div>
                  {e.artists.length ? (
                    <p className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
                      {e.artists.map((a) => (
                        <Link key={a.slug} href={publicProfileHref(a.slug)} className={lnk}>
                          About {a.name}
                        </Link>
                      ))}
                    </p>
                  ) : null}
                  <div className="mt-auto flex items-center gap-1.5 border-t border-line/60 pt-3">
                    <button
                      type="button"
                      className={`min-h-9 whitespace-nowrap rounded-full px-3.5 py-2 text-[0.82rem] font-bold text-white transition-colors ${
                        ticketCount > 0 ? "bg-plum hover:bg-plum/90" : "bg-burg hover:bg-burg-d"
                      }`}
                      onClick={() => {
                        ga4SelectItem(
                          ga4ItemFromEventId(e.id, { price: e.price, quantity: 1 }),
                          "workshops_page",
                          "Festival workshops",
                          { eventSlug: e.slug },
                        );
                        setBookingItem(e);
                      }}
                    >
                      {ticketCount > 0
                        ? `In cart (${ticketCount})`
                        : e.price === 0
                          ? "Get free tickets"
                          : "Book workshop"}
                    </button>
                    <Link
                      href={programmeBrowseHref(e.day)}
                      onPointerDown={(ev) => {
                        if (ev.button !== 0) return;
                        stashProgrammeFocus(e.id, e.day);
                      }}
                      className="inline-flex min-h-9 items-center whitespace-nowrap rounded-full border border-plum/30 bg-white px-3.5 py-2 text-[0.82rem] font-semibold text-plum no-underline transition-colors hover:bg-tint"
                    >
                      See in programme
                    </Link>
                    {waHref ? (
                      <div className="ml-auto shrink-0">
                        <WhatsAppIconLink href={waHref} label={`WhatsApp for ${e.title}`} size="sm" />
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })}
        </ScrollStagger>
      )}
        </div>
        <PlanSidebar
          onOpenCart={() => setCartOpen(true)}
          onEditShow={(id) => {
            const found = workshops.find((w) => w.id === id);
            if (found) setBookingItem(found);
          }}
        />
      </div>
      <AnimatePresence>
        {preview ? (
          <motion.div
            key={preview.src}
            role="dialog"
            aria-modal="true"
            aria-label={preview.title}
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
              onClick={(e) => e.stopPropagation()}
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
                {preview.title}
              </p>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
      <WorkshopBookingSheet
        eventId={bookingItem?.id ?? null}
        sessionId={bookingItem?.sessionId ?? null}
        unitPrice={bookingItem?.price ?? 0}
        combo={
          (bookingItem?.slug === "salsa-workshop" || bookingItem?.slug === "jive-workshop") &&
          comboSession
            ? {
                sessionId: comboSession.sessionId,
                price: comboSession.price,
                label: "Salsa & Jive together (2 hours)",
              }
            : null
        }
        onClose={() => setBookingItem(null)}
        onOpenCart={() => setCartOpen(true)}
      />
      <CartCheckoutModal open={cartOpen} onClose={() => setCartOpen(false)} />
    </>
  );
}
