import { resetGa4VirtualPageTracking } from "@/lib/rasa/ga4-virtual-page";

/** Keep programme/booking popups open while updating the real path (no #) for GA4 & address bar. */

let savedHref: string | null = null;
let savedTemplateKey: string | null = null;
let lastSyncedFunnelPath: string | null = null;

function isCurrentPathFunnelSynced(pathname: string): boolean {
  return Boolean(
    savedTemplateKey &&
      lastSyncedFunnelPath &&
      pathname.replace(/\/+$/, "") === lastSyncedFunnelPath.replace(/\/+$/, ""),
  );
}

export function isBookingFunnelSyncActive(): boolean {
  if (typeof window === "undefined") return false;
  return isCurrentPathFunnelSynced(window.location.pathname);
}

/** Keeps app/template.tsx from remounting the page when replaceState updates the funnel URL. */
export function getStableFunnelTemplateKey(pathname: string): string {
  if (isCurrentPathFunnelSynced(pathname) && savedTemplateKey) {
    return savedTemplateKey;
  }
  return pathname;
}

/**
 * Updates the visible URL with a clean path (no `#`, which GA4 strips)
 * without triggering a Next.js App Router navigation while popups are open.
 */
export function syncBookingFunnelUrl(funnelPath: string) {
  if (typeof window === "undefined" || !funnelPath.startsWith("/")) return;
  if (savedHref === null) {
    savedHref = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    savedTemplateKey = window.location.pathname;
  }
  lastSyncedFunnelPath = funnelPath;

  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (current !== funnelPath) {
    window.history.replaceState(window.history.state, "", funnelPath);
  }
}

export function restoreBookingFunnelUrl() {
  if (typeof window === "undefined") return;
  const target = savedHref;
  savedHref = null;
  lastSyncedFunnelPath = null;
  if (target) {
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (current !== target) {
      window.history.replaceState(window.history.state, "", target);
    }
  }
  savedTemplateKey = null;
  resetGa4VirtualPageTracking();
}
