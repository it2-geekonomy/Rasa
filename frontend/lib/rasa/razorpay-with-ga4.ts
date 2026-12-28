import { publicApi } from "@/lib/public-api";
import type { SingleBookingResult } from "@/lib/rasa/cart-checkout";
import {
  ga4ItemsFromCartLines,
  ga4PaymentFailed,
  ga4PaymentInitiated,
  ga4Purchase,
  type Ga4EcommerceItem,
} from "@/lib/rasa/ga4-ecommerce";
import type { BookingLine } from "@/contexts/booking-cart-context";
import { clampRazorpayNotes, clampRazorpayText } from "@/lib/rasa/razorpay-text";

/** Razorpay took the payment, but confirming it with the backend failed. */
export class PaymentReceivedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PaymentReceivedError";
  }
}

function loadRazorpayScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if ((window as Window & { Razorpay?: unknown }).Razorpay) return Promise.resolve();
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve();
    document.body.appendChild(script);
  });
}

function totalValue(results: SingleBookingResult[]) {
  return results.reduce((sum, r) => sum + Number(r.booking.totalAmount ?? 0), 0);
}

function transactionLabel(results: SingleBookingResult[]) {
  return results.map((r) => r.booking.bookingReference).join("+");
}

export async function openRazorpayForBookings(
  results: SingleBookingResult[],
  analytics?: {
    cartLines?: BookingLine[];
    items?: Ga4EcommerceItem[];
    eventSlug?: string;
    eventSlugs?: string[];
  },
): Promise<void> {
  const payable = results.filter((r) => Boolean(r.checkout));
  if (!payable.length) return;

  const value = totalValue(payable);
  const txn = transactionLabel(payable);
  const items =
    analytics?.items ??
    (analytics?.cartLines ? ga4ItemsFromCartLines(analytics.cartLines) : undefined);

  await loadRazorpayScript();

  const Razorpay = (
    window as Window & {
      Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
    }
  ).Razorpay;
  if (!Razorpay) {
    throw new Error("Razorpay checkout is unavailable. Please refresh and try again.");
  }

  const first = payable[0];
  const checkout = first.checkout;
  if (!checkout) return;

  ga4PaymentInitiated({
    value,
    transactionId: txn,
    items,
    eventSlug: analytics?.eventSlug,
    eventSlugs: analytics?.eventSlugs,
  });

  await new Promise<void>((resolve, reject) => {
    let paid = false;
    const options = {
      key: checkout.keyId,
      amount: checkout.amount,
      currency: checkout.currency,
      name: "RASA Festival 2027",
      description: clampRazorpayText(
        checkout.description ??
          `RASA · ${results.map((r) => r.booking.bookingReference).join(" + ")}`,
      ),
      order_id: checkout.orderId,
      notes: clampRazorpayNotes(
        checkout.notes ?? {
          source: "rasa",
          project: "RASA Festival",
          bookingReferences: results.map((r) => r.booking.bookingReference).join(","),
        },
      ),
      handler: async (response: {
        razorpay_payment_id: string;
        razorpay_order_id: string;
        razorpay_signature: string;
      }) => {
        paid = true;
        try {
          await publicApi("/payments/verify", {
            method: "POST",
            body: {
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            },
          });
          ga4Purchase({
            transactionId: txn,
            value,
            items,
            eventSlug: analytics?.eventSlug,
            eventSlugs: analytics?.eventSlugs,
          });
          resolve();
        } catch (verifyError) {
          const message =
            verifyError instanceof Error ? verifyError.message : "Payment could not be confirmed";
          ga4PaymentFailed({
            value,
            transactionId: txn,
            reason: message,
            items,
            eventSlug: analytics?.eventSlug,
            eventSlugs: analytics?.eventSlugs,
          });
          reject(new PaymentReceivedError(message));
        }
      },
      modal: {
        ondismiss: () => {
          if (paid) return;
          const message = "Payment was cancelled. Your tickets were not confirmed.";
          ga4PaymentFailed({
            value,
            transactionId: txn,
            reason: message,
            items,
            eventSlug: analytics?.eventSlug,
            eventSlugs: analytics?.eventSlugs,
          });
          reject(new Error(message));
        },
      },
    };

    new Razorpay(options).open();
  });
}