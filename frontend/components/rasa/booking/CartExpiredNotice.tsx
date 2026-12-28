"use client";

import { useBookingCart } from "@/contexts/booking-cart-context";
import { byEventId } from "@/lib/rasa/catalog";

export function CartExpiredNotice({
  onReselect,
  currentEventId,
  onDismiss,
  solid = false,
  className = "",
}: {
  onReselect?: (eventId: string) => void;
  currentEventId?: string | null;
  onDismiss?: () => void;
  solid?: boolean;
  className?: string;
}) {
  const { expiredLines, dismissExpired } = useBookingCart();
  if (expiredLines.length === 0) return null;

  return (
    <div
      role="alert"
      className={`grid gap-2 rounded-xl border border-burg/40 ${solid ? "bg-white" : "bg-burg/5"} px-3 py-2.5 text-xs text-ink ${className}`}
    >
      <p className="font-semibold text-burg">
        Time ran out, so {expiredLines.length === 1 ? "this show was" : "these shows were"} removed
        from your cart. Select the seats again to book {expiredLines.length === 1 ? "it" : "them"}.
      </p>
      <ul className="grid gap-1.5">
        {expiredLines.map((line) => (
          <li key={line.eventId} className="flex flex-wrap items-center justify-between gap-2">
            <span className="min-w-0 font-semibold text-plum">
              {byEventId(line.eventId)?.t ?? line.title ?? line.eventId}
              <span className="font-normal text-muted">
                {" "}
                · {line.seats.map((s) => `${s.row}-${s.col}`).join(", ")}
              </span>
            </span>
            {onReselect && line.eventId !== currentEventId ? (
              <button
                type="button"
                className="rounded-full border border-burg/40 bg-white px-3 py-1 font-semibold text-burg hover:bg-tint"
                onClick={() => onReselect(line.eventId)}
              >
                Select again
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="justify-self-start font-semibold text-muted underline"
        onClick={() => {
          dismissExpired();
          onDismiss?.();
        }}
      >
        Continue without {expiredLines.length === 1 ? "it" : "them"}
      </button>
    </div>
  );
}
