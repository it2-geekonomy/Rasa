import { createSign } from 'crypto';
import * as fs from 'fs';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export type Ga4RangeKey = 'today' | '7d' | '28d' | '90d';

type Ga4Row = {
  dimensionValues?: Array<{ value?: string }>;
  metricValues?: Array<{ value?: string }>;
};

type Ga4ReportResponse = {
  rows?: Ga4Row[];
  totals?: Ga4Row[];
  error?: { message?: string; code?: number; status?: string };
};

export type Ga4DashboardPayload = {
  configured: boolean;
  gtmContainerId: string;
  propertyId: string | null;
  range: Ga4RangeKey;
  fetchedAt: string;
  missing?: string[];
  error?: string;
  realtime?: {
    activeUsers: number;
    screenPageViews: number;
    newUsers: number;
    sessions: number;
    engagements: number;
    scrolls: number;
    activePages: Array<{ page: string; activeUsers: number; screenPageViews: number }>;
    devices: Array<{ device: string; activeUsers: number; screenPageViews: number }>;
    locations: Array<{ city: string; country: string; activeUsers: number }>;
    events: Array<{ eventName: string; count: number }>;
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
  /** GA4 Reports → Engagement → Pages and screens (unifiedPagePathScreen). */
  pagesAndScreens?: Array<{
    pagePath: string;
    activeUsers: number;
    screenPageViews: number;
  }>;
  /** GA4 Reports → Engagement → Events → Top events. */
  topEvents?: Array<{
    eventName: string;
    totalUsers: number;
    eventCount: number;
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
  /** Ecommerce funnel events pushed from the Next.js site via GTM dataLayer. */
  bookingFunnel?: Array<{
    eventName: string;
    count: number;
    realtimeCount: number;
  }>;
  /** Per-show / workshop ecommerce breakdown from GA4 item metrics. */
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
  /** Event-wise funnel grouped from nested /events/{slug}/... virtual URLs. */
  eventUrlFunnel?: Array<{
    slug: string;
    opened: number;
    checkout: number;
    payment: number;
    completed: number;
    users: number;
  }>;
};

const DAY_ROUTE_SLUGS = new Set(['fri', 'sat', 'sun', 'all']);

export const GA4_BOOKING_FUNNEL_EVENTS = [
  'view_item_list',
  'view_item',
  'select_item',
  'add_to_cart',
  'begin_checkout',
  'payment_initiated',
  'payment_failed',
  'purchase',
] as const;

const RANGE_TO_START: Record<Ga4RangeKey, string> = {
  today: 'today',
  '7d': '6daysAgo',
  '28d': '27daysAgo',
  '90d': '89daysAgo',
};

const CACHE_TTL_MS = 3 * 60 * 1000;

/** Staff/admin UI must not appear in public traffic reports. */
function excludeAdminPathDimensionFilter(fieldName: string) {
  return {
    notExpression: {
      filter: {
        fieldName,
        stringFilter: { matchType: 'BEGINS_WITH' as const, value: '/admin' },
      },
    },
  };
}

function isPublicSitePath(path: string): boolean {
  const p = path.split('?')[0];
  return !p.startsWith('/admin');
}

@Injectable()
export class AnalyticsService {
  private readonly logger = new Logger(AnalyticsService.name);
  private tokenCache: { token: string; expiresAt: number } | null = null;
  private readonly reportCache = new Map<
    Ga4RangeKey,
    { data: Ga4DashboardPayload; expiresAt: number }
  >();

  constructor(private readonly config: ConfigService) {}

  /** GA4 Data API for admin traffic reports. */
  async getGa4Report(rangeInput?: string, forceRefresh = false): Promise<Ga4DashboardPayload> {
    const range: Ga4RangeKey =
      rangeInput === 'today' || rangeInput === '7d' || rangeInput === '28d' || rangeInput === '90d'
        ? rangeInput
        : '28d';

    const gtmContainerId = this.config.get<string>('ga4.gtmContainerId') || 'GTM-M8KKSX3F';
    const creds = this.resolveCredentials();

    if (!creds.ok || 'missing' in creds) {
      return {
        configured: false,
        gtmContainerId,
        propertyId: creds.propertyId || null,
        range,
        fetchedAt: new Date().toISOString(),
        missing: 'missing' in creds ? creds.missing : [],
      };
    }

    if (!forceRefresh) {
      const cached = this.reportCache.get(range);
      if (cached && cached.expiresAt > Date.now()) {
        return cached.data;
      }
    }

    try {
      const accessToken = await this.getAccessToken(creds.clientEmail, creds.privateKey);
      const startDate = RANGE_TO_START[range];
      const baseUrl = `https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(
        creds.propertyId,
      )}`;

      const [
        realtimeRes,
        realtimeDevicesRes,
        realtimeLocationsRes,
        realtimeTimelineRes,
        realtimeEventsRes,
        realtimeBookingFunnelRes,
        bookingFunnelRes,
        ecommerceItemsRes,
        eventPathsRes,
        dailyRes,
        pagesRes,
        pagesAndScreensRes,
        topEventsRes,
        channelsRes,
        devicesRes,
        locationsRes,
      ] = await Promise.all([
        this.postGa4(`${baseUrl}:runRealtimeReport`, accessToken, {
          dimensions: [{ name: 'unifiedScreenName' }],
          metrics: [{ name: 'activeUsers' }, { name: 'screenPageViews' }],
          limit: 25,
        }).catch(() => null),
        this.postGa4(`${baseUrl}:runRealtimeReport`, accessToken, {
          dimensions: [{ name: 'deviceCategory' }],
          metrics: [{ name: 'activeUsers' }, { name: 'screenPageViews' }],
        }).catch(() => null),
        this.postGa4(`${baseUrl}:runRealtimeReport`, accessToken, {
          dimensions: [{ name: 'city' }, { name: 'country' }],
          metrics: [{ name: 'activeUsers' }],
          limit: 10,
        }).catch(() => null),
        this.postGa4(`${baseUrl}:runRealtimeReport`, accessToken, {
          dimensions: [{ name: 'minutesAgo' }],
          metrics: [{ name: 'activeUsers' }, { name: 'screenPageViews' }],
        }).catch(() => null),
        this.postGa4(`${baseUrl}:runRealtimeReport`, accessToken, {
          dimensions: [{ name: 'eventName' }],
          metrics: [{ name: 'eventCount' }],
          limit: 25,
        }).catch(() => null),
        this.postGa4(`${baseUrl}:runRealtimeReport`, accessToken, {
          dimensions: [{ name: 'eventName' }],
          metrics: [{ name: 'eventCount' }],
          dimensionFilter: {
            filter: {
              fieldName: 'eventName',
              inListFilter: { values: [...GA4_BOOKING_FUNNEL_EVENTS] },
            },
          },
          limit: 20,
        }).catch(() => null),
        this.postGa4(`${baseUrl}:runReport`, accessToken, {
          dateRanges: [{ startDate, endDate: 'today' }],
          dimensions: [{ name: 'eventName' }],
          metrics: [{ name: 'eventCount' }],
          dimensionFilter: {
            filter: {
              fieldName: 'eventName',
              inListFilter: { values: [...GA4_BOOKING_FUNNEL_EVENTS] },
            },
          },
        }).catch(() => ({ rows: [] as Ga4Row[] })),
        this.postGa4(`${baseUrl}:runReport`, accessToken, {
          dateRanges: [{ startDate, endDate: 'today' }],
          dimensions: [{ name: 'itemId' }, { name: 'itemName' }],
          metrics: [
            { name: 'itemsClickedInList' },
            { name: 'itemsViewed' },
            { name: 'itemsAddedToCart' },
            { name: 'itemsCheckedOut' },
            { name: 'itemsPurchased' },
            { name: 'itemRevenue' },
          ],
          orderBys: [{ metric: { metricName: 'itemsViewed' }, desc: true }],
          limit: 40,
        }).catch((err) => {
          this.logger.warn(
            `GA4 ecommerce items report skipped: ${err instanceof Error ? err.message : 'failed'}`,
          );
          return null;
        }),
        this.postGa4(`${baseUrl}:runReport`, accessToken, {
          dateRanges: [{ startDate, endDate: 'today' }],
          dimensions: [{ name: 'pagePath' }],
          metrics: [{ name: 'screenPageViews' }, { name: 'activeUsers' }],
          dimensionFilter: {
            filter: {
              fieldName: 'pagePath',
              stringFilter: { matchType: 'BEGINS_WITH', value: '/events/' },
            },
          },
          orderBys: [{ metric: { metricName: 'screenPageViews' }, desc: true }],
          limit: 120,
        }).catch((err) => {
          this.logger.warn(
            `GA4 nested event paths report skipped: ${err instanceof Error ? err.message : 'failed'}`,
          );
          return null;
        }),
        this.postGa4(`${baseUrl}:runReport`, accessToken, {
          dateRanges: [{ startDate, endDate: 'today' }],
          dimensions: [{ name: 'date' }],
          metrics: [
            { name: 'activeUsers' },
            { name: 'totalUsers' },
            { name: 'newUsers' },
            { name: 'sessions' },
            { name: 'screenPageViews' },
            { name: 'averageSessionDuration' },
            { name: 'bounceRate' },
          ],
          orderBys: [{ dimension: { dimensionName: 'date' } }],
          metricAggregations: ['TOTAL'],
        }),
        this.postGa4(`${baseUrl}:runReport`, accessToken, {
          dateRanges: [{ startDate, endDate: 'today' }],
          dimensions: [{ name: 'pagePath' }, { name: 'pageTitle' }],
          metrics: [
            { name: 'screenPageViews' },
            { name: 'activeUsers' },
            { name: 'averageSessionDuration' },
            { name: 'bounceRate' },
          ],
          dimensionFilter: excludeAdminPathDimensionFilter('pagePath'),
          orderBys: [{ metric: { metricName: 'screenPageViews' }, desc: true }],
          limit: 12,
        }),
        this.postGa4(`${baseUrl}:runReport`, accessToken, {
          dateRanges: [{ startDate, endDate: 'today' }],
          dimensions: [{ name: 'unifiedPagePathScreen' }],
          metrics: [{ name: 'activeUsers' }, { name: 'screenPageViews' }],
          dimensionFilter: excludeAdminPathDimensionFilter('unifiedPagePathScreen'),
          orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }],
          limit: 25,
        }).catch((err) => {
          this.logger.warn(
            `GA4 pages and screens report skipped: ${err instanceof Error ? err.message : 'failed'}`,
          );
          return null;
        }),
        this.postGa4(`${baseUrl}:runReport`, accessToken, {
          dateRanges: [{ startDate, endDate: 'today' }],
          dimensions: [{ name: 'eventName' }],
          metrics: [{ name: 'totalUsers' }, { name: 'eventCount' }],
          orderBys: [{ metric: { metricName: 'eventCount' }, desc: true }],
          limit: 25,
        }).catch((err) => {
          this.logger.warn(
            `GA4 top events report skipped: ${err instanceof Error ? err.message : 'failed'}`,
          );
          return null;
        }),
        this.postGa4(`${baseUrl}:runReport`, accessToken, {
          dateRanges: [{ startDate, endDate: 'today' }],
          dimensions: [{ name: 'sessionDefaultChannelGroup' }],
          metrics: [{ name: 'sessions' }, { name: 'activeUsers' }, { name: 'newUsers' }],
          orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
          limit: 10,
        }),
        this.postGa4(`${baseUrl}:runReport`, accessToken, {
          dateRanges: [{ startDate, endDate: 'today' }],
          dimensions: [{ name: 'deviceCategory' }],
          metrics: [{ name: 'sessions' }, { name: 'activeUsers' }],
          orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
          limit: 5,
        }),
        this.postGa4(`${baseUrl}:runReport`, accessToken, {
          dateRanges: [{ startDate, endDate: 'today' }],
          dimensions: [{ name: 'city' }, { name: 'country' }],
          metrics: [{ name: 'activeUsers' }, { name: 'sessions' }],
          orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }],
          limit: 10,
        }),
      ]);

      const totalRow = dailyRes.totals?.[0]?.metricValues ?? [];
      const daily = (dailyRes.rows ?? []).map((row) => ({
        date: formatGa4Date(row.dimensionValues?.[0]?.value ?? ''),
        activeUsers: num(row.metricValues?.[0]?.value),
        sessions: num(row.metricValues?.[3]?.value),
        screenPageViews: num(row.metricValues?.[4]?.value),
      }));

      const realtimePages = (realtimeRes?.rows ?? [])
        .map((row) => ({
          page: row.dimensionValues?.[0]?.value || '(unknown)',
          activeUsers: num(row.metricValues?.[0]?.value),
          screenPageViews: num(row.metricValues?.[1]?.value),
        }))
        .filter((row) => !String(row.page).includes('/admin'));
      const realtimeDevices = (realtimeDevicesRes?.rows ?? []).map((row) => ({
        device: row.dimensionValues?.[0]?.value || 'unknown',
        activeUsers: num(row.metricValues?.[0]?.value),
        screenPageViews: num(row.metricValues?.[1]?.value),
      }));
      const realtimeLocations = (realtimeLocationsRes?.rows ?? []).map((row) => ({
        city: row.dimensionValues?.[0]?.value || '(not set)',
        country: row.dimensionValues?.[1]?.value || '(not set)',
        activeUsers: num(row.metricValues?.[0]?.value),
      }));
      const timelineByMin = new Map<number, { activeUsers: number; screenPageViews: number }>();
      for (const row of realtimeTimelineRes?.rows ?? []) {
        const min = parseInt(row.dimensionValues?.[0]?.value ?? '', 10);
        if (Number.isFinite(min)) {
          timelineByMin.set(min, {
            activeUsers: num(row.metricValues?.[0]?.value),
            screenPageViews: num(row.metricValues?.[1]?.value),
          });
        }
      }
      const realtimeTimeline = Array.from({ length: 30 }, (_, idx) => {
        const minsAgo = 29 - idx;
        const point = timelineByMin.get(minsAgo) ?? { activeUsers: 0, screenPageViews: 0 };
        return {
          minute: minsAgo === 0 ? 'Now' : `${minsAgo}m ago`,
          activeUsers: point.activeUsers,
          screenPageViews: point.screenPageViews,
        };
      });

      const realtimeTotal = realtimePages.reduce((sum, p) => sum + p.activeUsers, 0);
      const realtimeViews = realtimePages.reduce((sum, p) => sum + p.screenPageViews, 0);
      const realtimeEvents = (realtimeEventsRes?.rows ?? []).map((row) => ({
        eventName: row.dimensionValues?.[0]?.value || 'unknown',
        count: num(row.metricValues?.[0]?.value),
      }));
      const countEvent = (name: string) =>
        realtimeEvents.find((e) => e.eventName === name)?.count ?? 0;

      const historicalBookingCounts = new Map<string, number>();
      for (const row of bookingFunnelRes.rows ?? []) {
        const name = row.dimensionValues?.[0]?.value;
        if (name) historicalBookingCounts.set(name, num(row.metricValues?.[0]?.value));
      }
      const realtimeBookingCounts = new Map<string, number>();
      for (const row of realtimeBookingFunnelRes?.rows ?? []) {
        const name = row.dimensionValues?.[0]?.value;
        if (name) realtimeBookingCounts.set(name, num(row.metricValues?.[0]?.value));
      }
      const bookingFunnel = GA4_BOOKING_FUNNEL_EVENTS.map((eventName) => ({
        eventName,
        count: historicalBookingCounts.get(eventName) ?? 0,
        realtimeCount: realtimeBookingCounts.get(eventName) ?? 0,
      }));
      const itemFunnel = (ecommerceItemsRes?.rows ?? [])
        .map((row) => ({
          itemId: row.dimensionValues?.[0]?.value || '(not set)',
          itemName: row.dimensionValues?.[1]?.value || '(not set)',
          clicked: num(row.metricValues?.[0]?.value),
          viewed: num(row.metricValues?.[1]?.value),
          addedToCart: num(row.metricValues?.[2]?.value),
          checkedOut: num(row.metricValues?.[3]?.value),
          purchased: num(row.metricValues?.[4]?.value),
          revenue: num(row.metricValues?.[5]?.value),
        }))
        .filter(
          (item) =>
            item.itemName !== '(not set)' ||
            item.itemId !== '(not set)' ||
            item.clicked > 0 ||
            item.viewed > 0 ||
            item.addedToCart > 0 ||
            item.checkedOut > 0 ||
            item.purchased > 0,
        );
      const eventUrlMap = new Map<
        string,
        {
          slug: string;
          opened: number;
          checkout: number;
          payment: number;
          completed: number;
          users: number;
        }
      >();
      const ensureEventUrl = (slug: string) => {
        const existing = eventUrlMap.get(slug);
        if (existing) return existing;
        const created = { slug, opened: 0, checkout: 0, payment: 0, completed: 0, users: 0 };
        eventUrlMap.set(slug, created);
        return created;
      };
      for (const row of eventPathsRes?.rows ?? []) {
        const rawPath = (row.dimensionValues?.[0]?.value || '').split('?')[0].replace(/\/+$/, '');
        const views = num(row.metricValues?.[0]?.value);
        const users = num(row.metricValues?.[1]?.value);

        const multiMatch = rawPath.match(
          /^\/events\/(checkout|payment|payment-confirmation)\/([^/]+)$/,
        );
        if (multiMatch) {
          const [, stage, rawSlugs] = multiMatch;
          for (const part of rawSlugs.split(',')) {
            const slug = decodeURIComponent(part.trim());
            if (!slug || DAY_ROUTE_SLUGS.has(slug.toLowerCase())) continue;
            const entry = ensureEventUrl(slug);
            if (stage === 'checkout') entry.checkout += views;
            else if (stage === 'payment') entry.payment += views;
            else if (stage === 'payment-confirmation') entry.completed += views;
            entry.users = Math.max(entry.users, users);
          }
          continue;
        }

        const singleMatch = rawPath.match(
          /^\/events\/([^/]+)(?:\/(checkout|payment|payment-confirmation))?$/,
        );
        if (!singleMatch) continue;
        const [, rawSlug, stage] = singleMatch;
        for (const part of rawSlug.split(',')) {
          const slug = decodeURIComponent(part.trim());
          if (!slug || (!stage && DAY_ROUTE_SLUGS.has(slug.toLowerCase()))) continue;
          const entry = ensureEventUrl(slug);
          if (!stage) entry.opened += views;
          else if (stage === 'checkout') entry.checkout += views;
          else if (stage === 'payment') entry.payment += views;
          else if (stage === 'payment-confirmation') entry.completed += views;
          entry.users = Math.max(entry.users, users);
        }
      }
      const eventUrlFunnel = Array.from(eventUrlMap.values()).sort(
        (a, b) => b.opened + b.checkout - (a.opened + a.checkout),
      );

      const payload: Ga4DashboardPayload = {
        configured: true,
        gtmContainerId,
        propertyId: creds.propertyId,
        range,
        fetchedAt: new Date().toISOString(),
        realtime: {
          activeUsers: realtimeTotal,
          screenPageViews: realtimeViews,
          newUsers: countEvent('first_visit'),
          sessions: countEvent('session_start'),
          engagements: countEvent('user_engagement'),
          scrolls: countEvent('scroll'),
          activePages: realtimePages,
          devices: realtimeDevices,
          locations: realtimeLocations,
          events: realtimeEvents,
          timeline: realtimeTimeline,
        },
        totals: {
          activeUsers: num(totalRow[0]?.value),
          totalUsers: num(totalRow[1]?.value),
          newUsers: num(totalRow[2]?.value),
          sessions: num(totalRow[3]?.value),
          screenPageViews: num(totalRow[4]?.value),
          averageSessionDuration: num(totalRow[5]?.value),
          bounceRate: num(totalRow[6]?.value),
        },
        daily,
        topPages: (pagesRes.rows ?? [])
          .map((row) => ({
            path: row.dimensionValues?.[0]?.value || '/',
            title: row.dimensionValues?.[1]?.value || '(not set)',
            screenPageViews: num(row.metricValues?.[0]?.value),
            activeUsers: num(row.metricValues?.[1]?.value),
            averageSessionDuration: num(row.metricValues?.[2]?.value),
            bounceRate: num(row.metricValues?.[3]?.value),
          }))
          .filter((row) => isPublicSitePath(row.path)),
        pagesAndScreens: (pagesAndScreensRes?.rows ?? [])
          .map((row) => ({
            pagePath: row.dimensionValues?.[0]?.value || '/',
            activeUsers: num(row.metricValues?.[0]?.value),
            screenPageViews: num(row.metricValues?.[1]?.value),
          }))
          .filter((row) => isPublicSitePath(row.pagePath)),
        topEvents: (topEventsRes?.rows ?? []).map((row) => ({
          eventName: row.dimensionValues?.[0]?.value || '(not set)',
          totalUsers: num(row.metricValues?.[0]?.value),
          eventCount: num(row.metricValues?.[1]?.value),
        })),
        channels: (channelsRes.rows ?? []).map((row) => ({
          channel: row.dimensionValues?.[0]?.value || 'Unassigned',
          sessions: num(row.metricValues?.[0]?.value),
          activeUsers: num(row.metricValues?.[1]?.value),
          newUsers: num(row.metricValues?.[2]?.value),
        })),
        devices: (devicesRes.rows ?? []).map((row) => ({
          device: row.dimensionValues?.[0]?.value || 'unknown',
          sessions: num(row.metricValues?.[0]?.value),
          activeUsers: num(row.metricValues?.[1]?.value),
        })),
        locations: (locationsRes.rows ?? []).map((row) => ({
          city: row.dimensionValues?.[0]?.value || '(not set)',
          country: row.dimensionValues?.[1]?.value || '(not set)',
          activeUsers: num(row.metricValues?.[0]?.value),
          sessions: num(row.metricValues?.[1]?.value),
        })),
        bookingFunnel,
        itemFunnel,
        eventUrlFunnel,
      };

      this.reportCache.set(range, { data: payload, expiresAt: Date.now() + CACHE_TTL_MS });
      return payload;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to fetch GA4 data';
      this.logger.error(`GA4 report failed: ${message}`);
      return {
        configured: true,
        gtmContainerId,
        propertyId: creds.propertyId,
        range,
        fetchedAt: new Date().toISOString(),
        error: message,
      };
    }
  }

  private resolveCredentials():
    | { ok: true; propertyId: string; clientEmail: string; privateKey: string }
    | { ok: false; propertyId: string; missing: string[] } {
    const propertyId = (this.config.get<string>('ga4.propertyId') ?? '')
      .replace(/^properties\//, '')
      .trim();
    let clientEmail = (this.config.get<string>('ga4.clientEmail') ?? '').trim();
    let privateKey = (this.config.get<string>('ga4.privateKey') ?? '').trim();
    const jsonSource = (this.config.get<string>('ga4.credentialsJson') ?? '').trim();

    if ((!clientEmail || !privateKey) && jsonSource) {
      try {
        const raw = jsonSource.startsWith('{') ? jsonSource : fs.readFileSync(jsonSource, 'utf8');
        const parsed = JSON.parse(raw) as { client_email?: string; private_key?: string };
        clientEmail = clientEmail || parsed.client_email?.trim() || '';
        privateKey = privateKey || parsed.private_key?.replace(/\\n/g, '\n').trim() || '';
      } catch (err) {
        this.logger.warn(
          `Could not parse GA4_CREDENTIALS_JSON: ${err instanceof Error ? err.message : 'invalid'}`,
        );
      }
    }

    const missing: string[] = [];
    if (!propertyId) missing.push('GA4_PROPERTY_ID');
    if (!clientEmail) missing.push('GA4_CLIENT_EMAIL');
    if (!privateKey) missing.push('GA4_PRIVATE_KEY');

    if (missing.length > 0) {
      return { ok: false, propertyId, missing };
    }
    return { ok: true, propertyId, clientEmail, privateKey };
  }

  private async getAccessToken(clientEmail: string, privateKey: string): Promise<string> {
    if (this.tokenCache && this.tokenCache.expiresAt > Date.now() + 60_000) {
      return this.tokenCache.token;
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
    const claims = base64Url(
      JSON.stringify({
        iss: clientEmail,
        scope: 'https://www.googleapis.com/auth/analytics.readonly',
        aud: 'https://oauth2.googleapis.com/token',
        iat: nowSec,
        exp: nowSec + 3600,
      }),
    );
    const unsigned = `${header}.${claims}`;
    const signer = createSign('RSA-SHA256');
    signer.update(unsigned);
    signer.end();
    const signature = base64Url(signer.sign(privateKey));
    const assertion = `${unsigned}.${signature}`;

    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion,
      }),
    });

    const data = (await res.json()) as {
      access_token?: string;
      expires_in?: number;
      error?: string;
      error_description?: string;
    };
    if (!res.ok || !data.access_token) {
      throw new Error(
        `Google OAuth error (${res.status}): ${data.error_description || data.error || 'Token exchange failed'}`,
      );
    }

    this.tokenCache = {
      token: data.access_token,
      expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
    };
    return data.access_token;
  }

  private async postGa4(
    url: string,
    accessToken: string,
    body: Record<string, unknown>,
  ): Promise<Ga4ReportResponse> {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    const data = (await res.json()) as Ga4ReportResponse;
    if (!res.ok) {
      throw new Error(
        `GA4 API error (${res.status}): ${data?.error?.message || JSON.stringify(data)}`,
      );
    }
    return data;
  }
}

function base64Url(input: string | Buffer): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function num(value?: string): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatGa4Date(raw: string): string {
  if (/^\d{8}$/.test(raw)) {
    return `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`;
  }
  return raw;
}
