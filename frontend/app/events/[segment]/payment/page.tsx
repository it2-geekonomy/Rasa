import { Suspense } from "react";
import { PageBody } from "@/components/rasa/motion/PageBody";
import { EventSlugPayment } from "@/components/rasa/event/EventSlugPayment";
import { isProgrammeDaySegment } from "@/lib/rasa/event-routes";
import { notFound } from "next/navigation";

type PageProps = {
  params: Promise<{ segment: string }>;
};

async function EventPaymentContent({ params }: PageProps) {
  const { segment } = await params;
  if (isProgrammeDaySegment(segment)) notFound();

  return (
    <PageBody>
      <EventSlugPayment slug={segment} />
    </PageBody>
  );
}

export default function EventPaymentPage(props: PageProps) {
  return (
    <Suspense fallback={<p className="px-6 py-12 text-muted">Loading payment…</p>}>
      <EventPaymentContent {...props} />
    </Suspense>
  );
}