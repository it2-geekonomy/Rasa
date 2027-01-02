"use client";

import { forwardRef } from "react";
import { useRouter } from "next/navigation";
import { DAYS, EV } from "@/lib/rasa/catalog";
import { fmtMinutes } from "@/lib/rasa/time";
import {
  AE_FUSION_DISCLAIMER,
  aeSeatCountOnThreeForces,
  FUSION_EXPRESS_EVENT_ID,
  fusionIncludedShowsNeedingSeats,
  getLinePricing,
  missingFusionSeatsForAe,
  requiresFusionExpressForAe,
  unusedFusionBogoSeats,
  useBookingCart,
} from "@/contexts/booking-cart-context";
import { formatInr } from "@/lib/rasa/booking-pricing";
import { useToast } from "@/contexts/toast-context";
import { CartExpiredNotice } from "@/components/rasa/booking/CartExpiredNotice";
import { CartUnavailableNotice } from "@/components/rasa/booking/CartUnavailableNotice";
import { CartHoldTimer } from "@/components/rasa/booking/CartHoldTimer";
import { FusionBogoNotice } from "@/components/rasa/booking/FusionBogoNotice";

type Props = {
  mobileOpen?: boolean;
  onMobileClose?: () => void;
  onOpenCart?: () => void;
  onEditShow?: (eventId: string) => void;
};

