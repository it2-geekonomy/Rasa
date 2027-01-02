"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { publicApi } from "@/lib/public-api";
import {
  AUDITORIUM_SEATS,
  parseSeatId,
  seatId,
  type SeatAllocation,
  selectableAllocation,
} from "@/lib/rasa/auditorium-seats";
import {
  isFusionBogoEligibleRow,
  priceForRow,
  tierForAllocation,
  type TicketTier,
} from "@/lib/rasa/booking-pricing";
import { eventSlugsFromCartLines } from "@/lib/rasa/event-routes";
import {
  ga4AddToCart,
  ga4CartValue,
  ga4ItemsFromCartLines,
} from "@/lib/rasa/ga4-ecommerce";

const STORAGE = "rasa-booking-cart";

export const FUSION_EXPRESS_EVENT_ID = "s12";
/** Friday show: every seat requires matching Fusion Express in the same cart. */
export const THREE_FORCES_AGAM_EVENT_ID = "f5";
export const FUSION_INCLUDED_EVENTS = [
  { id: "s8", shortTitle: "Kathak & Khechara Academy (3:30 PM)" },
  { id: "s14", shortTitle: "Dance Alchemy & Sri Nimishambha (5:45 PM)" },
] as const;
export const FUSION_INCLUDED_EVENT_IDS = new Set<string>(
  FUSION_INCLUDED_EVENTS.map((e) => e.id),
);

/** Shown on the Three Forces seat map. */
export const AE_FUSION_SEAT_DISCLAIMER =
  "For this show, please also add the same number of Fusion Express seats to your booking. Your Fusion seats unlock free seats for Saturday’s earlier auditorium shows.";

/** Shown in cart / checkout after seats are selected. */
export const AE_FUSION_DISCLAIMER =
  "The seats that you have selected for Agam band needs a matching Fusion Express seat in the same booking. Fusion seats also unlock the same number of complimentary seats for Saturday’s earlier shows.";

export type BookedSeat = {
  id: string;
  eventSeatId?: string;
  row: string;
  col: number;
  allocation: SeatAllocation;
  tier: TicketTier;
  price: number;
  complimentary?: boolean;
};

export type BookingLine = {
  eventId: string;
  sessionId?: string;
  holdToken?: string;
  holdExpiresAt?: string;
  seats: BookedSeat[];
  // For capacity-based workshops & open sessions:
  lineType?: "seats" | "capacity" | "free";
  quantity?: number;
  unitPrice?: number;
  title?: string;
};

/** Count of seats on Three Forces / Agam Band in the cart. */
export function aeSeatCountOnThreeForces(lines: BookingLine[]) {
  const friday = lines.find((l) => l.eventId === THREE_FORCES_AGAM_EVENT_ID);
  return friday?.seats.length ?? 0;
}

export function fusionSeatCountInCart(lines: BookingLine[]) {
  return lines.find((l) => l.eventId === FUSION_EXPRESS_EVENT_ID)?.seats.length ?? 0;
}

/** How many more Fusion seats are needed to match Agam Band seats (0 if satisfied). */
export function missingFusionSeatsForAe(lines: BookingLine[]) {
  const agam = aeSeatCountOnThreeForces(lines);
  if (agam <= 0) return 0;
  return Math.max(0, agam - fusionSeatCountInCart(lines));
}

/** True when cart has any seat on Three Forces / Agam Band. */
export function hasAeSeatsOnThreeForces(lines: BookingLine[]) {
  return aeSeatCountOnThreeForces(lines) > 0;
}

/** Agam Band seats require at least the same number of Fusion Express seats. */
export function requiresFusionExpressForAe(lines: BookingLine[]) {
  return missingFusionSeatsForAe(lines) > 0;
}

/** Saturday auditorium shows that still have unused complimentary seats from Fusion Express. */
export function fusionIncludedShowsNeedingSeats(lines: BookingLine[], fusionSeatCount: number) {
  if (fusionSeatCount <= 0) return [];
  return FUSION_INCLUDED_EVENTS.map((item) => {
    const selected = lines.find((line) => line.eventId === item.id)?.seats.length ?? 0;
    return {
      ...item,
      selected,
      remaining: Math.max(0, fusionSeatCount - selected),
    };
  }).filter((item) => item.remaining > 0);
}

