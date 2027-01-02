import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { jsPDF } from 'jspdf';
import { PDFDocument } from 'pdf-lib';
import QRCode = require('qrcode');
import { qrPayload } from './ticket-qr';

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

function loadItineraryPdf(): Buffer {
  const candidates = [
    join(process.cwd(), 'assets', 'RASA-2027-Itinerary.pdf'),
    join(process.cwd(), 'backend', 'assets', 'RASA-2027-Itinerary.pdf'),
    join(__dirname, '..', '..', '..', 'assets', 'RASA-2027-Itinerary.pdf'),
    join(__dirname, '..', '..', '..', '..', 'assets', 'RASA-2027-Itinerary.pdf'),
  ];
  for (const file of candidates) {
    if (!existsSync(file)) continue;
    return readFileSync(file);
  }
  throw new Error('Festival itinerary PDF is missing');
}

async function appendItineraryPage(ticketPdf: Buffer): Promise<Buffer> {
  const merged = await PDFDocument.create();
  const tickets = await PDFDocument.load(ticketPdf);
  const itinerary = await PDFDocument.load(loadItineraryPdf());
  const ticketPages = await merged.copyPages(tickets, tickets.getPageIndices());
  for (const page of ticketPages) merged.addPage(page);
  const itineraryPages = await merged.copyPages(itinerary, itinerary.getPageIndices());
  for (const page of itineraryPages) merged.addPage(page);
  return Buffer.from(await merged.save());
}

/**
 * Same layout as website TicketPasses download PDF:
 * ticket cards, then the official festival itinerary as the last page.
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

  const arrayBuffer = doc.output('arraybuffer') as ArrayBuffer;
  return appendItineraryPage(Buffer.from(arrayBuffer));
}
