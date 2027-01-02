import {
  PROGRAMME_REGISTRATION_SLUG,
  PROGRAMME_TICKET_SLUG,
  PROGRAMME_WORKSHOP_SLUG,
} from "@/lib/rasa/booking-events";
import { EV, TYPES } from "@/lib/rasa/catalog";
import type { DayId, FestivalEvent } from "@/lib/rasa/types";

const SLUG_TO_CATALOG_ID: Record<string, string> = Object.fromEntries(
  Object.entries({
    ...PROGRAMME_TICKET_SLUG,
    ...PROGRAMME_WORKSHOP_SLUG,
    ...PROGRAMME_REGISTRATION_SLUG,
  }).map(([id, slug]) => [slug, id]),
);

const FOCUS_STORAGE_KEY = "rasa-programme-focus";

type StoredFocus = { focusId: string; day: DayId };

export function dayIdFromIso(iso: string): DayId {
  const ist = new Date(Date.parse(iso) + 330 * 60 * 1000);
  const dateStr = ist.toISOString().slice(0, 10);
  if (dateStr === "2027-01-08") return "fri";
  if (dateStr === "2027-01-09") return "sat";
  return "sun";
}

export function programmeFilterType(
  ty: FestivalEvent["ty"],
  ws?: number,
  eventType?: string | null,
): "work" | "perf" | "well" | "art" | undefined {
  if (eventType === "WORKSHOP" || ty === "work" || ws) return "work";
  if (eventType === "WELLNESS" || ty === "well") return "well";
  if (eventType === "EXHIBITION" || ty === "art") return "art";
  if (eventType === "PERFORMANCE" || ty === "perf") return "perf";
  return undefined;
}

function isValidTypeId(id: string) {
  return TYPES.some(([t]) => t === id);
}

export function catalogueFocusIdFromSlug(slug: string): string {
  return SLUG_TO_CATALOG_ID[slug] ?? slug;
}

export function programmeDayForSlug(slug: string): DayId {
  const catalogId = catalogueFocusIdFromSlug(slug);
  const match = EV.find((event) => event.id === catalogId);
  return match?.d ?? "fri";
}

export function programmeBrowseHref(day: DayId): string {
  return `/events/${day}`;
}

export function stashProgrammeFocus(focusId: string, day: DayId): void {
  try {
    sessionStorage.setItem(FOCUS_STORAGE_KEY, JSON.stringify({ focusId, day } satisfies StoredFocus));
  } catch {
    /* ignore */
  }
}

export function peekProgrammeFocus(day: DayId): string | undefined {
  try {
    const raw = sessionStorage.getItem(FOCUS_STORAGE_KEY);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as StoredFocus;
    if (parsed.day !== day) return undefined;
    return parsed.focusId;
  } catch {
    return undefined;
  }
}

export function clearProgrammeFocus(): void {
  try {
    sessionStorage.removeItem(FOCUS_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

/** Filter pill for a catalogue event id (programme landing). */
export function programmeTypeForFocusId(focusId: string): string {
  const match = EV.find((e) => e.id === focusId);
  if (!match) return "all";
  const ft = programmeFilterType(match.ty, match.ws);
  return ft && isValidTypeId(ft) ? ft : "all";
}

export function programmeLinkForEvent(e: FestivalEvent): { href: string; focusId: string; day: DayId } {
  return { href: programmeBrowseHref(e.d), focusId: e.id, day: e.d };
}

export function programmeLinkForLive(slug: string, startAt: string): { href: string; focusId: string; day: DayId } {
  const day = dayIdFromIso(startAt);
  const focusId = catalogueFocusIdFromSlug(slug);
  return { href: programmeBrowseHref(day), focusId, day };
}