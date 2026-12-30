"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useBookingCart } from "@/contexts/booking-cart-context";
import { formatInr } from "@/lib/rasa/booking-pricing";
import { CartCheckoutModal } from "@/components/rasa/booking/CartCheckoutModal";
import { CartExpiredNotice } from "@/components/rasa/booking/CartExpiredNotice";
import { CartUnavailableNotice } from "@/components/rasa/booking/CartUnavailableNotice";
import { CartHoldTimer } from "@/components/rasa/booking/CartHoldTimer";

export function FloatingCartBar() {
  const router = useRouter();
  const { lines, seatCount, cartTotal, expiredLines, unavailableLines } = useBookingCart();
  const [cartOpen, setCartOpen] = useState(false);

  if (seatCount <= 0 && !cartOpen && expiredLines.length === 0 && unavailableLines.length === 0) return null;

  function openShow(eventId: string) {
    const ev = new CustomEvent("rasa:open-show", { detail: { eventId }, cancelable: true });
    window.dispatchEvent(ev);
    if (!ev.defaultPrevented) router.push(`/booking?event=${encodeURIComponent(eventId)}`);
  }

  return (
    <>
      {seatCount > 0 || expiredLines.length > 0 || unavailableLines.length > 0 ? (
        <div className="pointer-events-none sticky bottom-[calc(70px+env(safe-area-inset-bottom))] z-40 mx-auto w-full max-w-md px-3 pb-2 lg:hidden">
          {!cartOpen ? (
            <div className="pointer-events-auto">
              <CartUnavailableNotice className="mb-2 shadow-lg" solid />
              <CartExpiredNotice className="mb-2 shadow-lg" onReselect={openShow} solid />
            </div>
          ) : null}
          {seatCount > 0 ? (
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
          ) : null}
        </div>
      ) : null}
      <CartCheckoutModal open={cartOpen} onClose={() => setCartOpen(false)} />
    </>
  );
}
