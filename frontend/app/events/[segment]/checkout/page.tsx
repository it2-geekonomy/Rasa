import { Suspense } from "react";
import { PageBody } from "@/components/rasa/motion/PageBody";
import { PageHero } from "@/components/rasa/PageHero";
import { EventSlugCheckout } from "@/components/rasa/event/EventSlugCheckout";
import { isProgrammeDaySegment } from "@/lib/rasa/event-routes";
import { notFound } from "next/navigation";

type PageProps = {
  params: Promise<{ segment: string }>;
};

async function EventCheckoutContent({ params }: PageProps) {
  const { segment } = await params;
  if (isProgrammeDaySegment(segment)) notFound();

  return (
    <>
      <PageHero tight title="Checkout" lead="Complete your booking" />
      <PageBody>
        <EventSlugCheckout slug={segment} />
      </PageBody>
    </>
  );
}

export default function EventCheckoutPage(props: PageProps) {
  return (
    <Suspense fallback={<PageHero tight title="Checkout" lead="Loading…" />}>
      <EventCheckoutContent {...props} />
    </Suspense>
  );
}