import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import QRCode = require('qrcode');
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
      event: { select: { title: true, slug: true, bookingMode: true } },
      venue: { select: { name: true } },
    },
  },
} satisfies Prisma.BookingInclude;

type PassBooking = Prisma.BookingGetPayload<{ include: typeof passInclude }>;

const when = new Intl.DateTimeFormat('en-IN', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'Asia/Kolkata',
});

@Injectable()
export class TicketMailer {
  private readonly logger = new Logger(TicketMailer.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async deliver(bookingId: string) {
    return this.deliverBatch([bookingId]);
  }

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

      const apiKey = (this.config.get<string>('resend.apiKey') ?? '').trim();
      const from = (this.config.get<string>('resend.from') ?? '').trim();
      const siteUrl = (this.config.get<string>('siteUrl') ?? 'http://localhost:3000').trim();
      if (!apiKey || !from) {
        this.logger.warn(
          `Ticket email skipped for ${ready.map((b) => b.bookingReference).join(', ')}: Resend is not configured`,
        );
        return;
      }

      // Send one separate email per event/booking
      for (const b of ready) {
        const mode = b.session.event.bookingMode;
        const categoryLabel =
          mode === 'SEAT_BASED'
            ? 'Programme'
            : mode === 'CAPACITY_BASED'
              ? 'Workshop'
              : 'Open Entry';
        await sendGroupedTicketEmail([b], categoryLabel, { apiKey, from, siteUrl });
        this.logger.log(`Ticket email (${categoryLabel}) sent for ${b.bookingReference}`);
      }

      for (const b of ready) {
        await this.notifySoldOutIfNeeded(b, { apiKey, from });
      }
    } catch (error) {
      const detail = formatFetchError(error);
      this.logger.error(`Ticket email failed for bookings [${uniqueIds.join(', ')}]: ${detail}`);
    }
  }

  private async notifySoldOutIfNeeded(
    booking: PassBooking,
    options: { apiKey: string; from: string },
  ) {
    const capacity = booking.session.capacity;
    if (booking.session.event.slug !== 'carving-rhythm-linocut' || capacity == null) {
      return;
    }
    const agg = await this.prisma.booking.aggregate({
      where: { eventSessionId: booking.eventSessionId, bookingStatus: 'CONFIRMED' },
      _sum: { quantity: true },
    });
    const confirmed = agg._sum.quantity ?? 0;
    if (confirmed < capacity || confirmed - booking.quantity >= capacity) {
      return;
    }
    const notifyTo = ' rasarootsfestival@gmail.com';
    const slot = `${when.format(booking.session.startAt)} – ${when.format(booking.session.endAt)}`;
    const html = `
      <div style="font-family:Georgia,serif;color:#241426;max-width:560px;margin:0 auto;padding:24px;">
        <p style="margin:0 0 8px;font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#931929;">RASA Festival · Sold Out Alert</p>
        <h1 style="margin:0 0 12px;font-size:22px;color:#3f1441;">${escapeHtml(booking.session.event.title)}</h1>
        <p style="margin:0 0 12px;font-size:15px;">All <strong>${confirmed} of ${capacity}</strong> slots are now filled.</p>
        <p style="margin:0 0 6px;font-size:14px;color:#5b1f5d;">Venue: ${escapeHtml(booking.session.venue.name)}</p>
        <p style="margin:0 0 6px;font-size:14px;color:#5b1f5d;">Time: ${escapeHtml(slot)}</p>
        <p style="margin:0;font-size:14px;color:#5b1f5d;">Last booking: ${escapeHtml(booking.bookingReference)} (${escapeHtml(booking.customerName)})</p>
      </div>
    `;
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${options.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: `RASA Festival <${options.from}>`,
        to: [notifyTo],
        subject: `Slots filled (${confirmed}/${capacity}): ${booking.session.event.title}`,
        html,
      }),
    });
    if (!response.ok) {
      const body = await response.text();
      this.logger.error(`Sold-out alert email failed (${response.status}): ${body}`);
      return;
    }
    this.logger.log(`Sold-out alert email sent for ${booking.session.event.slug} (${confirmed}/${capacity})`);
  }
}

