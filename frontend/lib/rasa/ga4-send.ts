/**
 * Booking analytics: GTM is already connected (site page views prove it).
 * Pushes dataLayer events for the container; optional direct gtag when a G- id exists.
 */

type GtagFn = (...args: unknown[]) => void;

declare global {
  interface Window {
    __RASA_GA_MEASUREMENT_ID?: string;
    __RASA_GA_DISCOVERY_DONE?: boolean;
    dataLayer?: unknown[];
    gtag?: GtagFn;
  }
}

type PendingPage = { kind: "page"; pagePath: string; title?: string };
type PendingEvent = { kind: "event"; eventName: string; params: Record<string, unknown> };
type PendingHit = PendingPage | PendingEvent;

const pending: PendingHit[] = [];
const pendingKeys = new Set<string>();
let gtmWatchStarted = false;
let flushInProgress = false;

const DEFAULT_GA4_MEASUREMENT_ID = "G-J45QZQLTGL";

function readEnvMeasurementId(): string | undefined {
  for (const raw of [
    process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID,
    process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID,
  ]) {
    const id = raw?.trim();
    if (id?.startsWith("G-")) return id;
  }
  return DEFAULT_GA4_MEASUREMENT_ID;
}

/** G- id from env or GTM-injected gtag.js (optional — GTM-only sites may never have one). */
export function discoverGa4MeasurementId(): string | undefined {
  if (typeof window === "undefined") return readEnvMeasurementId();
  const cached = window.__RASA_GA_MEASUREMENT_ID?.trim();
  if (cached?.startsWith("G-")) return cached;

  const env = readEnvMeasurementId();
  if (env) {
    window.__RASA_GA_MEASUREMENT_ID = env;
    return env;
  }

  for (const script of document.scripts) {
    if (!script.src.includes("googletagmanager.com/gtag/js")) continue;
    const match = script.src.match(/[?&]id=(G-[A-Z0-9]+)/i);
    if (match) {
      window.__RASA_GA_MEASUREMENT_ID = match[1];
      return match[1];
    }
  }
  return undefined;
}

function markDiscoveryDone() {
  if (typeof window !== "undefined") window.__RASA_GA_DISCOVERY_DONE = true;
}

function discoveryFinished(): boolean {
  return typeof window !== "undefined" && Boolean(window.__RASA_GA_DISCOVERY_DONE);
}

function gtag(...args: unknown[]) {
  if (typeof window === "undefined") return;
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== "function") {
    window.gtag = function gtagShim(...inner: unknown[]) {
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer?.push(inner);
    };
  }
  window.gtag!(...args);
}

function queueHit(hit: PendingHit) {
  const key =
    hit.kind === "page"
      ? `page:${hit.pagePath}`
      : `event:${hit.eventName}:${JSON.stringify(hit.params)}`;
  if (pendingKeys.has(key) || pending.length >= 64) return;
  pendingKeys.add(key);
  pending.push(hit);
}

function flushPending() {
  if (flushInProgress) return;
  flushInProgress = true;
  try {
    while (pending.length) {
      const hit = pending.shift();
      if (!hit) break;
      if (hit.kind === "page") {
        pendingKeys.delete(`page:${hit.pagePath}`);
        sendGa4PageView(hit.pagePath, hit.title, { allowQueue: false });
      } else {
        pendingKeys.delete(`event:${hit.eventName}:${JSON.stringify(hit.params)}`);
        sendGa4Event(hit.eventName, hit.params, { allowQueue: false });
      }
    }
  } finally {
    flushInProgress = false;
  }
}

function watchForGtmMeasurementId() {
  if (gtmWatchStarted || typeof window === "undefined") return;
  gtmWatchStarted = true;
  let attempts = 0;
  const timer = window.setInterval(() => {
    attempts += 1;
    if (discoverGa4MeasurementId()) {
      window.clearInterval(timer);
      markDiscoveryDone();
      flushPending();
    } else if (attempts >= 40) {
      window.clearInterval(timer);
      markDiscoveryDone();
      flushPending();
    }
  }, 250);
}

function isAdminRoute(): boolean {
  return typeof window !== "undefined" && window.location.pathname.startsWith("/admin");
}

export function pushDataLayerEvent(payload: Record<string, unknown>) {
  if (typeof window === "undefined" || isAdminRoute()) return;
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push(payload);
}

type SendOpts = { allowQueue?: boolean };

/** Virtual funnel URL for GA4 Realtime (address-bar # is ignored by GA). */
export function sendGa4PageView(pagePath: string, title?: string, opts?: SendOpts) {
  if (typeof window === "undefined" || isAdminRoute() || !pagePath.startsWith("/")) return;

  const allowQueue = opts?.allowQueue !== false;
  const page_location = `${window.location.origin}${pagePath}`;
  const page_title = title ?? document.title;
  const pagePayload = {
    page_path: pagePath,
    page_location,
    page_title,
    booking_funnel_virtual: true,
  };

  pushDataLayerEvent({ event: "page_view", ...pagePayload });
  pushDataLayerEvent({ event: "booking_funnel_page", ...pagePayload });

  const mid = discoverGa4MeasurementId();
  if (!mid) {
    if (allowQueue && !discoveryFinished()) {
      queueHit({ kind: "page", pagePath, title });
      watchForGtmMeasurementId();
    }
    return;
  }

  gtag("event", "page_view", {
    send_to: mid,
    page_path: pagePath,
    page_location,
    page_title,
  });
}

export function sendGa4Event(
  eventName: string,
  params: Record<string, unknown> & { ecommerce?: Record<string, unknown> },
  opts?: SendOpts,
) {
  if (isAdminRoute()) return;
  const allowQueue = opts?.allowQueue !== false;
  const { ecommerce, funnel_step, page_path, event_slug, event_slugs, booking_funnel_path } = params;

  const body: Record<string, unknown> = {};
  if (funnel_step) body.funnel_step = funnel_step;
  if (page_path) body.page_path = page_path;
  if (event_slug) body.event_slug = event_slug;
  if (event_slugs) body.event_slugs = event_slugs;
  if (booking_funnel_path) body.booking_funnel_path = booking_funnel_path;
  if (ecommerce) Object.assign(body, ecommerce);

  pushDataLayerEvent({ event: eventName, ...body });

  const mid = discoverGa4MeasurementId();
  if (!mid) {
    if (allowQueue && !discoveryFinished()) {
      queueHit({ kind: "event", eventName, params });
      watchForGtmMeasurementId();
    }
    return;
  }

  gtag("event", eventName, { send_to: mid, ...body });
}