"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { TicketPasses, type PassBooking } from "@/components/rasa/booking/TicketPasses";
import { programmeBrowseHref, programmeDayForSlug } from "@/lib/rasa/programme-link";
import { publicApi } from "@/lib/public-api";
import { btnLine } from "@/lib/rasa/ui";

export function CartFunnelConfirmation({ slugs }: { slugs: string[] }) {
  const router = useRouter();
  const programmeHref = programmeBrowseHref(programmeDayForSlug(slugs[0] ?? ""));
  const [pass, setPass] = useState<PassBooking | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("rasa.pass");
      if (!raw) {
        setMissing(true);
        return;
      }
      const { bookingId, email } = JSON.parse(raw) as { bookingId: string; email: string };
      void publicApi<PassBooking>(
        `/bookings/${bookingId}/status?email=${encodeURIComponent(email)}`,
      )
        .then((next) => {
          if (next.bookingStatus === "CONFIRMED") setPass(next);
          else setMissing(true);
        })
        .catch(() => setMissing(true));
    } catch {
      setMissing(true);
    }
  }, []);

  return (
    <div className="mx-auto grid max-w-lg gap-6">
      <div className="text-center">
        <h1 className="font-display text-2xl font-semibold text-plum">Booking confirmed</h1>
        <p className="mt-2 text-sm text-muted">Thank you. Your tickets are below.</p>
      </div>
      {pass ? (
        <TicketPasses pass={pass} onBookAnother={() => router.push(programmeHref)} />
      ) : missing ? (
        <p className="text-center text-muted">
          Open the programme to continue, or use Find tickets with the email from your booking.
        </p>
      ) : (
        <p className="text-center text-muted">Loading tickets…</p>
      )}
      <Link href={programmeHref} className={`${btnLine} text-center`}>
        Back to programme
      </Link>
    </div>
  );
}
