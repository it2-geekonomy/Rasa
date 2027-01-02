"use client";

import { useState } from "react";
import { byEventId, dayOf } from "@/lib/rasa/catalog";
import { fmtMinutes } from "@/lib/rasa/time";
import { btn, btnLine, card } from "@/lib/rasa/ui";
import { formatInr, TIER_LABEL } from "@/lib/rasa/booking-pricing";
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
  seatLabel,
} from "@/contexts/booking-cart-context";
import { FusionBogoNotice } from "./FusionBogoNotice";
import { CartCheckoutModal } from "./CartCheckoutModal";
import { CartUnavailableNotice } from "./CartUnavailableNotice";

type Props = {
  onAddAnother: () => void;
  onEditSeats: (eventId: string) => void;
};

export function BookingCartReview({ onAddAnother, onEditSeats }: Props) {
  const { lines, cartTotal, fusionSeatCount, removeLine, clearCart } = useBookingCart();
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const needsFusionForAe = requiresFusionExpressForAe(lines);
  const aeSeatCount = aeSeatCountOnThreeForces(lines);
  const missingFusionSeatCount = missingFusionSeatsForAe(lines);
  const missingFusionShows = fusionIncludedShowsNeedingSeats(lines, fusionSeatCount);
  const unusedFreeFusionSeats = unusedFusionBogoSeats(lines);

  if (!lines.length) {
    return (
      <div className={card}>
        <CartUnavailableNotice className="mb-3" solid />
        <h3>Your cart is empty</h3>
        <p className="text-muted">Choose an auditorium show and pick seats to see pricing here.</p>
        <button type="button" className={`${btn} mt-4`} onClick={onAddAnother}>
          Browse shows
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <CartUnavailableNotice solid />
      {lines.map((line) => {
        const ev = byEventId(line.eventId);
        const title = line.title ?? ev?.t ?? "Event";
        const d = ev ? dayOf(ev.d) : null;
        const isCapacity = line.lineType === "capacity" || line.lineType === "free";
        const pricing = getLinePricing(line, fusionSeatCount);
        return (
          <article key={line.eventId} className={`${card} border-2 border-line/80 shadow-sm`}>
            {ev && d ? (
              <CartLineHead ev={ev} d={d} />
            ) : (
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h4 className="font-display text-lg font-semibold text-plum">{title}</h4>
              </div>
            )}
            {pricing.freeSeats > 0 ? (
              <p className="mt-2 inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 border border-emerald-200">
                {line.eventId === FUSION_EXPRESS_EVENT_ID
                  ? `${pricing.freeSeats} complimentary Fusion Express seat${pricing.freeSeats === 1 ? "" : "s"}`
                  : `${pricing.freeSeats} seat${pricing.freeSeats === 1 ? "" : "s"} complimentary with Fusion Express`}
              </p>
            ) : null}
            {isCapacity ? (
              <div className="mt-4 flex items-center justify-between border-t border-line pt-4 text-sm">
                <span>
                  <b className="text-plum">
                    {line.quantity ?? 1} {line.quantity === 1 ? "Ticket" : "Tickets"}
                  </b>
                  <span className="text-muted"> · {line.unitPrice ? `${formatInr(line.unitPrice)} each` : "Free Registration"}</span>
                </span>
                <span className="font-semibold tabular-nums">
                  {pricing.total === 0 ? "Free" : formatInr(pricing.total)}
                </span>
              </div>
            ) : (
              <ul className="mt-4 space-y-2 border-t border-line pt-4">
                {line.seats.map((s, idx) => {
                  const isFree = Boolean(s.complimentary) || (line.eventId !== FUSION_EXPRESS_EVENT_ID && idx < pricing.freeSeats);
                  return (
                    <li key={s.id} className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                      <span>
                        <b className="text-plum">{seatLabel(s.id)}</b>
                        <span className="text-muted"> · {TIER_LABEL[s.tier]}</span>
                      </span>
                      <span className="font-semibold tabular-nums">
                        {isFree ? (
                          <>
                            <span className="mr-1.5 text-xs font-normal text-muted line-through">
                              {formatInr(s.price)}
                            </span>
                            <span className="text-emerald-700">Complimentary</span>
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
            <CartLineFoot
              subtotal={pricing.total}
              onEdit={isCapacity ? undefined : () => onEditSeats(line.eventId)}
              onRemove={() => removeLine(line.eventId)}
            />
          </article>
        );
      })}

      {needsFusionForAe ? (
        <div className="rounded-rasa border border-amber-200 bg-amber-50/90 p-4">
          <p className="text-sm font-semibold text-amber-950">
            <strong>Disclaimer:</strong> {AE_FUSION_DISCLAIMER}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <p className="text-xs font-semibold text-burg">
              Need {aeSeatCount} Fusion seat{aeSeatCount === 1 ? "" : "s"} — add {missingFusionSeatCount} more.
            </p>
            <button
              type="button"
              className="rounded-full border border-burg/30 bg-white px-3.5 py-1.5 text-xs font-semibold text-burg hover:bg-burg/5 transition"
              onClick={() => onEditSeats(FUSION_EXPRESS_EVENT_ID)}
            >
              + Pick Fusion Express seats
            </button>
          </div>
        </div>
      ) : null}

      <FusionBogoNotice
        remaining={unusedFreeFusionSeats}
        onPickFreeSeats={() => onEditSeats(FUSION_EXPRESS_EVENT_ID)}
      />

      {missingFusionShows.length > 0 ? (
        <div className="rounded-rasa border border-emerald-200 bg-emerald-50/80 p-4">
          <p className="text-sm font-semibold text-emerald-900">
            Your Fusion Express pass includes {fusionSeatCount} complimentary seat{fusionSeatCount === 1 ? "" : "s"} for Saturday&apos;s earlier Auditorium shows!
          </p>
          <p className="mt-1 text-xs text-emerald-800/90">
            Pick any available seats you like — up to {fusionSeatCount} seat{fusionSeatCount === 1 ? "" : "s"} per show at ₹0:
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {missingFusionShows.map((item) => (
              <button
                key={item.id}
                type="button"
                className="rounded-full border border-emerald-600/30 bg-white px-3.5 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 transition"
                onClick={() => onEditSeats(item.id)}
              >
                {item.selected > 0
                  ? `+ Pick ${item.remaining} more seat${item.remaining === 1 ? "" : "s"}: ${item.shortTitle} (₹0)`
                  : `+ Pick seats: ${item.shortTitle} (₹0)`}
              </button>
            ))}
          </div>
          <p className="mt-2.5 text-xs text-emerald-900/80">
            <strong>Note:</strong> Seats are not auto-reserved for shows you don&apos;t select. Please pick your seats above before paying if you plan to attend.
          </p>
        </div>
      ) : null}

      <div className="rounded-rasa border-2 border-plum/20 bg-gradient-to-br from-tint to-white p-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-lab text-xs font-semibold uppercase tracking-widest text-muted">Order total</p>
            <p className="font-display text-3xl text-burg tabular-nums">{formatInr(cartTotal)}</p>
            <p className="mt-1 text-sm text-muted">Seats are held per show. Pay at checkout when tickets go live.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btnLine} onClick={onAddAnother}>
              Add another show
            </button>
            <button
              type="button"
              className={btn}
              disabled={needsFusionForAe}
              onClick={() => setCheckoutOpen(true)}
            >
              {needsFusionForAe ? "Add Fusion Express to pay" : "Proceed to pay"}
            </button>
          </div>
        </div>
        <button
          type="button"
          className="mt-4 text-sm font-medium text-muted underline-offset-2 hover:text-burg hover:underline"
          onClick={() => clearCart(true)}
        >
          Clear cart
        </button>
      </div>
      <CartCheckoutModal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        onEditShow={onEditSeats}
      />
    </div>
  );
}

function CartLineHead({
  ev,
  d,
}: {
  ev: NonNullable<ReturnType<typeof byEventId>>;
  d: ReturnType<typeof dayOf>;
}) {
  return (
    <>
      <p className="font-lab text-xs font-semibold uppercase tracking-widest text-burg">
        {d.long} · {fmtMinutes(ev.s)}
      </p>
      <h3 className="!mb-0">{ev.t}</h3>
      <p className="!mt-1 text-sm text-muted">Auditorium · Prestige Centre for Performing Arts</p>
    </>
  );
}

function CartLineFoot({
  subtotal,
  onEdit,
  onRemove,
}: {
  subtotal: number;
  onEdit?: () => void;
  onRemove: () => void;
}) {
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
      <span className="font-display text-lg text-plum tabular-nums">Subtotal {subtotal === 0 ? "Free" : formatInr(subtotal)}</span>
      <div className="flex gap-2">
        {onEdit ? (
          <button type="button" className={btnLine} onClick={onEdit}>
            Change seats
          </button>
        ) : null}
        <button
          type="button"
          className="min-h-11 rounded-full px-4 py-2 text-sm font-bold text-burg hover:underline"
          onClick={onRemove}
        >
          Remove
        </button>
      </div>
    </div>
  );
}