/** Paid Fusion seats outside rows X–ZC that have not yet been matched with a free seat. */
export function unusedFusionBogoSeats(lines: BookingLine[]) {
  const fusion = lines.find((line) => line.eventId === FUSION_EXPRESS_EVENT_ID);
  if (!fusion) return 0;
  const eligiblePaid = fusion.seats.filter(
    (seat) => !seat.complimentary && isFusionBogoEligibleRow(seat.row),
  ).length;
  const claimedFree = fusion.seats.filter(
    (seat) => seat.complimentary && isFusionBogoEligibleRow(seat.row),
  ).length;
  return Math.max(0, eligiblePaid - claimedFree);
}

export function getLinePricing(line: BookingLine, fusionSeatCount: number) {
  const isCapacity = line.lineType === "capacity" || line.lineType === "free";
  if (isCapacity) {
    const subtotal = (line.quantity ?? 1) * (line.unitPrice ?? 0);
    return { subtotal, discount: 0, total: subtotal, freeSeats: 0 };
  }
  const subtotal = line.seats.reduce((sum, s) => sum + s.price, 0);
  if (line.eventId === FUSION_EXPRESS_EVENT_ID) {
    const eligiblePaid = line.seats.filter(
      (seat) => !seat.complimentary && isFusionBogoEligibleRow(seat.row),
    ).length;
    let remaining = eligiblePaid;
    let discount = 0;
    let freeSeats = 0;
    for (const seat of line.seats) {
      if (seat.complimentary && isFusionBogoEligibleRow(seat.row) && remaining > 0) {
        discount += seat.price;
        remaining -= 1;
        freeSeats += 1;
      }
    }
    return { subtotal, discount, total: Math.max(0, subtotal - discount), freeSeats };
  }
  if (fusionSeatCount > 0 && FUSION_INCLUDED_EVENT_IDS.has(line.eventId)) {
    const freeSeats = Math.min(fusionSeatCount, line.seats.length);
    const discount = line.seats.slice(0, freeSeats).reduce((sum, s) => sum + s.price, 0);
    return { subtotal, discount, total: Math.max(0, subtotal - discount), freeSeats };
  }
  return { subtotal, discount: 0, total: subtotal, freeSeats: 0 };
}

type SessionSeatInput = {
  id: string;
  eventSeatId: string;
  row: string;
  col: number;
  price: number;
  complimentary?: boolean;
};

type BookingCartContextValue = {
  lines: BookingLine[];
  setEventSeats: (eventId: string, seatIds: string[]) => void;
  setSessionSeats: (
    eventId: string,
    sessionId: string,
    seats: SessionSeatInput[],
    hold?: { holdToken: string; expiresAt: string },
    releaseOld?: boolean,
  ) => void;
  setCapacitySession: (
    eventId: string,
    sessionId: string,
    quantity: number,
    unitPrice: number,
    title?: string,
  ) => void;
  removeLine: (eventId: string) => void;
  clearCart: (releaseHolds?: boolean) => void;
  /** Keep cart lines past their hold expiry until the returned release is called. */
  pauseExpiry: () => () => void;
  /** Lines dropped because their hold ran out, kept until the customer acknowledges them. */
  expiredLines: BookingLine[];
  dismissExpired: () => void;
  /** Lines removed because the show is no longer published. */
  unavailableLines: BookingLine[];
  dismissUnavailable: () => void;
  /** Re-check the cart against currently published sessions and return the lines that can still be booked. */
  pruneUnavailableLines: () => Promise<BookingLine[]>;
  lineForEvent: (eventId: string) => BookingLine | undefined;
  cartTotal: number;
  seatCount: number;
  fusionSeatCount: number;
  earliestExpiryMs: number | null;
};

const BookingCartContext = createContext<BookingCartContextValue | null>(null);

const seatById = new Map(AUDITORIUM_SEATS.map((s) => [seatId(s.row, s.col), s]));

