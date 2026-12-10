"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { discoverGa4MeasurementId, pushDataLayerEvent } from "@/lib/rasa/ga4-send";

/**
 * Keeps default GA page reporting aligned with Next.js routes (programme days, booking, etc.).
 * Funnel checkout paths are handled separately via booking_funnel_page / virtual page_path.
 */
export function GtmPageViewOnRoute() {
  const pathname = usePathname();
  const last = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || pathname === last.current) return;
    last.current = pathname;

    const page_location = `${window.location.origin}${pathname}${window.location.search}`;
    pushDataLayerEvent({
      event: "page_view",
      page_path: pathname,
      page_location,
      page_title: document.title,
    });

    const mid = discoverGa4MeasurementId();
    if (mid && typeof window.gtag === "function") {
      window.gtag("config", mid, {
        page_path: pathname,
        page_location,
        page_title: document.title,
      });
    }
  }, [pathname]);

  return null;
}