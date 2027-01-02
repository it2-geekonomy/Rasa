import type { BookingLine } from "@/contexts/booking-cart-context";
import { publicApi } from "@/lib/public-api";
import { eventSlugsFromCartLines } from "@/lib/rasa/event-routes";
import { openRazorpayForBookings } from "@/lib/rasa/razorpay-with-ga4";
import type { PassBooking } from "@/components/rasa/booking/TicketPasses";

export type CartCheckoutItem = {
  eventSessionId: string;
  eventSeatIds?: string[];
  complimentaryEventSeatIds?: string[];
  holdToken?: string;
  holdExpiresAt?: string;
  quantity?: number;
  attendees?: Array<{ name: string; email?: string; phone?: string }>;
};

export type SingleBookingResult = {
  booking: {
    id: string;
    bookingReference: string;
    bookingStatus: string;
    totalAmount: string | number;
    customerEmail: string;
  };
  checkout: {
    keyId: string;
    orderId: string;
    amount: number;
    currency: string;
    description?: string;
    notes?: Record<string, string>;
  } | null;
};

export async function cancelPendingBookings(results: SingleBookingResult[]): Promise<void> {
  const pending = results.filter((r) => r.booking.bookingStatus === "PENDING");
  if (!pending.length) return;
  const email = pending[0].booking.customerEmail;
  await publicApi("/bookings/cancel-pending", {
    method: "POST",
    body: {
      bookingIds: pending.map((r) => r.booking.id),
      email,
    },
  }).catch(() => null);
}

export async function holdAndCreateCartBookings(input: {
  items: CartCheckoutItem[];
  customerName: string;
  customerEmail: string;
  customerPhone: string;
}): Promise<SingleBookingResult[]> {
  // Release any previous seat holds first so we never conflict with our own
  // held seats or accidentally book a stale seat list from an earlier edit.
  for (const item of input.items) {
    if (item.holdToken) {
      await publicApi(`/sessions/${item.eventSessionId}/holds/release`, {
        method: "POST",
        body: { holdToken: item.holdToken },
      }).catch(() => null);
    }
  }

  // Create fresh holds for seat-based items, or pass through capacity items.
  const preparedCartItems: Array<{
    eventSessionId: string;
    holdToken?: string;
    quantity?: number;
    attendees?: Array<{ name: string; email?: string; phone?: string }>;
    complimentaryEventSeatIds?: string[];
  }> = [];

  const freshHolds: Array<{ eventSessionId: string; holdToken: string }> = [];

  try {
    for (const item of input.items) {
      if (item.eventSeatIds && item.eventSeatIds.length > 0) {
        const hold = await publicApi<{ holdToken: string }>(
          `/sessions/${item.eventSessionId}/holds`,
          {
            method: "POST",
            body: { eventSeatIds: item.eventSeatIds },
          },
        );
        freshHolds.push({ eventSessionId: item.eventSessionId, holdToken: hold.holdToken });
        preparedCartItems.push({
          eventSessionId: item.eventSessionId,
          holdToken: hold.holdToken,
          ...(item.complimentaryEventSeatIds?.length
            ? { complimentaryEventSeatIds: item.complimentaryEventSeatIds }
            : {}),
        });
      } else {
        // Capacity-based or free entry event
        const qty = item.quantity ?? 1;
        preparedCartItems.push({
          eventSessionId: item.eventSessionId,
          quantity: qty,
          attendees: Array.from({ length: qty }, () => ({
            name: input.customerName,
            email: input.customerEmail,
            phone: input.customerPhone,
          })),
        });
      }
    }

    const created = await publicApi<{
      bookings: SingleBookingResult["booking"][];
      checkout: SingleBookingResult["checkout"];
    }>("/bookings/cart", {
      method: "POST",
      body: {
        customerName: input.customerName,
        customerEmail: input.customerEmail,
        customerPhone: input.customerPhone,
        items: preparedCartItems,
      },
    });

    return created.bookings.map((booking, index) => ({
      booking,
      checkout: index === 0 ? created.checkout : null,
    }));
  } catch (caught) {
    // Roll back any fresh holds created in this attempt so seats don't stay stuck HELD.
    for (const held of freshHolds) {
      await publicApi(`/sessions/${held.eventSessionId}/holds/release`, {
        method: "POST",
        body: { holdToken: held.holdToken },
      }).catch(() => null);
    }
    throw caught;
  }
}

export async function loadCartPasses(
  bookings: Array<{ id: string; customerEmail: string }>,
): Promise<PassBooking[]> {
  const results = await Promise.all(
    bookings.map((b) =>
      publicApi<PassBooking>(
        `/bookings/${b.id}/status?email=${encodeURIComponent(b.customerEmail)}`,
      ),
    ),
  );
  return results.filter((p) => p.bookingStatus === "CONFIRMED");
}

export async function payBookingsSequentially(
  results: SingleBookingResult[],
  cartLines?: BookingLine[],
): Promise<void> {
  const eventSlugs = cartLines ? eventSlugsFromCartLines(cartLines) : undefined;
  await openRazorpayForBookings(
    results,
    cartLines
      ? { cartLines, eventSlugs }
      : eventSlugs?.length
        ? { eventSlugs }
        : undefined,
  );
}
