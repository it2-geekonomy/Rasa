import { redirect } from "next/navigation";
import { eventPaymentConfirmationPath } from "@/lib/rasa/event-routes";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export default async function BookingSlugConfirmationPage({ params }: PageProps) {
  const { slug } = await params;
  redirect(eventPaymentConfirmationPath(slug));
}