import { sendGa4PageView } from "@/lib/rasa/ga4-send";

/** Dedupe virtual page_path while user stays on the same funnel step URL. */
let lastVirtualPath: string | null = null;

export function pushGa4VirtualPageView(funnelPath: string) {
  if (typeof window === "undefined" || !funnelPath.startsWith("/")) return;
  if (funnelPath === lastVirtualPath) return;
  lastVirtualPath = funnelPath;
  sendGa4PageView(funnelPath);
}

export function resetGa4VirtualPageTracking() {
  lastVirtualPath = null;
}