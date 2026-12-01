import type { Metadata } from "next";
import { Suspense } from "react";
import { EventsRoute } from "@/components/rasa/EventsRoute";
import { rasaSeo } from "@/lib/rasa/metadata";
import { PageHero } from "@/components/rasa/PageHero";
import type { DayId } from "@/lib/rasa/types";
import { DAYS } from "@/lib/rasa/catalog";

type PageProps = {
  params: Promise<{ day?: string[] }>;
};

export function generateStaticParams() {
  return [{ day: [] }, ...DAYS.map((d) => ({ day: [d.id] }))];
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { day: segments } = await params;
  const raw = segments?.[0];
  if (raw === "fri") return rasaSeo("eventsFri");
  if (raw === "sat") return rasaSeo("eventsSat");
  if (raw === "sun") return rasaSeo("eventsSun");
  return rasaSeo("events");
}

async function EventsPageInner({ params }: PageProps) {
  const { day: segments } = await params;
  const raw = segments?.[0];
  const day = (DAYS.some((d) => d.id === raw) ? raw : "fri") as DayId;
  return <EventsRoute initialDay={day} />;
}

export default function EventsPage({ params }: PageProps) {
  return (
    <Suspense
      fallback={
        <>
          <PageHero title="RASA Festival January 2027" lead="Loading programme…" />
        </>
      }
    >
      <EventsPageInner params={params} />
    </Suspense>
  );
}