function idsToSeats(seatIds: string[]): BookedSeat[] {
  const out: BookedSeat[] = [];
  for (const id of seatIds) {
    const meta = seatById.get(id);
    if (!meta || !selectableAllocation(meta.allocation)) continue;
    const tier = tierForAllocation(meta.allocation);
    if (!tier) continue;
    out.push({
      id,
      row: meta.row,
      col: meta.col,
      allocation: meta.allocation,
      tier,
      price: priceForRow(meta.row),
    });
  }
  return out;
}

function trackAddToCart(nextLines: BookingLine[], eventId: string) {
  const line = nextLines.find((l) => l.eventId === eventId);
  if (!line) return;
  const items = ga4ItemsFromCartLines([line]);
  if (!items.length) return;
  ga4AddToCart(items, ga4CartValue([line]), {
    eventSlug: items[0]?.item_id,
    eventSlugs: eventSlugsFromCartLines(nextLines),
  });
}

function releaseLineHold(line: BookingLine | undefined) {
  if (!line?.sessionId || !line.holdToken) return;
  void publicApi(`/sessions/${line.sessionId}/holds/release`, {
    method: "POST",
    body: { holdToken: line.holdToken },
  }).catch(() => null);
}

function isLineExpired(line: BookingLine, now: number) {
  if (!line.holdExpiresAt) return false;
  const ms = Date.parse(line.holdExpiresAt);
  return Number.isFinite(ms) && ms <= now;
}

function sanitizeFusionComplimentarySeats(seats: BookedSeat[]): BookedSeat[] {
  const eligiblePaid = seats.filter(
    (seat) => !seat.complimentary && isFusionBogoEligibleRow(seat.row),
  ).length;
  let remaining = eligiblePaid;
  return seats.map((seat) => {
    if (!seat.complimentary) return seat;
    if (isFusionBogoEligibleRow(seat.row) && remaining > 0) {
      remaining -= 1;
      return seat;
    }
    return { ...seat, complimentary: false };
  });
}

function sanitizeFusionLine(line: BookingLine): BookingLine {
  if (line.eventId !== FUSION_EXPRESS_EVENT_ID) return line;
  return { ...line, seats: sanitizeFusionComplimentarySeats(line.seats) };
}

type PublishedSessionRow = {
  sessions?: Array<{ id?: string }>;
};

/** Null means the published list could not be loaded, so the cart must be left unchanged. */
async function loadPublishedSessionIds(): Promise<Set<string> | null> {
  try {
    const rows = await publicApi<PublishedSessionRow[]>("/events/published");
    if (!Array.isArray(rows)) return null;
    const ids = new Set<string>();
    for (const row of rows) {
      for (const session of row.sessions ?? []) {
        if (session?.id) ids.add(session.id);
      }
    }
    return ids;
  } catch {
    return null;
  }
}

