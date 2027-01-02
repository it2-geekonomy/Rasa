import { Suspense } from "react";
import { notFound } from "next/navigation";
import { CartFunnelResume } from "@/components/rasa/event/CartFunnelResume";
import { parseFunnelSlugs } from "@/lib/rasa/event-routes";

type PageProps = {
  params: Promise<{ slugs: string }>;
};

async function CartCheckoutFunnel({ params }: PageProps) {
  const { slugs } = await params;
  const parsed = parseFunnelSlugs(slugs);
  if (!parsed.length) notFound();
  return <CartFunnelResume slugs={parsed} />;
}

export default function CartCheckoutFunnelPage(props: PageProps) {
  return (
    <Suspense fallback={<p className="px-6 py-12 text-muted">Loading checkout…</p>}>
      <CartCheckoutFunnel {...props} />
    </Suspense>
  );
}
