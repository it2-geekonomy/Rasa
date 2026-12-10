"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { TicketPasses, type PassBooking } from "@/components/rasa/booking/TicketPasses";
import { eventPath } from "@/lib/rasa/event-routes";
import { publicApi } from "@/lib/public-api";
import { btnLine } from "@/lib/rasa/ui";

export function EventSlugPaymentConfirmation({ slug }: { slug: string }) {
  const router = useRouter();
  const [pass, setPass] = useState<PassBooking | null>(null);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("rasa.pass");
      if (!raw) return;
      const { bookingId, email } = JSON.parse(raw) as { bookingId: string; email: string };
      void publicApi<PassBooking>(
        `/bookings/${bookingId}/status?email=${encodeURIComponent(email)}`,
      ).then((next) => {
        if (next.bookingStatus === "CONFIRMED") setPass(next);
      });
    } catch {
      /* ignore */
    }
  }, [slug]);

  return (
    <div className="mx-auto grid max-w-lg gap-6">
      <div className="text-center">
        <h1 className="font-display text-2xl font-semibold text-plum">Booking confirmed</h1>
        <p className="mt-2 text-sm text-muted">Thank you — your tickets are below.</p>
      </div>
      {pass ? (
        <TicketPasses pass={pass} onBookAnother={() => router.push(eventPath(slug))} />
      ) : (
        <p className="text-center text-muted">Loading tickets…</p>
      )}
      <Link href={eventPath(slug)} className={`${btnLine} text-center`}>
        Back to event
      </Link>
    </div>
  );
}