export function BookingCartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<BookingLine[]>([]);
  const [expired, setExpired] = useState<BookingLine[]>([]);
  const [unavailable, setUnavailable] = useState<BookingLine[]>([]);
  const expiryPauses = useRef(0);
  const linesRef = useRef(lines);
  const pruneInFlight = useRef<Promise<BookingLine[]> | null>(null);

  useEffect(() => {
    linesRef.current = lines;
  }, [lines]);

  const rememberExpired = useCallback((dropped: BookingLine[]) => {
    if (dropped.length === 0) return;
    setExpired((prev) => [
      ...prev.filter((line) => !dropped.some((d) => d.eventId === line.eventId)),
      ...dropped,
    ]);
  }, []);

  const persist = useCallback((next: BookingLine[]) => {
    try {
      localStorage.setItem(STORAGE, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }, []);

  const rememberUnavailable = useCallback((dropped: BookingLine[]) => {
    if (dropped.length === 0) return;
    setUnavailable((prev) => [
      ...prev.filter((line) => !dropped.some((d) => d.eventId === line.eventId)),
      ...dropped,
    ]);
  }, []);

  const pruneUnavailableLines = useCallback(async () => {
    if (pruneInFlight.current) return pruneInFlight.current;
    const run = (async () => {
      const published = await loadPublishedSessionIds();
      const current = linesRef.current;
      if (!published) return current;
      const dropped = current.filter((line) => Boolean(line.sessionId) && !published.has(line.sessionId!));
      if (dropped.length === 0) return current;
      for (const line of dropped) releaseLineHold(line);
      const kept = current.filter((line) => !line.sessionId || published.has(line.sessionId));
      linesRef.current = kept;
      setLines(kept);
      persist(kept);
      rememberUnavailable(dropped);
      return kept;
    })();
    pruneInFlight.current = run;
    try {
      return await run;
    } finally {
      if (pruneInFlight.current === run) pruneInFlight.current = null;
    }
  }, [persist, rememberUnavailable]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE);
      if (!raw) {
        return;
      }
      const parsed = JSON.parse(raw) as BookingLine[];
      if (Array.isArray(parsed)) {
        const now = Date.now();
        const unexpired = parsed.filter((l) => !isLineExpired(l, now));
        const active = unexpired.map(sanitizeFusionLine);
        linesRef.current = active;
        setLines(active);
        if (active.length !== parsed.length || JSON.stringify(active) !== JSON.stringify(unexpired)) {
          persist(active);
          rememberExpired(parsed.filter((l) => isLineExpired(l, now)));
        }
      }
    } catch {
      /* ignore */
    }
    void pruneUnavailableLines();
  }, [persist, pruneUnavailableLines, rememberExpired]);

  useEffect(() => {
    const hasExpiring = lines.some((l) => Boolean(l.holdExpiresAt));
    if (!hasExpiring) return;
    const timer = window.setInterval(() => {
      if (expiryPauses.current > 0) return;
      const now = Date.now();
      const current = linesRef.current;
      const dropped = current.filter((l) => isLineExpired(l, now));
      if (dropped.length === 0) return;
      linesRef.current = current.filter((l) => !isLineExpired(l, now));
      setLines((prev) => {
        const active = prev.filter((l) => !isLineExpired(l, now));
        if (active.length === prev.length) return prev;
        persist(active);
        return active;
      });
      rememberExpired(dropped);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lines, persist, rememberExpired]);

  const setEventSeats = useCallback(
    (eventId: string, seatIds: string[]) => {
      const seats = idsToSeats(seatIds);
      setLines((prev) => {
        const rest = prev.filter((l) => l.eventId !== eventId);
        const next = seats.length
          ? [...rest, { eventId, seats, lineType: "seats" as const }]
          : rest;
        persist(next);
        if (seats.length) trackAddToCart(next, eventId);
        return next;
      });
    },
    [persist],
  );

  const setSessionSeats = useCallback(
    (
      eventId: string,
      sessionId: string,
      seats: SessionSeatInput[],
      hold?: { holdToken: string; expiresAt: string },
      releaseOld = true,
    ) => {
      const mapped: BookedSeat[] = sanitizeFusionComplimentarySeats(
        seats.map((s) => {
          const meta = seatById.get(s.id);
          const allocation = meta?.allocation ?? "available";
          const tier = tierForAllocation(allocation) ?? "standard";
          return {
            id: s.id,
            eventSeatId: s.eventSeatId,
            row: s.row,
            col: s.col,
            allocation,
            tier,
            price: s.price,
            complimentary: eventId === FUSION_EXPRESS_EVENT_ID ? Boolean(s.complimentary) : false,
          };
        }),
      );
      setExpired((prev) =>
        prev.some((l) => l.eventId === eventId) ? prev.filter((l) => l.eventId !== eventId) : prev,
      );
      setLines((prev) => {
        const old = prev.find((l) => l.eventId === eventId);
        if (releaseOld && old?.holdToken && old.holdToken !== hold?.holdToken) {
          releaseLineHold(old);
        }
        const rest = prev.filter((l) => l.eventId !== eventId);
        const next = mapped.length
          ? [
              ...rest,
              {
                eventId,
                sessionId,
                holdToken: hold?.holdToken,
                holdExpiresAt: hold?.expiresAt,
                seats: mapped,
                lineType: "seats" as const,
              },
            ]
          : rest;
        persist(next);
        if (mapped.length) trackAddToCart(next, eventId);
        return next;
      });
    },
    [persist],
  );

  const setCapacitySession = useCallback(
    (
      eventId: string,
      sessionId: string,
      quantity: number,
      unitPrice: number,
      title?: string,
    ) => {
      setLines((prev) => {
        const rest = prev.filter((l) => l.eventId !== eventId);
        if (quantity <= 0) {
          persist(rest);
          return rest;
        }
        const next = [
          ...rest,
          {
            eventId,
            sessionId,
            seats: [],
            quantity,
            unitPrice,
            lineType: unitPrice > 0 ? ("capacity" as const) : ("free" as const),
            title,
          },
        ];
        persist(next);
        if (quantity > 0) trackAddToCart(next, eventId);
        return next;
      });
    },
    [persist],
  );

  const removeLine = useCallback(
    (eventId: string) => {
      setLines((prev) => {
        const target = prev.find((l) => l.eventId === eventId);
        releaseLineHold(target);
        const next = prev.filter((l) => l.eventId !== eventId);
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const clearCart = useCallback(
    (releaseHolds = true) => {
      setExpired([]);
      setLines((prev) => {
        if (releaseHolds) {
          for (const line of prev) releaseLineHold(line);
        }
        persist([]);
        return [];
      });
    },
    [persist],
  );

  const pauseExpiry = useCallback(() => {
    expiryPauses.current += 1;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      expiryPauses.current -= 1;
    };
  }, []);

  const dismissExpired = useCallback(() => setExpired([]), []);
  const dismissUnavailable = useCallback(() => setUnavailable([]), []);

  const expiredLines = useMemo(
    () => expired.filter((line) => !lines.some((l) => l.eventId === line.eventId)),
    [expired, lines],
  );

  const unavailableLines = useMemo(
    () => unavailable.filter((line) => !lines.some((l) => l.eventId === line.eventId)),
    [unavailable, lines],
  );

  const lineForEvent = useCallback(
    (eventId: string) => lines.find((l) => l.eventId === eventId),
    [lines],
  );

  const { cartTotal, seatCount, fusionSeatCount, earliestExpiryMs } = useMemo(() => {
    const fusionLine = lines.find((l) => l.eventId === FUSION_EXPRESS_EVENT_ID);
    const fusionSeatCount = fusionLine ? fusionLine.seats.length : 0;
    let cartTotal = 0;
    let seatCount = 0;
    let earliestExpiryMs: number | null = null;
    for (const line of lines) {
      if (line.holdExpiresAt) {
        const ms = Date.parse(line.holdExpiresAt);
        if (Number.isFinite(ms) && (earliestExpiryMs === null || ms < earliestExpiryMs)) {
          earliestExpiryMs = ms;
        }
      }
      const pricing = getLinePricing(line, fusionSeatCount);
      cartTotal += pricing.total;
      if (line.lineType === "capacity" || line.lineType === "free") {
        seatCount += line.quantity ?? 1;
      } else {
        seatCount += line.seats.length;
      }
    }
    return { cartTotal, seatCount, fusionSeatCount, earliestExpiryMs };
  }, [lines]);

  const value = useMemo(
    () => ({
      lines,
      setEventSeats,
      setSessionSeats,
      setCapacitySession,
      removeLine,
      clearCart,
      pauseExpiry,
      expiredLines,
      dismissExpired,
      unavailableLines,
      dismissUnavailable,
      pruneUnavailableLines,
      lineForEvent,
      cartTotal,
      seatCount,
      fusionSeatCount,
      earliestExpiryMs,
    }),
    [
      lines,
      setEventSeats,
      setSessionSeats,
      setCapacitySession,
      removeLine,
      clearCart,
      pauseExpiry,
      expiredLines,
      dismissExpired,
      unavailableLines,
      dismissUnavailable,
      pruneUnavailableLines,
      lineForEvent,
      cartTotal,
      seatCount,
      fusionSeatCount,
      earliestExpiryMs,
    ],
  );

  return <BookingCartContext.Provider value={value}>{children}</BookingCartContext.Provider>;
}

export function useBookingCart() {
  const ctx = useContext(BookingCartContext);
  if (!ctx) throw new Error("useBookingCart must be used within BookingCartProvider");
  return ctx;
}

export function seatIdsFromLine(line: BookingLine | undefined) {
  return line?.seats.map((s) => s.id) ?? [];
}

export function seatLabel(id: string) {
  const { row, col } = parseSeatId(id);
  return `Row ${row}, Seat ${col}`;
}
