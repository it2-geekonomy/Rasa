"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { DAYS, EV, TYPES, dayOf } from "@/lib/rasa/catalog";
import { fmtMinutes } from "@/lib/rasa/time";
import {
  eventSlugFromCatalogId,
  isAuditoriumTicketEvent,
  PROGRAMME_REGISTRATION_SLUG,
  PROGRAMME_TICKET_SLUG,
  PROGRAMME_WORKSHOP_SLUG,
} from "@/lib/rasa/booking-events";
import {
  catalogueFocusIdFromSlug,
  clearProgrammeFocus,
  peekProgrammeFocus,
  programmeBrowseHref,
  programmeFilterType,
  programmeTypeForFocusId,
} from "@/lib/rasa/programme-link";
import {
  ga4ItemFromFestivalEvent,
  ga4SelectItem,
  ga4ViewItem,
  ga4ViewItemList,
} from "@/lib/rasa/ga4-ecommerce";
import type { DayId, FestivalEvent } from "@/lib/rasa/types";
import { wrapTight } from "@/lib/rasa/ui";
import { publicApi } from "@/lib/public-api";
import { PageHero } from "./PageHero";
import { EventCard } from "./EventCard";
import { PlanSidebar } from "./PlanSidebar";
import { BookingSeatSheet } from "@/components/rasa/booking/BookingSeatSheet";
import { CartCheckoutModal } from "@/components/rasa/booking/CartCheckoutModal";
import { WorkshopBookingSheet } from "@/components/rasa/booking/WorkshopBookingSheet";
import { usePlan } from "@/contexts/plan-context";
import { PageBody } from "@/components/rasa/motion/PageBody";

type PublishedEventRow = {
  id: string;
  title: string;
  slug: string;
  eventType: string;
  bookingMode: "SEAT_BASED" | "CAPACITY_BASED" | "FREE_ENTRY";
  shortDescription: string | null;
  description: string | null;
  category: string | null;
  bannerImage: string | null;
  sessions: Array<{
    id: string;
    sessionName: string | null;
    startAt: string;
    endAt: string | null;
    capacity: number | null;
    remaining?: number | null;
    price: string | number;
    venue: { id: string; name: string };
  }>;
  artists: Array<{
    role: string | null;
    sortOrder: number;
    artist: {
      id: string;
      slug: string;
      name: string;
      designation: string | null;
      profileImage: string | null;
    };
  }>;
  teamMembers: Array<{
    role: string | null;
    sortOrder: number;
    teamMember: {
      id: string;
      slug: string;
      name: string;
      pageKind: "TEAM_PROFILE" | "ARTIST_LINK";
      artistSlug: string | null;
      roleLabel: string;
    };
  }>;
};

type LiveProgrammeItem = {
  event: FestivalEvent;
  slug: string;
  sessionId: string;
  bookingMode: "SEAT_BASED" | "CAPACITY_BASED" | "FREE_ENTRY";
  price: number;
  capacity: number | null;
  totalCapacity: number | null;
  bannerImage: string | null;
  artists: Array<{ slug: string; name: string; sortOrder: number }>;
  teamMembers: Array<{
    slug: string;
    name: string;
    pageKind: "TEAM_PROFILE" | "ARTIST_LINK";
    artistSlug: string | null;
    sortOrder: number;
  }>;
};

const SLUG_TO_CATALOG_ID: Record<string, string> = {
  "inauguration-and-dance": "f1",
  "organic-food-breakfast": "u2",
  ...Object.fromEntries([
    ...Object.entries(PROGRAMME_TICKET_SLUG).map(([id, slug]) => [slug, id]),
    ...Object.entries(PROGRAMME_WORKSHOP_SLUG).map(([id, slug]) => [slug, id]),
    ...Object.entries(PROGRAMME_REGISTRATION_SLUG).map(([id, slug]) => [slug, id]),
  ]),
};

