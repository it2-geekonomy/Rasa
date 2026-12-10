"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, clearAdminApiCache } from "@/lib/admin/api";
import { useAdmin } from "./admin-gate";
import { Notice, Panel, primaryButtonClass, quietButtonClass } from "./ui";

type RangeKey = "today" | "7d" | "28d" | "90d";

type Ga4Payload = {
  configured: boolean;
  gtmContainerId: string;
  propertyId: string | null;
  range: RangeKey;
  fetchedAt: string;
  missing?: string[];
  error?: string;
  realtime?: {
    activeUsers: number;
    screenPageViews: number;
    newUsers?: number;
    sessions?: number;
    engagements?: number;
    scrolls?: number;
    activePages: Array<{ page: string; activeUsers: number; screenPageViews: number }>;
    devices: Array<{ device: string; activeUsers: number; screenPageViews: number }>;
    locations: Array<{ city: string; country: string; activeUsers: number }>;
    events?: Array<{ eventName: string; count: number }>;
    timeline: Array<{ minute: string; activeUsers: number; screenPageViews: number }>;
  };
  totals?: {
    activeUsers: number;
    totalUsers: number;
    newUsers: number;
    sessions: number;
    screenPageViews: number;
    averageSessionDuration: number;
    bounceRate: number;
  };
  daily?: Array<{
    date: string;
    activeUsers: number;
    sessions: number;
    screenPageViews: number;
  }>;
  topPages?: Array<{
    path: string;
    title: string;
    screenPageViews: number;
    activeUsers: number;
    averageSessionDuration: number;
    bounceRate: number;
  }>;
  channels?: Array<{
    channel: string;
    sessions: number;
    activeUsers: number;
    newUsers: number;
  }>;
  devices?: Array<{
    device: string;
    sessions: number;
    activeUsers: number;
  }>;
  locations?: Array<{
    city: string;
    country: string;
    activeUsers: number;
    sessions: number;
  }>;
  bookingFunnel?: Array<{
    eventName: string;
    count: number;
    realtimeCount: number;
  }>;
  itemFunnel?: Array<{
    itemId: string;
    itemName: string;
    clicked: number;
    viewed: number;
    addedToCart: number;
    checkedOut: number;
    purchased: number;
    revenue: number;
  }>;
  eventUrlFunnel?: Array<{
    slug: string;
    opened: number;
    checkout: number;
    payment: number;
    completed: number;
    users: number;
  }>;
};

const BOOKING_FUNNEL_STEPS: Array<{
  eventName: string;
  title: string;
  description: string;
}> = [
  {
    eventName: "view_item_list",
    title: "View item list",
    description: "Programme, workshops, or ticket list shown",
  },
  {
    eventName: "select_item",
    title: "Select item",
    description: "Guest chose a specific show or session",
  },
  {
    eventName: "view_item",
    title: "View item",
    description: "Seat map or pass sheet opened (/events/{slug}/)",
  },
  {
    eventName: "add_to_cart",
    title: "Add to cart",
    description: "Seats or tickets added to cart",
  },
  {
    eventName: "begin_checkout",
    title: "Begin checkout",
    description: "Checkout started (/events/{slug}/checkout/)",
  },
  {
    eventName: "payment_initiated",
    title: "Payment initiated",
    description: "Razorpay screen opened (/events/{slug}/payment/)",
  },
  {
    eventName: "payment_failed",
    title: "Payment failed",
    description: "Payment cancelled or could not be verified",
  },
  {
    eventName: "purchase",
    title: "Purchase",
    description: "Confirmed (/events/{slug}/payment-confirmation/)",
  },
];

const RANGES: Array<{ id: RangeKey; label: string }> = [
  { id: "today", label: "Today" },
  { id: "7d", label: "7 days" },
  { id: "28d", label: "28 days" },
  { id: "90d", label: "90 days" },
];

