"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import {
  eventCheckoutPath,
  eventPath,
} from "@/lib/rasa/event-routes";
import {
  ga4ItemFromEventId,
  ga4SelectItem,
  ga4ViewItem,
} from "@/lib/rasa/ga4-ecommerce";
import { usePublishedEvent } from "@/lib/rasa/use-published-event";
import { btn, btnLine } from "@/lib/rasa/ui";

const when = new Intl.DateTimeFormat("en-IN", {
  weekday: "long",
  day: "numeric",
  month: "long",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});

export function EventSlugDetail({ slug }: { slug: string }) {
  const { event, loading, error } = usePublishedEvent(slug);
  const viewed = useRef(false);

  useEffect(() => {
    if (!event || viewed.current) return;
    viewed.current = true;
    ga4ViewItem(
      ga4ItemFromEventId(event.catalogId, { price: event.sessionPrice, quantity: 1 }),
      event.sessionPrice,
      { eventSlug: slug },
    );
  }, [event, slug]);

  if (loading) {
    return <p className="text-muted">Loading…</p>;
  }
  if (error || !event) {
    return (
      <p className="text-burg">
        {error ?? "Event not found"}.{" "}
        <Link href="/events/fri" className="text-plum underline">
          Back to programme
        </Link>
      </p>
    );
  }

  const checkoutHref = eventCheckoutPath(slug);

  return (
    <article className="mx-auto grid max-w-2xl gap-6">
      <div>
        <p className="font-lab text-xs font-semibold uppercase tracking-wider text-burg">
          {when.format(new Date(event.startAt))}
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold text-plum">{event.title}</h1>
        {event.venueName ? (
          <p className="mt-1 text-sm text-muted">{event.venueName}</p>
        ) : null}
        {event.shortDescription ? (
          <p className="mt-4 text-[0.98rem] leading-relaxed text-ink/90">{event.shortDescription}</p>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-3">
        <Link
          href={checkoutHref}
          className={btn}
          onClick={() => {
            ga4SelectItem(
              ga4ItemFromEventId(event.catalogId, {
                price: event.sessionPrice,
                quantity: 1,
              }),
              `event_${slug}`,
              event.title,
              { eventSlug: slug },
            );
          }}
        >
          {event.sessionPrice > 0 ? "Book tickets" : "Register"}
        </Link>
        <Link href="/events/fri" className={btnLine}>
          Programme
        </Link>
      </div>
    </article>
  );
}