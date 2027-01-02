import { eventSlugFromCatalogId } from "@/lib/rasa/booking-events";
import type { DayId } from "@/lib/rasa/types";

export const PROGRAMME_DAY_SEGMENTS: DayId[] = ["fri", "sat", "sun"];

export function isProgrammeDaySegment(segment: string): segment is DayId {
  return PROGRAMME_DAY_SEGMENTS.includes(segment as DayId);
}

export function eventPath(slug: string) {
  return `/events/${encodeURIComponent(slug)}`;
}

export function eventCheckoutPath(slug: string) {
  return `/events/${encodeURIComponent(slug)}/checkout`;
}

export function eventPaymentPath(slug: string) {
  return `/events/${encodeURIComponent(slug)}/payment`;
}

export function eventPaymentConfirmationPath(slug: string) {
  return `/events/${encodeURIComponent(slug)}/payment-confirmation`;
}

/** Same paths under /booking for auditorium hub links. */
export function bookingEventPath(slug: string) {
  return `/booking/${encodeURIComponent(slug)}`;
}

export function bookingCheckoutPath(slug: string) {
  return `/booking/${encodeURIComponent(slug)}/checkout`;
}

export function bookingPaymentPath(slug: string) {
  return `/booking/${encodeURIComponent(slug)}/payment`;
}

export function bookingPaymentConfirmationPath(slug: string) {
  return `/booking/${encodeURIComponent(slug)}/payment-confirmation`;
}

export function slugForCatalogId(catalogId: string): string | undefined {
  return eventSlugFromCatalogId(catalogId);
}

export function eventPathForCatalogId(catalogId: string) {
  const slug = slugForCatalogId(catalogId);
  return slug ? eventPath(slug) : null;
}

export function eventCheckoutPathForCatalogId(catalogId: string) {
  const slug = slugForCatalogId(catalogId);
  return slug ? eventCheckoutPath(slug) : null;
}

/** Public slug (or combo id) for one cart line — used in multi-event funnel URLs. */
export function funnelSlugForCartLine(line: { eventId: string }): string | undefined {
  if (line.eventId.startsWith("combo-")) {
    return line.eventId;
  }
  return slugForCatalogId(line.eventId);
}

/** Every distinct show/workshop in the cart, in cart order (for admin-readable URLs + GA4). */
export function eventSlugsFromCartLines(lines: { eventId: string }[]): string[] {
  const seen = new Set<string>();
  const slugs: string[] = [];
  for (const line of lines) {
    const slug = funnelSlugForCartLine(line);
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    slugs.push(slug);
  }
  return slugs;
}

export type BookingFunnelStep =
  | "view_item"
  | "select_item"
  | "add_to_cart"
  | "begin_checkout"
  | "payment_initiated"
  | "payment_failed"
  | "purchase";

function joinFunnelSlugs(slugs: string[]): string {
  return slugs.map((slug) => encodeURIComponent(slug)).join(",");
}

/** Split a funnel path segment such as `show-a,show-b` back into slugs. */
export function parseFunnelSlugs(segment: string): string[] {
  return segment
    .split(",")
    .map((slug) => {
      try {
        return decodeURIComponent(slug.trim());
      } catch {
        return slug.trim();
      }
    })
    .filter(Boolean);
}

/**
 * Virtual funnel URL for GA4 / address bar.
 * Single show: /events/{slug}/checkout/
 * Multi-show cart: /events/checkout/{slug1},{slug2}/ (all tickets listed)
 */
export function funnelPathForSlugs(slugs: string[], step: BookingFunnelStep): string | null {
  if (!slugs.length) return null;

  if (slugs.length === 1) {
    const slug = slugs[0];
    const base = `/events/${encodeURIComponent(slug)}`;
    if (step === "view_item" || step === "select_item") return `${base}/`;
    if (step === "add_to_cart" || step === "begin_checkout") {
      return `${eventCheckoutPath(slug)}/`;
    }
    if (step === "payment_initiated" || step === "payment_failed") {
      return `${eventPaymentPath(slug)}/`;
    }
    if (step === "purchase") return `${eventPaymentConfirmationPath(slug)}/`;
    return `${base}/`;
  }

  const joined = joinFunnelSlugs(slugs);
  if (step === "view_item" || step === "select_item") {
    return `/events/${joined}/`;
  }
  if (step === "add_to_cart" || step === "begin_checkout") {
    return `/events/checkout/${joined}/`;
  }
  if (step === "payment_initiated" || step === "payment_failed") {
    return `/events/payment/${joined}/`;
  }
  if (step === "purchase") return `/events/payment-confirmation/${joined}/`;
  return `/events/checkout/${joined}/`;
}

export function funnelPathForCartLines(
  lines: { eventId: string }[],
  step: BookingFunnelStep = "begin_checkout",
): string | null {
  return funnelPathForSlugs(eventSlugsFromCartLines(lines), step);
}

/** Back-compat for older bundles / HMR — prefer funnelPathForCartLines. */
export function funnelCheckoutPathForCartLines(lines: { eventId: string }[]): string | null {
  return funnelPathForCartLines(lines, "begin_checkout");
}

export const CHECKOUT_PENDING_KEY = "rasa.slug-checkout.pending";