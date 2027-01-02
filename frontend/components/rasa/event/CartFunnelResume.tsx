"use client";

import { EventsProgram } from "@/components/rasa/EventsProgram";
import { programmeDayForSlug } from "@/lib/rasa/programme-link";

export function CartFunnelResume({
  slugs,
  openCart = true,
}: {
  slugs: string[];
  openCart?: boolean;
}) {
  const day = programmeDayForSlug(slugs[0] ?? "");
  return <EventsProgram day={day} openCartOnMount={openCart} />;
}
