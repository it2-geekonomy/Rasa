import { redirect } from "next/navigation";
import { eventPath } from "@/lib/rasa/event-routes";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export default async function BookingSlugPage({ params }: PageProps) {
  const { slug } = await params;
  redirect(eventPath(slug));
}