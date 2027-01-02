"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { byEventId, dayOf } from "@/lib/rasa/catalog";
import { fmtMinutes } from "@/lib/rasa/time";
import { btn, btnLine, lab } from "@/lib/rasa/ui";
import { sheetBackdrop, sheetPanel, duration, easeOut } from "@/lib/rasa/motion";
import {
  AE_FUSION_DISCLAIMER,
  aeSeatCountOnThreeForces,
  FUSION_EXPRESS_EVENT_ID,
  fusionIncludedShowsNeedingSeats,
  getLinePricing,
  missingFusionSeatsForAe,
  requiresFusionExpressForAe,
  seatLabel,
  unusedFusionBogoSeats,
  useBookingCart,
} from "@/contexts/booking-cart-context";
import { formatInr } from "@/lib/rasa/booking-pricing";
import {
  cancelPendingBookings,
  holdAndCreateCartBookings,
  loadCartPasses,
  payBookingsSequentially,
  type SingleBookingResult,
} from "@/lib/rasa/cart-checkout";
import { PaymentReceivedError } from "@/lib/rasa/razorpay-with-ga4";
import { ga4BeginCheckout, ga4ItemsFromCartLines } from "@/lib/rasa/ga4-ecommerce";
import { restoreBookingFunnelUrl, syncBookingFunnelUrl } from "@/lib/rasa/booking-url-sync";
import { eventSlugsFromCartLines, funnelPathForCartLines } from "@/lib/rasa/event-routes";
import { FusionBogoNotice } from "./FusionBogoNotice";
import { CartExpiredNotice } from "./CartExpiredNotice";
import { CartUnavailableNotice } from "./CartUnavailableNotice";
import { CartHoldTimer } from "./CartHoldTimer";
import { TicketPasses, type PassBooking } from "./TicketPasses";

type Props = {
  open: boolean;
  onClose: () => void;
  onEditShow?: (eventId: string) => void;
};

