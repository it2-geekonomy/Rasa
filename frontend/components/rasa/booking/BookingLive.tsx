"use client";

import Image from "next/image";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { TicketPasses, type PassBooking } from "@/components/rasa/booking/TicketPasses";
import { BookingSeatSheet } from "@/components/rasa/booking/BookingSeatSheet";
import { CartCheckoutModal } from "@/components/rasa/booking/CartCheckoutModal";
import { PlanSidebar } from "@/components/rasa/PlanSidebar";
import { PROGRAMME_TICKET_SLUG } from "@/lib/rasa/booking-events";
import { ga4ItemFromEventId, ga4SelectItem, ga4ViewItemList } from "@/lib/rasa/ga4-ecommerce";
import { FUSION_INCLUDED_EVENT_IDS, useBookingCart } from "@/contexts/booking-cart-context";
import { publicApi } from "@/lib/public-api";
import { btn, card, lab, wrapTight } from "@/lib/rasa/ui";

type ShowSession = {
  id: string;
  sessionName: string | null;
  startAt: string;
  endAt: string;
  price: string | number;
  venue: { name: string };
};

type Show = {
  id: string;
  slug: string;
  title: string;
  bookingMode: string;
  shortDescription: string | null;
  sessions: ShowSession[];
};

type Offer = {
  eventId: string;
  catalogId: string;
  slug: string;
  title: string;
  shortDescription: string | null;
  session: ShowSession;
};

const SLUG_TO_CATALOG_ID: Record<string, string> = Object.fromEntries(
  Object.entries(PROGRAMME_TICKET_SLUG).map(([id, slug]) => [slug, id]),
);

const SHOW_BANNER_BY_SLUG: Record<string, { src: string; alt: string }> = {
  "three-forces-agam-band": {
    src: "/images/booking-banner-three-forces.jpg",
    alt: "Three Forces, One Stage and Agam Band",
  },
  "kathak-and-bharatanatyam": {
    src: "/images/booking-banner-kathak.jpg",
    alt: "Kathak Solo and Bharatanatyam by Khechara Academy",
  },
  "dance-alchemy-and-nimishambha": {
    src: "/images/booking-banner-dance-alchemy.jpg",
    alt: "Dance Alchemy and Sri Nimishambha School of Dance",
  },
  "fusion-express": {
    src: "/images/booking-banner-fusion-express.jpg",
    alt: "Fusion Express",
  },
  "warriors-path-and-mahabharata": {
    src: "/images/booking-banner-warriors-path.jpg",
    alt: "Kalaripayattu: The Warrior's Path and Mahabharata: A Mirror to Humanity",
  },
};

const when = new Intl.DateTimeFormat("en-IN", {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});

