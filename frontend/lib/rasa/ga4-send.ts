/**
 * Booking analytics: GTM is already connected (site page views prove it).
 * We push standard dataLayer objects + gtag() so the same GA4 tag receives funnel + ecommerce hits.
 */

type GtagFn = (...args: unknown[]) => void;

declare global {
  interface Window {
    __RASA_GA_MEASUREMENT_ID?: string;
    dataLayer?: unknown[];
    gtag?: GtagFn;
  }
}

type PendingPage = { kind: "page"; pagePath: string; title?: string };
type PendingEvent = { kind: "event"; eventName: string; params: Record<string, unknown> };
type PendingHit = PendingPage | PendingEvent;

const pending: PendingHit[] = [];
let gtmWatchStarted = false;

function readEnvMeasurementId(): string | undefined {
  for (const raw of [
    process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID,
    process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID,
  ]) {
    const id = raw?.trim();
    if (id?.startsWith("G-")) return id;
  }
  return undefined;
}

/** G- id from GTM-injected gtag.js (same stream that already sends /events/fri page views). */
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

function flushPending() {
  while (pending.length) {
    const hit = pending.shift();
    if (!hit) break;
    if (hit.kind === "page") sendGa4PageView(hit.pagePath, hit.title);
    else sendGa4Event(hit.eventName, hit.params);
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
      flushPending();
    } else if (attempts >= 40) {
      window.clearInterval(timer);
      flushPending();
    }
  }, 250);
}

export function pushDataLayerEvent(payload: Record<string, unknown>) {
  if (typeof window === "undefined") return;
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push(payload);
}

/** Virtual funnel URL for GA4 Realtime (address-bar # is ignored by GA). */
export function sendGa4PageView(pagePath: string, title?: string) {
  if (typeof window === "undefined" || !pagePath.startsWith("/")) return;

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
    pending.push({ kind: "page", pagePath, title });
    watchForGtmMeasurementId();
    return;
  }

  // Sends a page_view to the same GA4 property GTM already uses.
  gtag("config", mid, {
    page_path: pagePath,
    page_location,
    page_title,
  });
}

export function sendGa4Event(
  eventName: string,
  params: Record<string, unknown> & { ecommerce?: Record<string, unknown> },
) {
  const { ecommerce, funnel_step, page_path, event_slug, event_slugs, booking_funnel_path } =
    params;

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
    pending.push({ kind: "event", eventName, params });
    watchForGtmMeasurementId();
    return;
  }

  gtag("event", eventName, { send_to: mid, ...body });
}