function istDayAndMinutes(iso: string): { day: DayId; minutes: number } {
  // Convert UTC ISO timestamp to IST (UTC+5:30)
  const ist = new Date(Date.parse(iso) + 330 * 60 * 1000);
  const dateStr = ist.toISOString().slice(0, 10);
  const minutes = ist.getUTCHours() * 60 + ist.getUTCMinutes();
  const day: DayId = dateStr === "2027-01-08" ? "fri" : dateStr === "2027-01-09" ? "sat" : "sun";
  return { day, minutes };
}

function mapEventType(eventType: string): FestivalEvent["ty"] {
  if (eventType === "WORKSHOP") return "work";
  if (eventType === "WELLNESS") return "well";
  if (eventType === "EXHIBITION") return "art";
  return "perf";
}

function toLiveProgrammeItems(rows: PublishedEventRow[]): LiveProgrammeItem[] {
  const items: LiveProgrammeItem[] = [];
  for (const row of rows) {
    // Combo helper SKU is selectable inside Salsa & Jive booking sheet
    if (row.slug === "salsa-jive-combo") continue;
    const session = row.sessions[0];
    if (!session) continue;

    const catalogId = SLUG_TO_CATALOG_ID[row.slug];
    const staticMatch = catalogId ? EV.find((e) => e.id === catalogId) : undefined;
    const start = istDayAndMinutes(session.startAt);
    const end = session.endAt
      ? istDayAndMinutes(session.endAt).minutes
      : start.minutes + 60;
    const isOnwards =
      /onwards/i.test(session.sessionName ?? "") ||
      /onwards/i.test(row.shortDescription ?? "");

    const event: FestivalEvent = {
      id: catalogId ?? row.slug,
      d: start.day,
      s: start.minutes,
      e: end,
      tl: isOnwards ? fmtMinutes(start.minutes) : undefined,
      ts: isOnwards ? "onwards" : undefined,
      t: row.title,
      w: row.shortDescription ?? staticMatch?.w ?? "",
      v: session.venue?.name ?? staticMatch?.v ?? "",
      ty: mapEventType(row.eventType),
      ws: row.eventType === "WORKSHOP" ? 1 : staticMatch?.ws,
      a: row.artists.map((a) => a.artist.slug),
      x: row.description
        ? `<p>${row.description.replace(/\n+/g, "</p><p>")}</p>`
        : undefined,
      pair: staticMatch?.pair,
      img: staticMatch?.img,
      imgalt: staticMatch?.imgalt,
    };

    items.push({
      event,
      slug: row.slug,
      sessionId: session.id,
      bookingMode: row.bookingMode,
      price: Number(session.price ?? 0),
      capacity: session.remaining !== undefined ? session.remaining : (session.capacity ?? null),
      totalCapacity: session.capacity ?? null,
      bannerImage: row.bannerImage,
      artists: row.artists.map((a, index) => ({
        slug: a.artist.slug,
        name: a.artist.name,
        sortOrder: a.sortOrder ?? index,
      })),
      teamMembers: (row.teamMembers ?? []).map((t, index) => ({
        slug: t.teamMember.slug,
        name: t.teamMember.name,
        pageKind: t.teamMember.pageKind,
        artistSlug: t.teamMember.artistSlug,
        sortOrder: t.sortOrder ?? index,
      })),
    });
  }
  items.sort((a, b) => a.event.s - b.event.s || a.event.t.localeCompare(b.event.t));
  return items;
}

type Props = { day: DayId; openCartOnMount?: boolean };

function isValidTypeId(id: string) {
  return TYPES.some(([t]) => t === id);
}

const MOBILE_TYPE_LABEL: Record<string, string> = {
  all: "All",
  perf: "Performances",
  work: "Workshops",
  well: "Wellness",
  art: "Art & food",
};

function initialSpotlightForDay(day: DayId, legacyFocus: string | null): string | undefined {
  if (typeof window === "undefined") return undefined;
  const stashed = peekProgrammeFocus(day);
  if (stashed) return stashed;
  if (legacyFocus) return catalogueFocusIdFromSlug(legacyFocus);
  return undefined;
}

