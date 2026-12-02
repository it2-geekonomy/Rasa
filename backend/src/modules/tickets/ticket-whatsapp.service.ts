import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { buildTicketPdfBuffer } from './ticket-pdf.builder';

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

@Injectable()
export class TicketWhatsappService {
  private readonly logger = new Logger(TicketWhatsappService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async deliver(bookingId: string) {
    return this.deliverBatch([bookingId]);
  }

  /** One WhatsApp + one combined PDF for all booking IDs. Emails stay event-separate. */
  async deliverBatch(bookingIds: string[]) {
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
        this.config.get<string>('whatsapp.templateName') ?? 'rasa_ticket_confirmation_pdf'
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
        `Ticket WhatsApp accepted for ${ready.map((b) => b.bookingReference).join(', ')} to ${recipient} (wamid=${msgId}, status=${msgStatus}, media=${mediaId})`,
      );
    } catch (error) {
      const detail = formatFetchError(error);
      this.logger.error(`Ticket WhatsApp failed for bookings [${uniqueIds.join(', ')}]: ${detail}`);
    }
  }

  private async uploadDocument(
    phoneNumberId: string,
    accessToken: string,
    pdfBuffer: Buffer,
    filename: string,
  ): Promise<string> {
    const url = `https://graph.facebook.com/v21.0/${phoneNumberId}/media`;
    const form = new FormData();
    form.append('messaging_product', 'whatsapp');
    form.append('type', 'application/pdf');
    form.append(
      'file',
      new Blob([new Uint8Array(pdfBuffer)], { type: 'application/pdf' }),
      filename,
    );

    const response = await fetchWithRetry(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: form,
    });

    const data = (await response.json()) as { id?: string; error?: { message?: string } };
    if (!response.ok || !data.id) {
      throw new Error(
        `Meta media upload failed (${response.status}): ${data?.error?.message || JSON.stringify(data)}`,
      );
    }
    return data.id;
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

    const customerName = cleanParam(primary.customerName, 'Guest');
    const eventTitle = cleanParam(
      [...new Set(bookings.map((b) => b.session.event.title))].join(' + '),
      'RASA Festival Event',
    );
    const venueName = cleanParam(
      [...new Set(bookings.map((b) => b.session.venue.name))].join(' + '),
      'PCPA, Bengaluru',
    );
    const bookingRef = cleanParam(bookings.map((b) => b.bookingReference).join(', '));

    const seatLabels = bookings.flatMap((b) =>
      b.tickets
        .map((t) => t.bookingSeat?.eventSeat?.seat?.seatLabel)
        .filter((label): label is string => Boolean(label)),
    );
    const ticketCount = bookings.reduce((sum, b) => sum + b.tickets.length, 0);
    const seatsOrPasses = cleanParam(
      seatLabels.length > 0
        ? seatLabels.join(', ')
        : `${ticketCount} General Admission ${ticketCount === 1 ? 'Ticket' : 'Tickets'}`,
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

    const response = await fetchWithRetry(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${options.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();
    if (!response.ok) {
      const errDetail = data?.error?.message || JSON.stringify(data);
      throw new Error(`Meta Cloud API error (${response.status}): ${errDetail}`);
    }

    return data;
  }
}

async function fetchWithRetry(url: string, init: RequestInit, attempts = 3): Promise<Response> {
  let lastError: unknown;
  for (let i = 1; i <= attempts; i++) {
    try {
      return await fetch(url, init);
    } catch (err) {
      lastError = err;
      if (i < attempts) {
        await new Promise((r) => setTimeout(r, 800 * i));
      }
    }
  }
  throw lastError;
}

function formatFetchError(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const cause = (error as Error & { cause?: unknown }).cause;
  if (cause instanceof Error) {
    const code = (cause as Error & { code?: string }).code;
    return `${error.message} (${code ? `${code}: ` : ''}${cause.message})`;
  }
  return cause ? `${error.message} (${String(cause)})` : error.message;
}
