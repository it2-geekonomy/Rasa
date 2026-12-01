import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';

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

  // If already 12 digits starting with 91 (e.g. 919876543210)
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits;
  }
  // Standard 10-digit Indian phone number
  if (digits.length === 10) {
    return `91${digits}`;
  }
  // International with country code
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
    try {
      const booking = await this.prisma.booking.findUnique({
        where: { id: bookingId },
        include: passInclude,
      });

      if (!booking || booking.bookingStatus !== 'CONFIRMED' || booking.tickets.length === 0) {
        return;
      }

      const phoneNumberId = (this.config.get<string>('whatsapp.phoneNumberId') ?? '').trim();
      const accessToken = (this.config.get<string>('whatsapp.accessToken') ?? '').trim();
      const templateName = (
        this.config.get<string>('whatsapp.templateName') ?? 'rasa_ticket_confirmation'
      ).trim();
      const languageCode = (this.config.get<string>('whatsapp.languageCode') ?? 'en').trim();

      if (!phoneNumberId || !accessToken) {
        this.logger.warn(
          `WhatsApp skipped for ${booking.bookingReference}: Meta Cloud API not configured (phoneNumberId or accessToken missing)`,
        );
        return;
      }

      const recipient = formatPhoneForMeta(booking.customerPhone);
      if (!recipient) {
        this.logger.warn(
          `WhatsApp skipped for ${booking.bookingReference}: invalid customerPhone "${booking.customerPhone}"`,
        );
        return;
      }

      const data = await this.sendMetaTemplate(booking, {
        phoneNumberId,
        accessToken,
        templateName,
        languageCode,
        recipient,
      });

      const msgId = data?.messages?.[0]?.id ?? 'unknown';
      const msgStatus = data?.messages?.[0]?.message_status ?? 'accepted';
      this.logger.log(
        `Ticket WhatsApp accepted by Meta Cloud API for ${booking.bookingReference} to ${recipient} (wamid=${msgId}, status=${msgStatus})`,
      );
    } catch (error) {
      const detail = formatFetchError(error);
      this.logger.error(`Ticket WhatsApp failed for booking ${bookingId}: ${detail}`);
    }
  }

  private async sendMetaTemplate(
    booking: PassBooking,
    options: {
      phoneNumberId: string;
      accessToken: string;
      templateName: string;
      languageCode: string;
      recipient: string;
    },
  ) {
    const url = `https://graph.facebook.com/v21.0/${options.phoneNumberId}/messages`;

    // Prepare parameters matching template:
    // {{1}} = Customer Name
    // {{2}} = Event Title
    // {{3}} = Venue Name
    // {{4}} = Booking Reference
    // {{5}} = Seats or ticket numbers
    const customerName = cleanParam(booking.customerName, 'Guest');
    const eventTitle = cleanParam(booking.session.event.title, 'RASA Festival Event');
    const venueName = cleanParam(booking.session.venue.name, 'PCPA, Bengaluru');
    const bookingRef = cleanParam(booking.bookingReference);

    const seatLabels = booking.tickets
      .map((t) => t.bookingSeat?.eventSeat?.seat?.seatLabel)
      .filter((label): label is string => Boolean(label));

    const seatsOrPasses = cleanParam(
      seatLabels.length > 0
        ? seatLabels.join(', ')
        : `${booking.tickets.length} General Admission ${booking.tickets.length === 1 ? 'Ticket' : 'Tickets'}`,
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
