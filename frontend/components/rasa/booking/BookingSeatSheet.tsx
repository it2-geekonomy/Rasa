"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { byEventId, dayOf } from "@/lib/rasa/catalog";
import { fmtMinutes } from "@/lib/rasa/time";
import { btn, btnLine, lab } from "@/lib/rasa/ui";
import { sheetBackdrop, sheetPanel, duration, easeOut } from "@/lib/rasa/motion";
import { publicApi } from "@/lib/public-api";
import {
  AE_FUSION_SEAT_DISCLAIMER,
  aeSeatCountOnThreeForces,
  FUSION_EXPRESS_EVENT_ID,
  FUSION_INCLUDED_EVENT_IDS,
  fusionSeatCountInCart,
  seatIdsFromLine,
  THREE_FORCES_AGAM_EVENT_ID,
  useBookingCart,
} from "@/contexts/booking-cart-context";
import { useToast } from "@/contexts/toast-context";
import { AuditoriumSeatMap, type LiveSeat } from "./AuditoriumSeatMap";
import {
  ga4BeginCheckout,
  ga4ItemFromEventId,
  ga4Purchase,
  ga4ViewItem,
} from "@/lib/rasa/ga4-ecommerce";
import { restoreBookingFunnelUrl, syncBookingFunnelUrl } from "@/lib/rasa/booking-url-sync";
import { eventSlugsFromCartLines, funnelPathForCartLines } from "@/lib/rasa/event-routes";
import { openRazorpayForBookings } from "@/lib/rasa/razorpay-with-ga4";
import { CartExpiredNotice } from "./CartExpiredNotice";
import { CartHoldTimer } from "./CartHoldTimer";
import { TicketPasses, type PassBooking } from "./TicketPasses";
import { isFusionBogoEligibleRow, rowFromSeatKey } from "@/lib/rasa/booking-pricing";

const MAX_SEATS = 10;
const MAX_FUSION_SEATS = 20;

type SeatOffer = LiveSeat & { price: number; label: string };

type Availability = {
  sections: Array<{
    seats: Array<{
      eventSeatId: string;
      rowLabel: string;
      seatNumber: number;
      seatLabel: string;
      seatType: string;
      price: string | number;
      status: string;
      bookable: boolean;
    }>;
  }>;
};

type BookingResult = {
  booking: {
    id: string;
    bookingReference: string;
    bookingStatus: string;
    totalAmount: string | number;
    customerEmail: string;
  };
  checkout: {
    keyId: string;
    orderId: string;
    amount: number;
    currency: string;
    description?: string;
    notes?: Record<string, string>;
  } | null;
};

type Props = {
  eventId: string | null;
  sessionId: string | null;
  onClose: () => void;
  onOpenCart?: () => void;
  onEditShow?: (eventId: string) => void;
  /** Public slug for GA4 funnel paths (popup flow stays on programme URL). */
  eventSlug?: string;
};

