"use client";

import { useEffect, useState } from "react";
import { useBookingCart } from "@/contexts/booking-cart-context";

function formatCountdown(msRemaining: number) {
  const totalSec = Math.max(0, Math.floor(msRemaining / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function Countdown({ expiryMs, className }: { expiryMs: number; className: string }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const remainingMs = Math.max(0, expiryMs - now);

  return (
    <span
      className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 font-lab text-xs font-bold tabular-nums ${
        remainingMs < 120_000 ? "bg-burg/15 text-burg" : "bg-amber-100 text-amber-900"
      } ${className}`}
      title="Seats are held until this timer runs out"
    >
      Held · {formatCountdown(remainingMs)}
    </span>
  );
}

/** Countdown until the earliest seat hold in the cart expires. */
export function CartHoldTimer({ className = "" }: { className?: string }) {
  const { earliestExpiryMs } = useBookingCart();
  if (!earliestExpiryMs) return null;
  return <Countdown key={earliestExpiryMs} expiryMs={earliestExpiryMs} className={className} />;
}
