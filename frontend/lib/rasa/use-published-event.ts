"use client";

import { useEffect, useState } from "react";
import { catalogueFocusIdFromSlug } from "@/lib/rasa/programme-link";
import { publicApi } from "@/lib/public-api";

export type PublishedShow = {
  id: string;
  slug: string;
  title: string;
  bookingMode: string;
  shortDescription: string | null;
  sessions: Array<{
    id: string;
    startAt: string;
    endAt: string;
    price: string | number;
    venue: { name: string };
  }>;
};

export type ResolvedPublishedEvent = {
  slug: string;
  catalogId: string;
  title: string;
  bookingMode: string;
  shortDescription: string | null;
  sessionId: string;
  sessionPrice: number;
  venueName: string;
  startAt: string;
  endAt: string;
  isSeatBased: boolean;
};

export function usePublishedEvent(slug: string) {
  const [data, setData] = useState<ResolvedPublishedEvent | null>(null);
  const [shows, setShows] = useState<PublishedShow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancel = false;
    setLoading(true);
    setError(null);
    publicApi<PublishedShow[]>("/events/published")
      .then((rows) => {
        if (cancel) return;
        setShows(rows);
        const show = rows.find((r) => r.slug === slug);
        if (!show) {
          setData(null);
          setError("Event not found");
          return;
        }
        const session = show.sessions[0];
        if (!session) {
          setData(null);
          setError("No session published");
          return;
        }
        setData({
          slug: show.slug,
          catalogId: catalogueFocusIdFromSlug(show.slug),
          title: show.title,
          bookingMode: show.bookingMode,
          shortDescription: show.shortDescription,
          sessionId: session.id,
          sessionPrice: Number(session.price ?? 0),
          venueName: session.venue?.name ?? "",
          startAt: session.startAt,
          endAt: session.endAt,
          isSeatBased: show.bookingMode === "SEAT_BASED",
        });
      })
      .catch((caught) => {
        if (!cancel) setError(caught instanceof Error ? caught.message : "Could not load event");
      })
      .finally(() => {
        if (!cancel) setLoading(false);
      });
    return () => {
      cancel = true;
    };
  }, [slug]);

  return { event: data, shows, loading, error };
}