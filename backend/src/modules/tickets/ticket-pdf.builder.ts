import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { jsPDF } from 'jspdf';
import QRCode = require('qrcode');
import { qrPayload } from './ticket-mailer.service';

type TicketBooking = {
  bookingReference: string;
  customerName: string;
  discountAmount?: unknown;
  tickets: Array<{
    ticketNumber: string;
    qrToken: string;
    attendeeName: string;
    bookingSeat?: {
      eventSeat?: {
        seat?: { seatLabel?: string | null } | null;
      } | null;
    } | null;
    session?: {
      startAt: Date;
      endAt: Date;
      event?: { title?: string | null } | null;
      venue?: { name?: string | null } | null;
    } | null;
  }>;
  session: {
    startAt: Date;
    endAt: Date;
    event: { title: string };
    venue: { name: string };
  };
};

const when = new Intl.DateTimeFormat('en-IN', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'Asia/Kolkata',
});

/** Keep in sync with frontend TicketPasses FESTIVAL_ITINERARY. */
const FESTIVAL_ITINERARY: Array<{
  day: string;
  tag: string;
  pdfBg: [number, number, number];
  pdfAccent: [number, number, number];
  items: Array<[string, string, string[]]>;
}> = [
  {
    day: 'Friday, 8 January 2027',
    tag: 'Opening Day',
    pdfBg: [243, 220, 224],
    pdfAccent: [122, 23, 40],
    items: [
      ['4:30 PM – 6:00 PM', 'Inauguration & Dance Performances by Upcoming Artists · Amphitheatre (Open for All)', ['inauguration']],
      ['4:30 PM onwards', 'TANDAV Art Show by Artist Bhagya Ajaikumar · Welcome Area (Open for All)', ['tandav']],
      ['6:30 PM onwards', 'Three Forces, One Stage and Agam Band · Auditorium', ['three forces', 'agam']],
    ],
  },
  {
    day: 'Saturday, 9 January 2027',
    tag: 'Music & Dance',
    pdfBg: [255, 255, 255],
    pdfAccent: [63, 20, 65],
    items: [
      [
        '10:00 AM – 4:00 PM',
        'Workshops & Wellness: Kolu (Kalaripayattu), Salsa, Jive, Sound Healing, Drumming & Yoga Raaga · Studio / Banquet Hall',
        ['kolu', 'kalaripayattu', 'salsa', 'jive', 'sound healing', 'drumming', 'yoga raaga'],
      ],
      [
        '3:30 PM – 5:45 PM',
        'A Kathak Performance and Khechara Academy of Bharatanatyam · Auditorium',
        ['kathak', 'khechara'],
      ],
      ['5:00 PM onwards', 'Art Exhibition by Swasti Gallery · Banquet Hall (Open for All)', ['swasti']],
      [
        '5:45 PM – 7:35 PM',
        'Dance Alchemy and Sri Nimishambha School of Dance · Auditorium',
        ['dance alchemy', 'nimishambha'],
      ],
      ['7:45 PM onwards', 'Fusion Express · Auditorium', ['fusion express']],
    ],
  },
  {
    day: 'Sunday, 10 January 2027',
    tag: 'Fusion & Finale',
    pdfBg: [234, 220, 237],
    pdfAccent: [63, 20, 65],
    items: [
      [
        '7:15 AM onwards',
        'Wellness Morning: Dance Fitness Marathon & Organic Food Breakfast · Amphitheatre / Banquet Hall',
        ['dance fitness', 'organic', 'breakfast'],
      ],
      [
        '8:30 AM – 9:30 AM',
        'Talk on Active Health and Longevity · Amphitheatre (Open for All)',
        ['active health', 'longevity'],
      ],
      [
        '10:00 AM – 6:00 PM',
        'Workshops: Meipadam, Bharatanatyam, Carving Rhythm (Linocut) & Culinary Exploration',
        ['meipadam', 'dikshitar', 'bharatanatyam workshop', 'carving rhythm', 'linocut', 'culinary'],
      ],
      [
        '4:30 PM – 6:00 PM',
        'Interactive Discussion on Mahabharata · Amphitheatre (Open for All)',
        ['interactive discussion'],
      ],
      ['6:00 PM onwards', 'Nritya Naada · Amphitheatre (Open for All)', ['nritya naada']],
      [
        '7:00 PM onwards',
        "The Warrior's Path and Mahabharata: A Mirror to Humanity · Auditorium",
        ["warrior's path", 'mirror to humanity'],
      ],
      ['Post-show', 'Meet the RASA Artists · Amphitheatre (Open for All)', ['meet the rasa artists']],
    ],
  },
];

