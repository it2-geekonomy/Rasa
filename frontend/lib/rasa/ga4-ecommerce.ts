import { byEventId } from "@/lib/rasa/catalog";
import { eventSlugFromCatalogId } from "@/lib/rasa/booking-events";
import type { FestivalEvent } from "@/lib/rasa/types";
import type { BookingLine } from "@/contexts/booking-cart-context";
import { sendGa4Event, pushDataLayerEvent } from "@/lib/rasa/ga4-send";
import { pushGa4VirtualPageView } from "@/lib/rasa/ga4-virtual-page";
import { syncBookingFunnelUrl } from "@/lib/rasa/booking-url-sync";
import { funnelPathForSlugs, type BookingFunnelStep } from "@/lib/rasa/event-routes";

export const GA4_CURRENCY = "INR";

export type Ga4FunnelStep =
  | "view_item_list"
  | "view_item"
  | "select_item"
  | "add_to_cart"
  | "begin_checkout"
  | "payment_initiated"
  | "payment_failed"
  | "purchase";

export type Ga4EcommerceItem = {
  item_id: string;
  item_name: string;
  item_category?: string;
  item_brand?: string;
  price?: number;
  quantity?: number;
  index?: number;
};



type PushOpts = {
  funnelStep?: Ga4FunnelStep;
  /** Single show (legacy); ignored when eventSlugs is set. */
  eventSlug?: string;
  /** All shows in cart or funnel — used for multi-ticket URLs and admin reporting. */
  eventSlugs?: string[];
};

function funnelSlugsFromOpts(opts?: PushOpts): string[] {
  if (opts?.eventSlugs?.length) return opts.eventSlugs;
  if (opts?.eventSlug) return [opts.eventSlug];
  return [];
}

function pushDataLayer(payload: Record<string, unknown>, opts?: PushOpts) {
  if (typeof window === "undefined") return;
  const step = (opts?.funnelStep ?? payload.event) as BookingFunnelStep & Ga4FunnelStep;
  const slugs = funnelSlugsFromOpts(opts);
  const funnelPath = slugs.length ? funnelPathForSlugs(slugs, step) : undefined;
  if (funnelPath) {
    syncBookingFunnelUrl(funnelPath);
    pushGa4VirtualPageView(funnelPath);
  }
  const eventName = String(payload.event ?? "");
  const enriched = {
    ...payload,
    funnel_step: step,
    page_path: funnelPath ?? window.location.pathname,
    event_slug: slugs.length ? slugs.join(",") : opts?.eventSlug,
    event_slugs: slugs.length ? slugs : undefined,
    booking_funnel_path: funnelPath,
  };

  pushDataLayerEvent({ ecommerce: null });
  pushDataLayerEvent(enriched);

  if (eventName) {
    sendGa4Event(eventName, {
      ecommerce: (payload.ecommerce as Record<string, unknown>) ?? undefined,
      funnel_step: step,
      page_path: enriched.page_path,
      event_slug: enriched.event_slug,
      event_slugs: enriched.event_slugs,
      booking_funnel_path: funnelPath,
    });
  }
}

function slugsFromEcommerceItems(items?: Ga4EcommerceItem[]): string[] {
  if (!items?.length) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    if (!item.item_id || seen.has(item.item_id)) continue;
    seen.add(item.item_id);
    out.push(item.item_id);
  }
  return out;
}

function mergePushOpts(items: Ga4EcommerceItem[] | undefined, opts?: Omit<PushOpts, "funnelStep">): PushOpts {
  const fromItems = slugsFromEcommerceItems(items);
  const fromOpts = funnelSlugsFromOpts(opts);
  const eventSlugs = fromOpts.length ? fromOpts : fromItems;
  const eventSlug = opts?.eventSlug ?? (eventSlugs.length === 1 ? eventSlugs[0] : undefined);
  return { ...opts, eventSlug, eventSlugs: eventSlugs.length ? eventSlugs : undefined };
}



