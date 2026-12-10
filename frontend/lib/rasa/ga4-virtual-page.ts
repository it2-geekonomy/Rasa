/**
 * GA4 Realtime "Pages" uses page_view + page_path — not the URL hash (#).
 * Funnel steps on /events/fri use hash in the bar; we send the real funnel path here.
 */

let lastVirtualPath: string | null = null;

export function pushGa4VirtualPageView(funnelPath: string) {
  if (typeof window === "undefined" || !funnelPath.startsWith("/")) return;
  if (funnelPath === lastVirtualPath) return;
  lastVirtualPath = funnelPath;

  const w = window as Window & { dataLayer?: unknown[] };
  w.dataLayer = w.dataLayer || [];
  w.dataLayer.push({
    event: "page_view",
    page_path: funnelPath,
    page_location: `${window.location.origin}${funnelPath}`,
    page_title: document.title,
    booking_funnel_virtual: true,
  });
}

export function resetGa4VirtualPageTracking() {
  lastVirtualPath = null;
}