const FUSION_INCLUDED_TITLES = [
  /kathak performance.*khechara/i,
  /dance alchemy.*nimishambha/i,
];

function isFusionExpressEvent(title?: string | null) {
  return Boolean(title && /\bfusion\s*express\b/i.test(title));
}

function isSaturdayIncludedEvent(title?: string | null) {
  return Boolean(title && FUSION_INCLUDED_TITLES.some((re) => re.test(title)));
}

function isItineraryItemBooked(keywords: readonly string[], bookedTitles: readonly string[]) {
  const normalized = bookedTitles.map((t) => t.toLowerCase());
  return keywords.some((kw) => normalized.some((title) => title.includes(kw)));
}

function passLabel(
  booking: TicketBooking,
  showTitle: string,
  hasFusionExpress: boolean,
) {
  const hasFusionDiscount = Number(booking.discountAmount ?? 0) > 0;
  if (
    isFusionExpressEvent(showTitle) ||
    ((hasFusionExpress || hasFusionDiscount) && isSaturdayIncludedEvent(showTitle))
  ) {
    return 'Saturday Pass';
  }
  return 'Official Pass';
}

function pngPixelRatio(buf: Buffer): number {
  // PNG IHDR width/height at bytes 16 and 20
  if (buf.length < 24 || buf.toString('ascii', 1, 4) !== 'PNG') return 2;
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  return height > 0 ? width / height : 2;
}

function loadLogoDataUrl(): { dataUrl: string; ratio: number } | null {
  const candidates = [
    join(process.cwd(), 'assets', 'logo-white.png'),
    join(process.cwd(), 'backend', 'assets', 'logo-white.png'),
    join(__dirname, '..', '..', '..', 'assets', 'logo-white.png'),
    join(__dirname, '..', '..', '..', '..', 'assets', 'logo-white.png'),
  ];
  for (const file of candidates) {
    if (!existsSync(file)) continue;
    const buf = readFileSync(file);
    return {
      dataUrl: `data:image/png;base64,${buf.toString('base64')}`,
      ratio: pngPixelRatio(buf),
    };
  }
  return null;
}

/**
 * Same layout as website TicketPasses download PDF:
 * ticket cards + full festival itinerary with booked highlights.
 * Accepts one or many bookings (combined WhatsApp cart PDF).
 */