function categoryLabel(ty: FestivalEvent["ty"]): string {

  if (ty === "work") return "Workshop";

  if (ty === "well") return "Wellness";

  if (ty === "art") return "Art and food";

  if (ty === "perf") return "Performance";

  return "Event";

}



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

          price: seat.complimentary ? 0 : seat.price,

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

  opts?: Omit<PushOpts, "funnelStep">,

) {

  pushDataLayer(

    {

      event: "view_item_list",

      ecommerce: {

        item_list_id: listId,

        item_list_name: listName,

        items: items.map((item, index) => ({ ...item, index })),

      },

    },

    { funnelStep: "view_item_list", ...opts },

  );

}



export function ga4ViewItem(item: Ga4EcommerceItem, value?: number, opts?: Omit<PushOpts, "funnelStep">) {

  pushDataLayer(

    {

      event: "view_item",

      ecommerce: {

        currency: GA4_CURRENCY,

        value: value ?? (item.price ?? 0) * (item.quantity ?? 1),

        items: [{ ...item, index: 0 }],

      },

    },

    { funnelStep: "view_item", ...opts },

  );

}



export function ga4SelectItem(

  item: Ga4EcommerceItem,

  listId?: string,

  listName?: string,

  opts?: Omit<PushOpts, "funnelStep">,

) {

  pushDataLayer(

    {

      event: "select_item",

      ecommerce: {

        item_list_id: listId,

        item_list_name: listName,

        items: [{ ...item, index: 0 }],

      },

    },

    { funnelStep: "select_item", eventSlug: opts?.eventSlug ?? item.item_id, ...opts },

  );

}



export function ga4AddToCart(items: Ga4EcommerceItem[], value: number, opts?: Omit<PushOpts, "funnelStep">) {

  pushDataLayer(

    {

      event: "add_to_cart",

      ecommerce: {

        currency: GA4_CURRENCY,

        value,

        items: items.map((item, index) => ({ ...item, index })),

      },

    },

    { funnelStep: "add_to_cart", ...mergePushOpts(items, opts) },

  );

}



export function ga4BeginCheckout(items: Ga4EcommerceItem[], value: number, opts?: Omit<PushOpts, "funnelStep">) {

  pushDataLayer(

    {

      event: "begin_checkout",

      ecommerce: {

        currency: GA4_CURRENCY,

        value,

        items: items.map((item, index) => ({ ...item, index })),

      },

    },

    { funnelStep: "begin_checkout", ...mergePushOpts(items, opts) },

  );

}



export function ga4PaymentInitiated(

  opts: {

    value: number;

    transactionId?: string;

    items?: Ga4EcommerceItem[];

  } & Omit<PushOpts, "funnelStep">,

) {

  const { value, transactionId, items, ...rest } = opts;

  pushDataLayer(

    {

      event: "payment_initiated",

      ecommerce: {

        currency: GA4_CURRENCY,

        value,

        transaction_id: transactionId,

        items: items?.map((item, index) => ({ ...item, index })),

      },

    },

    { funnelStep: "payment_initiated", ...mergePushOpts(items, rest) },

  );

}



export function ga4PaymentFailed(

  opts: {

    value?: number;

    transactionId?: string;

    reason?: string;

    items?: Ga4EcommerceItem[];

  } & Omit<PushOpts, "funnelStep">,

) {

  const { value, transactionId, reason, items, ...rest } = opts;

  pushDataLayer(

    {

      event: "payment_failed",

      ecommerce: {

        currency: GA4_CURRENCY,

        value,

        transaction_id: transactionId,

      },

      payment_failure_reason: reason,

    },

    { funnelStep: "payment_failed", ...mergePushOpts(items, rest) },

  );

}



export function ga4Purchase(

  opts: {

    transactionId: string;

    value: number;

    items?: Ga4EcommerceItem[];

  } & Omit<PushOpts, "funnelStep">,

) {

  const { transactionId, value, items, ...rest } = opts;

  pushDataLayer(

    {

      event: "purchase",

      ecommerce: {

        currency: GA4_CURRENCY,

        transaction_id: transactionId,

        value,

        items: items?.map((item, index) => ({ ...item, index })),

      },

    },

    { funnelStep: "purchase", ...mergePushOpts(items, rest) },
  );
}