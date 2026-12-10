"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { BookingSeatSheet } from "@/components/rasa/booking/BookingSeatSheet";
import { WorkshopBookingSheet } from "@/components/rasa/booking/WorkshopBookingSheet";
import { CartCheckoutModal } from "@/components/rasa/booking/CartCheckoutModal";
import {
  eventPath,
} from "@/lib/rasa/event-routes";
import {
  ga4BeginCheckout,
  ga4ItemFromEventId,
} from "@/lib/rasa/ga4-ecommerce";
import { useBookingCart } from "@/contexts/booking-cart-context";
import { usePublishedEvent } from "@/lib/rasa/use-published-event";
import { btnLine } from "@/lib/rasa/ui";
import { useState } from "react";

export function EventSlugCheckout({ slug }: { slug: string }) {
  const router = useRouter();
  const { event, loading, error } = usePublishedEvent(slug);
  const { lineForEvent } = useBookingCart();
  const [cartOpen, setCartOpen] = useState(false);
  const began = useRef(false);

  useEffect(() => {
    if (!event || began.current) return;
    const line = lineForEvent(event.catalogId);
    const items = [ga4ItemFromEventId(event.catalogId, { price: event.sessionPrice, quantity: 1 })];
    if (line) {
      began.current = true;
      ga4BeginCheckout(
        items,
        event.sessionPrice * (line.quantity ?? line.seats.length ?? 1),
        { eventSlug: slug },
      );
    }
  }, [event, lineForEvent, slug]);

  if (loading) return <p className="text-muted">Loading checkout…</p>;
  if (error || !event) {
    return (
      <p className="text-burg">
        {error ?? "Event not found"}.{" "}
        <Link href={eventPath(slug)} className="text-plum underline">
          Event page
        </Link>
      </p>
    );
  }

  if (event.isSeatBased) {
    return (
      <BookingSeatSheet
        eventId={event.catalogId}
        sessionId={event.sessionId}
        onClose={() => router.push(eventPath(slug))}
        onOpenCart={() => setCartOpen(true)}
        eventSlug={slug}
      />
    );
  }

  return (
    <>
      <WorkshopBookingSheet
        eventId={event.catalogId}
        sessionId={event.sessionId}
        unitPrice={event.sessionPrice}
        onClose={() => router.push(eventPath(slug))}
        onOpenCart={() => setCartOpen(true)}
      />
      <div className="mt-6 text-center">
        <button type="button" className={btnLine} onClick={() => setCartOpen(true)}>
          Checkout cart
        </button>
      </div>
      <CartCheckoutModal open={cartOpen} onClose={() => setCartOpen(false)} />
    </>
  );
}