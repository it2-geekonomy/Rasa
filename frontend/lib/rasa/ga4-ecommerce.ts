import { byEventId } from "@/lib/rasa/catalog";
import { eventSlugFromCatalogId } from "@/lib/rasa/booking-events";
import type { FestivalEvent } from "@/lib/rasa/types";
import type { BookingLine } from "@/contexts/booking-cart-context";

export const GA4_CURRENCY = "INR";

export type Ga4EcommerceItem = {
  item_id: string;
  item_name: string;
  item_category?: string;
  item_brand?: string;
  price?: number;
  quantity?: number;
  index?: number;
};

function pushDataLayer(payload: Record<string, unknown>) {
  if (typeof window === "undefined") return;
  const w = window as Window & { dataLayer?: unknown[] };
  w.dataLayer = w.dataLayer || [];
  w.dataLayer.push({ ecommerce: null });
  w.dataLayer.push(payload);
}

function categoryLabel(ty: FestivalEvent["ty"]): string {
  if (ty === "work") return "Workshop";
  if (ty === "well") return "Wellness";
  if (ty === "art") return "Art and food";
  if (ty === "perf") return "Performance";
  return "Event";
}

/** Prefer public slug as item_id when available. */
export function ga4ItemIdForEvent(eventId: string): string {
  return eventSlugFromCatalogId(eventId) ?? eventId;
}

export function ga4ItemFromEventId(
  eventId: string,
  opts?: { price?: number; quantity?: number },
): Ga4EcommerceItem {
  const ev = byEventId(eventId);
  const quantity = opts?.quantity ?? 1;
  if (!ev) {
    return {
      item_id: ga4ItemIdForEvent(eventId),
      item_name: eventId,
      quantity,
      price: opts?.price,
    };
  }
  return ga4ItemFromFestivalEvent(ev, opts);
}

export function ga4ItemFromFestivalEvent(
  ev: FestivalEvent,
  opts?: { price?: number; quantity?: number },
): Ga4EcommerceItem {
  return {
    item_id: ga4ItemIdForEvent(ev.id),
    item_name: ev.t,
    item_category: categoryLabel(ev.ty),
    item_brand: "RASA Festival 2027",
    price: opts?.price,
    quantity: opts?.quantity ?? 1,
  };
}

export function ga4ItemsFromCartLines(lines: BookingLine[]): Ga4EcommerceItem[] {
  const items: Ga4EcommerceItem[] = [];
  for (const line of lines) {
    if (line.lineType === "capacity" || line.lineType === "free") {
      const qty = line.quantity ?? 1;
      const price = line.unitPrice ?? 0;
      const row = ga4ItemFromEventId(line.eventId, { price, quantity: qty });
      if (line.title) row.item_name = line.title;
      items.push(row);
      continue;
    }
    for (const seat of line.seats) {
      items.push(
        ga4ItemFromEventId(line.eventId, {
          price: seat.price,
          quantity: 1,
        }),
      );
    }
  }
  return items;
}

export function ga4CartValue(lines: BookingLine[]): number {
  let total = 0;
  for (const line of lines) {
    if (line.lineType === "capacity" || line.lineType === "free") {
      total += (line.quantity ?? 1) * (line.unitPrice ?? 0);
      continue;
    }
    total += line.seats.reduce((s, seat) => s + seat.price, 0);
  }
  return total;
}

export function ga4ViewItemList(
  listId: string,
  listName: string,
  items: Ga4EcommerceItem[],
) {
  pushDataLayer({
    event: "view_item_list",
    ecommerce: {
      item_list_id: listId,
      item_list_name: listName,
      items: items.map((item, index) => ({ ...item, index })),
    },
  });
}

export function ga4ViewItem(item: Ga4EcommerceItem, value?: number) {
  pushDataLayer({
    event: "view_item",
    ecommerce: {
      currency: GA4_CURRENCY,
      value: value ?? (item.price ?? 0) * (item.quantity ?? 1),
      items: [{ ...item, index: 0 }],
    },
  });
}

export function ga4SelectItem(
  item: Ga4EcommerceItem,
  listId?: string,
  listName?: string,
) {
  pushDataLayer({
    event: "select_item",
    ecommerce: {
      item_list_id: listId,
      item_list_name: listName,
      items: [{ ...item, index: 0 }],
    },
  });
}

export function ga4AddToCart(items: Ga4EcommerceItem[], value: number) {
  pushDataLayer({
    event: "add_to_cart",
    ecommerce: {
      currency: GA4_CURRENCY,
      value,
      items: items.map((item, index) => ({ ...item, index })),
    },
  });
}

export function ga4BeginCheckout(items: Ga4EcommerceItem[], value: number) {
  pushDataLayer({
    event: "begin_checkout",
    ecommerce: {
      currency: GA4_CURRENCY,
      value,
      items: items.map((item, index) => ({ ...item, index })),
    },
  });
}

export function ga4PaymentInitiated(opts: {
  value: number;
  transactionId?: string;
  items?: Ga4EcommerceItem[];
}) {
  pushDataLayer({
    event: "payment_initiated",
    ecommerce: {
      currency: GA4_CURRENCY,
      value: opts.value,
      transaction_id: opts.transactionId,
      items: opts.items?.map((item, index) => ({ ...item, index })),
    },
  });
}

export function ga4PaymentFailed(opts: {
  value?: number;
  transactionId?: string;
  reason?: string;
}) {
  pushDataLayer({
    event: "payment_failed",
    ecommerce: {
      currency: GA4_CURRENCY,
      value: opts.value,
      transaction_id: opts.transactionId,
    },
    payment_failure_reason: opts.reason,
  });
}

export function ga4Purchase(opts: {
  transactionId: string;
  value: number;
  items?: Ga4EcommerceItem[];
}) {
  pushDataLayer({
    event: "purchase",
    ecommerce: {
      currency: GA4_CURRENCY,
      transaction_id: opts.transactionId,
      value: opts.value,
      items: opts.items?.map((item, index) => ({ ...item, index })),
    },
  });
}