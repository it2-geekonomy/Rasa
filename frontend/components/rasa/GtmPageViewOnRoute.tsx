"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { pushDataLayerEvent } from "@/lib/rasa/ga4-send";
import { isBookingFunnelSyncActive } from "@/lib/rasa/booking-url-sync";

/**
 * Keeps dataLayer aligned with Next.js routes (programme days, booking, etc.).
 * Default GA page views come from GTM; virtual funnel URLs use sendGa4PageView.
 */
export function GtmPageViewOnRoute() {
  const pathname = usePathname();
  const last = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin") || pathname === last.current) return;
    if (isBookingFunnelSyncActive()) return;
    last.current = pathname;

    const page_location = `${window.location.origin}${pathname}${window.location.search}`;
    pushDataLayerEvent({
      event: "page_view",
      page_path: pathname,
      page_location,
      page_title: document.title,
    });
  }, [pathname]);

  return null;
}