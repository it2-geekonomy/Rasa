import { EV } from "@/lib/rasa/catalog";
import type { FestivalEvent } from "@/lib/rasa/types";

/** Auditorium performances that use the interactive seat map. */
export function isAuditoriumTicketEvent(e: FestivalEvent): boolean {
  return e.v === "Auditorium" && e.ty === "perf";
}

export const AUDITORIUM_TICKET_EVENTS = EV.filter(isAuditoriumTicketEvent);

export function bookingPathForEvent(eventId: string) {
  return `/booking?event=${encodeURIComponent(eventId)}`;
}

/** Programme cards that share one live auditorium session. */
export const PROGRAMME_TICKET_SLUG: Record<string, string> = {
  f5: "three-forces-agam-band",
  s8: "kathak-and-bharatanatyam",
  s14: "dance-alchemy-and-nimishambha",
  s12: "fusion-express",
  u10: "warriors-path-and-mahabharata",
};

/** Workshop cards mapped to their live session slug. */
export const PROGRAMME_WORKSHOP_SLUG: Record<string, string> = {
  s4: "kolu-kalaripayattu",
  s1: "salsa-workshop",
  s1b: "jive-workshop",
  s2a: "sound-healing-session-1",
  s2b: "sound-healing-session-2",
  s3: "art-of-drumming",
  s5: "yoga-raaga",
  u1: "dance-fitness",
  u4: "meipadam-workshop",
  u5: "bharatanatyam-dikshitar-kriti",
  u6: "carving-rhythm-linocut",
  u7: "fusion-culinary-exploration",
  /** Clubbed Amphitheatre ticket: Discussion + Nritya Naada @ ₹499 (book from u8; u9 is included) */
  u8: "interactive-discussion-mahabharata",
};

/** Free-entry programme items that still take registration. */
export const PROGRAMME_REGISTRATION_SLUG: Record<string, string> = {
  f1: "inauguration-and-dance",
  f4: "tandav-art-show",
  s13: "swasti-gallery-art-exhibition",
  u2: "organic-food-breakfast",
  u3: "talk-active-health-longevity",
  u12: "meet-the-rasa-artists",
};

const CATALOG_ID_TO_SLUG: Record<string, string> = {
  ...PROGRAMME_TICKET_SLUG,
  ...PROGRAMME_WORKSHOP_SLUG,
  ...PROGRAMME_REGISTRATION_SLUG,
};

/** Public slug for GA4 `item_id` (programme catalogue ids). */
export function eventSlugFromCatalogId(eventId: string): string | undefined {
  return CATALOG_ID_TO_SLUG[eventId];
}

/** Workshop WhatsApp contact numbers keyed by workshop slug. */
export const WORKSHOP_WHATSAPP_BY_SLUG: Record<string, string> = {
  "kolu-kalaripayattu": "918618512761",
  "salsa-workshop": "919845239123",
  "jive-workshop": "919845239123",
  "dance-fitness": "919845239123",
  "carving-rhythm-linocut": "919686696216",
  "sound-healing-session-1": "919980672201",
  "sound-healing-session-2": "919980672201",
  "meipadam-workshop": "919241715008",
  "bharatanatyam-dikshitar-kriti": "919663727663",
  "fusion-culinary-exploration": "919663727663",
  "art-of-drumming": "919663727663",
  "yoga-raaga": "919663727663",
};

/** Returns a wa.me URL for a workshop slug or programme event ID, if configured. */
export function whatsappHrefForWorkshop(slugOrId?: string | null): string | undefined {
  if (!slugOrId) return undefined;
  const slug = PROGRAMME_WORKSHOP_SLUG[slugOrId] ?? slugOrId;
  const phone = WORKSHOP_WHATSAPP_BY_SLUG[slug];
  return phone ? `https://wa.me/${phone}` : undefined;
}
