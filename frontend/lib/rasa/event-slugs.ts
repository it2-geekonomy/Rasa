import {
  PROGRAMME_REGISTRATION_SLUG,
  PROGRAMME_TICKET_SLUG,
  PROGRAMME_WORKSHOP_SLUG,
} from "@/lib/rasa/booking-events";
import { PROGRAMME_DAY_SEGMENTS } from "@/lib/rasa/event-routes";

export function allPublishedStyleSlugs(): string[] {
  return [
    ...new Set([
      ...Object.values(PROGRAMME_TICKET_SLUG),
      ...Object.values(PROGRAMME_WORKSHOP_SLUG),
      ...Object.values(PROGRAMME_REGISTRATION_SLUG),
    ]),
  ];
}

export function eventSegmentStaticParams() {
  return [
    ...PROGRAMME_DAY_SEGMENTS.map((segment) => ({ segment })),
    ...allPublishedStyleSlugs().map((segment) => ({ segment })),
  ];
}