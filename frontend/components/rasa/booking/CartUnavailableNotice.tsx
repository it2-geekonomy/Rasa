"use client";

import { useBookingCart } from "@/contexts/booking-cart-context";
import { byEventId } from "@/lib/rasa/catalog";

export function CartUnavailableNotice({
  solid = false,
  className = "",
}: {
  solid?: boolean;
  className?: string;
}) {
  const { unavailableLines, dismissUnavailable, lines } = useBookingCart();
  if (unavailableLines.length === 0) return null;

  const names = unavailableLines.map(
    (line) => byEventId(line.eventId)?.t ?? line.title ?? "A show",
  );
  const label = names.join(", ");

  return (
    <div
      role="alert"
      className={`grid gap-2 rounded-xl border border-burg/40 ${solid ? "bg-white" : "bg-burg/5"} px-3 py-2.5 text-xs text-ink ${className}`}
    >
      <p className="font-semibold text-burg">
        {unavailableLines.length === 1
          ? `${label} is no longer open for booking, so it was removed from your cart.`
          : `${label} are no longer open for booking, so they were removed from your cart.`}
      </p>
      <p>
        {lines.length
          ? "You can continue with the other shows in your cart."
          : "Add a show that is open for booking to continue."}
      </p>
      <button
        type="button"
        className="justify-self-start font-semibold text-muted underline"
        onClick={() => dismissUnavailable()}
      >
        OK
      </button>
    </div>
  );
}
