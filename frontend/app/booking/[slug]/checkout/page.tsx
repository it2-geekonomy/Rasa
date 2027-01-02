import { redirect } from "next/navigation";
import { eventCheckoutPath } from "@/lib/rasa/event-routes";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export default async function BookingSlugCheckoutPage({ params }: PageProps) {
  const { slug } = await params;
  redirect(eventCheckoutPath(slug));
}