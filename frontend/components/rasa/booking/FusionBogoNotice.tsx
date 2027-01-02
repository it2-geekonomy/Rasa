"use client";

type Props = {
  remaining: number;
  onPickFreeSeats?: () => void;
  compact?: boolean;
};

export function FusionBogoNotice({ remaining, onPickFreeSeats, compact = false }: Props) {
  if (remaining <= 0) return null;
  const seatWord = remaining === 1 ? "seat" : "seats";

  return (
    <div
      className={`rounded-rasa border border-emerald-200 bg-emerald-50/90 ${
        compact ? "mb-3 p-3 text-xs" : "p-3.5 text-xs"
      }`}
    >
      <p className="font-semibold text-emerald-900">
        Buy 1 Fusion seat, get 1 free. You can still pick {remaining} free {seatWord}.
      </p>
      <p className="mt-0.5 text-emerald-800/90">
        ₹750 seats are not included. Your free seat is optional.
      </p>
      {onPickFreeSeats ? (
        <button
          type="button"
          className={`mt-2.5 font-semibold text-emerald-900 hover:bg-emerald-100 transition ${
            compact
              ? "rounded-lg border border-emerald-600/30 bg-white px-2.5 py-1.5 text-left"
              : "rounded-full border border-emerald-600/30 bg-white px-3 py-1.5"
          }`}
          onClick={onPickFreeSeats}
        >
          + Pick your free Fusion {seatWord}
        </button>
      ) : null}
    </div>
  );
}
