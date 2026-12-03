import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import * as dns from 'node:dns';
import * as https from 'node:https';
import { PrismaService } from '../../common/prisma/prisma.service';
import { buildTicketPdfBuffer } from './ticket-pdf.builder';

// Prefer IPv4 — Meta AAAA routes often ETIMEDOUT / ENETUNREACH from VPS hosts.
try {
  dns.setDefaultResultOrder('ipv4first');
} catch {
  /* older Node */
}

/** Force IPv4 TCP to Meta — VPS IPv6 paths to graph.facebook.com often hang. */
const metaHttpsAgent = new https.Agent({
  family: 4,
  keepAlive: true,
  timeout: 30_000,
});

const passInclude = {
  tickets: {
    orderBy: { ticketNumber: 'asc' as const },
    include: {
      session: {
        select: {
          startAt: true,
          endAt: true,
          event: { select: { title: true } },
          venue: { select: { name: true } },
        },
      },
      bookingSeat: {
        include: {
          eventSeat: {
            include: { seat: { select: { seatLabel: true } } },
          },
        },
      },
    },
  },
  session: {
    select: {
      id: true,
      sessionName: true,
      startAt: true,
      endAt: true,
      capacity: true,
      event: { select: { title: true, slug: true } },
      venue: { select: { name: true } },
    },
  },
} satisfies Prisma.BookingInclude;

type PassBooking = Prisma.BookingGetPayload<{ include: typeof passInclude }>;

/** Delays (ms) before deferred re-attempts after a full Meta network failure. */
const DEFERRED_RETRY_DELAYS_MS = [30_000, 120_000, 300_000];

function formatPhoneForMeta(phone: string): string | null {
  const digits = phone.replace(/[^0-9]/g, '');
  if (!digits) return null;

  if (digits.length === 12 && digits.startsWith('91')) {
    return digits;
  }
  if (digits.length === 10) {
    return `91${digits}`;
  }
  if (digits.length > 10) {
    return digits;
  }
  return null;
}

function cleanParam(value: string | null | undefined, fallback = '-') {
  const cleaned = (value ?? '').replace(/[\r\n\t]+/g, ' ').replace(/ {2,}/g, ' ').trim();
  return cleaned || fallback;
}

function isTransientNetworkError(error: unknown): boolean {
  const text = formatFetchError(error).toUpperCase();
  return (
    text.includes('ETIMEDOUT') ||
    text.includes('ENETUNREACH') ||
    text.includes('ECONNRESET') ||
    text.includes('ECONNREFUSED') ||
    text.includes('EAI_AGAIN') ||
    text.includes('UND_ERR_CONNECT_TIMEOUT') ||
    text.includes('UND_ERR_HEADERS_TIMEOUT') ||
    text.includes('UND_ERR_SOCKET') ||
    text.includes('FETCH FAILED') ||
    text.includes('NETWORK') ||
    text.includes('SOCKET')
  );
}

@Injectable()
export class TicketWhatsappService {
  private readonly logger = new Logger(TicketWhatsappService.name);
  private readonly pendingDeferred = new Set<string>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async deliver(bookingId: string) {
    return this.deliverBatch([bookingId]);
  }

