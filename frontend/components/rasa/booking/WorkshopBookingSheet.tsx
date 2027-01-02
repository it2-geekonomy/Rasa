"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { byEventId, dayOf } from "@/lib/rasa/catalog";
import { fmtMinutes } from "@/lib/rasa/time";
import { btn, btnLine, lab } from "@/lib/rasa/ui";
import { sheetBackdrop, sheetPanel, duration, easeOut } from "@/lib/rasa/motion";
import { publicApi } from "@/lib/public-api";
import { useBookingCart } from "@/contexts/booking-cart-context";
import { useToast } from "@/contexts/toast-context";
import { ga4ItemFromEventId, ga4ViewItem } from "@/lib/rasa/ga4-ecommerce";
import { restoreBookingFunnelUrl, syncBookingFunnelUrl } from "@/lib/rasa/booking-url-sync";
import { funnelPathForCartLines } from "@/lib/rasa/event-routes";

type CapacityAvailability = {
  bookingMode: string;
  capacity: number | null;
  confirmed: number;
  reserved: number;
  remaining: number | null;
};

type ComboOption = {
  sessionId: string;
  price: number;
  label: string;
};

type Props = {
  eventId: string | null;
  sessionId: string | null;
  unitPrice: number;
  combo?: ComboOption | null;
  onClose: () => void;
  onOpenCart?: () => void;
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

export function WorkshopBookingSheet({
  eventId,
  sessionId,
  unitPrice,
  combo,
  onClose,
  onOpenCart,
  eventSlug,
}: Props) {
  const reduced = useReducedMotion();
  const { lines, seatCount, setCapacitySession, lineForEvent } = useBookingCart();
  const { toast } = useToast();
  const ev = eventId ? byEventId(eventId) : undefined;
  const open = Boolean(eventId && sessionId && ev);
  const gaViewedEvent = useRef<string | null>(null);

  useEffect(() => {
    if (!open || !eventId) return;
    if (gaViewedEvent.current === eventId) return;
    gaViewedEvent.current = eventId;
    ga4ViewItem(ga4ItemFromEventId(eventId, { price: unitPrice, quantity: 1 }), unitPrice, {
      eventSlug,
    });
  }, [open, eventId, unitPrice, eventSlug]);

  const existingSingleLine = eventId ? lineForEvent(eventId) : undefined;
  const existingComboLine = combo?.sessionId ? lineForEvent(`combo-${combo.sessionId}`) : undefined;

  const [singleQty, setSingleQty] = useState(1);
  const [comboQty, setComboQty] = useState(0);

  const [availability, setAvailability] = useState<CapacityAvailability | null>(null);
  const [comboAvailability, setComboAvailability] = useState<CapacityAvailability | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (existingSingleLine?.quantity) {
      setSingleQty(existingSingleLine.quantity);
    } else {
      setSingleQty(1);
    }
    if (existingComboLine?.quantity) {
      setComboQty(existingComboLine.quantity);
    } else {
      setComboQty(0);
    }
  }, [existingSingleLine, existingComboLine]);

  useEffect(() => {
    if (!sessionId) return;
    let cancel = false;
    setError(null);
    setBusy(true);

    const promises: Promise<unknown>[] = [
      publicApi<CapacityAvailability>(`/sessions/${sessionId}/availability`).then((data) => {
        if (!cancel) setAvailability(data);
      }),
    ];

    if (combo?.sessionId) {
      promises.push(
        publicApi<CapacityAvailability>(`/sessions/${combo.sessionId}/availability`).then((data) => {
          if (!cancel) setComboAvailability(data);
        }),
      );
    }

    Promise.all(promises)
      .catch((caught) => {
        if (!cancel)
          setError(caught instanceof Error ? caught.message : "Could not load availability");
      })
      .finally(() => {
        if (!cancel) setBusy(false);
      });

    return () => {
      cancel = true;
    };
  }, [sessionId, combo?.sessionId]);

  const close = useCallback(() => {
    const cartCheckoutPath = funnelPathForCartLines(lines, "add_to_cart");
    if (cartCheckoutPath && lines.length > 0) {
      syncBookingFunnelUrl(cartCheckoutPath);
    } else {
      restoreBookingFunnelUrl();
    }
    onClose();
  }, [onClose, lines]);

  useEffect(() => {
    if (!open) return;
    const prevBody = document.body.style.overflow;
    const prevHtml = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevBody;
      document.documentElement.style.overflow = prevHtml;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  const remaining = availability?.remaining ?? null;
  const soldOut = remaining !== null && remaining <= 0;
  const maxSingleQty = remaining !== null ? Math.min(50, Math.max(remaining, 1)) : 50;

  const comboRemaining = comboAvailability?.remaining ?? null;
  const maxComboQty = comboRemaining !== null ? Math.min(50, Math.max(comboRemaining, 1)) : 50;

  const total = singleQty * unitPrice + (combo ? comboQty * combo.price : 0);
  const totalCount = singleQty + comboQty;

  function handleAddToCart() {
    if (!sessionId || !eventId) return;

    if (singleQty > 0) {
      setCapacitySession(eventId, sessionId, singleQty, unitPrice, ev?.t);
    }

    if (combo && comboQty > 0) {
      setCapacitySession(
        `combo-${combo.sessionId}`,
        combo.sessionId,
        comboQty,
        combo.price,
        combo.label,
      );
    }

    toast(
      totalCount > 1
        ? `Added ${totalCount} tickets to cart`
        : `Added 1 ticket for "${ev?.t}" to cart`,
    );
    close();
  }

  return (
    <AnimatePresence>
      {open && ev && sessionId ? (
        <motion.div
          key={sessionId}
          role="dialog"
          aria-modal="true"
          aria-labelledby="workshop-sheet-title"
          className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center sm:p-5"
          initial={reduced ? false : "hidden"}
          animate="visible"
          exit="exit"
          variants={reduced ? undefined : sheetBackdrop}
          transition={{ duration: duration.fast, ease: easeOut }}
          onClick={close}
        >
          <motion.div
            className="flex w-full flex-col overflow-hidden bg-white shadow-2xl sm:max-w-lg sm:rounded-rasa sm:border sm:border-line"
            onClick={(event) => event.stopPropagation()}
            initial={reduced ? false : "hidden"}
            animate="visible"
            exit="exit"
            variants={reduced ? undefined : sheetPanel}
            transition={{ duration: duration.base, ease: easeOut }}
          >
            {/* Header with Cart Button */}
            <div className="shrink-0 border-b border-line px-5 py-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 pr-2">
                  <p className={`${lab} text-[0.75rem] text-burg`}>
                    {dayOf(ev.d).long} · {fmtMinutes(ev.s)} to {fmtMinutes(ev.e)}
                  </p>
                  <h2
                    id="workshop-sheet-title"
                    className="font-display text-lg font-semibold leading-snug text-plum sm:text-xl"
                  >
                    {ev.t}
                  </h2>
                  <p className="mt-0.5 text-sm text-muted">
                    {ev.v} · {money(unitPrice)} per person
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {onOpenCart && lines.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        close();
                        onOpenCart();
                      }}
                      className="relative flex size-10 items-center justify-center rounded-full border border-line bg-tint/60 text-plum hover:bg-tint"
                      title="View Cart"
                      aria-label="View Cart"
                    >
                      <CartIcon className="size-5" />
                      <span className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-burg text-[11px] font-bold text-white shadow-sm">
                        {seatCount}
                      </span>
                    </button>
                  ) : null}

                  <button
                    type="button"
                    className="flex size-10 items-center justify-center rounded-full border border-line text-lg font-bold text-plum hover:bg-tint"
                    onClick={close}
                    aria-label="Close"
                  >
                    ✕
                  </button>
                </div>
              </div>
              {error ? <p className="mt-2 text-sm text-burg">{error}</p> : null}
            </div>

            {/* Content: Participant selector(s) */}
            <div className="space-y-5 p-5">
              {busy && !availability ? (
                <p className="py-6 text-center text-sm text-muted">Checking available slots…</p>
              ) : soldOut ? (
                <div className="rounded-xl border border-burg/20 bg-burg/5 p-4 text-center">
                  <p className="font-semibold text-burg">This session is sold out</p>
                  <p className="mt-1 text-xs text-muted">
                    All participant slots have been booked.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {availability?.capacity ? (
                    <p className="rounded-xl bg-tint px-3.5 py-2 text-sm font-medium text-plum">
                      {remaining} of {availability.capacity} slots available
                    </p>
                  ) : null}

                  {/* Single session quantity counter */}
                  <div className="rounded-xl border border-line bg-tint/30 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-plum">
                        {combo ? "Standard Workshop Ticket" : "Tickets"}
                      </span>
                      <span className="font-display text-sm font-bold text-burg tabular-nums">
                        {money(unitPrice)} each
                      </span>
                    </div>

                    <div className="mt-3 flex items-center gap-3">
                      <button
                        type="button"
                        className="flex size-10 items-center justify-center rounded-full border-2 border-line bg-white text-lg font-bold text-plum transition hover:border-plum disabled:opacity-40"
                        disabled={combo ? singleQty <= 0 : singleQty <= 1}
                        onClick={() => setSingleQty((q) => Math.max(combo ? 0 : 1, q - 1))}
                        aria-label="Decrease tickets"
                      >
                        −
                      </button>
                      <span className="min-w-8 text-center font-display text-xl font-bold text-plum tabular-nums">
                        {singleQty}
                      </span>
                      <button
                        type="button"
                        className="flex size-10 items-center justify-center rounded-full border-2 border-line bg-white text-lg font-bold text-plum transition hover:border-plum disabled:opacity-40"
                        disabled={singleQty >= maxSingleQty}
                        onClick={() => setSingleQty((q) => Math.min(maxSingleQty, q + 1))}
                        aria-label="Increase tickets"
                      >
                        +
                      </button>
                      <span className="ml-auto font-display text-lg font-bold text-plum tabular-nums">
                        {money(singleQty * unitPrice)}
                      </span>
                    </div>
                  </div>

                  {/* Combo session quantity counter (if available) */}
                  {combo ? (
                    <div className="rounded-xl border-2 border-plum/20 bg-gradient-to-br from-tint/60 to-white p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-plum">
                          {combo.label}
                        </span>
                        <span className="font-display text-sm font-bold text-burg tabular-nums">
                          {money(combo.price)} each
                        </span>
                      </div>

                      <div className="mt-3 flex items-center gap-3">
                        <button
                          type="button"
                          className="flex size-10 items-center justify-center rounded-full border-2 border-line bg-white text-lg font-bold text-plum transition hover:border-plum disabled:opacity-40"
                          disabled={comboQty <= 0}
                          onClick={() => setComboQty((q) => Math.max(0, q - 1))}
                          aria-label="Decrease combo tickets"
                        >
                          −
                        </button>
                        <span className="min-w-8 text-center font-display text-xl font-bold text-plum tabular-nums">
                          {comboQty}
                        </span>
                        <button
                          type="button"
                          className="flex size-10 items-center justify-center rounded-full border-2 border-line bg-white text-lg font-bold text-plum transition hover:border-plum disabled:opacity-40"
                          disabled={comboQty >= maxComboQty}
                          onClick={() => setComboQty((q) => Math.min(maxComboQty, q + 1))}
                          aria-label="Increase combo tickets"
                        >
                          +
                        </button>
                        <span className="ml-auto font-display text-lg font-bold text-plum tabular-nums">
                          {money(comboQty * combo.price)}
                        </span>
                      </div>
                    </div>
                  ) : null}
                </div>
              )}
            </div>

            {/* Footer with Grand Total & Add to Cart */}
            {!soldOut ? (
              <div className="shrink-0 border-t border-line bg-tint/70 px-5 py-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <span className="block text-xs font-semibold text-muted uppercase tracking-wider">Total</span>
                    <span className="font-display text-xl font-bold text-burg tabular-nums">
                      {money(total)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button type="button" className={`${btnLine} min-h-11 text-sm`} onClick={close}>
                      Cancel
                    </button>
                    <button
                      type="button"
                      className={`${btn} min-h-11 px-6 text-sm`}
                      disabled={busy || !availability || !sessionId || totalCount <= 0}
                      onClick={handleAddToCart}
                    >
                      Add {totalCount > 1 ? `${totalCount} tickets` : "ticket"} to Cart
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

function CartIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth={2}
      stroke="currentColor"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 00-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 00-16.536-1.84M7.5 14.25L5.106 5.272M6 20.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm12.75 0a.75.75 0 11-1.5 0 .75.75 0 011.5 0z"
      />
    </svg>
  );
}