function fmtDuration(seconds: number) {
  const s = Math.max(0, Math.round(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return mins > 0 ? `${mins}m ${rem}s` : `${rem}s`;
}

function fmtPercent(rate: number) {
  return `${(rate * 100).toFixed(1)}%`;
}

function fmtNum(n: number) {
  return new Intl.NumberFormat("en-IN").format(Math.round(n));
}

function fmtInr(n: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Math.round(n));
}

function formatEventSlugTitle(slug: string) {
  return slug
    .split("-")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function fmtShortDate(iso: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
}

export function AnalyticsScreen() {
  const { token } = useAdmin();
  const [range, setRange] = useState<RangeKey>("28d");
  const [data, setData] = useState<Ga4Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);
  const [eventView, setEventView] = useState<"urls" | "items">("urls");

  const fetchReport = useCallback(
    async (selectedRange: RangeKey, forceRefresh = false) => {
      if (forceRefresh) clearAdminApiCache();
      const qs = `range=${selectedRange}${forceRefresh ? "&refresh=1" : ""}`;
      return api<{ data: Ga4Payload }>(`/admin/analytics/ga4?${qs}`, {
        token,
        fresh: forceRefresh,
      });
    },
    [token],
  );

  const load = useCallback(
    async (selectedRange: RangeKey, forceRefresh = false) => {
      setLoading(true);
      setError("");
      try {
        const res = await fetchReport(selectedRange, forceRefresh);
        setData(res.data);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Could not load analytics data");
      } finally {
        setLoading(false);
      }
    },
    [fetchReport],
  );

  useEffect(() => {
    let cancelled = false;
    void fetchReport(range, false)
      .then((res) => {
        if (cancelled) return;
        setError("");
        setData(res.data);
      })
      .catch((caught) => {
        if (cancelled) return;
        setError(caught instanceof Error ? caught.message : "Could not load analytics data");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [range, fetchReport]);

  const handleRangeChange = (nextRange: RangeKey) => {
    if (nextRange === range) return;
    setLoading(true);
    setError("");
    setRange(nextRange);
  };

  const daily = data?.daily ?? [];
  const hasHistorical = daily.length > 0 || (data?.totals?.screenPageViews ?? 0) > 0;
  const realtimeTimeline = data?.realtime?.timeline ?? [];
  const chartPoints = hasHistorical
    ? daily.map((d) => ({
        key: d.date,
        label: fmtShortDate(d.date),
        views: d.screenPageViews,
        secondary: d.sessions,
        secondaryLabel: "sessions",
        users: d.activeUsers,
      }))
    : realtimeTimeline.map((t) => ({
        key: t.minute,
        label: t.minute,
        views: t.screenPageViews,
        secondary: t.activeUsers,
        secondaryLabel: "users",
        users: t.activeUsers,
      }));
  const maxViews = useMemo(
    () => Math.max(1, ...chartPoints.map((d) => d.views)),
    [chartPoints],
  );
  const activePoint =
    chartPoints.find((d) => d.key === hoveredDay) ?? chartPoints[chartPoints.length - 1] ?? null;

  const effectiveDevices = useMemo(() => {
    if ((data?.devices ?? []).length > 0) {
      return (data?.devices ?? []).map((d) => ({
        device: d.device,
        count: d.sessions,
        unit: "sessions",
      }));
    }
    return (data?.realtime?.devices ?? []).map((d) => ({
      device: d.device,
      count: d.activeUsers,
      unit: "active users",
    }));
  }, [data?.devices, data?.realtime?.devices]);

  const effectiveLocations = useMemo(() => {
    if ((data?.locations ?? []).length > 0) {
      return data?.locations ?? [];
    }
    return (data?.realtime?.locations ?? []).map((l) => ({
      city: l.city,
      country: l.country,
      activeUsers: l.activeUsers,
      sessions: l.activeUsers,
    }));
  }, [data?.locations, data?.realtime?.locations]);

  const totalDeviceCount = useMemo(
    () => effectiveDevices.reduce((sum, d) => sum + d.count, 0),
    [effectiveDevices],
  );
  const totalChannelSessions = useMemo(
    () => (data?.channels ?? []).reduce((sum, c) => sum + c.sessions, 0),
    [data?.channels],
  );

  const eventUrlRows = data?.eventUrlFunnel ?? [];
  const itemFunnelRows = data?.itemFunnel ?? [];
  const activeEventView =
    eventUrlRows.length > 0 && itemFunnelRows.length > 0
      ? eventView
      : eventUrlRows.length > 0
        ? "urls"
        : "items";

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-lab text-xs tracking-[0.16em] text-muted uppercase">
            Google Analytics 4 · {data?.gtmContainerId ?? "GTM-M8KKSX3F"}
          </p>
          <h1 className="font-display text-3xl text-plum">Traffic &amp; GA4 Analytics</h1>
          {data?.propertyId ? (
            <p className="mt-0.5 text-xs text-muted">
              GA4 Property {data.propertyId} · Updated{" "}
              {new Date(data.fetchedAt).toLocaleTimeString("en-IN", {
                hour: "numeric",
                minute: "2-digit",
              })}
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-rasa border border-line bg-white p-0.5 text-xs">
            {RANGES.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => handleRangeChange(r.id)}
                className={`rounded-[9px] px-3 py-1.5 font-medium transition ${
                  range === r.id ? "bg-plum text-white" : "text-muted hover:text-plum"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => void load(range, true)}
            disabled={loading}
            className={quietButtonClass}
          >
            {loading ? "Loading…" : "Refresh"}
          </button>
        </div>
      </div>

      {error ? <Notice>{error}</Notice> : null}

      {loading && !data ? (
        <Panel title="Loading GA4 report">
          <p className="text-sm text-muted">Fetching Google Analytics 4 traffic data…</p>
        </Panel>
      ) : null}

      {data && !data.configured ? (
        <Panel title="Connect Google Analytics 4 Data API">
          <div className="grid gap-4 text-sm text-ink">
            <div className="flex flex-wrap items-center gap-2 rounded-rasa border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
              <span className="inline-block size-2 rounded-full bg-emerald-600" />
              <span>
                Tag container <strong>{data.gtmContainerId}</strong> is active across all site pages. To
                display live GA4 traffic reports inside this dashboard, add your GA4 Data API credentials
                on the backend server.
              </span>
            </div>

            {data.missing?.length ? (
              <p className="text-xs text-burg">
                Missing environment variables in <code>backend/.env</code>:{" "}
                <strong>{data.missing.join(", ")}</strong>
              </p>
            ) : null}

            <ol className="grid list-decimal gap-2 pl-5 text-sm text-muted">
              <li>
                In <strong>Google Cloud Console</strong>, enable the{" "}
                <strong>Google Analytics Data API</strong> and create a <strong>Service Account</strong>{" "}
                with a JSON key.
              </li>
              <li>
                In <strong>Google Analytics → Admin → Property Access Management</strong>, add that
                service account email (<code>...iam.gserviceaccount.com</code>) with{" "}
                <strong>Viewer</strong> role.
              </li>
              <li>
                Add these variables to <code>backend/.env</code> (and restart <code>rasa-backend</code>):
              </li>
            </ol>

            <pre className="overflow-x-auto rounded-rasa border border-line bg-tint p-3.5 font-mono text-xs text-plum">
{`GA4_PROPERTY_ID=123456789
GA4_CLIENT_EMAIL=ga4-reader@your-project.iam.gserviceaccount.com
GA4_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\\n...\\n-----END PRIVATE KEY-----\\n"`}
            </pre>

            <div>
              <button
                type="button"
                onClick={() => void load(range, true)}
                disabled={loading}
                className={primaryButtonClass}
              >
                {loading ? "Checking…" : "Test GA4 connection"}
              </button>
            </div>
          </div>
        </Panel>
      ) : null}

      {data?.configured && data.error ? (
        <Panel title="Could not query GA4 property">
          <Notice>{data.error}</Notice>
          <p className="mt-3 text-xs text-muted">
            Verify that <strong>Google Analytics Data API</strong> is enabled in Google Cloud and the
            service account has at least <strong>Viewer</strong> permission on GA4 Property{" "}
            <code>{data.propertyId}</code>.
          </p>
        </Panel>
      ) : null}

      {data?.configured && data.totals ? (
        <>
          {/* Realtime bar */}
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-rasa border border-emerald-200 bg-white px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span className="relative flex size-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                <span className="relative inline-flex size-2.5 rounded-full bg-emerald-600" />
              </span>
              <span className="text-sm font-medium text-plum">
                <strong className="font-display text-lg text-emerald-700 tabular-nums">
                  {fmtNum(data.realtime?.activeUsers ?? 0)}
                </strong>{" "}
                active visitors right now.
              </span>
            </div>
            {data.realtime?.activePages.length ? (
              <div className="flex flex-wrap gap-1.5 text-xs">
                {data.realtime.activePages.slice(0, 4).map((p) => (
                  <span
                    key={p.page}
                    className="rounded-full border border-line bg-tint px-2.5 py-0.5 text-plum"
                  >
                    {p.page} · <strong>{p.activeUsers}</strong>
                  </span>
                ))}
              </div>
            ) : null}
          </section>

          {/* KPI cards */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
            <MetricCard
              label={hasHistorical ? "Active users" : "Active users (30m)"}
              value={fmtNum(
                hasHistorical ? data.totals.activeUsers : (data.realtime?.activeUsers ?? 0),
              )}
            />
            <MetricCard
              label={hasHistorical ? "New users" : "New visits (30m)"}
              value={fmtNum(
                hasHistorical ? data.totals.newUsers : (data.realtime?.newUsers ?? 0),
              )}
            />
            <MetricCard
              label={hasHistorical ? "Sessions" : "Sessions (30m)"}
              value={fmtNum(
                hasHistorical ? data.totals.sessions : (data.realtime?.sessions ?? 0),
              )}
            />
            <MetricCard
              label={hasHistorical ? "Page views" : "Page views (30m)"}
              value={fmtNum(
                hasHistorical
                  ? data.totals.screenPageViews
                  : (data.realtime?.screenPageViews ?? 0),
              )}
            />
            <MetricCard
              label={hasHistorical ? "Avg. session" : "Engagements (30m)"}
              value={
                hasHistorical
                  ? fmtDuration(data.totals.averageSessionDuration)
                  : fmtNum(data.realtime?.engagements ?? 0)
              }
            />
            <MetricCard
              label={hasHistorical ? "Bounce rate" : "Scrolls (30m)"}
              value={
                hasHistorical
                  ? fmtPercent(data.totals.bounceRate)
                  : fmtNum(data.realtime?.scrolls ?? 0)
              }
            />
          </div>

          <Panel title="Booking funnel">
            <p className="mb-4 text-sm text-muted">
              Ecommerce steps reported by GA4 for the selected date range.               Site traffic uses {data.gtmContainerId}; booking steps push{" "}
              <code className="text-xs">booking_funnel_page</code> and ecommerce events to the same{" "}
              <code className="text-xs">dataLayer</code> with funnel{" "}
              <code className="text-xs">page_path</code> (not the browser{" "}
              <code className="text-xs">#</code> hash). Optional GTM trigger: Custom Event{" "}
              <code className="text-xs">booking_funnel_page</code> → GA4 Event{" "}
              <code className="text-xs">page_view</code>.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-xs text-muted">
                    <th className="py-2 pr-3 font-medium">Step</th>
                    <th className="hidden py-2 pr-3 font-medium sm:table-cell">What it means</th>
                    <th className="py-2 px-3 text-right font-medium">Events</th>
                    <th className="hidden py-2 px-3 text-right font-medium md:table-cell">Drop-off</th>
                    <th className="py-2 pl-3 text-right font-medium">Last 30 min</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {BOOKING_FUNNEL_STEPS.map((step, index) => {
                    const row = (data.bookingFunnel ?? []).find(
                      (e) => e.eventName === step.eventName,
                    );
                    const count = row?.count ?? 0;
                    const live = row?.realtimeCount ?? 0;
                    const prevStep = BOOKING_FUNNEL_STEPS[index - 1];
                    const prevCount = prevStep
                      ? (data.bookingFunnel ?? []).find((e) => e.eventName === prevStep.eventName)
                          ?.count ?? 0
                      : 0;
                    const dropOff =
                      prevCount > 0 ? Math.max(0, 100 - Math.round((count / prevCount) * 100)) : null;
                    const topCount = (data.bookingFunnel ?? []).find(
                      (e) => e.eventName === "view_item_list",
                    )?.count ?? 0;
                    const toPurchase =
                      step.eventName === "purchase" && topCount > 0
                        ? Math.round((count / topCount) * 100)
                        : null;
                    const maxCount = Math.max(
                      1,
                      ...(data.bookingFunnel ?? []).map((x) =>
                        x.count > 0 ? x.count : x.realtimeCount,
                      ),
                    );
                    const barVal = count > 0 ? count : live;
                    const share = barVal > 0 ? Math.round((barVal / maxCount) * 100) : 0;
                    return (
                      <tr key={step.eventName}>
                        <td className="py-3 pr-3">
                          <div className="flex items-start gap-2.5">
                            <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-tint font-lab text-[11px] font-bold text-plum">
                              {index + 1}
                            </span>
                            <div>
                              <p className="font-medium text-plum">{step.title}</p>
                              <p className="mt-0.5 text-xs text-muted sm:hidden">{step.description}</p>
                              <div className="mt-1.5 h-1.5 w-full max-w-[140px] overflow-hidden rounded-full bg-tint">
                                <div
                                  className={`h-full rounded-full ${
                                    step.eventName === "purchase"
                                      ? "bg-emerald-600"
                                      : step.eventName === "payment_failed"
                                        ? "bg-burg/70"
                                        : "bg-plum/80"
                                  }`}
                                  style={{ width: `${share > 0 ? Math.max(share, 8) : 0}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="hidden py-3 pr-3 text-xs text-muted sm:table-cell">
                          {step.description}
                        </td>
                        <td className="px-3 py-3 text-right font-semibold tabular-nums text-plum">
                          {fmtNum(count)}
                          {toPurchase != null ? (
                            <span className="mt-0.5 block text-[11px] font-normal text-muted">
                              {toPurchase}% of list views
                            </span>
                          ) : null}
                        </td>
                        <td className="hidden px-3 py-3 text-right tabular-nums text-muted md:table-cell">
                          {dropOff != null ? `${dropOff}%` : "—"}
                        </td>
                        <td className="py-3 pl-3 text-right tabular-nums text-muted">
                          {live > 0 ? (
                            <span className="font-medium text-emerald-700">{fmtNum(live)}</span>
                          ) : (
                            "—"
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>

          {/* Event-Wise Nested URL & Ecommerce Item Breakdown */}
          <Panel title="Event-wise booking & drop-off">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-muted">
                Tracks each show/workshop through{" "}
                <code>/events/&lt;slug&gt;/</code> → <code>/checkout/</code> →{" "}
                <code>/payment/</code> → <code>/payment-confirmation/</code>.
              </p>
              {eventUrlRows.length > 0 && itemFunnelRows.length > 0 ? (
                <div className="inline-flex rounded-rasa border border-line bg-white p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setEventView("urls")}
                    className={`rounded-[8px] px-2.5 py-1 font-medium transition ${
                      activeEventView === "urls"
                        ? "bg-plum text-white"
                        : "text-muted hover:text-plum"
                    }`}
                  >
                    Nested URLs (/events/…)
                  </button>
                  <button
                    type="button"
                    onClick={() => setEventView("items")}
                    className={`rounded-[8px] px-2.5 py-1 font-medium transition ${
                      activeEventView === "items"
                        ? "bg-plum text-white"
                        : "text-muted hover:text-plum"
                    }`}
                  >
                    Ecommerce Items
                  </button>
                </div>
              ) : null}
            </div>

            {activeEventView === "urls" && eventUrlRows.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-line text-xs text-muted">
                      <th className="py-2 pr-3 font-medium">Event (/events/…)</th>
                      <th className="px-3 py-2 text-right font-medium">Opened</th>
                      <th className="px-3 py-2 text-right font-medium">Checkout</th>
                      <th className="px-3 py-2 text-right font-medium">Payment</th>
                      <th className="px-3 py-2 text-right font-medium">Completed</th>
                      <th className="py-2 pl-3 text-right font-medium">Left without paying</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {eventUrlRows.map((row) => {
                      const baseline = Math.max(row.opened, row.checkout, row.payment);
                      const leftCount = Math.max(0, baseline - row.completed);
                      const dropOffPct =
                        baseline > 0 ? Math.round((leftCount / baseline) * 100) : 0;
                      return (
                        <tr key={row.slug}>
                          <td className="py-2.5 pr-3">
                            <p className="font-medium text-plum">
                              {formatEventSlugTitle(row.slug)}
                            </p>
                            <p className="text-xs text-muted">/events/{row.slug}/</p>
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-plum">
                            {fmtNum(row.opened)}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-muted">
                            {fmtNum(row.checkout)}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-muted">
                            {fmtNum(row.payment)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-emerald-700">
                            {fmtNum(row.completed)}
                          </td>
                          <td className="py-2.5 pl-3 text-right tabular-nums text-burg">
                            {baseline > 0 ? `${fmtNum(leftCount)} (${dropOffPct}%)` : "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : itemFunnelRows.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-line text-xs text-muted">
                      <th className="py-2 pr-3 font-medium">Show / Workshop</th>
                      <th className="px-3 py-2 text-right font-medium">Clicked</th>
                      <th className="px-3 py-2 text-right font-medium">Viewed seat map</th>
                      <th className="px-3 py-2 text-right font-medium">Added to cart</th>
                      <th className="px-3 py-2 text-right font-medium">Checkout</th>
                      <th className="px-3 py-2 text-right font-medium">Paid</th>
                      <th className="px-3 py-2 text-right font-medium">Left without paying</th>
                      <th className="py-2 pl-3 text-right font-medium">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {itemFunnelRows.map((item) => {
                      const baseline = Math.max(item.clicked, item.viewed, item.checkedOut);
                      const leftCount = Math.max(0, baseline - item.purchased);
                      const dropOffPct =
                        baseline > 0 ? Math.round((leftCount / baseline) * 100) : 0;
                      return (
                        <tr key={`${item.itemId}-${item.itemName}`}>
                          <td className="py-2.5 pr-3">
                            <p className="font-medium text-plum">{item.itemName}</p>
                            <p className="text-xs text-muted">{item.itemId}</p>
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-plum">
                            {fmtNum(item.clicked)}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-plum">
                            {fmtNum(item.viewed)}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-muted">
                            {fmtNum(item.addedToCart)}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-muted">
                            {fmtNum(item.checkedOut)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-emerald-700">
                            {fmtNum(item.purchased)}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-burg">
                            {baseline > 0 ? `${fmtNum(leftCount)} (${dropOffPct}%)` : "—"}
                          </td>
                          <td className="py-2.5 pl-3 text-right font-medium tabular-nums text-plum">
                            {fmtInr(item.revenue)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-muted">
                No event-wise nested URL or ecommerce item rows recorded in GA4 for this period
                yet.
              </p>
            )}
          </Panel>

          {/* Traffic Chart (Daily History or Live 30m Timeline) */}
          <Panel title={hasHistorical ? "Daily Traffic" : "Live Activity (Last 30 Minutes)"}>
            {chartPoints.length === 0 ? (
              <p className="text-sm text-muted">No traffic recorded yet.</p>
            ) : (
              <div className="grid gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                  <span>
                    {hasHistorical
                      ? "Page views & sessions per day"
                      : "Realtime page views per minute (historical daily batch populates within a few hours)"}
                  </span>
                  {activePoint ? (
                    <span className="rounded-rasa bg-tint px-2.5 py-1 text-plum">
                      <strong>{activePoint.label}</strong>: {fmtNum(activePoint.views)} views ·{" "}
                      {fmtNum(activePoint.users)} users
                    </span>
                  ) : null}
                </div>

                <div className="flex h-44 items-end gap-1.5 overflow-x-auto border-b border-line pb-1 pt-4">
                  {chartPoints.map((d) => {
                    const heightPct = d.views > 0 ? Math.max(8, Math.round((d.views / maxViews) * 100)) : 3;
                    const isSelected = activePoint?.key === d.key;
                    return (
                      <button
                        key={d.key}
                        type="button"
                        onMouseEnter={() => setHoveredDay(d.key)}
                        onFocus={() => setHoveredDay(d.key)}
                        className="group flex h-full min-w-[10px] flex-1 flex-col items-center justify-end gap-1 focus:outline-none"
                        title={`${d.label}: ${d.views} views, ${d.users} users`}
                      >
                        <div
                          className={`w-full max-w-[24px] rounded-t-md transition-colors ${
                            d.views === 0
                              ? "bg-line/70"
                              : isSelected
                                ? "bg-burg"
                                : "bg-plum/75 group-hover:bg-burg"
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                      </button>
                    );
                  })}
                </div>

                <div className="flex justify-between text-[11px] text-muted">
                  <span>{chartPoints[0]?.label ?? ""}</span>
                  <span>
                    {chartPoints.length > 2
                      ? chartPoints[Math.floor(chartPoints.length / 2)]?.label ?? ""
                      : ""}
                  </span>
                  <span>{chartPoints[chartPoints.length - 1]?.label ?? ""}</span>
                </div>
              </div>
            )}
          </Panel>

          {/* Channels + Devices + Locations */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title={hasHistorical ? "Traffic Channels" : "Live Events (Last 30 Minutes)"}>
              {hasHistorical && (data.channels ?? []).length > 0 ? (
                <ul className="grid gap-2.5 text-sm">
                  {(data.channels ?? []).map((ch) => {
                    const pct =
                      totalChannelSessions > 0
                        ? Math.round((ch.sessions / totalChannelSessions) * 100)
                        : 0;
                    return (
                      <li key={ch.channel} className="grid gap-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-plum">{ch.channel}</span>
                          <span className="text-muted tabular-nums">
                            {fmtNum(ch.sessions)} sessions ({pct}%) · {fmtNum(ch.activeUsers)} users
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-tint">
                          <div className="h-full rounded-full bg-plum" style={{ width: `${pct}%` }} />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (data.realtime?.events ?? []).length > 0 ? (
                <ul className="grid gap-2.5 text-sm">
                  {(data.realtime?.events ?? []).map((ev) => {
                    const maxEv = Math.max(
                      1,
                      ...(data.realtime?.events ?? []).map((x) => x.count),
                    );
                    const pct = Math.round((ev.count / maxEv) * 100);
                    return (
                      <li key={ev.eventName} className="grid gap-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-plum">
                            {ev.eventName.replace(/_/g, " ")}
                          </span>
                          <span className="text-muted tabular-nums">{fmtNum(ev.count)} events</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-tint">
                          <div className="h-full rounded-full bg-plum" style={{ width: `${pct}%` }} />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-sm text-muted">No channel attribution or event data yet.</p>
              )}
            </Panel>

            <Panel
              title={
                hasHistorical
                  ? "Devices & Top Locations"
                  : "Devices & Top Locations (Live · 30m)"
              }
            >
              <div className="grid gap-5">
                <div>
                  <h3 className="font-lab text-xs font-semibold tracking-wider text-muted uppercase">
                    Devices
                  </h3>
                  {!effectiveDevices.length ? (
                    <p className="mt-1 text-sm text-muted">No device data yet.</p>
                  ) : (
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      {effectiveDevices.map((dev) => {
                        const pct =
                          totalDeviceCount > 0
                            ? Math.round((dev.count / totalDeviceCount) * 100)
                            : 0;
                        return (
                          <div
                            key={dev.device}
                            className="rounded-rasa border border-line bg-tint/40 p-2.5"
                          >
                            <p className="text-xs capitalize text-muted">{dev.device}</p>
                            <p className="font-display text-xl text-plum tabular-nums">{pct}%</p>
                            <p className="text-[11px] text-muted tabular-nums">
                              {fmtNum(dev.count)} {dev.unit}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="font-lab text-xs font-semibold tracking-wider text-muted uppercase">
                    Top Cities
                  </h3>
                  {!effectiveLocations.length ? (
                    <p className="mt-1 text-sm text-muted">No location data yet.</p>
                  ) : (
                    <ul className="mt-2 divide-y divide-line text-xs">
                      {effectiveLocations.slice(0, 6).map((loc) => (
                        <li
                          key={`${loc.city}-${loc.country}`}
                          className="flex items-center justify-between py-1.5"
                        >
                          <span className="font-medium text-plum">
                            {loc.city}, <span className="font-normal text-muted">{loc.country}</span>
                          </span>
                          <span className="text-muted tabular-nums">
                            {fmtNum(loc.activeUsers)} users
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </Panel>
          </div>

          {/* Top Pages */}
          <Panel title={hasHistorical ? "Top Pages" : "Top Pages (Live · Last 30 Minutes)"}>
            {(data.topPages ?? []).length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-line text-xs text-muted">
                      <th className="py-2 pr-3 font-medium">Page</th>
                      <th className="py-2 px-3 text-right font-medium">Views</th>
                      <th className="py-2 px-3 text-right font-medium">Users</th>
                      <th className="py-2 px-3 text-right font-medium">Avg. time</th>
                      <th className="py-2 pl-3 text-right font-medium">Bounce</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {(data.topPages ?? []).map((p) => (
                      <tr key={`${p.path}-${p.title}`}>
                        <td className="py-2.5 pr-3">
                          <p className="font-medium text-plum">{p.path}</p>
                          <p className="line-clamp-1 text-xs text-muted">{p.title}</p>
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold text-plum tabular-nums">
                          {fmtNum(p.screenPageViews)}
                        </td>
                        <td className="px-3 py-2.5 text-right text-muted tabular-nums">
                          {fmtNum(p.activeUsers)}
                        </td>
                        <td className="px-3 py-2.5 text-right text-muted tabular-nums">
                          {fmtDuration(p.averageSessionDuration)}
                        </td>
                        <td className="py-2.5 pl-3 text-right text-muted tabular-nums">
                          {fmtPercent(p.bounceRate)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (data.realtime?.activePages ?? []).length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[460px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-line text-xs text-muted">
                      <th className="py-2 pr-3 font-medium">Page title</th>
                      <th className="py-2 px-3 text-right font-medium">Views (30m)</th>
                      <th className="py-2 pl-3 text-right font-medium">Active users</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {(data.realtime?.activePages ?? []).map((p) => (
                      <tr key={p.page}>
                        <td className="py-2.5 pr-3 font-medium text-plum">{p.page}</td>
                        <td className="px-3 py-2.5 text-right font-semibold text-plum tabular-nums">
                          {fmtNum(p.screenPageViews)}
                        </td>
                        <td className="py-2.5 pl-3 text-right text-muted tabular-nums">
                          {fmtNum(p.activeUsers)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-muted">No page view data recorded yet.</p>
            )}
          </Panel>
        </>
      ) : null}
    </div>
  );
}

function MetricCard({
  label,
  value,
  muted,
}: {
  label: string;
  value: string;
  muted?: boolean;
}) {
  return (
    <div className="rounded-rasa border border-line bg-white p-3.5">
      <p className="text-xs text-muted">{label}</p>
      <p
        className={`mt-1 font-display tabular-nums ${
          muted ? "text-base text-muted" : "text-2xl text-plum"
        }`}
      >
        {value}
      </p>
    </div>
  );
}