export function EventsProgram({ day: initialDay, openCartOnMount = false }: Props) {
  const router = useRouter();
  const { day, setDay, mobilePlanOpen, closeMobilePlan } = usePlan();
  const searchParams = useSearchParams();
  const legacyFocusRef = useRef<string | null>(searchParams.get("focus"));
  const bootFocus = initialSpotlightForDay(initialDay, legacyFocusRef.current);
  if (legacyFocusRef.current) legacyFocusRef.current = null;

  const [type, setType] = useState(() => (bootFocus ? programmeTypeForFocusId(bootFocus) : "all"));
  const [venues, setVenues] = useState<string[]>([]);
  const planAsideRef = useRef<HTMLElement>(null);
  const [liveItems, setLiveItems] = useState<LiveProgrammeItem[] | null>(null);
  const [sessionsBySlug, setSessionsBySlug] = useState<Map<string, { id: string; price: number }>>(new Map());
  const [ticketEventId, setTicketEventId] = useState<string | null>(null);
  const [workshopEventId, setWorkshopEventId] = useState<string | null>(null);
  const [cartOpen, setCartOpen] = useState(openCartOnMount);
  const focusHandled = useRef(false);
  const gaListKey = useRef("");
  const gaViewedItem = useRef<string | null>(null);
  const [spotlightId, setSpotlightId] = useState<string | undefined>(() => bootFocus);

  useLayoutEffect(() => {
    setDay(initialDay);
  }, [initialDay, setDay]);

  useEffect(() => {
    const id = peekProgrammeFocus(initialDay);
    if (id) {
      setSpotlightId(id);
      setType(programmeTypeForFocusId(id));
      focusHandled.current = false;
      return;
    }
    setSpotlightId(undefined);
  }, [initialDay]);

  useLayoutEffect(() => {
    if (!spotlightId) return;
    const match = EV.find((e) => e.id === spotlightId);
    if (!match) return;
    const ft = programmeFilterType(match.ty, match.ws);
    if (ft && isValidTypeId(ft)) setType(ft);
  }, [spotlightId]);

  useEffect(() => {
    if (!spotlightId || !liveItems) return;
    const item = liveItems.find((i) => i.event.id === spotlightId);
    if (!item) return;
    const ft = programmeFilterType(item.event.ty, item.event.ws);
    if (ft && isValidTypeId(ft)) setType(ft);
  }, [spotlightId, liveItems]);

  useEffect(() => {
    let cancel = false;
    publicApi<PublishedEventRow[]>("/events/published")
      .then((rows) => {
        if (cancel) return;
        const next = new Map<string, { id: string; price: number }>();
        for (const row of rows) {
          const session = row.sessions[0];
          if (session) next.set(row.slug, { id: session.id, price: Number(session.price) });
        }
        setSessionsBySlug(next);
        setLiveItems(toLiveProgrammeItems(rows));
      })
      .catch(() => null);
    return () => {
      cancel = true;
    };
  }, []);

  useEffect(() => {
    if (mobilePlanOpen) {
      planAsideRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [mobilePlanOpen]);

  const d = dayOf(day as DayId);
  const sourceEvents = liveItems ? liveItems.map((item) => item.event) : EV;
  const liveByEventId = new Map(liveItems?.map((item) => [item.event.id, item]) ?? []);
  const list = sourceEvents.filter(
    (e) =>
      e.d === day &&
      (type === "all" ||
        (type === "work" ? e.ty === "work" || e.ws : e.ty === type) ||
        (e.ty === "brk" && type === "perf") ||
        (e.id === "u3" && type === "perf")) &&
      (venues.length === 0 || venues.includes(venueBucket(e.v, e.t))),
  );

  useEffect(() => {
    if (!list.length) return;
    const key = `${day}:${type}:${list.map((e) => e.id).join("|")}`;
    if (gaListKey.current === key) return;
    gaListKey.current = key;
    ga4ViewItemList(
      `programme_${day}_${type}`,
      `Programme ${dayOf(day as DayId).long} (${type})`,
      list.map((e) => ga4ItemFromFestivalEvent(e)),
    );
  }, [day, type, list]);

  useEffect(() => {
    const id = spotlightId;
    if (!id || focusHandled.current) return;
    if (!list.some((e) => e.id === id)) return;
    const el = document.getElementById(`ev-${id}`);
    if (!el) return;
    focusHandled.current = true;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    clearProgrammeFocus();
  }, [spotlightId, list]);

  useEffect(() => {
    if (!spotlightId) return;
    const match = list.find((e) => e.id === spotlightId);
    if (!match) return;
    if (gaViewedItem.current === spotlightId) return;
    gaViewedItem.current = spotlightId;
    const live = liveByEventId.get(match.id);
    ga4ViewItem(
      ga4ItemFromFestivalEvent(match, { price: live?.price }),
      live?.price,
    );
  }, [spotlightId, list, liveItems]);

  const selectedTicketSessionId = ticketEventId
    ? liveByEventId.get(ticketEventId)?.sessionId ?? sessionIdFor(ticketEventId, sessionsBySlug) ?? null
    : null;
  const selectedWorkshopLive = workshopEventId ? liveByEventId.get(workshopEventId) : undefined;
  const selectedWorkshopSession = workshopEventId
    ? selectedWorkshopLive
      ? { id: selectedWorkshopLive.sessionId, price: selectedWorkshopLive.price }
      : workshopSessionFor(workshopEventId, sessionsBySlug)
    : undefined;

  const slugForCatalogId = (id: string) =>
    liveByEventId.get(id)?.slug ?? eventSlugFromCatalogId(id) ?? undefined;

  const handleEditItem = (id: string) => {
    const live = liveByEventId.get(id);
    const ev = sourceEvents.find((x) => x.id === id);
    const isSeat = live
      ? live.bookingMode === "SEAT_BASED"
      : Boolean(ev && (isAuditoriumTicketEvent(ev) || sessionIdFor(id, sessionsBySlug)));
    if (isSeat) {
      setTicketEventId(id);
    } else {
      setWorkshopEventId(id);
    }
  };

  useEffect(() => {
    function onOpenShow(ev: Event) {
      const eventId = (ev as CustomEvent<{ eventId?: string }>).detail?.eventId;
      if (!eventId) return;
      ev.preventDefault();
      setCartOpen(false);
      handleEditItem(eventId);
    }
    window.addEventListener("rasa:open-show", onOpenShow);
    return () => window.removeEventListener("rasa:open-show", onOpenShow);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveByEventId, sessionsBySlug, sourceEvents]);

  return (
    <>
      <PageHero
        tight
        title="RASA Festival January 2027"
        lead="Three days at PCPA. Tap a session for details and tickets."
      />
      <PageBody className={wrapTight}>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="flex w-full gap-2 max-md:w-full" role="group" aria-label="Day">
            {DAYS.map((x) => (
              <button
                key={x.id}
                type="button"
                className={
                  day === x.id
                    ? "flex min-h-[58px] flex-1 flex-col items-start rounded-xl border-2 border-plum bg-plum px-3 py-2 text-left max-md:min-h-0"
                    : "flex min-h-[58px] flex-1 flex-col items-start rounded-xl border-2 border-line bg-white px-3 py-2 text-left max-md:min-h-0"
                }
                aria-pressed={day === x.id}
                onClick={() => {
                  setType("all");
                  setVenues([]);
                  setSpotlightId(undefined);
                  focusHandled.current = true;
                  clearProgrammeFocus();
                  router.push(programmeBrowseHref(x.id));
                }}
              >
                <small
                  className={`font-lab text-[0.8rem] font-semibold uppercase tracking-widest ${
                    day === x.id ? "text-white" : "text-muted"
                  }`}
                >
                  {x.short}
                </small>
                <b className={`font-display text-lg ${day === x.id ? "text-white" : "text-plum"}`}>
                  {x.num}
                </b>
              </button>
            ))}
          </div>
        </div>
        <div className="mb-4 flex flex-wrap gap-2 max-md:mb-3 max-md:gap-1.5" role="group" aria-label="Filter by type">
          {TYPES.map((t) => (
            <button
              key={t[0]}
              type="button"
              className={
                type === t[0]
                  ? "min-h-11 rounded-full border-2 border-burg bg-burg px-4 py-2 font-bold text-white max-md:min-h-8 max-md:px-3 max-md:py-1 max-md:text-xs"
                  : "min-h-11 rounded-full border-2 border-line bg-white px-4 py-2 font-medium max-md:min-h-8 max-md:px-3 max-md:py-1 max-md:text-xs"
              }
              aria-pressed={type === t[0]}
              onClick={() => setType(t[0])}
            >
              <span className="md:hidden">{MOBILE_TYPE_LABEL[t[0]] ?? t[1]}</span>
              <span className="hidden md:inline">{t[1]}</span>
            </button>
          ))}
        </div>
        <VenueKey
          selected={venues}
          onToggle={(id) =>
            setVenues((prev) => (prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id]))
          }
          onClear={() => setVenues([])}
        />
        <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div>
            <p className="mb-3 text-muted">
              <b>{d.long}.</b> {d.info}
            </p>
            {list.length ? (
              list.map((e) => {
                const live = liveByEventId.get(e.id);
                const isSeatBased = live
                  ? live.bookingMode === "SEAT_BASED"
                  : isAuditoriumTicketEvent(e) || Boolean(sessionIdFor(e.id, sessionsBySlug));
                const liveSession = live
                  ? { id: live.sessionId, price: live.price }
                  : isSeatBased
                    ? { id: sessionIdFor(e.id, sessionsBySlug)!, price: 0 }
                    : workshopSessionFor(e.id, sessionsBySlug);
                const sessionId = liveSession?.id ?? null;
                const unitPrice = liveSession?.price ?? 0;
                const slug =
                  live?.slug ??
                  eventSlugFromCatalogId(e.id) ??
                  PROGRAMME_TICKET_SLUG[e.id] ??
                  PROGRAMME_WORKSHOP_SLUG[e.id] ??
                  PROGRAMME_REGISTRATION_SLUG[e.id];
                const onPickTickets = sessionId
                  ? () => {
                      ga4SelectItem(
                        ga4ItemFromFestivalEvent(e),
                        `programme_${day}_${type}`,
                        `Programme ${d.long}`,
                        { eventSlug: slug },
                      );
                      if (isSeatBased) setTicketEventId(e.id);
                      else setWorkshopEventId(e.id);
                    }
                  : undefined;
                return (
                  <EventCard
                    key={e.id}
                    event={e}
                    bannerImage={live?.bannerImage ?? null}
                    liveArtists={live?.artists}
                    liveTeamMembers={live?.teamMembers}
                    liveEventSlug={live?.slug}
                    defaultOpen={spotlightId === e.id}
                    onPickTickets={onPickTickets}
                    sessionId={sessionId}
                    unitPrice={unitPrice}
                    maxTickets={live?.capacity ?? null}
                    totalCapacity={live?.totalCapacity ?? null}
                    isSeatBased={isSeatBased}
                  />
                );
              })
            ) : (
              <p className="text-[0.9rem] text-muted">
                Nothing in this filter on {d.long}. Try another filter.
              </p>
            )}
          </div>
          <PlanSidebar
            ref={planAsideRef}
            mobileOpen={mobilePlanOpen}
            onMobileClose={closeMobilePlan}
            onOpenCart={() => setCartOpen(true)}
            onEditShow={handleEditItem}
          />
        </div>
      </PageBody>
      <BookingSeatSheet
        eventId={ticketEventId}
        sessionId={selectedTicketSessionId}
        eventSlug={ticketEventId ? slugForCatalogId(ticketEventId) : undefined}
        onClose={() => setTicketEventId(null)}
        onOpenCart={() => setCartOpen(true)}
        onEditShow={handleEditItem}
      />
      <CartCheckoutModal
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        onEditShow={handleEditItem}
      />
      <WorkshopBookingSheet
        eventId={workshopEventId}
        sessionId={selectedWorkshopSession?.id ?? null}
        unitPrice={selectedWorkshopSession?.price ?? 0}
        combo={
          (workshopEventId === "s1" || workshopEventId === "s1b") && sessionsBySlug.get("salsa-jive-combo")
            ? {
                sessionId: sessionsBySlug.get("salsa-jive-combo")!.id,
                price: sessionsBySlug.get("salsa-jive-combo")!.price,
                label: "Salsa & Jive together (2 hours)",
              }
            : null
        }
        eventSlug={workshopEventId ? slugForCatalogId(workshopEventId) : undefined}
        onClose={() => setWorkshopEventId(null)}
        onOpenCart={() => setCartOpen(true)}
      />
    </>
  );
}

function sessionIdFor(eventId: string, sessionsBySlug: Map<string, { id: string; price: number }>) {
  const slug = PROGRAMME_TICKET_SLUG[eventId];
  return slug ? sessionsBySlug.get(slug)?.id : undefined;
}

function workshopSessionFor(eventId: string, sessionsBySlug: Map<string, { id: string; price: number }>) {
  const regSlug = PROGRAMME_REGISTRATION_SLUG[eventId];
  if (regSlug) return sessionsBySlug.get(regSlug);
  const slug = PROGRAMME_WORKSHOP_SLUG[eventId];
  const found = slug ? sessionsBySlug.get(slug) : undefined;
  return found && found.price > 0 ? found : undefined;
}

function venueBucket(v?: string, t?: string) {
  if (/art (show|exhibition)/i.test(t || "")) return "art";
  if (v === "Amphitheatre") return "amph";
  if (v === "Auditorium") return "aud";
  return "other";
}

function VenueKey({
  selected,
  onToggle,
  onClear,
}: {
  selected: string[];
  onToggle: (id: string) => void;
  onClear: () => void;
}) {
  return (
    <div
      className="mb-3.5 flex flex-wrap items-center gap-2 gap-y-2 text-[0.9rem] text-muted max-md:mb-2.5 max-md:gap-x-3 max-md:gap-y-1.5 max-md:text-xs"
      role="group"
      aria-label="Filter by venue"
    >
      {[
        ["amph", "#f4dce0", "Amphitheatre"],
        ["aud", "#ece1ed", "Auditorium"],
        ["art", "#fff", "Art shows"],
        ["other", "#fff", "Rehearsal Studio and Banquet Hall"],
      ].map(([id, bg, label]) => {
        const checked = selected.includes(id);
        return (
          <button
            key={id}
            type="button"
            role="checkbox"
            aria-checked={checked}
            onClick={() => onToggle(id)}
            className={`inline-flex min-h-8 items-center gap-1.5 rounded-lg px-1.5 py-0.5 text-left transition-colors hover:text-plum ${
              checked ? "font-bold text-plum" : "text-muted"
            }`}
          >
            <span
              className={`inline-flex size-[18px] shrink-0 items-center justify-center rounded-[5px] border transition-colors max-md:size-4 ${
                checked ? "border-plum bg-plum text-white" : "border-[#cdb9cf]"
              }`}
              style={checked ? undefined : { background: bg }}
              aria-hidden
            >
              {checked ? (
                <svg viewBox="0 0 16 16" className="size-3" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3.5 8.5l3 3 6-6.5" />
                </svg>
              ) : null}
            </span>
            <span>{label}</span>
          </button>
        );
      })}
      {selected.length > 0 ? (
        <button
          type="button"
          onClick={onClear}
          className="ml-1 text-xs font-semibold text-burg underline hover:text-plum"
        >
          Reset
        </button>
      ) : null}
    </div>
  );
}