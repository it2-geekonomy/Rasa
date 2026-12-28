"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BookingSeatSheet } from "@/components/rasa/booking/BookingSeatSheet";
import { WorkshopBookingSheet } from "@/components/rasa/booking/WorkshopBookingSheet";
import { CartCheckoutModal } from "@/components/rasa/booking/CartCheckoutModal";
import { eventPath, slugForCatalogId } from "@/lib/rasa/event-routes";
import { restoreBookingFunnelUrl } from "@/lib/rasa/booking-url-sync";
import { byEventId } from "@/lib/rasa/catalog";
import {
  ga4BeginCheckout,
  ga4ItemFromEventId,
} from "@/lib/rasa/ga4-ecommerce";
import { useBookingCart } from "@/contexts/booking-cart-context";
import { usePublishedEvent } from "@/lib/rasa/use-published-event";
import { btnLine } from "@/lib/rasa/ui";

export function EventSlugCheckout({ slug }: { slug: string }) {
  const router = useRouter();
  const { event, shows, loading, error } = usePublishedEvent(slug);
  const { lineForEvent } = useBookingCart();
  const [cartOpen, setCartOpen] = useState(false);
  const [activeShow, setActiveShow] = useState<string | null | undefined>(undefined);
  const began = useRef(false);
  const leaveTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (leaveTimer.current !== null) window.clearTimeout(leaveTimer.current);
    },
    [],
  );

  function stayOnPage() {
    if (leaveTimer.current !== null) {
      window.clearTimeout(leaveTimer.current);
      leaveTimer.current = null;
    }
  }

  function leavePage() {
    stayOnPage();
    restoreBookingFunnelUrl();
    router.push(eventPath(slug));
  }

  // The seat sheet closes itself right before opening the cart or another show,
  // so only leave once it is clear nothing else is opening.
  function closeSheet() {
    setActiveShow(null);
    stayOnPage();
    leaveTimer.current = window.setTimeout(leavePage, 0);
  }

  function closeCart() {
    setCartOpen(false);
    closeSheet();
  }

  function openCart() {
    stayOnPage();
    setActiveShow(null);
    setCartOpen(true);
  }

  function showFor(eventId: string) {
    const target = eventId === event?.catalogId ? slug : slugForCatalogId(eventId);
    return shows.find((row) => row.slug === target);
  }

  function openShow(eventId: string) {
    stayOnPage();
    setCartOpen(false);
    const show = showFor(eventId);
    if (!show?.sessions[0] || !byEventId(eventId)) {
      restoreBookingFunnelUrl();
      router.push(`/booking?event=${encodeURIComponent(eventId)}`);
      return;
    }
    setActiveShow(eventId);
  }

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

  const showId = activeShow === undefined ? event.catalogId : activeShow;
  const show = showId ? showFor(showId) : undefined;
  const session = show?.sessions[0];
  const seatBased = show?.bookingMode === "SEAT_BASED";

  return (
    <>
      <BookingSeatSheet
        eventId={seatBased ? showId : null}
        sessionId={seatBased ? (session?.id ?? null) : null}
        onClose={closeSheet}
        onOpenCart={openCart}
        onEditShow={openShow}
        eventSlug={seatBased ? show?.slug : undefined}
      />
      <WorkshopBookingSheet
        eventId={show && !seatBased ? showId : null}
        sessionId={show && !seatBased ? (session?.id ?? null) : null}
        unitPrice={Number(session?.price ?? 0)}
        onClose={closeSheet}
        onOpenCart={openCart}
      />
      <div className="mt-6 text-center">
        <button type="button" className={btnLine} onClick={openCart}>
          Checkout cart
        </button>
      </div>
      <CartCheckoutModal open={cartOpen} onClose={closeCart} onEditShow={openShow} />
    </>
  );
}