  /** One WhatsApp + same website download PDF for all booking IDs. */
  async deliverBatch(bookingIds: string[], wave = 0) {
    const uniqueIds = [...new Set(bookingIds.filter(Boolean))];
    if (uniqueIds.length === 0) return;

    try {
      const bookings = await this.prisma.booking.findMany({
        where: { id: { in: uniqueIds }, bookingStatus: 'CONFIRMED' },
        include: passInclude,
        orderBy: { createdAt: 'asc' },
      });
      const ready = bookings.filter((b) => b.tickets.length > 0);
      if (ready.length === 0) return;

      const phoneNumberId = (this.config.get<string>('whatsapp.phoneNumberId') ?? '').trim();
      const accessToken = (this.config.get<string>('whatsapp.accessToken') ?? '').trim();
      const templateName = (
        this.config.get<string>('whatsapp.templateName') ?? 'rasa_ticket_pass_pdf'
      ).trim();
      const languageCode = (this.config.get<string>('whatsapp.languageCode') ?? 'en').trim();
      const siteUrl = (this.config.get<string>('siteUrl') ?? 'https://rasafestival.com').trim();

      if (!phoneNumberId || !accessToken) {
        this.logger.warn(
          `WhatsApp skipped for ${ready.map((b) => b.bookingReference).join(', ')}: Meta Cloud API not configured`,
        );
        return;
      }

      const primary = ready[0];
      const recipient = formatPhoneForMeta(primary.customerPhone);
      if (!recipient) {
        this.logger.warn(
          `WhatsApp skipped for ${primary.bookingReference}: invalid customerPhone "${primary.customerPhone}"`,
        );
        return;
      }

      // Same PDF as website TicketPasses download
      const pdfBuffer = await buildTicketPdfBuffer(ready, siteUrl);
      const refs = ready.map((b) => b.bookingReference).join('-');
      const filename = `RASA-tickets-${refs.slice(0, 80)}.pdf`;
      const mediaId = await this.uploadDocument(phoneNumberId, accessToken, pdfBuffer, filename);

      const data = await this.sendMetaTemplate(ready, {
        phoneNumberId,
        accessToken,
        templateName,
        languageCode,
        recipient,
        mediaId,
        filename,
      });

      const msgId = data?.messages?.[0]?.id ?? 'unknown';
      const msgStatus = data?.messages?.[0]?.message_status ?? 'accepted';
      this.logger.log(
        `Ticket WhatsApp accepted for ${ready.map((b) => b.bookingReference).join(', ')} to ${recipient} (wamid=${msgId}, status=${msgStatus}, template=${templateName}, media=${mediaId}${wave > 0 ? `, wave=${wave}` : ''})`,
      );
    } catch (error) {
      const detail = formatFetchError(error);
      this.logger.error(
        `Ticket WhatsApp failed for bookings [${uniqueIds.join(', ')}]${wave > 0 ? ` (wave ${wave})` : ''}: ${detail}`,
      );

      if (isTransientNetworkError(error) && wave < DEFERRED_RETRY_DELAYS_MS.length) {
        this.scheduleDeferredRetry(uniqueIds, wave);
      }
    }
  }

  private scheduleDeferredRetry(bookingIds: string[], wave: number) {
    const key = [...bookingIds].sort().join(',');
    const nextWave = wave + 1;
    const delay = DEFERRED_RETRY_DELAYS_MS[wave];
    const dedupeKey = `${key}:${nextWave}`;
    if (this.pendingDeferred.has(dedupeKey)) return;
    this.pendingDeferred.add(dedupeKey);

    this.logger.warn(
      `Scheduling WhatsApp retry wave ${nextWave} in ${Math.round(delay / 1000)}s for [${bookingIds.join(', ')}]`,
    );

    setTimeout(() => {
      this.pendingDeferred.delete(dedupeKey);
      void this.deliverBatch(bookingIds, nextWave);
    }, delay);
  }

  private async uploadDocument(
    phoneNumberId: string,
    accessToken: string,
    pdfBuffer: Buffer,
    filename: string,
  ): Promise<string> {
    const url = `https://graph.facebook.com/v21.0/${phoneNumberId}/media`;
    const bytes = new Uint8Array(pdfBuffer);

    let lastError: unknown;
    for (let i = 1; i <= 5; i++) {
      try {
        const form = new FormData();
        form.append('messaging_product', 'whatsapp');
        form.append('type', 'application/pdf');
        form.append('file', new Blob([bytes], { type: 'application/pdf' }), filename);

        const response = await fetch(url, {
          method: 'POST',
          headers: { Authorization: `Bearer ${accessToken}` },
          body: form,
        });
        const data = (await response.json()) as { id?: string; error?: { message?: string } };
        if (!response.ok || !data.id) {
          throw new Error(
            `Meta media upload failed (${response.status}): ${data?.error?.message || JSON.stringify(data)}`,
          );
        }
        return data.id;
      } catch (err) {
        lastError = err;
        // API validation errors should not be retried
        if (err instanceof Error && /media upload failed/.test(err.message) && !isTransientNetworkError(err)) {
          throw err;
        }
        if (i < 5) {
          await new Promise((r) => setTimeout(r, Math.min(1000 * 2 ** (i - 1), 8_000)));
        }
      }
    }
    throw lastError;
  }