export function qrPayload(token: string, siteUrl?: string) {
  const base = (siteUrl ?? process.env.PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/+$/, '');
  return `${base}/ticket/${token}`;
}

export async function qrDataUrl(token: string, siteUrl?: string) {
  return QRCode.toDataURL(qrPayload(token, siteUrl), { width: 360, margin: 1, errorCorrectionLevel: 'M' });
}

async function sendGroupedTicketEmail(
  bookings: PassBooking[],
  categoryLabel: string,
  options: { apiKey: string; from: string; siteUrl: string },
) {
  const allTickets = bookings.flatMap((booking) =>
    booking.tickets.map((ticket) => ({ booking, ticket })),
  );
  const images = await Promise.all(
    allTickets.map(async ({ ticket }) => ({
      ticket,
      png: await QRCode.toBuffer(qrPayload(ticket.qrToken, options.siteUrl), {
        type: 'png',
        width: 480,
        margin: 1,
        errorCorrectionLevel: 'M',
      }),
    })),
  );
  const refs = bookings.map((b) => b.bookingReference).join(' · ');
  const primary = bookings[0];
  const response = await fetchWithRetry('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${options.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: `RASA Festival <${options.from}>`,
      to: [primary.customerEmail],
      subject: `Your RASA ${categoryLabel} ${allTickets.length === 1 ? 'ticket' : 'tickets'}: ${primary.session.event.title} · ${refs}`,
      html: groupedEmailHtml(bookings, categoryLabel),
      attachments: images.map((item) => ({
        filename: `${item.ticket.ticketNumber}.png`,
        content: item.png.toString('base64'),
        content_type: 'image/png',
        content_id: item.ticket.ticketNumber,
      })),
    }),
  });
  if (!response.ok) {
    throw new Error(await response.text());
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

function groupedEmailHtml(bookings: PassBooking[], categoryLabel: string) {
  const primary = bookings[0];
  const refs = bookings.map((b) => b.bookingReference).join(' · ');
  const entries = bookings.flatMap((booking) =>
    booking.tickets.map((ticket) => ({ booking, ticket })),
  );
  const total = entries.length;
  const showSummary = [...new Set(bookings.map((b) => b.session.event.title))].join(', ');

  const cards = entries
    .map(({ booking, ticket }, index) => {
      const seat = ticket.bookingSeat?.eventSeat.seat.seatLabel;
      const showTitle = escapeHtml(ticket.session?.event.title ?? booking.session.event.title);
      const venueName = escapeHtml(booking.session.venue.name);
      const mainSlot = `${when.format(booking.session.startAt)} – ${when.format(booking.session.endAt)}`;
      const slotText = ticket.session
        ? `${when.format(ticket.session.startAt)} – ${when.format(ticket.session.endAt)}`
        : mainSlot;
      const ticketNo = escapeHtml(ticket.ticketNumber);
      const attendee = escapeHtml(ticket.attendeeName);
      const seatLabel = seat ? `Seat ${escapeHtml(seat)}` : 'Open entry';

      return `
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;border-collapse:separate;border-spacing:0;border:1px solid #d9c7dc;border-radius:16px;overflow:hidden;background:#ffffff;box-shadow:0 4px 14px rgba(63,20,65,0.08);">
          <tr>
            <td colspan="2" style="background:#3f1441;background-image:linear-gradient(90deg,#3f1441 0%,#5b1f5d 55%,#7a1728 100%);padding:14px 20px;color:#ffffff;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="vertical-align:middle;">
                    <span style="font-family:Georgia,serif;font-size:20px;font-weight:700;letter-spacing:0.08em;color:#ffffff;">RASA</span>
                    <span style="display:inline-block;margin-left:8px;padding:3px 10px;border:1px solid rgba(255,215,122,0.5);border-radius:999px;background:rgba(255,255,255,0.1);font-size:10px;font-weight:700;letter-spacing:0.18em;text-transform:uppercase;color:#ffd77a;vertical-align:middle;">${escapeHtml(categoryLabel)} Pass</span>
                  </td>
                  <td style="text-align:right;vertical-align:middle;">
                    <div style="font-size:10px;font-weight:600;letter-spacing:0.16em;text-transform:uppercase;color:rgba(255,255,255,0.75);">Ticket ${index + 1} of ${total}</div>
                    <div style="font-size:12px;font-weight:700;letter-spacing:0.08em;color:#ffffff;margin-top:2px;">${ticketNo}</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td colspan="2" style="height:4px;background:#d9a441;background-image:linear-gradient(90deg,#d9a441,#ffd77a,#d9a441);font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          <tr>
            <td style="padding:18px 20px;vertical-align:top;">
              <div style="font-family:Georgia,serif;font-size:19px;font-weight:700;line-height:1.3;color:#3f1441;margin:0 0 10px;">${showTitle}</div>
              <div style="font-size:13px;color:#5b1f5d;margin:0 0 4px;"><strong>${escapeHtml(slotText)}</strong></div>
              <div style="font-size:13px;color:#6c5970;margin:0 0 14px;">${venueName} · PCPA, Bengaluru</div>
              <table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
                <tr>
                  <td style="padding:0 16px 0 0;vertical-align:top;">
                    <div style="font-size:10px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#8f2536;">Seat</div>
                    <div style="font-size:15px;font-weight:700;color:#3f1441;margin-top:2px;">${seatLabel}</div>
                  </td>
                  <td style="padding:0;vertical-align:top;">
                    <div style="font-size:10px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#8f2536;">Attendee</div>
                    <div style="font-size:14px;font-weight:600;color:#241426;margin-top:2px;">${attendee}</div>
                  </td>
                </tr>
              </table>
              <div style="margin-top:12px;font-size:11px;color:#7a6880;">Ref: <strong style="color:#3f1441;">${escapeHtml(booking.bookingReference)}</strong></div>
            </td>
            <td width="168" style="padding:16px 18px;border-left:2px dashed #e4d5e6;background:#fbf7fc;text-align:center;vertical-align:middle;">
              <img src="cid:${ticketNo}" alt="QR ticket ${ticketNo}" width="136" height="136" style="display:block;margin:0 auto;border-radius:8px;background:#ffffff;padding:6px;border:1px solid #e4d5e6;" />
              <div style="margin-top:8px;font-size:10px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#5b1f5d;">Scan at entry</div>
            </td>
          </tr>
        </table>`;
    })
    .join('');

  return `
    <div style="margin:0;padding:24px 12px;background:#f7f2f8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#241426;">
      <div style="max-width:600px;margin:0 auto;">
        <div style="margin:0 0 18px;padding:16px 20px;border-radius:14px;border:1px solid #bbf7d0;background:#ecfdf5;">
          <span style="display:inline-block;padding:3px 10px;border-radius:999px;background:#059669;color:#ffffff;font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;">Confirmed · ${escapeHtml(categoryLabel)}</span>
          <span style="margin-left:8px;font-size:13px;font-weight:700;letter-spacing:0.06em;color:#3f1441;">${escapeHtml(refs)}</span>
          <p style="margin:8px 0 0;font-size:14px;color:#241426;">
            Hello <strong>${escapeHtml(primary.customerName)}</strong>, your ${total} RASA Festival ${categoryLabel.toLowerCase()} ${total === 1 ? 'pass is' : 'passes are'} ready for <strong>${escapeHtml(showSummary)}</strong>. Show the QR code${total === 1 ? '' : 's'} below at the venue entry.
          </p>
        </div>
        ${cards}
        ${festivalItineraryHtml({
          siteUrl: (process.env.PUBLIC_SITE_URL ?? 'https://rasafestival.com').replace(/\/+$/, ''),
          bookedTitles: bookings.map((b) => b.session.event.title),
        })}
        <p style="margin:16px 0 0;text-align:center;font-size:12px;color:#7a6880;">
          RASA Festival · 8–10 January 2027 · Prestige Centre for Performing Arts, Bengaluru
        </p>
      </div>
    </div>`;
}

/** Keep in sync with frontend TicketPasses FESTIVAL_ITINERARY (PDF + UI). */
function festivalItineraryHtml(options: { siteUrl: string; bookedTitles: string[] }) {
  const days: Array<{
    day: string;
    tag: string;
    bg: string;
    heading: string;
    tagBg: string;
    tagColor: string;
    timeColor: string;
    items: Array<[string, string, string[]]>;
  }> = [
    {
      day: 'Friday, 8 January 2027',
      tag: 'Opening Day',
      bg: '#f3dce0',
      heading: '#7a1728',
      tagBg: '#e5bdc4',
      tagColor: '#7a1728',
      timeColor: '#7a1728',
      items: [
        ['4:30 PM – 6:00 PM', 'Inauguration & Dance Performances by Upcoming Artists · Amphitheatre (Open for All)', ['inauguration']],
        ['4:30 PM onwards', 'TANDAV Art Show by Artist Bhagya Ajaikumar · Welcome Area (Open for All)', ['tandav']],
        ['6:30 PM onwards', 'Three Forces, One Stage and Agam Band · Auditorium', ['three forces', 'agam']],
      ],
    },
    {
      day: 'Saturday, 9 January 2027',
      tag: 'Music & Dance',
      bg: '#ffffff',
      heading: '#3f1441',
      tagBg: '#f5ecf6',
      tagColor: '#3f1441',
      timeColor: '#3f1441',
      items: [
        ['10:00 AM – 4:00 PM', 'Workshops & Wellness: Kolu (Kalaripayattu), Salsa, Jive, Sound Healing, Drumming & Yoga Raaga · Studio / Banquet Hall', ['kolu', 'kalaripayattu', 'salsa', 'jive', 'sound healing', 'drumming', 'yoga raaga']],
        ['3:30 PM – 5:45 PM', 'A Kathak Performance and Khechara Academy of Bharatanatyam · Auditorium', ['kathak', 'khechara']],
        ['5:00 PM onwards', 'Art Exhibition by Swasti Gallery · Banquet Hall (Open for All)', ['swasti']],
        ['5:45 PM – 7:35 PM', 'Dance Alchemy and Sri Nimishambha School of Dance · Auditorium', ['dance alchemy', 'nimishambha']],
        ['7:45 PM onwards', 'Fusion Express · Auditorium', ['fusion express']],
      ],
    },
    {
      day: 'Sunday, 10 January 2027',
      tag: 'Fusion & Finale',
      bg: '#eadced',
      heading: '#3f1441',
      tagBg: '#d9c1df',
      tagColor: '#3f1441',
      timeColor: '#3f1441',
      items: [
        ['7:15 AM onwards', 'Wellness Morning: Dance Fitness Marathon & Organic Food Breakfast · Amphitheatre / Banquet Hall', ['dance fitness', 'organic', 'breakfast']],
        ['8:30 AM – 9:30 AM', 'Talk on Active Health and Longevity · Amphitheatre (Open for All)', ['active health', 'longevity']],
        ['10:00 AM – 6:00 PM', 'Workshops: Meipadam, Bharatanatyam, Carving Rhythm (Linocut) & Culinary Exploration', ['meipadam', 'dikshitar', 'bharatanatyam workshop', 'carving rhythm', 'linocut', 'culinary']],
        ['4:30 PM – 6:00 PM', 'Interactive Discussion on Mahabharata · Amphitheatre (Open for All)', ['interactive discussion']],
        ['6:00 PM onwards', 'Nritya Naada · Amphitheatre (Open for All)', ['nritya naada']],
        ['7:00 PM onwards', "The Warrior's Path and Mahabharata: A Mirror to Humanity · Auditorium", ["warrior's path", 'mirror to humanity']],
        ['Post-show', 'Meet the RASA Artists · Amphitheatre (Open for All)', ['meet the rasa artists']],
      ],
    },
  ];

  const normalizedTitles = options.bookedTitles.map((t) => t.toLowerCase());
  const isBooked = (keywords: string[]) =>
    keywords.some((kw) => normalizedTitles.some((title) => title.includes(kw)));

  const blocks = days
    .map(
      (d) => `
      <tr>
        <td style="padding:14px 18px 10px;background:${d.bg};border-top:1px solid #eadfeb;">
          <div style="font-family:Georgia,serif;font-size:15px;font-weight:700;color:${d.heading};">
            ${escapeHtml(d.day)}
            <span style="display:inline-block;margin-left:8px;padding:2px 8px;border-radius:999px;background:${d.tagBg};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;font-size:10px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:${d.tagColor};">${escapeHtml(d.tag)}</span>
          </div>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px;border-collapse:collapse;">
            ${d.items
              .map(([time, desc, keywords]) => {
                const highlighted = isBooked(keywords);
                const rowBg = highlighted ? 'background:#fef9c3;border:1px solid #fcd34d;border-left:3px solid #8f2536;' : '';
                const timeColor = highlighted ? '#8f2536' : d.timeColor;
                const descWeight = highlighted ? 'font-weight:600;color:#3f1441;' : 'color:#2e1c30;';
                const bookedBadge = highlighted
                  ? `<span style="display:inline-block;margin-left:8px;padding:2px 8px;border-radius:999px;background:#8f2536;color:#ffffff;font-size:9px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;vertical-align:middle;">Booked</span>`
                  : '';
                return `
              <tr>
                <td colspan="2" style="padding:4px 0;">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;${rowBg}border-radius:8px;">
                    <tr>
                      <td width="128" style="padding:6px 10px 6px ${highlighted ? '10px' : '0'};vertical-align:top;font-size:12px;font-weight:700;color:${timeColor};white-space:nowrap;">${escapeHtml(time)}</td>
                      <td style="padding:6px ${highlighted ? '10px' : '0'} 6px 0;vertical-align:top;font-size:12px;line-height:1.45;${descWeight}">${escapeHtml(desc)}${bookedBadge}</td>
                    </tr>
                  </table>
                </td>
              </tr>`;
              })
              .join('')}
          </table>
        </td>
      </tr>`,
    )
    .join('');

  const logoUrl = `${options.siteUrl}/images/logo-white.png`;

  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0 0;border-collapse:separate;border-spacing:0;border:1px solid #d9c7dc;border-radius:16px;overflow:hidden;background:#ffffff;">
      <tr>
        <td style="background:#3f1441;padding:14px 18px;color:#ffffff;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
            <tr>
              <td style="vertical-align:middle;">
                <img src="${escapeHtml(logoUrl)}" alt="RASA Festival" width="96" height="48" style="display:inline-block;vertical-align:middle;height:40px;width:auto;margin-right:10px;" />
                <span style="display:inline-block;vertical-align:middle;padding:3px 10px;border-radius:999px;border:1px solid rgba(255,215,122,0.4);background:rgba(255,255,255,0.1);font-size:10px;font-weight:700;letter-spacing:0.18em;text-transform:uppercase;color:#ffd77a;">Itinerary</span>
              </td>
              <td style="vertical-align:middle;text-align:right;font-family:Georgia,serif;font-size:13px;font-weight:700;line-height:1.35;color:#ffffff;">
                RASA 2027<br />8–10 January<br />PCPA, Bengaluru
              </td>
            </tr>
          </table>
        </td>
      </tr>
      ${blocks}
    </table>`;
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
