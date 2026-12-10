import { resetGa4VirtualPageTracking } from "@/lib/rasa/ga4-virtual-page";

/** Keep programme/booking popups but show funnel URLs in the browser address bar. */

let savedHref: string | null = null;

/** Day hub and filtered programme URLs — keep hash sync so App Router stays on the same page. */
const PROGRAMME_DAY_RE = /^\/events\/(fri|sat|sun)(\/|$)/;

function isPopupBookingSurface(pathname: string): boolean {
  return PROGRAMME_DAY_RE.test(pathname) || pathname === "/booking" || pathname.startsWith("/booking/");
}

/**
 * Updates the visible URL without mounting a new Next.js route while popups are open.
 * On programme (/events/fri) we encode the funnel path in the hash so App Router stays on the day page.
 */
export function syncBookingFunnelUrl(funnelPath: string) {
  if (typeof window === "undefined" || !funnelPath.startsWith("/")) return;
  if (savedHref === null) {
    savedHref = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  }

  const { pathname, search } = window.location;
  if (isPopupBookingSurface(pathname)) {
    const hashBody = funnelPath.replace(/^\//, "");
    window.history.replaceState(window.history.state, "", `${pathname}${search}#${hashBody}`);
    return;
  }

  window.history.replaceState(window.history.state, "", funnelPath);
}

export function restoreBookingFunnelUrl() {
  if (typeof window === "undefined" || savedHref === null) return;
  window.history.replaceState(window.history.state, "", savedHref);
  savedHref = null;
  resetGa4VirtualPageTracking();
}