export function BookingLive() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedSession = searchParams.get("session");
  const requestedEvent = searchParams.get("event");
  const lastHandledQuery = useRef<string | null>(null);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeCatalogId, setActiveCatalogId] = useState<string | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [lookupPass, setLookupPass] = useState<PassBooking | null>(null);

  const { lineForEvent, fusionSeatCount } = useBookingCart();

  useEffect(() => {
    let cancel = false;
    publicApi<Show[]>("/events/published")
      .then((rows) => {
        if (cancel) return;
        const next: Offer[] = [];
        for (const show of rows) {
          if (show.bookingMode !== "SEAT_BASED") continue;
          const catalogId = SLUG_TO_CATALOG_ID[show.slug] ?? show.slug;
          for (const session of show.sessions) {
            next.push({
              eventId: show.id,
              catalogId,
              slug: show.slug,
              title: show.title,
              shortDescription: show.shortDescription,
              session,
            });
          }
        }
        next.sort((a, b) => a.session.startAt.localeCompare(b.session.startAt));
        setOffers(next);
        if (next.length) {
          ga4ViewItemList(
            "auditorium_tickets",
            "Auditorium seat-based shows",
            next.map((o) =>
              ga4ItemFromEventId(o.catalogId, { price: Number(o.session.price ?? 0), quantity: 1 }),
            ),
          );
        }
      })
      .catch((caught) => {
        if (!cancel) setError(caught instanceof Error ? caught.message : "Could not load shows");
      })
      .finally(() => {
        if (!cancel) setLoading(false);
      });
    return () => {
      cancel = true;
    };
  }, []);

  useEffect(() => {
    if (!requestedSession && !requestedEvent) {
      lastHandledQuery.current = null;
      return;
    }
    if (offers.length === 0) return;
    const queryKey = `${requestedSession ?? ""}|${requestedEvent ?? ""}`;
    if (lastHandledQuery.current === queryKey) return;
    const match = offers.find(
      (item) =>
        (requestedSession && item.session.id === requestedSession) ||
        (requestedEvent && (item.catalogId === requestedEvent || item.slug === requestedEvent)),
    );
    if (!match) return;
    lastHandledQuery.current = queryKey;
    setActiveCatalogId(match.catalogId);
  }, [requestedSession, requestedEvent, offers]);

  useEffect(() => {
    function onOpenShow(ev: Event) {
      const eventId = (ev as CustomEvent<{ eventId?: string }>).detail?.eventId;
      if (!eventId) return;
      const match = offers.find(
        (item) => item.catalogId === eventId || item.slug === eventId,
      );
      if (!match) return;
      ev.preventDefault();
      setCartOpen(false);
      setActiveCatalogId(match.catalogId);
    }
    window.addEventListener("rasa:open-show", onOpenShow);
    return () => window.removeEventListener("rasa:open-show", onOpenShow);
  }, [offers]);

  const sessionByCatalogId = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of offers) {
      map.set(item.catalogId, item.session.id);
    }
    return map;
  }, [offers]);

  if (lookupPass) {
    return (
      <div className={wrapTight}>
        <TicketPasses pass={lookupPass} onBookAnother={() => setLookupPass(null)} />
      </div>
    );
  }

  return (
    <div className={wrapTight}>
      {error ? (
        <p className="mb-4 rounded-rasa border border-burg/30 bg-white px-4 py-3 text-sm text-burg">
          {error}
        </p>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="space-y-6">
          <TicketLookup onFound={(found) => setLookupPass(found)} />

          {loading ? <p className="text-muted">Loading shows…</p> : null}
          {!loading && offers.length === 0 ? (
            <p className="text-muted">No auditorium shows are published yet.</p>
          ) : null}

          <div className="grid gap-[18px] sm:grid-cols-2">
            {offers.map((item) => {
              const inCartLine = lineForEvent(item.catalogId);
              const seatQty = inCartLine?.seats.length ?? 0;
              const isFusionFree =
                fusionSeatCount > 0 && FUSION_INCLUDED_EVENT_IDS.has(item.catalogId);
              const banner = SHOW_BANNER_BY_SLUG[item.slug];
              const ctaText =
                seatQty > 0
                  ? `In cart (${seatQty} seat${seatQty === 1 ? "" : "s"}) · Edit seats →`
                  : "Choose seats →";

              return (
                <button
                  key={item.session.id}
                  type="button"
                  onClick={() => {
                    ga4SelectItem(
                      ga4ItemFromEventId(item.catalogId, {
                        price: Number(item.session.price ?? 0),
                        quantity: 1,
                      }),
                      "auditorium_tickets",
                      "Auditorium seat-based shows",
                      { eventSlug: item.slug },
                    );
                    setActiveCatalogId(item.catalogId);
                  }}
                  className="group relative h-full w-full text-left [perspective:1200px] focus:outline-none"
                >
                  <div
                    className={`relative h-full w-full transition-transform duration-500 ease-out [transform-style:preserve-3d] motion-reduce:transition-none ${
                      banner
                        ? "group-hover:[transform:rotateY(180deg)] group-focus-visible:[transform:rotateY(180deg)]"
                        : ""
                    }`}
                  >
                    {/* Front face: show details */}
                    <div
                      className={`${card} flex h-full flex-col justify-between border-2 shadow-sm transition group-hover:border-plum/30 [backface-visibility:hidden] ${
                        seatQty > 0 ? "border-burg/40 bg-tint/30" : "border-transparent"
                      }`}
                    >
                      <div>
                        <p className={`${lab} text-burg`}>
                          {when.format(new Date(item.session.startAt))}
                          {" – "}
                          {when.format(new Date(item.session.endAt))}
                        </p>
                        <h3 className="!mb-1 mt-2">{item.title}</h3>
                        <p>{item.session.venue.name}</p>
                        {item.shortDescription ? (
                          <p className="mt-2 line-clamp-3">{item.shortDescription}</p>
                        ) : null}
                        {isFusionFree ? (
                          <p className="mt-2 inline-block rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                            Up to {fusionSeatCount} seat{fusionSeatCount === 1 ? "" : "s"} complimentary with Fusion Express
                          </p>
                        ) : null}
                      </div>
                      <span className="mt-3 inline-block font-bold text-burg">{ctaText}</span>
                    </div>

                    {/* Back face: hover poster flip */}
                    {banner ? (
                      <div
                        className={`absolute inset-0 flex flex-col justify-between overflow-hidden rounded-rasa border-2 bg-plum shadow-md [backface-visibility:hidden] [transform:rotateY(180deg)] max-md:rounded-xl ${
                          seatQty > 0 ? "border-burg" : "border-plum"
                        }`}
                      >
                        <div className="flex min-h-0 flex-1 items-center justify-center bg-plum-d/60 p-1.5">
                          <Image
                            src={banner.src}
                            alt={banner.alt}
                            width={1024}
                            height={512}
                            className="h-full w-full object-contain"
                          />
                        </div>
                        <div className="flex shrink-0 items-center justify-between gap-2 bg-plum px-3.5 py-2 text-xs font-bold text-white">
                          <span className="truncate">{item.title}</span>
                          <span className="shrink-0 text-[#f3d6b6]">{ctaText}</span>
                        </div>
                      </div>
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <PlanSidebar
          onOpenCart={() => setCartOpen(true)}
          onEditShow={(id) => setActiveCatalogId(id)}
        />
      </div>

      <BookingSeatSheet
        eventId={activeCatalogId}
        sessionId={activeCatalogId ? sessionByCatalogId.get(activeCatalogId) ?? null : null}
        eventSlug={
          activeCatalogId
            ? offers.find((o) => o.catalogId === activeCatalogId)?.slug
            : undefined
        }
        onClose={() => {
          setActiveCatalogId(null);
          if (requestedSession || requestedEvent) {
            router.replace("/booking", { scroll: false });
          }
        }}
        onOpenCart={() => setCartOpen(true)}
        onEditShow={(id) => setActiveCatalogId(id)}
      />

      <CartCheckoutModal
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        onEditShow={(id) => setActiveCatalogId(id)}
      />
    </div>
  );
}

function TicketLookup({ onFound }: { onFound: (pass: PassBooking) => void }) {
  const [reference, setReference] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function find(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setMessage(null);
    try {
      const found = await publicApi<PassBooking>(
        `/bookings/lookup?reference=${encodeURIComponent(reference.trim())}&email=${encodeURIComponent(customerEmail.trim())}`,
      );
      if (found.bookingStatus !== "CONFIRMED") {
        setMessage("That booking is not confirmed yet.");
        return;
      }
      onFound(found);
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Could not find that booking");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={find} className={`${card} grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end`}>
      <div className="sm:col-span-3">
        <p className={`${lab} text-burg`}>Already paid?</p>
        <p className="mt-1">Enter the booking reference and email to download the QR tickets.</p>
      </div>
      <label className="block text-sm font-semibold text-plum">
        Booking reference
        <input
          required
          value={reference}
          onChange={(item) => setReference(item.target.value)}
          className={inputClass}
        />
      </label>
      <label className="block text-sm font-semibold text-plum">
        Email
        <input
          required
          type="email"
          value={customerEmail}
          onChange={(item) => setCustomerEmail(item.target.value)}
          className={inputClass}
        />
      </label>
      <button type="submit" className={btn} disabled={pending}>
        {pending ? "Finding…" : "Show tickets"}
      </button>
      {message ? <p className="text-sm text-burg sm:col-span-3">{message}</p> : null}
    </form>
  );
}

const inputClass =
  "mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-base font-normal text-ink";
