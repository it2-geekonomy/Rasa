import { redirect } from "next/navigation";
import { eventPaymentPath } from "@/lib/rasa/event-routes";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export default async function BookingSlugPaymentPage({ params }: PageProps) {
  const { slug } = await params;
  redirect(eventPaymentPath(slug));
}