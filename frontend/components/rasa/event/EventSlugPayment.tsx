"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  CHECKOUT_PENDING_KEY,
  eventCheckoutPath,
  eventPaymentConfirmationPath,
  eventPath,
} from "@/lib/rasa/event-routes";
import { openRazorpayForBookings } from "@/lib/rasa/razorpay-with-ga4";
import { ga4ItemFromEventId } from "@/lib/rasa/ga4-ecommerce";
import { usePublishedEvent } from "@/lib/rasa/use-published-event";
import { btn, btnLine } from "@/lib/rasa/ui";
import type { SingleBookingResult } from "@/lib/rasa/cart-checkout";

type PendingCheckout = {
  slug: string;
  result: SingleBookingResult;
  analyticsItems?: ReturnType<typeof ga4ItemFromEventId>[];
};

export function EventSlugPayment({ slug }: { slug: string }) {
  const router = useRouter();
  const { event, loading } = usePublishedEvent(slug);
  const [pending, setPending] = useState<PendingCheckout | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(CHECKOUT_PENDING_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as PendingCheckout;
      if (parsed.slug === slug) setPending(parsed);
    } catch {
      /* ignore */
    }
  }, [slug]);

  useEffect(() => {
    if (!pending?.result.checkout || started.current || busy) return;
    started.current = true;
    void pay();
  }, [pending]);

  async function pay() {
    if (!pending?.result.checkout) return;
    setBusy(true);
    setError(null);
    try {
      const items =
        pending.analyticsItems ??
        (event
          ? [ga4ItemFromEventId(event.catalogId, { price: event.sessionPrice, quantity: 1 })]
          : undefined);
      await openRazorpayForBookings([pending.result], { items, eventSlug: slug });
      sessionStorage.setItem(
        "rasa.pass",
        JSON.stringify({
          bookingId: pending.result.booking.id,
          email: pending.result.booking.customerEmail,
        }),
      );
      sessionStorage.removeItem(CHECKOUT_PENDING_KEY);
      router.replace(eventPaymentConfirmationPath(slug));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Payment could not be completed");
      started.current = false;
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="text-muted">Loading…</p>;

  if (!pending?.result.checkout) {
    return (
      <div className="mx-auto max-w-md grid gap-4 text-center">
        <p className="text-muted">No pending payment for this event.</p>
        <Link href={eventCheckoutPath(slug)} className={btn}>
          Back to checkout
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md grid gap-4 text-center">
      <h1 className="font-display text-2xl text-plum">Payment</h1>
      <p className="text-sm text-muted">
        Ref {pending.result.booking.bookingReference} · ₹
        {Number(pending.result.booking.totalAmount ?? 0).toLocaleString("en-IN")}
      </p>
      {error ? <p className="text-sm text-burg">{error}</p> : null}
      <button type="button" className={btn} disabled={busy} onClick={() => void pay()}>
        {busy ? "Opening Razorpay…" : "Pay now"}
      </button>
      <Link href={eventPath(slug)} className={btnLine}>
        Cancel
      </Link>
    </div>
  );
}