export async function buildTicketPdfBuffer(
  input: TicketBooking | TicketBooking[],
  siteUrl: string,
): Promise<Buffer> {
  const list = Array.isArray(input) ? input : [input];
  if (list.length === 0) {
    throw new Error('No bookings to render in ticket PDF');
  }

  const logo = loadLogoDataUrl();
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentW = pageW - margin * 2;
  let y = margin;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageH - margin) {
      doc.addPage();
      y = margin;
    }
  };

  const hasFusionExpress = list.some(
    (booking) =>
      isFusionExpressEvent(booking.session.event.title) ||
      booking.tickets.some((t) =>
        isFusionExpressEvent(t.session?.event?.title ?? booking.session.event.title),
      ),
  );

  // Match website TicketPasses: one slot string per booking session for all its tickets
  const entries = list.flatMap((booking) => {
    const slot = `${when.format(booking.session.startAt)} – ${when.format(booking.session.endAt)}`;
    return booking.tickets.map((ticket) => ({ booking, ticket, slot }));
  });
  const total = entries.length;

  for (let i = 0; i < entries.length; i += 1) {
    const { booking, ticket, slot } = entries[i];
    const showTitle = ticket.session?.event?.title ?? booking.session.event.title;
    const venue = ticket.session?.venue?.name ?? booking.session.venue.name;
    const seat = ticket.bookingSeat?.eventSeat?.seat?.seatLabel ?? null;
    const qrDataUrl = await QRCode.toDataURL(qrPayload(ticket.qrToken, siteUrl), {
      width: 360,
      margin: 1,
      errorCorrectionLevel: 'M',
    });

    const cardH = 62;
    ensureSpace(cardH + 6);

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(217, 199, 220);
    doc.setLineWidth(0.4);
    doc.roundedRect(margin, y, contentW, cardH, 3, 3, 'FD');

    doc.setFillColor(63, 20, 65);
    doc.roundedRect(margin, y, contentW, 13, 3, 3, 'F');
    doc.rect(margin, y + 9, contentW, 4, 'F');

    doc.setFillColor(217, 164, 65);
    doc.rect(margin, y + 13, contentW, 1.4, 'F');

    const pdfBadge = passLabel(booking, showTitle, hasFusionExpress).toUpperCase();

    if (logo) {
      const logoH = 8.5;
      const logoW = logoH * logo.ratio;
      doc.addImage(logo.dataUrl, 'PNG', margin + 4.5, y + 2.2, logoW, logoH);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(255, 215, 122);
      doc.text(pdfBadge, margin + 4.5 + logoW + 3.5, y + 8.3);
    } else {
      doc.setTextColor(255, 255, 255);
      doc.setFont('times', 'bold');
      doc.setFontSize(13);
      doc.text('RASA', margin + 5, y + 8.5);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(255, 215, 122);
      doc.text(pdfBadge, margin + 22, y + 8.3);
    }

    doc.setTextColor(235, 225, 240);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.text(`TICKET ${i + 1} OF ${total}`, margin + contentW - 5, y + 5.5, { align: 'right' });
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(ticket.ticketNumber, margin + contentW - 5, y + 10.2, { align: 'right' });

    const qrColW = 46;
    const qrColX = margin + contentW - qrColW;
    doc.setFillColor(251, 247, 252);
    doc.rect(qrColX, y + 14.4, qrColW - 0.3, cardH - 14.8, 'F');
    doc.setDrawColor(228, 213, 230);
    doc.setLineDashPattern([1.5, 1.5], 0);
    doc.line(qrColX, y + 15, qrColX, y + cardH - 1);
    doc.setLineDashPattern([], 0);

    doc.addImage(qrDataUrl, 'PNG', qrColX + 6, y + 17.5, 34, 34);
    doc.setTextColor(91, 31, 93);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.text('SCAN AT ENTRY', qrColX + qrColW / 2, y + 57, { align: 'center' });

    const infoW = contentW - qrColW - 10;
    doc.setTextColor(63, 20, 65);
    doc.setFont('times', 'bold');
    doc.setFontSize(12);
    const titleLines = doc.splitTextToSize(showTitle, infoW) as string[];
    doc.text(titleLines.slice(0, 2), margin + 5, y + 21.5);

    const afterTitleY = y + 21.5 + Math.min(titleLines.length, 2) * 4.8;
    doc.setTextColor(91, 31, 93);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(slot.replace(/–/g, '-'), margin + 5, afterTitleY + 1.5);

    doc.setTextColor(108, 89, 112);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(`${venue} - PCPA, Bengaluru`, margin + 5, afterTitleY + 6);

    const metaY = y + 46;
    doc.setTextColor(143, 37, 54);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.text(seat ? 'SEAT' : 'PASS', margin + 5, metaY);
    doc.text('ATTENDEE', margin + 44, metaY);

    doc.setTextColor(63, 20, 65);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(seat ? `Seat ${seat}` : 'Open entry', margin + 5, metaY + 4.8);
    doc.setTextColor(36, 20, 38);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(ticket.attendeeName.slice(0, 32), margin + 44, metaY + 4.8);

    doc.setTextColor(122, 104, 128);
    doc.setFontSize(7.5);
    doc.text(`Ref: ${booking.bookingReference}`, margin + 5, y + cardH - 3.5);

    y += cardH + 6;
  }

  ensureSpace(95);
  y += 2;

  const bookedTitles = list.flatMap((booking) => [
    booking.session.event.title,
    ...booking.tickets.map((t) => t.session?.event?.title ?? ''),
  ]);

  const itinHeaderH = 19;
  doc.setFillColor(63, 20, 65);
  doc.roundedRect(margin, y, contentW, itinHeaderH, 3, 3, 'F');
  if (logo) {
    const logoH = 10;
    const logoW = logoH * logo.ratio;
    doc.addImage(logo.dataUrl, 'PNG', margin + 4.5, y + 4.5, logoW, logoH);
    doc.setTextColor(255, 215, 122);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text('ITINERARY', margin + 4.5 + logoW + 3.5, y + 10.7);
  } else {
    doc.setTextColor(255, 215, 122);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text('ITINERARY', margin + 5, y + 10.7);
  }
  doc.setTextColor(255, 255, 255);
  doc.setFont('times', 'bold');
  doc.setFontSize(9.5);
  doc.text('RASA 2027', margin + contentW - 5, y + 6.2, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.text('8-10 January', margin + contentW - 5, y + 11.2, { align: 'right' });
  doc.text('PCPA, Bengaluru', margin + contentW - 5, y + 16, { align: 'right' });
  y += itinHeaderH + 4;

  for (const day of FESTIVAL_ITINERARY) {
    const preparedRows = day.items.map(([time, desc, keywords]) => {
      const highlighted = isItineraryItemBooked(keywords, bookedTitles);
      const text = highlighted ? `${desc.replace(/·/g, '-')}  [BOOKED]` : desc.replace(/·/g, '-');
      const descLines = doc.splitTextToSize(text, contentW - 44) as string[];
      const rowH = Math.max(descLines.length * 4.1, 4.5);
      return { time: time.replace(/–/g, '-'), descLines, rowH, highlighted };
    });
    const blockH =
      9 + preparedRows.reduce((sum, r) => sum + r.rowH + (r.highlighted ? 2.4 : 1.2), 0) + 2;
    ensureSpace(blockH + 2);

    const [bgR, bgG, bgB] = day.pdfBg;
    const [acR, acG, acB] = day.pdfAccent;
    doc.setFillColor(bgR, bgG, bgB);
    doc.setDrawColor(228, 213, 230);
    doc.setLineWidth(0.25);
    doc.roundedRect(margin, y, contentW, blockH, 2, 2, 'FD');

    let rowY = y + 6;
    doc.setTextColor(acR, acG, acB);
    doc.setFont('times', 'bold');
    doc.setFontSize(10.5);
    doc.text(`${day.day}  (${day.tag})`, margin + 4, rowY);
    rowY += 5;

    for (const row of preparedRows) {
      if (row.highlighted) {
        doc.setFillColor(254, 249, 195);
        doc.roundedRect(margin + 2.5, rowY - 3.3, contentW - 5, row.rowH + 1.4, 1, 1, 'F');
        doc.setFillColor(143, 37, 54);
        doc.rect(margin + 2.5, rowY - 3.3, 1.2, row.rowH + 1.4, 'F');
      }

      doc.setTextColor(row.highlighted ? 143 : acR, row.highlighted ? 37 : acG, row.highlighted ? 54 : acB);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.text(row.time, margin + 5, rowY);

      doc.setTextColor(row.highlighted ? 63 : 46, row.highlighted ? 20 : 28, row.highlighted ? 65 : 48);
      doc.setFont('helvetica', row.highlighted ? 'bold' : 'normal');
      doc.setFontSize(8);
      doc.text(row.descLines, margin + 41, rowY);
      rowY += row.rowH + (row.highlighted ? 2.4 : 1.2);
    }
    y += blockH + 2.5;
  }

  ensureSpace(10);
  doc.setTextColor(122, 104, 128);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(
    'RASA Festival - 8-10 January 2027 - Prestige Centre for Performing Arts, Bengaluru',
    pageW / 2,
    pageH - 8,
    { align: 'center' },
  );

  const arrayBuffer = doc.output('arraybuffer') as ArrayBuffer;
  return Buffer.from(arrayBuffer);
}