  private async sendMetaTemplate(
    bookings: PassBooking[],
    options: {
      phoneNumberId: string;
      accessToken: string;
      templateName: string;
      languageCode: string;
      recipient: string;
      mediaId: string;
      filename: string;
    },
  ) {
    const url = `https://graph.facebook.com/v21.0/${options.phoneNumberId}/messages`;
    const primary = bookings[0];

    // rasa_ticket_pass_pdf (UTILITY + DOCUMENT header):
    // {{1}} name, {{2}} event, {{3}} venue, {{4}} booking ref, {{5}} seats/passes
    const customerName = cleanParam(primary.customerName, 'Guest');
    const eventTitles = [...new Set(bookings.map((b) => b.session.event.title))];
    const eventTitle = cleanParam(
      eventTitles.length === 1 ? eventTitles[0] : 'RASA Festival',
      'RASA Festival',
    );
    const venueName = cleanParam('PCPA, Bengaluru');
    const isMultiShow = bookings.length > 1;
    const seatLabels = bookings.flatMap((b) =>
      b.tickets
        .map((t) => t.bookingSeat?.eventSeat?.seat?.seatLabel)
        .filter((label): label is string => Boolean(label)),
    );
    const bookingRef = cleanParam(isMultiShow ? 'and' : bookings[0].bookingReference);
    const seatsOrPasses = cleanParam(
      isMultiShow
        ? 'Details in PDF'
        : seatLabels.length > 0
          ? seatLabels.join(', ')
          : `${bookings[0].tickets.length} ticket${bookings[0].tickets.length === 1 ? '' : 's'}`,
    );

    const payload = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: options.recipient,
      type: 'template',
      template: {
        name: options.templateName,
        language: {
          code: options.languageCode,
        },
        components: [
          {
            type: 'header',
            parameters: [
              {
                type: 'document',
                document: {
                  id: options.mediaId,
                  filename: options.filename,
                },
              },
            ],
          },
          {
            type: 'body',
            parameters: [
              { type: 'text', text: customerName },
              { type: 'text', text: eventTitle },
              { type: 'text', text: venueName },
              { type: 'text', text: bookingRef },
              { type: 'text', text: seatsOrPasses },
            ],
          },
        ],
      },
    };

    const { status, data } = await postJsonWithRetry(url, payload, options.accessToken);
    if (status < 200 || status >= 300) {
      const errDetail = data?.error?.message || JSON.stringify(data);
      throw new Error(`Meta Cloud API error (${status}): ${errDetail}`);
    }

    return data;
  }
}

async function postJsonWithRetry(
  url: string,
  body: unknown,
  accessToken: string,
  attempts = 6,
): Promise<{ status: number; data: any }> {
  let lastError: unknown;
  for (let i = 1; i <= attempts; i++) {
    try {
      return await postJsonIpv4(url, body, accessToken);
    } catch (err) {
      lastError = err;
      if (i < attempts) {
        const delay = Math.min(1000 * 2 ** (i - 1), 16_000);
        await new Promise((r) => setTimeout(r, delay));
      }
    }
  }
  throw lastError;
}

function postJsonIpv4(
  url: string,
  body: unknown,
  accessToken: string,
): Promise<{ status: number; data: any }> {
  const payload = JSON.stringify(body);
  const parsed = new URL(url);

  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        protocol: parsed.protocol,
        hostname: parsed.hostname,
        port: parsed.port || 443,
        path: `${parsed.pathname}${parsed.search}`,
        method: 'POST',
        agent: metaHttpsAgent,
        family: 4,
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload),
        },
        timeout: 30_000,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const raw = Buffer.concat(chunks).toString('utf8');
          let data: any = {};
          try {
            data = raw ? JSON.parse(raw) : {};
          } catch {
            data = { raw };
          }
          resolve({ status: res.statusCode ?? 0, data });
        });
      },
    );

    req.on('timeout', () => {
      req.destroy(new Error('ETIMEDOUT'));
    });
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

function formatFetchError(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const cause = (error as Error & { cause?: unknown }).cause;
  if (cause instanceof Error) {
    const code = (cause as Error & { code?: string }).code;
    return `${error.message} (${code ? `${code}: ` : ''}${cause.message})`;
  }
  if (cause && typeof cause === 'object' && 'code' in cause) {
    const c = cause as { code?: string; message?: string; errors?: unknown[] };
    const nested = Array.isArray(c.errors)
      ? c.errors
          .map((e) =>
            e instanceof Error ? `${(e as Error & { code?: string }).code ?? ''} ${e.message}` : String(e),
          )
          .join('; ')
      : '';
    return `${error.message} (${c.code ?? 'unknown'}${c.message ? `: ${c.message}` : ''}${nested ? ` [${nested}]` : ''})`;
  }
  return cause ? `${error.message} (${String(cause)})` : error.message;
}
