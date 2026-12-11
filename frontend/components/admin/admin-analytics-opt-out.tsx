"use client";

import { useEffect } from "react";

const GA4_ID =
  process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ||
  process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID ||
  "G-J45QZQLTGL";

/**
 * Staff open /admin after browsing the public site — GTM/gtag stay loaded and can still
 * send page_view on History navigations. Hard opt-out while admin UI is mounted.
 */
export function AdminAnalyticsOptOut() {
  useEffect(() => {
    const w = window as unknown as { [key: string]: unknown };

    const disableKey = `ga-disable-${GA4_ID}`;
    const hadGaDisable = w[disableKey];
    w[disableKey] = true;

    return () => {
      if (hadGaDisable === undefined) delete w[disableKey];
      else w[disableKey] = hadGaDisable;
    };
  }, []);

  return null;
}