export const PlanSidebar = forwardRef<HTMLElement, Props>(function PlanSidebar(
  { mobileOpen, onOpenCart, onEditShow },
  ref,
) {
  const { lines, cartTotal, seatCount, fusionSeatCount, removeLine, clearCart } = useBookingCart();
  const needsFusionForAe = requiresFusionExpressForAe(lines);
  const aeSeatCount = aeSeatCountOnThreeForces(lines);
  const missingFusionSeatCount = missingFusionSeatsForAe(lines);
  const missingFusionShows = fusionIncludedShowsNeedingSeats(lines, fusionSeatCount);
  const unusedFreeFusionSeats = unusedFusionBogoSeats(lines);
  const { toast } = useToast();
  const router = useRouter();

  function reselectExpired(eventId: string) {
    const ev = new CustomEvent("rasa:open-show", { detail: { eventId }, cancelable: true });
    window.dispatchEvent(ev);
    if (!ev.defaultPrevented) router.push(`/booking?event=${encodeURIComponent(eventId)}`);
  }

  return (
    <aside
      ref={ref}
      className={`sticky top-[152px] rounded-2xl bg-tint p-5 lg:max-h-[calc(100dvh-168px)] lg:overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden max-lg:static max-lg:mt-5 ${
        mobileOpen ? "max-lg:!block" : "max-lg:hidden"
      }`}
      aria-label="Your tickets"
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-xl font-semibold text-plum">Your tickets</h3>
          <CartHoldTimer />
        </div>
        <CartUnavailableNotice className="mt-3" solid />
        <CartExpiredNotice className="mt-3" onReselect={reselectExpired} solid />
        {lines.length ? (
          <>
            <p className="mt-1 text-[0.88rem] text-muted">
              {seatCount} ticket{seatCount === 1 ? "" : "s"} selected across {lines.length} item
              {lines.length === 1 ? "" : "s"}.
            </p>
            <ul className="my-3 grid list-none gap-2">
              {lines.map((line) => {
                const ev = EV.find((e) => e.id === line.eventId);
                const title = line.title ?? ev?.t ?? "Event";
                const isCapacity = line.lineType === "capacity" || line.lineType === "free";
                const pricing = getLinePricing(line, fusionSeatCount);
                return (
                  <li key={line.eventId} className="rounded-xl border border-line bg-white p-3 text-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        {ev ? (
                          <p className="font-lab text-[0.7rem] font-bold uppercase tracking-wider text-burg">
                            {DAYS.find((d) => d.id === ev.d)?.short} · {fmtMinutes(ev.s)}
                          </p>
                        ) : null}
                        <p className="font-semibold leading-snug text-plum">{title}</p>
                        <p className="mt-1 text-xs text-muted">
                          {isCapacity
                            ? `${line.quantity ?? 1} ticket${(line.quantity ?? 1) === 1 ? "" : "s"}`
                            : `Seats: ${line.seats.map((s) => `${s.row}-${s.col}`).join(", ")}`}
                        </p>
                        {pricing.freeSeats > 0 ? (
                          <p className="mt-1 text-[0.72rem] font-semibold text-emerald-700">
                            {line.eventId === FUSION_EXPRESS_EVENT_ID
                              ? `${pricing.freeSeats} complimentary Fusion Express seat${pricing.freeSeats === 1 ? "" : "s"}`
                              : `${pricing.freeSeats} seat${pricing.freeSeats === 1 ? "" : "s"} complimentary with Fusion Express`}
                          </p>
                        ) : null}
                      </div>
                      <span className="shrink-0 text-right font-display text-base font-bold tabular-nums text-burg">
                        {pricing.discount > 0 ? (
                          <span className="mr-1.5 text-xs font-normal text-muted line-through">
                            {formatInr(pricing.subtotal)}
                          </span>
                        ) : null}
                        {pricing.total === 0 ? "Free" : formatInr(pricing.total)}
                      </span>
                    </div>
                    <div className="mt-2 flex gap-3 border-t border-line/70 pt-2 text-xs">
                      {onEditShow ? (
                        <button
                          type="button"
                          className="font-bold text-plum hover:underline"
                          onClick={() => onEditShow(line.eventId)}
                        >
                          {isCapacity ? "Edit tickets" : "Edit seats"}
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className="font-bold text-burg hover:underline"
                        onClick={() => {
                          removeLine(line.eventId);
                          toast(`Removed ${title}`);
                        }}
                      >
                        Remove
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
            {needsFusionForAe ? (
              <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs">
                <p className="font-semibold text-amber-950">
                  <strong>Disclaimer:</strong> {AE_FUSION_DISCLAIMER}
                </p>
                <p className="mt-1.5 font-semibold text-burg">
                  Need {aeSeatCount} Fusion seat{aeSeatCount === 1 ? "" : "s"} — add {missingFusionSeatCount} more.
                </p>
                {onEditShow ? (
                  <button
                    type="button"
                    className="mt-2 rounded-lg border border-burg/30 bg-white px-2.5 py-1.5 text-left font-semibold text-burg hover:bg-burg/5 transition"
                    onClick={() => onEditShow(FUSION_EXPRESS_EVENT_ID)}
                  >
                    + Pick Fusion Express seats
                  </button>
                ) : null}
              </div>
            ) : null}
            {onEditShow ? (
              <FusionBogoNotice
                remaining={unusedFreeFusionSeats}
                onPickFreeSeats={() => onEditShow(FUSION_EXPRESS_EVENT_ID)}
                compact
              />
            ) : (
              <FusionBogoNotice remaining={unusedFreeFusionSeats} compact />
            )}
            {missingFusionShows.length > 0 && onEditShow ? (
              <div className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs">
                <p className="font-semibold text-emerald-900">
                  Fusion Express includes {fusionSeatCount} complimentary seat{fusionSeatCount === 1 ? "" : "s"} for Saturday&apos;s earlier shows!
                </p>
                <p className="mt-0.5 text-emerald-800/90">Pick any available seats at ₹0:</p>
                <div className="mt-2 flex flex-col gap-1.5">
                  {missingFusionShows.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="rounded-lg border border-emerald-600/30 bg-white px-2.5 py-1.5 text-left font-semibold text-emerald-900 hover:bg-emerald-100 transition"
                      onClick={() => onEditShow(item.id)}
                    >
                      {item.selected > 0
                        ? `+ ${item.remaining} more: ${item.shortTitle} (₹0)`
                        : `+ ${item.shortTitle} (₹0)`}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-[0.7rem] leading-snug text-emerald-900/80">
                  <strong>Note:</strong> Seats are not auto-reserved for shows you don&apos;t select. Pick your seats above before paying if you plan to attend.
                </p>
              </div>
            ) : null}
            <div className="flex flex-wrap gap-2">
              {needsFusionForAe && onEditShow ? (
                <button
                  type="button"
                  className="min-h-11 flex-1 rounded-full bg-burg px-4 py-2 text-sm font-bold text-white shadow hover:bg-burg-d"
                  onClick={() => onEditShow(FUSION_EXPRESS_EVENT_ID)}
                >
                  Add Fusion Express
                </button>
              ) : onOpenCart ? (
                <button
                  type="button"
                  className="min-h-11 flex-1 rounded-full bg-burg px-4 py-2 text-sm font-bold text-white shadow hover:bg-burg-d"
                  onClick={onOpenCart}
                >
                  {cartTotal === 0 ? "Get Tickets (Free)" : `Pay ${formatInr(cartTotal)}`}
                </button>
              ) : null}
              <button
                type="button"
                className="min-h-11 rounded-full border-2 border-plum bg-white px-4 py-2 text-sm font-bold text-plum"
                onClick={() => {
                  clearCart(true);
                  toast("Cleared cart");
                }}
              >
                Clear
              </button>
            </div>
          </>
        ) : (
          <p className="mt-1 text-[0.88rem] text-muted">
            No items in cart yet. Tap &ldquo;Get tickets&rdquo; or &ldquo;Add to Cart&rdquo; on any show or workshop.
          </p>
        )}
      </div>
    </aside>
  );
});