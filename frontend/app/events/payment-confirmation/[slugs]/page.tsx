import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PageBody } from "@/components/rasa/motion/PageBody";
import { CartFunnelConfirmation } from "@/components/rasa/event/CartFunnelConfirmation";
import { parseFunnelSlugs } from "@/lib/rasa/event-routes";

type PageProps = {
  params: Promise<{ slugs: string }>;
};

async function CartPaymentConfirmationFunnel({ params }: PageProps) {
  const { slugs } = await params;
  const parsed = parseFunnelSlugs(slugs);
  if (!parsed.length) notFound();
  return (
    <PageBody>
      <CartFunnelConfirmation slugs={parsed} />
    </PageBody>
  );
}

export default function CartPaymentConfirmationFunnelPage(props: PageProps) {
  return (
    <Suspense fallback={<p className="px-6 py-12 text-muted">Loading confirmation…</p>}>
      <CartPaymentConfirmationFunnel {...props} />
    </Suspense>
  );
}
