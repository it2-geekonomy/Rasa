import { Suspense } from "react";
import { PageBody } from "@/components/rasa/motion/PageBody";
import { EventSlugPaymentConfirmation } from "@/components/rasa/event/EventSlugPaymentConfirmation";
import { isProgrammeDaySegment } from "@/lib/rasa/event-routes";
import { notFound } from "next/navigation";

type PageProps = {
  params: Promise<{ segment: string }>;
};

async function EventPaymentConfirmationContent({ params }: PageProps) {
  const { segment } = await params;
  if (isProgrammeDaySegment(segment)) notFound();

  return (
    <PageBody>
      <EventSlugPaymentConfirmation slug={segment} />
    </PageBody>
  );
}

export default function EventPaymentConfirmationPage(props: PageProps) {
  return (
    <Suspense fallback={<p className="px-6 py-12 text-muted">Loading confirmation…</p>}>
      <EventPaymentConfirmationContent {...props} />
    </Suspense>
  );
}