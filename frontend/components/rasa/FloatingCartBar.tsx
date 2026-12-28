"use client";

import { useState } from "react";
import { useBookingCart } from "@/contexts/booking-cart-context";
import { formatInr } from "@/lib/rasa/booking-pricing";
import { CartCheckoutModal } from "@/components/rasa/booking/CartCheckoutModal";
import { CartHoldTimer } from "@/components/rasa/booking/CartHoldTimer";

export function FloatingCartBar() {
  const { lines, seatCount, cartTotal } = useBookingCart();
  const [cartOpen, setCartOpen] = useState(false);

  if (seatCount <= 0) return null;

  return (
    <>
      <div className="pointer-events-none sticky bottom-[calc(70px+env(safe-area-inset-bottom))] z-40 mx-auto w-full max-w-md px-3 pb-2 lg:hidden">
        <div className="pointer-events-auto flex items-center justify-between gap-2 rounded-2xl border border-plum/20 bg-white/95 px-3.5 py-2 shadow-lg backdrop-blur-md">
          <div className="min-w-0">
            <p className="truncate font-display text-xs font-bold text-plum">
              {seatCount} ticket{seatCount === 1 ? "" : "s"} · {lines.length} item{lines.length === 1 ? "" : "s"}
            </p>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
              <p className="font-lab text-xs font-bold text-burg tabular-nums">
                {formatInr(cartTotal)}
              </p>
              <CartHoldTimer className="!px-2 !text-[0.68rem]" />
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="shrink-0 rounded-full bg-burg px-3.5 py-1.5 text-xs font-bold text-white shadow hover:bg-burg-d"
          >
            Checkout &amp; pay
          </button>
        </div>
      </div>
      <CartCheckoutModal open={cartOpen} onClose={() => setCartOpen(false)} />
    </>
  );
}