function money(value: number) {
  if (value === 0) return "Free";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

export function BookingSeatSheet({
  eventId,
  sessionId,
  onClose,
  onOpenCart,
  onEditShow,
  eventSlug,
}: Props) {
  const reduced = useReducedMotion();
  const { setSessionSeats, lineForEvent, seatCount, fusionSeatCount, lines } = useBookingCart();

  const closeSheet = useCallback(() => {
    const cartCheckoutPath = funnelPathForCartLines(lines, "add_to_cart");
    if (cartCheckoutPath && lines.length > 0) {
      syncBookingFunnelUrl(cartCheckoutPath);
    } else {
      restoreBookingFunnelUrl();
    }
    onClose();
  }, [onClose, lines]);
  const isFusionIncludedShow = Boolean(
    eventId && fusionSeatCount > 0 && FUSION_INCLUDED_EVENT_IDS.has(eventId),
  );
  const isFusionShow = eventId === FUSION_EXPRESS_EVENT_ID;
  const isThreeForcesShow = eventId === THREE_FORCES_AGAM_EVENT_ID;
  const { toast } = useToast();
  const ev = eventId ? byEventId(eventId) : undefined;
  const open = Boolean(eventId && sessionId && ev);
  const [step, setStep] = useState<"seats" | "details" | "done">("seats");
  const [seats, setSeats] = useState<Map<string, SeatOffer>>(new Map());
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [complimentary, setComplimentary] = useState<Set<string>>(new Set());
  const [fusionPick, setFusionPick] = useState<"paid" | "free">("paid");
  const selectedAgamCount = isThreeForcesShow ? selected.size : 0;
  const fusionInCart = fusionSeatCountInCart(lines);
  const aeRequiredFusion =
    isThreeForcesShow && selectedAgamCount > 0
      ? selectedAgamCount
      : eventId === FUSION_EXPRESS_EVENT_ID
        ? aeSeatCountOnThreeForces(lines)
        : 0;
  const needsFusionForAe =
    aeRequiredFusion > 0 &&
    (isThreeForcesShow
      ? fusionInCart < selectedAgamCount
      : eventId === FUSION_EXPRESS_EVENT_ID && selected.size < aeRequiredFusion);
  const [holdToken, setHoldToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [result, setResult] = useState<BookingResult | null>(null);
  const [pass, setPass] = useState<PassBooking | null>(null);
  const holdRef = useRef<string | null>(null);
  const gaViewedEvent = useRef<string | null>(null);
  const openKeyRef = useRef<string | null>(null);
  const [loadSessionId, setLoadSessionId] = useState<string | null>(null);

  useEffect(() => {
    holdRef.current = holdToken;
  }, [holdToken]);

  useEffect(() => {
    if (!open || !eventId || !ev) return;
    if (gaViewedEvent.current === eventId) return;
    gaViewedEvent.current = eventId;
    ga4ViewItem(ga4ItemFromEventId(eventId, { quantity: 1 }), undefined, { eventSlug });
  }, [open, eventId, ev, eventSlug]);

  const release = useCallback(async (token: string, id: string) => {
    await publicApi(`/sessions/${id}/holds/release`, {
      method: "POST",
      body: { holdToken: token },
    }).catch(() => null);
  }, []);

  useEffect(() => {
    if (!open || !eventId || !sessionId) {
      if (!open) {
        openKeyRef.current = null;
        setLoadSessionId(null);
      }
      return;
    }

    const openKey = `${eventId}:${sessionId}`;
    setLoadSessionId(sessionId);
    if (openKeyRef.current !== openKey) {
      openKeyRef.current = openKey;
      setStep("seats");
      const line = lineForEvent(eventId);
      setSelected(new Set(seatIdsFromLine(line)));
      const complimentaryKeys = new Set(
        (line?.seats ?? []).filter((seat) => seat.complimentary).map((seat) => seat.id),
      );
      setComplimentary(complimentaryKeys);
      const eligiblePaid = (line?.seats ?? []).filter(
        (seat) => !complimentaryKeys.has(seat.id) && isFusionBogoEligibleRow(seat.row),
      ).length;
      setFusionPick(
        eventId === FUSION_EXPRESS_EVENT_ID && eligiblePaid > complimentaryKeys.size ? "free" : "paid",
      );
      setHoldToken(null);
      setResult(null);
      setPass(null);
      setError(null);
    }
  }, [open, eventId, sessionId, lineForEvent]);

  useEffect(() => {
    if (!loadSessionId || !eventId) return;
    let cancel = false;
    setBusy(true);
    const ownSeatIds = new Set(seatIdsFromLine(lineForEvent(eventId)));
    publicApi<Availability>(`/sessions/${loadSessionId}/availability`)
      .then((layout) => {
        if (cancel) return;
        const map = new Map<string, SeatOffer>();
        for (const section of layout.sections ?? []) {
          for (const seat of section.seats) {
            const key = `${seat.rowLabel}-${seat.seatNumber}`;
            const isOwnHeld = ownSeatIds.has(key) && seat.status === "HELD";
            map.set(key, {
              eventSeatId: seat.eventSeatId,
              bookable: seat.bookable || isOwnHeld,
              status: isOwnHeld ? "AVAILABLE" : seat.status,
              seatType: seat.seatType,
              price: Number(seat.price),
              label: seat.seatLabel,
            });
          }
        }
        setSeats(map);
      })
      .catch((caught) => {
        if (!cancel) setError(caught instanceof Error ? caught.message : "Could not load seats");
      })
      .finally(() => {
        if (!cancel) setBusy(false);
      });
    return () => {
      cancel = true;
      const token = holdRef.current;
      if (token) void release(token, loadSessionId);
    };
    // lineForEvent read at fetch time only; omit from deps so cart updates do not re-fetch / release holds.
  }, [loadSessionId, eventId, release]);

  useEffect(() => {
    if (!open) return;
    const prevBody = document.body.style.overflow;
    const prevHtml = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevBody;
      document.documentElement.style.overflow = prevHtml;
    };
  }, [open]);

  const live = useMemo(() => {
    const map = new Map<string, LiveSeat>();
    seats.forEach((seat, key) => map.set(key, seat));
    return map;
  }, [seats]);

  const picked = [...selected].map((key) => seats.get(key)).filter((seat): seat is SeatOffer => Boolean(seat));
  const paidCount = [...selected].filter((key) => !complimentary.has(key)).length;
  const freeCount = [...selected].filter((key) => complimentary.has(key)).length;
  const bogoPaidCount = [...selected].filter(
    (key) => !complimentary.has(key) && isFusionBogoEligibleRow(rowFromSeatKey(key)),
  ).length;
  const saturdayFreeCount = isFusionIncludedShow ? Math.min(fusionSeatCount, selected.size) : 0;
  const total = [...selected].reduce((sum, key, idx) => {
    if (complimentary.has(key)) return sum;
    if (isFusionIncludedShow && idx < fusionSeatCount) return sum;
    return sum + (seats.get(key)?.price ?? 0);
  }, 0);

  const toggleSeat = useCallback((id: string) => {
    if (selected.has(id)) {
      const next = new Set(selected);
      next.delete(id);
      const nextFree = new Set(complimentary);
      nextFree.delete(id);
      const nextBogoPaid = [...next].filter(
        (key) => !nextFree.has(key) && isFusionBogoEligibleRow(rowFromSeatKey(key)),
      ).length;
      if (nextFree.size > nextBogoPaid) {
        for (const key of [...nextFree].slice(nextBogoPaid)) {
          nextFree.delete(key);
          next.delete(key);
        }
      }
      setSelected(next);
      setComplimentary(nextFree);
      if (isFusionShow) {
        setFusionPick(nextBogoPaid > nextFree.size ? "free" : "paid");
      }
      setError(null);
      return;
    }
    if (isFusionShow && fusionPick === "free") {
      if (!isFusionBogoEligibleRow(rowFromSeatKey(id))) {
        setError("₹750 seats cannot be free. Pick another seat.");
        return;
      }
      if (bogoPaidCount === 0) {
        setError("Pick a paid seat first. ₹750 seats do not get a free seat.");
        return;
      }
      if (freeCount >= bogoPaidCount) {
        setError(`You can pick ${bogoPaidCount} complimentary Fusion seat${bogoPaidCount === 1 ? "" : "s"}.`);
        return;
      }
      if (selected.size >= MAX_FUSION_SEATS) {
        setError(`You can hold up to ${MAX_FUSION_SEATS} Fusion Express seats at a time.`);
        return;
      }
      const nextFreeCount = freeCount + 1;
      setSelected(new Set(selected).add(id));
      setComplimentary(new Set(complimentary).add(id));
      if (nextFreeCount >= bogoPaidCount) setFusionPick("paid");
      setError(null);
      return;
    }
    const seatLimit = isFusionShow || isFusionIncludedShow ? MAX_FUSION_SEATS : MAX_SEATS;
    if (
      (!isFusionIncludedShow && paidCount >= MAX_SEATS) ||
      selected.size >= seatLimit
    ) {
      setError(`You can hold up to ${seatLimit} seats at a time.`);
      return;
    }
    setSelected(new Set(selected).add(id));
    if (isFusionShow && isFusionBogoEligibleRow(rowFromSeatKey(id))) {
      setFusionPick("free");
    }
    setError(null);
  }, [
    bogoPaidCount,
    complimentary,
    freeCount,
    fusionPick,
    isFusionIncludedShow,
    isFusionShow,
    paidCount,
    selected,
  ]);

  async function saveToCart(andCheckout: boolean) {
    if (!ev || !sessionId) return false;
    const mapped = [...selected]
      .map((key) => {
        const offer = seats.get(key);
        if (!offer || !offer.bookable) return null;
        const idx = key.lastIndexOf("-");
        return {
          id: key,
          eventSeatId: offer.eventSeatId,
          row: key.slice(0, idx),
          col: Number(key.slice(idx + 1)),
          price: offer.price,
          complimentary: complimentary.has(key),
        };
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item));

    if (mapped.length === 0) {
      setSessionSeats(ev.id, sessionId, []);
      closeSheet();
      return true;
    }

    setBusy(true);
    setError(null);
    try {
      const existing = lineForEvent(ev.id);
      if (existing?.holdToken && existing.sessionId) {
        await release(existing.holdToken, existing.sessionId);
      }
      const hold = await publicApi<{ holdToken: string; expiresAt: string }>(
        `/sessions/${sessionId}/holds`,
        {
          method: "POST",
          body: { eventSeatIds: mapped.map((s) => s.eventSeatId) },
        },
      );
      setSessionSeats(
        ev.id,
        sessionId,
        mapped,
        {
          holdToken: hold.holdToken,
          expiresAt: hold.expiresAt,
        },
        false,
      );
      toast(`Reserved ${mapped.length} seat${mapped.length === 1 ? "" : "s"} in cart`);
      closeSheet();
      if (andCheckout) onOpenCart?.();
      return true;
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "One or more seats were just taken. Please pick different seats.",
      );
      // Refresh live seat availability so held/taken seats update immediately
      publicApi<Availability>(`/sessions/${sessionId}/availability`)
        .then((layout) => {
          const map = new Map<string, SeatOffer>();
          for (const section of layout.sections ?? []) {
            for (const seat of section.seats) {
              const key = `${seat.rowLabel}-${seat.seatNumber}`;
              map.set(key, {
                eventSeatId: seat.eventSeatId,
                bookable: seat.bookable,
                status: seat.status,
                seatType: seat.seatType,
                price: Number(seat.price),
                label: seat.seatLabel,
              });
            }
          }
          setSeats(map);
        })
        .catch(() => null);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function reselectExpired(id: string) {
    if (!onEditShow || busy) return;
    if (picked.length > 0) {
      if (!(await saveToCart(false))) return;
    } else {
      closeSheet();
    }
    onEditShow(id);
  }

  function close() {
    const token = holdToken;
    const id = sessionId;
    setHoldToken(null);
    holdRef.current = null;
    if (token && id) void release(token, id);
    closeSheet();
  }

  async function holdAndContinue() {
    if (!sessionId || picked.length === 0) return;
    if (isThreeForcesShow && selectedAgamCount > 0) {
      setError(
        `Agam Band seats require ${selectedAgamCount} matching Fusion Express seat${selectedAgamCount === 1 ? "" : "s"} in the same booking. Add both shows to cart before checkout.`,
      );
      return;
    }
    if (
      eventId === FUSION_EXPRESS_EVENT_ID &&
      aeRequiredFusion > 0 &&
      selected.size < aeRequiredFusion
    ) {
      setError(
        `Select at least ${aeRequiredFusion} Fusion Express seat${aeRequiredFusion === 1 ? "" : "s"} - (selected ${selected.size})`,
      );
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const existing = ev ? lineForEvent(ev.id) : undefined;
      if (existing?.holdToken && existing.sessionId) {
        await release(existing.holdToken, existing.sessionId);
      }
      const hold = await publicApi<{ holdToken: string }>(`/sessions/${sessionId}/holds`, {
        method: "POST",
        body: { eventSeatIds: picked.map((seat) => seat.eventSeatId) },
      });
      setHoldToken(hold.holdToken);
      if (ev) {
        const items = [...selected].map((key) =>
          ga4ItemFromEventId(ev.id, {
            price: complimentary.has(key) ? 0 : (seats.get(key)?.price ?? 0),
            quantity: 1,
          }),
        );
        ga4BeginCheckout(items, total, {
          eventSlug,
          eventSlugs: eventSlugsFromCartLines(lines),
        });
      }
      setStep("details");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not hold those seats");
    } finally {
      setBusy(false);
    }
  }

  async function loadPasses(bookingId: string, customerEmail: string) {
    const next = await publicApi<PassBooking>(
      `/bookings/${bookingId}/status?email=${encodeURIComponent(customerEmail)}`,
    );
    if (next.bookingStatus !== "CONFIRMED") return;
    setPass(next);
    setStep("done");
  }

  async function confirm(event: FormEvent) {
    event.preventDefault();
    if (!sessionId || !holdToken) return;
    setBusy(true);
    setError(null);
    const analyticsItems =
      ev?.id
        ? picked.map((seat) => ga4ItemFromEventId(ev.id, { price: seat.price, quantity: 1 }))
        : [];
    try {
      const created = await publicApi<BookingResult>("/bookings", {
        method: "POST",
        body: {
          eventSessionId: sessionId,
          holdToken,
          customerName: name.trim(),
          customerEmail: email.trim(),
          customerPhone: phone.trim(),
          ...(isFusionShow && freeCount > 0
            ? {
                complimentaryEventSeatIds: [...complimentary]
                  .map((key) => seats.get(key)?.eventSeatId)
                  .filter((id): id is string => Boolean(id)),
              }
            : {}),
        },
      });
      holdRef.current = null;
      setHoldToken(null);
      setResult(created);
      sessionStorage.setItem(
        "rasa.pass",
        JSON.stringify({ bookingId: created.booking.id, email: created.booking.customerEmail }),
      );
      setStep("done");
      if (created.checkout) {
        try {
          await openRazorpayForBookings([created], {
            items: analyticsItems,
            eventSlug,
            eventSlugs: eventSlugsFromCartLines(lines),
          });
          await loadPasses(created.booking.id, created.booking.customerEmail);
        } catch (caught) {
          setError(caught instanceof Error ? caught.message : "Payment could not be confirmed");
        }
      } else {
        ga4Purchase({
          transactionId: created.booking.bookingReference,
          value: Number(created.booking.totalAmount ?? 0),
          items: analyticsItems,
          eventSlug,
          eventSlugs: eventSlugsFromCartLines(lines),
        });
        await loadPasses(created.booking.id, created.booking.customerEmail);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not complete the booking");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AnimatePresence>
      {open && ev && sessionId ? (
        <motion.div
          key={eventId}
          className="fixed inset-0 z-[60] flex bg-white"
          role="dialog"
          aria-labelledby="seat-sheet-title"
          initial="hidden"
          animate="visible"
          exit="exit"
          variants={sheetBackdrop}
        >
          <motion.div
            className="flex h-[100dvh] max-h-[100dvh] w-full min-w-0 flex-col overflow-hidden bg-white"
            initial="hidden"
            animate="visible"
            exit="exit"
            variants={reduced ? undefined : sheetPanel}
            transition={{ duration: duration.base, ease: easeOut }}
          >
            <div className="shrink-0 border-b border-line bg-white px-3 py-2.5 sm:px-6 sm:py-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 pr-2">
                  <p className={`${lab} text-[0.65rem] text-burg sm:text-[0.8rem]`}>
                    {dayOf(ev.d).long} · {fmtMinutes(ev.s)}
                  </p>
                  <h2 id="seat-sheet-title" className="font-display text-[0.95rem] leading-snug text-plum sm:text-xl">
                    {ev.t}
                  </h2>
                  {step === "seats" ? <CartHoldTimer className="mt-1.5 inline-block" /> : null}
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <ol className="hidden items-center gap-1.5 text-xs font-semibold sm:flex" aria-label="Booking steps">
                    {(
                      [
                        ["seats", "1. Seats"],
                        ["details", "2. Details"],
                        ["done", "3. Tickets"],
                      ] as const
                    ).map(([key, label], idx) => {
                      const active = step === key;
                      const done =
                        (key === "seats" && (step === "details" || step === "done")) ||
                        (key === "details" && step === "done");
                      return (
                        <li key={key} className="flex items-center gap-1.5">
                          {idx > 0 ? <span className="text-line">›</span> : null}
                          <span
                            className={`rounded-full px-2.5 py-1 ${
                              active
                                ? "bg-plum text-white"
                                : done
                                  ? "bg-tint2 text-plum"
                                  : "bg-tint/60 text-muted"
                            }`}
                          >
                            {label}
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                  <button
                    type="button"
                    className="min-h-11 rounded-full px-3 font-bold text-plum hover:bg-tint"
                    onClick={close}
                    aria-label="Close seat picker"
                  >
                    ✕
                  </button>
                </div>
              </div>
              {step === "seats" ? (
                <CartExpiredNotice
                  className="mt-2"
                  currentEventId={eventId}
                  onReselect={onEditShow ? (id) => void reselectExpired(id) : undefined}
                />
              ) : null}
              {isFusionShow ? (
                <div className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">
                  <p>Buy 1 seat, get 1 free. ₹750 seats are not included.</p>
                  {paidCount === 0 ? (
                    <p className="mt-1 font-medium">Pick a paid seat, then pick your free seat.</p>
                  ) : bogoPaidCount === 0 ? (
                    <p className="mt-1 font-medium">
                      ₹750 seats are paid only. Pick a higher-priced seat to get 1 free.
                    </p>
                  ) : freeCount < bogoPaidCount ? (
                    <p className="mt-1 font-medium">Now pick your free seat.</p>
                  ) : (
                    <p className="mt-1 font-medium">Free seat added.</p>
                  )}
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      className={`rounded-full px-2.5 py-1 ${fusionPick === "paid" ? "bg-plum text-white" : "bg-white text-plum"}`}
                      onClick={() => {
                        setFusionPick("paid");
                        setError(null);
                      }}
                    >
                      Paid seats ({paidCount})
                    </button>
                    <button
                      type="button"
                      className={`rounded-full px-2.5 py-1 ${
                        fusionPick === "free"
                          ? "bg-plum text-white"
                          : freeCount < bogoPaidCount
                            ? "bg-white text-plum ring-2 ring-emerald-500"
                            : "bg-white text-plum"
                      }`}
                      onClick={() => {
                        setFusionPick("free");
                        setError(
                          bogoPaidCount === 0
                            ? "Pick a paid seat first. ₹750 seats do not get a free seat."
                            : null,
                        );
                      }}
                    >
                      Free seats ({freeCount}/{bogoPaidCount})
                    </button>
                  </div>
                </div>
              ) : null}
              {isFusionIncludedShow ? (
                <p className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900">
                  Complimentary with your Fusion Express pass — pick up to {fusionSeatCount} seat
                  {fusionSeatCount === 1 ? "" : "s"} anywhere in the auditorium at ₹0!
                </p>
              ) : null}
              {isThreeForcesShow ? (
                <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-950">
                  <strong>Disclaimer:</strong> {AE_FUSION_SEAT_DISCLAIMER}
                </p>
              ) : null}
              {needsFusionForAe ? (
                <p className="mt-2 rounded-lg border border-burg/25 bg-burg/5 px-3 py-1.5 text-xs font-semibold text-burg">
                  {isThreeForcesShow
                    ? `You selected ${selectedAgamCount} seat${selectedAgamCount === 1 ? "" : "s"}. Add at least ${selectedAgamCount} Fusion Express seat${selectedAgamCount === 1 ? "" : "s"} before checkout${fusionInCart > 0 ? ` (you have ${fusionInCart}).` : "."}`
                    : `Select at least ${aeRequiredFusion} Fusion Express seat${aeRequiredFusion === 1 ? "" : "s"} - (selected ${selected.size})`}
                </p>
              ) : null}
              {error ? (
                <p className="mt-2 rounded-lg border border-burg/25 bg-burg/5 px-3 py-2 text-sm font-medium text-burg">
                  {error}
                </p>
              ) : null}
            </div>

            <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden px-2 py-2 sm:px-6 sm:py-4">
              {step === "seats" ? (
                busy && seats.size === 0 ? (
                  <div className="grid flex-1 place-items-center">
                    <p className="text-sm font-medium text-muted">Loading auditorium seats…</p>
                  </div>
                ) : (
                  <AuditoriumSeatMap variant="sheet" selected={selected} onToggle={toggleSeat} live={live} />
                )
              ) : null}
              {step === "details" ? (
                <div className="mx-auto w-full max-w-3xl overflow-y-auto py-2 sm:py-4">
                  <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] md:items-start">
                    <div className="rounded-rasa border border-line bg-tint/50 p-4 sm:p-5">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`${lab} text-xs text-burg`}>Selected seats</span>
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[0.7rem] font-semibold text-amber-900">
                          Held for 12 mins
                        </span>
                      </div>
                      <p className="mt-1 font-display text-lg font-semibold text-plum">{ev.t}</p>
                      <p className="text-xs text-muted">
                        {dayOf(ev.d).long} · {fmtMinutes(ev.s)}
                      </p>

                      <ul className="mt-4 max-h-56 divide-y divide-line overflow-y-auto rounded-lg border border-line bg-white px-3 text-sm">
                        {[...selected].map((key, idx) => {
                          const seat = seats.get(key);
                          if (!seat) return null;
                          const free = complimentary.has(key) || (isFusionIncludedShow && idx < fusionSeatCount);
                          return (
                            <li key={seat.eventSeatId} className="flex items-center justify-between gap-2 py-2">
                              <span className="font-semibold text-plum">
                                Seat {seat.label}
                                {free ? " · Complimentary" : ""}
                              </span>
                              <span className="font-medium tabular-nums text-ink">{money(free ? 0 : seat.price)}</span>
                            </li>
                          );
                        })}
                      </ul>

                      <div className="mt-4 flex items-baseline justify-between border-t border-line pt-3">
                        <span className="text-sm font-semibold text-muted">
                          Total ({picked.length} ticket{picked.length === 1 ? "" : "s"})
                        </span>
                        <span className="font-display text-2xl font-bold tabular-nums text-burg">
                          {money(total)}
                        </span>
                      </div>
                    </div>

                    <form
                      id="seat-sheet-details"
                      onSubmit={confirm}
                      className="rounded-rasa border border-line bg-white p-4 shadow-xs sm:p-5"
                    >
                      <h3 className="font-display text-lg font-semibold text-plum">Attendee &amp; ticket delivery</h3>
                      <p className="mt-1 text-xs text-muted">
                        Enter the primary contact details. All {picked.length} QR ticket
                        {picked.length === 1 ? "" : "s"} will be generated and emailed here.
                      </p>
                      <div className="mt-4 grid gap-3.5">
                        <label className="block text-sm font-semibold text-plum">
                          Full name
                          <input
                            required
                            placeholder="e.g. Ananya Sharma"
                            value={name}
                            onChange={(item) => setName(item.target.value)}
                            className={inputClass}
                          />
                        </label>
                        <label className="block text-sm font-semibold text-plum">
                          Email address
                          <input
                            required
                            type="email"
                            placeholder="you@example.com"
                            value={email}
                            onChange={(item) => setEmail(item.target.value)}
                            className={inputClass}
                          />
                        </label>
                        <label className="block text-sm font-semibold text-plum">
                          Phone number
                          <input
                            required
                            type="tel"
                            placeholder="10-digit mobile number"
                            value={phone}
                            onChange={(item) => setPhone(item.target.value)}
                            className={inputClass}
                          />
                          <span className="mt-1.5 block text-xs font-normal text-muted">
                            Use your WhatsApp number so we can share your tickets on WhatsApp.
                          </span>
                        </label>
                      </div>
                    </form>
                  </div>
                </div>
              ) : null}
              {step === "done" && pass ? (
                <div className="overflow-y-auto py-2 sm:py-4">
                  <TicketPasses pass={pass} onBookAnother={close} />
                </div>
              ) : null}
              {step === "done" && !pass && result ? (
                <div className="mx-auto my-auto w-full max-w-md rounded-rasa border border-line bg-tint/40 p-6 text-center">
                  <p className={`${lab} text-xs text-burg`}>{result.booking.bookingReference}</p>
                  <h3 className="mt-1 font-display text-xl font-semibold text-plum">
                    {result.checkout ? "Complete payment to generate tickets" : "Generating your QR tickets…"}
                  </h3>
                  <p className="mt-2 text-sm font-medium text-muted">
                    {money(Number(result.booking.totalAmount))} · {result.booking.bookingStatus}
                  </p>
                  {result.checkout ? (
                    <button
                      type="button"
                      className={`${btn} mt-5`}
                      onClick={() => {
                        void (async () => {
                          try {
                            const items =
                              ev?.id
                                ? picked.map((seat) =>
                                    ga4ItemFromEventId(ev.id, { price: seat.price, quantity: 1 }),
                                  )
                                : [];
                            await openRazorpayForBookings([result], {
                              items,
                              eventSlug,
                              eventSlugs: eventSlugsFromCartLines(lines),
                            });
                            await loadPasses(result.booking.id, result.booking.customerEmail);
                          } catch (caught) {
                            setError(
                              caught instanceof Error ? caught.message : "Payment could not be confirmed",
                            );
                          }
                        })();
                      }}
                    >
                      Open payment
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div className="shrink-0 border-t border-line bg-white/95 px-3 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-4px_24px_rgba(36,20,38,.08)] backdrop-blur-sm sm:bg-tint/80 sm:px-5 sm:py-4 sm:pb-4 sm:shadow-none">
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                <p className="font-display text-sm text-plum sm:text-lg">
                  {step === "seats" ? (
                    picked.length ? (
                      <>
                        {picked.length} seat{picked.length === 1 ? "" : "s"}
                        {isFusionShow && freeCount > 0 ? ` · ${freeCount} free` : ""}
                        {isFusionIncludedShow && saturdayFreeCount > 0 ? ` · ${saturdayFreeCount} free` : ""}
                        {" · "}
                        <span className="text-burg">{money(total)}</span>
                      </>
                    ) : (
                      "Tap seats — drag the map to scroll"
                    )
                  ) : (
                    <span>
                      {picked.length} seat{picked.length === 1 ? "" : "s"}
                      {isFusionIncludedShow && saturdayFreeCount > 0 ? ` · ${saturdayFreeCount} free` : ""}
                      {" · "}
                      {money(total)}
                    </span>
                  )}
                </p>
                <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                  {step === "details" ? (
                    <button
                      type="button"
                      className={`${btnLine} w-full min-h-11 text-sm sm:w-auto`}
                      onClick={() => {
                        const token = holdToken;
                        setHoldToken(null);
                        holdRef.current = null;
                        if (token) void release(token, sessionId);
                        setStep("seats");
                      }}
                    >
                      Back to seats
                    </button>
                  ) : (
                    <button type="button" className={`${btnLine} w-full min-h-11 text-sm sm:w-auto`} onClick={close}>
                      Cancel
                    </button>
                  )}
                  {step === "seats" ? (
                    onOpenCart ? (
                      <>
                        <button
                          type="button"
                          className={`${btnLine} w-full min-h-11 text-sm sm:w-auto`}
                          disabled={busy || picked.length === 0}
                          onClick={() => saveToCart(false)}
                        >
                          Add to cart
                        </button>
                        {isThreeForcesShow && needsFusionForAe && onEditShow ? (
                          <button
                            type="button"
                            className={`${btn} w-full min-h-11 text-sm sm:w-auto`}
                            disabled={busy || picked.length === 0}
                            onClick={() => {
                              void (async () => {
                                const saved = await saveToCart(false);
                                if (!saved) return;
                                onEditShow(FUSION_EXPRESS_EVENT_ID);
                              })();
                            }}
                          >
                            Save & pick Fusion Express
                          </button>
                        ) : (
                          <button
                            type="button"
                            className={`${btn} w-full min-h-11 text-sm sm:w-auto`}
                            disabled={
                              busy ||
                              (picked.length === 0 && seatCount === 0) ||
                              (eventId === FUSION_EXPRESS_EVENT_ID &&
                                aeRequiredFusion > 0 &&
                                selected.size < aeRequiredFusion)
                            }
                            onClick={() => {
                              if (picked.length > 0) saveToCart(true);
                              else {
                                closeSheet();
                                onOpenCart();
                              }
                            }}
                          >
                            {picked.length > 0
                              ? eventId === FUSION_EXPRESS_EVENT_ID &&
                                aeRequiredFusion > 0 &&
                                selected.size < aeRequiredFusion
                                ? `Select ${aeRequiredFusion - selected.size} more Fusion seat${aeRequiredFusion - selected.size === 1 ? "" : "s"}`
                                : "Add & checkout"
                              : `View cart (${seatCount})`}
                          </button>
                        )}
                      </>
                    ) : (
                      <button type="button" className={`${btn} w-full min-h-11 text-sm sm:w-auto`} disabled={busy || picked.length === 0} onClick={holdAndContinue}>
                        {busy ? "Holding…" : "Continue"}
                      </button>
                    )
                  ) : null}
                  {step === "details" ? (
                    <button type="submit" form="seat-sheet-details" className={`${btn} w-full min-h-11 text-sm sm:w-auto`} disabled={busy}>
                      {busy ? "Booking…" : total === 0 ? "Confirm free booking" : "Pay and confirm"}
                    </button>
                  ) : null}
                  {step === "done" ? (
                    <button type="button" className={`${btn} w-full min-h-11 text-sm sm:w-auto`} onClick={close}>
                      Close
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

const inputClass = "mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-base font-normal text-ink";
