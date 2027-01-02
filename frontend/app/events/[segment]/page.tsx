import type { Metadata } from "next";
import { Suspense } from "react";
import { EventsRoute } from "@/components/rasa/EventsRoute";
import { EventSlugDetail } from "@/components/rasa/event/EventSlugDetail";
import { PageBody } from "@/components/rasa/motion/PageBody";
import { PageHero } from "@/components/rasa/PageHero";
import { CartFunnelResume } from "@/components/rasa/event/CartFunnelResume";
import { isProgrammeDaySegment, parseFunnelSlugs } from "@/lib/rasa/event-routes";
import { eventSegmentStaticParams } from "@/lib/rasa/event-slugs";
import { notFound } from "next/navigation";
import { rasaSeo } from "@/lib/rasa/metadata";
import type { DayId } from "@/lib/rasa/types";

type PageProps = {
  params: Promise<{ segment: string }>;
};

export function generateStaticParams() {
  return eventSegmentStaticParams();
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { segment } = await params;
  if (segment === "fri") return rasaSeo("eventsFri");
  if (segment === "sat") return rasaSeo("eventsSat");
  if (segment === "sun") return rasaSeo("eventsSun");
  return {
    title: `RASA Festival · ${segment.replace(/-/g, " ")}`,
  };
}

function SegmentFallback() {
  return <PageHero title="RASA Festival January 2027" lead="Loading…" />;
}

async function EventSegmentContent({ params }: PageProps) {
  const { segment } = await params;

  if (isProgrammeDaySegment(segment)) {
    return <EventsRoute initialDay={segment as DayId} />;
  }

  if (segment.includes(",")) {
    const slugs = parseFunnelSlugs(segment);
    if (!slugs.length) notFound();
    return <CartFunnelResume slugs={slugs} openCart={false} />;
  }

  return (
    <>
      <PageHero tight title="Event" lead="RASA Festival 2027" />
      <PageBody>
        <EventSlugDetail slug={segment} />
      </PageBody>
    </>
  );
}

export default function EventSegmentPage(props: PageProps) {
  return (
    <Suspense fallback={<SegmentFallback />}>
      <EventSegmentContent {...props} />
    </Suspense>
  );
}