export function CartCheckoutModal({ open, onClose, onEditShow }: Props) {
  const router = useRouter();
  const reduced = useReducedMotion();
  const {
    lines,
    cartTotal,
    seatCount,
    fusionSeatCount,
    removeLine,
    clearCart,
    pauseExpiry,
    expiredLines,
    pruneUnavailableLines,
  } = useBookingCart();
  const needsFusionForAe = requiresFusionExpressForAe(lines);
  const aeSeatCount = aeSeatCountOnThreeForces(lines);
  const missingFusionSeatCount = missingFusionSeatsForAe(lines);
  const missingFusionShows = fusionIncludedShowsNeedingSeats(lines, fusionSeatCount);
  const unusedFreeFusionSeats = unusedFusionBogoSeats(lines);

  function pickShow(eventId: string) {
    if (paymentInFlight.current) return;
    handleClose();
    if (onEditShow) {
      onEditShow(eventId);
      return;
    }
    // Mobile floating cart has no parent seat-sheet handler: let the active page
    // (BookingLive / EventsProgram) open the sheet directly if mounted, else route to /booking.
    if (typeof window !== "undefined") {
      const ev = new CustomEvent("rasa:open-show", {
        detail: { eventId },
        cancelable: true,
      });
      window.dispatchEvent(ev);
      if (ev.defaultPrevented) return;
    }
    router.push(`/booking?event=${encodeURIComponent(eventId)}`);
  }
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SingleBookingResult[] | null>(null);
  const [passes, setPasses] = useState<PassBooking[] | null>(null);
  const [paymentReceived, setPaymentReceived] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const checkoutTracked = useRef(false);
  const paymentInFlight = useRef(false);
  const keepBookings = useRef(false);

  useEffect(() => {
    if (!open) return;
    void pruneUnavailableLines();
  }, [open, pruneUnavailableLines]);

  useEffect(() => {
    if (!open) {
      checkoutTracked.current = false;
      return;
    }
    if (!lines.length) return;

    const funnelPath = funnelPathForCartLines(lines, "begin_checkout");
    if (funnelPath) syncBookingFunnelUrl(funnelPath);

    if (checkoutTracked.current) return;
    checkoutTracked.current = true;
    const eventSlugs = eventSlugsFromCartLines(lines);
    ga4BeginCheckout(ga4ItemsFromCartLines(lines), cartTotal, { eventSlugs });
  }, [open, lines, cartTotal]);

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

  function handleClose() {
    if (paymentInFlight.current) return;
    if (!passes?.length && result?.length && !keepBookings.current) {
      void cancelPendingBookings(result);
    }
    keepBookings.current = false;
    setPaymentReceived(false);
    setConfirmRemove(null);
    setError(null);
    setResult(null);
    if (passes?.length) {
      setPasses(null);
    }
    restoreBookingFunnelUrl();
    onClose();
  }

  async function finishPaidCheckout(bookings: SingleBookingResult[]) {
    keepBookings.current = true;
    const loaded = await loadCartPasses(bookings.map((c) => c.booking)).catch(() => []);
    clearCart(false);
    if (loaded.length) {
      setPasses(loaded);
      setPaymentReceived(false);
      return true;
    }
    setPaymentReceived(true);
    return false;
  }

  async function payForCheckout(bookings: SingleBookingResult[], cancelOnFailure: boolean) {
    try {
      await payBookingsSequentially(bookings, lines);
    } catch (caught) {
      if (caught instanceof PaymentReceivedError) {
        if (await finishPaidCheckout(bookings)) return;
        setError(caught.message);
        return;
      }
      if (cancelOnFailure) {
        await cancelPendingBookings(bookings);
        setResult(null);
      }
      setError(caught instanceof Error ? caught.message : "Payment could not be confirmed");
      return;
    }
    if (!(await finishPaidCheckout(bookings))) {
      setError("Payment received. Your tickets are still being confirmed and will arrive by email.");
    }
  }

  async function runPayment(task: () => Promise<void>) {
    paymentInFlight.current = true;
    const resumeExpiry = pauseExpiry();
    setBusy(true);
    setError(null);
    try {
      await task();
    } finally {
      paymentInFlight.current = false;
      resumeExpiry();
      setBusy(false);
    }
  }

  async function handleCheckout(event: FormEvent) {
    event.preventDefault();
    if (busy || paymentInFlight.current) return;
    if (expiredLines.length) {
      setError("Time ran out on a show in your cart. Select it again or choose to continue without it.");
      return;
    }
    const bookable = await pruneUnavailableLines();
    if (bookable.length !== lines.length) {
      setError("A show in your cart is no longer open for booking and was removed. Check the cart and pay again.");
      return;
    }
    if (requiresFusionExpressForAe(bookable)) {
      const needed = missingFusionSeatsForAe(bookable);
      const ae = aeSeatCountOnThreeForces(bookable);
      setError(
        `Agam Band seats require at least ${ae} Fusion Express seat${ae === 1 ? "" : "s"} (add ${needed} more).`,
      );
      return;
    }
    const items = bookable
      .map((line) => {
        const isCapacity = line.lineType === "capacity" || line.lineType === "free";
        return {
          eventSessionId: line.sessionId ?? "",
          eventSeatIds: isCapacity ? [] : line.seats.map((s) => s.eventSeatId ?? "").filter(Boolean),
          complimentaryEventSeatIds: isCapacity
            ? []
            : line.seats.filter((s) => s.complimentary).map((s) => s.eventSeatId ?? "").filter(Boolean),
          holdToken: line.holdToken,
          holdExpiresAt: line.holdExpiresAt,
          quantity: isCapacity ? line.quantity ?? 1 : undefined,
        };
      })
      .filter((i) => i.eventSessionId && ((i.eventSeatIds && i.eventSeatIds.length > 0) || (i.quantity && i.quantity > 0)));

    if (!items.length) {
      setError("Please select at least one show or workshop.");
      return;
    }

    keepBookings.current = false;
    setPaymentReceived(false);
    setConfirmRemove(null);
    await runPayment(async () => {
      let created: SingleBookingResult[];
      try {
        created = await holdAndCreateCartBookings({
          items,
          customerName: name.trim(),
          customerEmail: email.trim(),
          customerPhone: phone.trim(),
        });
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Could not complete the cart booking");
        return;
      }
      setResult(created);
      await payForCheckout(created, true);
    });
  }

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-[65] flex bg-white"
          role="dialog"
          aria-modal="true"
          aria-label="Cart checkout"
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
            <div className="shrink-0 border-b border-line bg-white px-4 py-3 sm:px-6 sm:py-4">
              <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
                <div>
                  <p className={`${lab} text-xs text-burg`}>Festival ticket cart</p>
                  <h2 className="font-display text-lg font-semibold text-plum sm:text-xl">
                    {passes?.length
                      ? "Your tickets are ready"
                      : paymentReceived
                        ? "Checkout"
                        : `Checkout (${seatCount} seat${seatCount === 1 ? "" : "s"} across ${lines.length} show${lines.length === 1 ? "" : "s"})`}
                  </h2>
                  {!passes?.length && !result ? <CartHoldTimer className="mt-1.5 inline-block" /> : null}
                </div>
                <button
                  type="button"
                  className="min-h-11 rounded-full px-3 font-bold text-plum hover:bg-tint disabled:opacity-40"
                  onClick={handleClose}
                  disabled={busy}
                  aria-label="Close cart checkout"
                >
                  ✕
                </button>
              </div>
              {!passes?.length && !result ? (
                <>
                  <CartUnavailableNotice className="mx-auto mt-2 max-w-4xl" />
                  <CartExpiredNotice
                    className="mx-auto mt-2 max-w-4xl"
                    onReselect={pickShow}
                    onDismiss={() => setError(null)}
                  />
                </>
              ) : null}
              {error ? (
                <p className="mt-2 rounded-lg border border-burg/25 bg-burg/5 px-3 py-2 text-sm font-medium text-burg">
                  {error}
                </p>
              ) : null}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-6">
              {passes?.length ? (
                <TicketPasses passes={passes} onBookAnother={handleClose} />
              ) : result && !passes ? (
                <div className="mx-auto my-auto w-full max-w-md rounded-rasa border border-line bg-tint/40 p-6 text-center">
                  <p className={`${lab} text-xs text-burg`}>
                    {result.map((r) => r.booking.bookingReference).join(" · ")}
                  </p>
                  <h3 className="mt-1 font-display text-xl font-semibold text-plum">
                    {paymentReceived
                      ? "Payment received"
                      : result.some((r) => r.checkout)
                        ? "Complete payment to generate tickets"
                        : "Generating your QR tickets…"}
                  </h3>
                  {paymentReceived ? (
                    <button
                      type="button"
                      className={`${btn} mt-5`}
                      disabled={busy}
                      onClick={() =>
                        void runPayment(async () => {
                          if (!(await finishPaidCheckout(result))) {
                            setError("Your tickets are not confirmed yet. Please check again shortly.");
                          }
                        })
                      }
                    >
                      {busy ? "Checking…" : "Check ticket status"}
                    </button>
                  ) : result.some((r) => r.checkout) ? (
                    <button
                      type="button"
                      className={`${btn} mt-5`}
                      disabled={busy}
                      onClick={() => void runPayment(() => payForCheckout(result, false))}
                    >
                      {busy ? "Processing…" : "Retry payment"}
                    </button>
                  ) : null}
                </div>
              ) : lines.length === 0 ? (
                <div className="mx-auto max-w-md py-12 text-center">
                  <p className="font-display text-xl text-plum">Your cart is empty</p>
                  <p className="mt-2 text-sm text-muted">
                    Pick seats from any auditorium show on the programme to add them here.
                  </p>
                  <button type="button" className={`${btn} mt-5`} onClick={handleClose}>
                    Browse shows
                  </button>
                </div>
              ) : (
                <div className="mx-auto grid max-w-4xl gap-6 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:items-start">
                  <div className="space-y-4">
                    {lines.map((line) => {
                      const ev = byEventId(line.eventId);
                      const title = line.title ?? ev?.t ?? "Event";
                      const d = ev ? dayOf(ev.d) : null;
                      const isCapacity = line.lineType === "capacity" || line.lineType === "free";
                      const pricing = getLinePricing(line, fusionSeatCount);
                      return (
                        <article key={line.eventId} className="rounded-rasa border border-line bg-tint/40 p-4">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              {d && ev ? (
                                <p className="font-lab text-xs font-semibold uppercase tracking-wider text-burg">
                                  {d.long} · {fmtMinutes(ev.s)}
                                </p>
                              ) : null}
                              <h3 className="font-display text-lg font-semibold text-plum">{title}</h3>
                              {pricing.freeSeats > 0 ? (
                                <p className="mt-1 text-xs font-semibold text-emerald-700">
                                  {line.eventId === FUSION_EXPRESS_EVENT_ID
                                    ? `${pricing.freeSeats} complimentary Fusion Express seat${pricing.freeSeats === 1 ? "" : "s"}`
                                    : `${pricing.freeSeats} seat${pricing.freeSeats === 1 ? "" : "s"} complimentary with Fusion Express`}
                                </p>
                              ) : null}
                            </div>
                            <span className="text-right font-display text-lg font-bold tabular-nums text-burg">
                              {pricing.discount > 0 ? (
                                <span className="mr-1.5 text-xs font-normal text-muted line-through">
                                  {formatInr(pricing.subtotal)}
                                </span>
                              ) : null}
                              {pricing.total === 0 ? "Free" : formatInr(pricing.total)}
                            </span>
                          </div>
                          {isCapacity ? (
                            <div className="mt-3 rounded-lg border border-line bg-white px-3 py-2 text-sm flex justify-between items-center">
                              <span className="font-medium text-plum">
                                {line.quantity ?? 1} {line.quantity === 1 ? "Ticket" : "Tickets"}
                              </span>
                              <span className="tabular-nums text-muted">
                                {line.unitPrice ? `${formatInr(line.unitPrice)} each` : "Free"}
                              </span>
                            </div>
                          ) : (
                            <ul className="mt-3 divide-y divide-line rounded-lg border border-line bg-white px-3 text-sm">
                              {line.seats.map((s, idx) => {
                                const isFree = Boolean(s.complimentary) || (line.eventId !== FUSION_EXPRESS_EVENT_ID && idx < pricing.freeSeats);
                                return (
                                  <li key={s.id} className="flex items-center justify-between gap-2 py-1.5">
                                    <span className="font-medium text-plum">{seatLabel(s.id)}</span>
                                    <span className="tabular-nums text-muted">
                                      {isFree ? (
                                        <>
                                          <span className="mr-1.5 text-xs line-through">{formatInr(s.price)}</span>
                                          <span className="font-semibold text-emerald-700">Complimentary</span>
                                        </>
                                      ) : (
                                        formatInr(s.price)
                                      )}
                                    </span>
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                          {confirmRemove === line.eventId ? (
                            <div
                              role="group"
                              aria-label={`Confirm removing ${title}`}
                              className="mt-3 rounded-lg border border-burg/30 bg-white p-3 text-xs"
                            >
                              <p className="font-semibold text-ink">
                                Remove {title} from your booking? You will not get tickets for this show.
                              </p>
                              <div className="mt-2 flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  autoFocus
                                  className="rounded-full bg-plum px-3 py-1.5 font-semibold text-white"
                                  onClick={() => setConfirmRemove(null)}
                                >
                                  Keep show
                                </button>
                                <button
                                  type="button"
                                  className="rounded-full border border-burg/40 px-3 py-1.5 font-semibold text-burg hover:bg-burg/5"
                                  disabled={busy}
                                  onClick={() => {
                                    setConfirmRemove(null);
                                    removeLine(line.eventId);
                                  }}
                                >
                                  Yes, remove
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="mt-3 flex flex-wrap gap-3">
                              {!isCapacity ? (
                                <button
                                  type="button"
                                  className="text-xs font-bold text-plum hover:underline"
                                  disabled={busy}
                                  onClick={() => pickShow(line.eventId)}
                                >
                                  Change seats
                                </button>
                              ) : null}
                              <button
                                type="button"
                                className="text-xs font-bold text-burg hover:underline"
                                disabled={busy}
                                onClick={() => setConfirmRemove(line.eventId)}
                              >
                                Remove item
                              </button>
                            </div>
                          )}
                        </article>
                      );
                    })}
                    {needsFusionForAe ? (
                      <div className="rounded-rasa border border-amber-200 bg-amber-50/90 p-3.5 text-xs">
                        <p className="font-semibold text-amber-950">
                          <strong>Disclaimer:</strong> {AE_FUSION_DISCLAIMER}
                        </p>
                        <p className="mt-1.5 font-semibold text-burg">
                          Need {aeSeatCount} Fusion Express seat{aeSeatCount === 1 ? "" : "s"}
                          {missingFusionSeatCount > 0
                            ? ` — add ${missingFusionSeatCount} more.`
                            : "."}
                        </p>
                        <button
                          type="button"
                          className="mt-2.5 rounded-full border border-burg/30 bg-white px-3 py-1.5 font-semibold text-burg hover:bg-burg/5 transition"
                          onClick={() => pickShow(FUSION_EXPRESS_EVENT_ID)}
                        >
                          + Pick Fusion Express seats
                        </button>
                      </div>
                    ) : null}
                    <FusionBogoNotice
                      remaining={unusedFreeFusionSeats}
                      onPickFreeSeats={() => pickShow(FUSION_EXPRESS_EVENT_ID)}
                    />
                    {missingFusionShows.length > 0 ? (
                      <div className="rounded-rasa border border-emerald-200 bg-emerald-50/90 p-3.5 text-xs">
                        <p className="font-semibold text-emerald-900">
                          Your Fusion Express pass includes {fusionSeatCount} complimentary seat{fusionSeatCount === 1 ? "" : "s"} for Saturday&apos;s earlier Auditorium shows!
                        </p>
                        <p className="mt-0.5 text-emerald-800/90">
                          Pick any available seats you like at ₹0 before paying:
                        </p>
                        <div className="mt-2.5 flex flex-wrap gap-2">
                          {missingFusionShows.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              className="rounded-full border border-emerald-600/30 bg-white px-3 py-1.5 font-semibold text-emerald-900 hover:bg-emerald-100 transition"
                              onClick={() => pickShow(item.id)}
                            >
                              {item.selected > 0
                                ? `+ Pick ${item.remaining} more seat${item.remaining === 1 ? "" : "s"}: ${item.shortTitle} (₹0)`
                                : `+ Pick seats: ${item.shortTitle} (₹0)`}
                            </button>
                          ))}
                        </div>
                        <p className="mt-2 text-[0.72rem] leading-snug text-emerald-900/80">
                          <strong>Note:</strong> Seats are not auto-reserved for shows you don&apos;t select. Please pick your seats above before paying if you plan to attend.
                        </p>
                      </div>
                    ) : null}
                  </div>

                  <form
                    id="cart-checkout-form"
                    onSubmit={handleCheckout}
                    className="rounded-rasa border border-line bg-white p-5 shadow-xs"
                  >
                    <h3 className="font-display text-lg font-semibold text-plum">Contact &amp; single payment</h3>
                    <p className="mt-1 text-xs text-muted">
                      Pay once for all {lines.length} show{lines.length === 1 ? "" : "s"}. All QR tickets will be
                      generated together and emailed here.
                    </p>
                    <div className="mt-4 grid gap-3.5">
                      <label className="block text-sm font-semibold text-plum">
                        Full name
                        <input
                          required
                          placeholder="e.g. Ananya Sharma"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-base font-normal text-ink"
                        />
                      </label>
                      <label className="block text-sm font-semibold text-plum">
                        Email address
                        <input
                          required
                          type="email"
                          placeholder="you@example.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-base font-normal text-ink"
                        />
                      </label>
                      <label className="block text-sm font-semibold text-plum">
                        Phone number
                        <input
                          required
                          type="tel"
                          placeholder="10-digit mobile number"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-base font-normal text-ink"
                        />
                        <span className="mt-1.5 block text-xs font-normal text-muted">
                          Use your WhatsApp number so we can share your tickets on WhatsApp.
                        </span>
                      </label>
                    </div>
                    <div className="mt-5 flex items-baseline justify-between border-t border-line pt-4">
                      <span className="text-sm font-semibold text-muted">Grand total</span>
                      <span className="font-display text-2xl font-bold tabular-nums text-burg">
                        {formatInr(cartTotal)}
                      </span>
                    </div>
                  </form>
                </div>
              )}
            </div>

            {!passes?.length && !result && lines.length > 0 ? (
              <div className="shrink-0 border-t border-line bg-white/95 px-4 py-3 sm:px-6 sm:py-4">
                <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3">
                  <button type="button" className={btnLine} disabled={busy} onClick={handleClose}>
                    Add more shows
                  </button>
                  {needsFusionForAe ? (
                    <button
                      type="button"
                      className={btn}
                      disabled={busy}
                      onClick={() => pickShow(FUSION_EXPRESS_EVENT_ID)}
                    >
                      {`Add ${missingFusionSeatCount} Fusion seat${missingFusionSeatCount === 1 ? "" : "s"}`}
                    </button>
                  ) : (
                    <button
                      type="submit"
                      form="cart-checkout-form"
                      className={btn}
                      disabled={busy}
                    >
                      {busy
                        ? "Starting payment…"
                        : cartTotal === 0
                          ? "Confirm free booking"
                          : `Pay ${formatInr(cartTotal)}`}
                    </button>
                  )}
                </div>
              </div>
            ) : null}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
