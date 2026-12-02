"use client";

import type { DayId } from "@/lib/rasa/types";
import { EventsProgram } from "./EventsProgram";

export function EventsRoute({ initialDay }: { initialDay: DayId }) {
  return <EventsProgram day={initialDay} />;
}