"use client";

import { useState } from "react";
import { btn, btnLine } from "@/lib/rasa/ui";
import { RasaImage } from "@/components/rasa/RasaImage";
import { API_BASE } from "@/lib/admin/api";

export type PassTicket = {
  ticketNumber: string;
  attendeeName: string;
  seatLabel: string | null;
  showTitle?: string | null;
  qrDataUrl: string | null;
};

export type PassBooking = {
  id: string;
  bookingReference: string;
  bookingStatus: string;
  customerEmail: string;
  discountAmount?: string | number;
  session: {
    startAt: string;
    endAt: string;
    event: { title: string };
    venue: { name: string };
  };
  tickets: PassTicket[];
};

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

function passLabel(pass: PassBooking, ticket: PassTicket, hasFusionExpress: boolean) {
  const title = ticket.showTitle || pass.session.event.title;
  const hasFusionDiscount = Number(pass.discountAmount ?? 0) > 0;
  if (
    isFusionExpressEvent(title) ||
    ((hasFusionExpress || hasFusionDiscount) && isSaturdayIncludedEvent(title))
  ) {
    return "Saturday Pass";
  }
  return "Official Pass";
}

const when = new Intl.DateTimeFormat("en-IN", {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});

type Props = {
  pass?: PassBooking;
  passes?: PassBooking[];
  onBookAnother: () => void;
};

export function TicketPasses({ pass, passes, onBookAnother }: Props) {
  const list = passes?.length ? passes : pass ? [pass] : [];
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  if (!list.length) return null;

  const primary = list[0];
  const hasFusionExpress = list.some(
    (p) =>
      isFusionExpressEvent(p.session.event.title) ||
      p.tickets.some((t) => isFusionExpressEvent(t.showTitle)),
  );
  const bookedTitles = list.flatMap((p) => [
    p.session.event.title,
    ...p.tickets.map((t) => t.showTitle ?? ""),
  ]);
  const allEntries = list.flatMap((p) => {
    const slot = `${when.format(new Date(p.session.startAt))} – ${when.format(new Date(p.session.endAt))}`;
    return p.tickets.map((ticket) => ({ pass: p, ticket, slot }));
  });

  async function handleDownloadPdf() {
    setPdfBusy(true);
    setPdfError(null);
    try {
      await downloadTicketsPdf(list);
    } catch (caught) {
      setPdfError(caught instanceof Error ? caught.message : "Could not download PDF");
    } finally {
      setPdfBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-emerald-600 px-2.5 py-0.5 text-[0.7rem] font-bold text-white">
              Confirmed
            </span>
            <span className="font-lab text-xs font-bold tracking-wider text-plum">
              {list.map((p) => p.bookingReference).join(" · ")}
            </span>
          </div>
          <p className="mt-1 text-xs text-muted">
            {allEntries.length} QR ticket{allEntries.length === 1 ? "" : "s"} sent to{" "}
            <span className="font-semibold text-plum">{primary.customerEmail}</span>
          </p>
          {pdfError ? <p className="mt-1 text-xs font-semibold text-burg">{pdfError}</p> : null}
        </div>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <button
            type="button"
            className={`${btn} !min-h-9 !px-4 !py-1.5 !text-xs`}
            disabled={pdfBusy}
            onClick={() => void handleDownloadPdf()}
          >
            {pdfBusy ? "Preparing…" : "Download PDF"}
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {allEntries.map(({ pass: p, ticket, slot }, index) => (
          <article
            key={ticket.ticketNumber}
            className="overflow-hidden rounded-2xl border border-plum/20 bg-white shadow-md"
          >
            <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-[#3f1441] via-plum to-[#7a1728] px-4 py-2.5 text-white sm:px-5 sm:py-3">
              <div className="flex items-center gap-2.5">
                <RasaImage
                  img="logo-white"
                  alt="RASA Festival"
                  width={180}
                  height={90}
                  className="!h-7 !w-auto shrink-0 sm:!h-8"
                />
                <span className="inline-block rounded-full border border-[#ffd77a]/40 bg-white/10 px-2 py-0.5 font-lab text-[0.58rem] font-bold tracking-[0.18em] text-[#ffd77a] uppercase sm:px-2.5 sm:text-[0.65rem] sm:tracking-[0.22em]">
                  {passLabel(p, ticket, hasFusionExpress)}
                </span>
              </div>
              <div className="text-right">
                <p className="font-lab text-[0.6rem] font-semibold tracking-[0.18em] text-white/75 uppercase">
                  Ticket {index + 1} of {allEntries.length}
                </p>
                <p className="font-lab text-xs font-bold tracking-wider text-white">
                  {ticket.ticketNumber}
                </p>
              </div>
            </div>
            <div className="h-1 bg-gradient-to-r from-[#d9a441] via-[#ffd77a] to-[#d9a441]" />

            <div className="relative grid grid-cols-1 sm:grid-cols-[1fr_auto]">
              <div className="flex flex-col justify-between gap-3 p-4 sm:p-5">
                <div>
                  <h3 className="font-display text-lg font-bold leading-snug text-plum sm:text-xl">
                    {ticket.showTitle || p.session.event.title}
                  </h3>

                  <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-muted">
                    <div>
                      <span className="block font-lab text-[0.62rem] font-bold tracking-wider uppercase text-muted/80">
                        Venue
                      </span>
                      <span className="font-medium text-ink">{p.session.venue.name}</span>
                    </div>
                    <div>
                      <span className="block font-lab text-[0.62rem] font-bold tracking-wider uppercase text-muted/80">
                        Date &amp; Time
                      </span>
                      <span className="font-medium text-ink">{slot}</span>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <div className="inline-flex items-center gap-2 rounded-xl border border-burg/25 bg-tint px-3 py-1.5">
                      <span className="font-lab text-[0.68rem] font-bold uppercase tracking-wider text-muted">
                        {ticket.seatLabel ? "Seat" : "Pass"}
                      </span>
                      <span className="font-display text-base font-bold text-burg sm:text-lg">
                        {ticket.seatLabel || ticket.attendeeName}
                      </span>
                    </div>
                    {ticket.seatLabel && ticket.attendeeName ? (
                      <div className="text-xs text-muted">
                        <span className="block font-lab text-[0.62rem] font-bold uppercase tracking-wider">
                          Guest
                        </span>
                        <span className="font-semibold text-plum">{ticket.attendeeName}</span>
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="relative flex flex-row items-center justify-between gap-3 border-t-2 border-dashed border-plum/20 bg-gradient-to-b from-tint/40 to-tint/70 px-4 py-3 sm:flex-col sm:justify-center sm:border-t-0 sm:border-l-2 sm:px-7 sm:py-5">
                <span
                  aria-hidden
                  className="hidden sm:block absolute -left-3 -top-3 size-6 rounded-full border border-plum/15 bg-white"
                />
                <span
                  aria-hidden
                  className="hidden sm:block absolute -left-3 -bottom-3 size-6 rounded-full border border-plum/15 bg-white"
                />
                {ticket.qrDataUrl ? (
                  <div className="rounded-xl border-2 border-plum/15 bg-white p-1.5 shadow-sm sm:p-2.5">
                    <img src={ticket.qrDataUrl} alt={`QR ticket ${ticket.ticketNumber}`} className="h-24 w-24 sm:h-36 sm:w-36" />
                  </div>
                ) : (
                  <div className="grid h-24 w-24 place-items-center rounded-xl border border-dashed border-line text-xs text-muted sm:h-36 sm:w-36">
                    QR pending
                  </div>
                )}
                <div className="flex flex-col items-end gap-2 sm:items-center">
                  <p className="font-lab text-[0.68rem] font-bold uppercase tracking-[0.18em] text-plum">
                    Scan at entry
                  </p>
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>

      <section className="overflow-hidden rounded-2xl border border-plum/20 bg-white shadow-sm">
        <div className="flex items-center justify-between gap-4 bg-gradient-to-r from-[#3f1441] via-plum to-[#7a1728] px-4 py-3 text-white sm:px-5">
          <div className="flex items-center gap-3">
            <RasaImage
              img="logo-white"
              alt="RASA Festival"
              width={180}
              height={90}
              className="!h-8 !w-auto shrink-0 sm:!h-10"
            />
            <span className="rounded-full border border-[#ffd77a]/40 bg-white/10 px-2.5 py-0.5 font-lab text-[0.65rem] font-bold tracking-[0.2em] text-[#ffd77a] uppercase">
              Itinerary
            </span>
          </div>
          <div className="text-right font-display text-xs font-semibold leading-snug text-white sm:text-sm">
            <p className="text-white">RASA 2027</p>
            <p className="text-white">8–10 January</p>
            <p className="text-white">PCPA, Bengaluru</p>
          </div>
        </div>
        <div className="divide-y divide-plum/10">
          {FESTIVAL_ITINERARY.map((day) => (
            <div key={day.day} className={`px-4 py-3.5 sm:px-5 ${day.bgClass}`}>
              <div className="flex flex-wrap items-center gap-2">
                <h4 className={`font-display text-sm font-bold sm:text-base ${day.headingClass}`}>
                  {day.day}
                </h4>
                <span className={`rounded-full px-2.5 py-0.5 font-lab text-[0.62rem] font-bold tracking-wider uppercase ${day.tagClass}`}>
                  {day.tag}
                </span>
              </div>
              <ul className="mt-2 space-y-1.5 text-xs text-ink">
                {day.items.map(([time, desc, keywords]) => {
                  const highlighted = isItineraryItemBooked(keywords, bookedTitles);
                  return (
                    <li
                      key={`${day.day}-${time}`}
                      className={`grid grid-cols-1 gap-0.5 rounded-lg transition sm:grid-cols-[124px_1fr] sm:items-center sm:gap-3 ${
                        highlighted
                          ? "bg-[#fef9c3] border border-amber-300 border-l-[3px] border-l-burg px-2.5 py-1.5 shadow-2xs"
                          : ""
                      }`}
                    >
                      <span className={`font-semibold ${highlighted ? "text-burg" : day.timeClass}`}>
                        {time}
                      </span>
                      <span className="flex items-center justify-between gap-2">
                        <span className={highlighted ? "font-semibold text-plum" : "text-muted"}>
                          {desc}
                        </span>
                        {highlighted ? (
                          <span className="inline-flex shrink-0 items-center rounded-full bg-burg px-2 py-0.5 font-lab text-[0.6rem] font-bold tracking-wider text-white uppercase">
                            Booked
                          </span>
                        ) : null}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <div className="flex justify-end pb-2 print:hidden">
        <button type="button" className={btnLine} onClick={onBookAnother}>
          Book another show
        </button>
      </div>
    </div>
  );
}

function isItineraryItemBooked(keywords: readonly string[], bookedTitles: readonly string[]) {
  const normalized = bookedTitles.map((t) => t.toLowerCase());
  return keywords.some((kw) => normalized.some((title) => title.includes(kw)));
}

const FESTIVAL_ITINERARY: Array<{
  day: string;
  tag: string;
  bgClass: string;
  headingClass: string;
  tagClass: string;
  timeClass: string;
  pdfBg: [number, number, number];
  pdfAccent: [number, number, number];
  items: Array<[string, string, string[]]>;
}> = [
  {
    day: "Friday, 8 January 2027",
    tag: "Opening Day",
    bgClass: "bg-[#f3dce0]",
    headingClass: "text-[#7a1728]",
    tagClass: "bg-[#e5bdc4] text-[#7a1728]",
    timeClass: "text-[#7a1728]",
    pdfBg: [243, 220, 224],
    pdfAccent: [122, 23, 40],
    items: [
      ["4:30 PM – 6:00 PM", "Inauguration & Dance Performances by Upcoming Artists · Amphitheatre (Open for All)", ["inauguration"]],
      ["4:30 PM onwards", "TANDAV Art Show by Artist Bhagya Ajaikumar · Welcome Area (Open for All)", ["tandav"]],
      ["6:30 PM onwards", "Three Forces, One Stage and Agam Band · Auditorium", ["three forces", "agam"]],
    ],
  },
  {
    day: "Saturday, 9 January 2027",
    tag: "Music & Dance",
    bgClass: "bg-white",
    headingClass: "text-plum",
    tagClass: "bg-tint text-plum",
    timeClass: "text-plum",
    pdfBg: [255, 255, 255],
    pdfAccent: [63, 20, 65],
    items: [
      ["10:00 AM – 4:00 PM", "Workshops & Wellness: Kolu (Kalaripayattu), Salsa, Jive, Sound Healing, Drumming & Yoga Raaga · Studio / Banquet Hall", ["kolu", "kalaripayattu", "salsa", "jive", "sound healing", "drumming", "yoga raaga"]],
      ["3:30 PM – 5:45 PM", "A Kathak Performance and Khechara Academy of Bharatanatyam · Auditorium", ["kathak", "khechara"]],
      ["5:00 PM onwards", "Art Exhibition by Swasti Gallery · Banquet Hall (Open for All)", ["swasti"]],
      ["5:45 PM – 7:35 PM", "Dance Alchemy and Sri Nimishambha School of Dance · Auditorium", ["dance alchemy", "nimishambha"]],
      ["7:45 PM onwards", "Fusion Express · Auditorium", ["fusion express"]],
    ],
  },
  {
    day: "Sunday, 10 January 2027",
    tag: "Fusion & Finale",
    bgClass: "bg-[#eadced]",
    headingClass: "text-[#3f1441]",
    tagClass: "bg-[#d9c1df] text-[#3f1441]",
    timeClass: "text-[#3f1441]",
    pdfBg: [234, 220, 237],
    pdfAccent: [63, 20, 65],
    items: [
      ["7:15 AM onwards", "Wellness Morning: Dance Fitness Marathon & Organic Food Breakfast · Amphitheatre / Banquet Hall", ["dance fitness", "organic", "breakfast"]],
      ["8:30 AM – 9:30 AM", "Talk on Active Health and Longevity · Amphitheatre (Open for All)", ["active health", "longevity"]],
      ["10:00 AM – 6:00 PM", "Workshops: Meipadam, Bharatanatyam, Carving Rhythm (Linocut) & Culinary Exploration", ["meipadam", "dikshitar", "bharatanatyam workshop", "carving rhythm", "linocut", "culinary"]],
      ["4:30 PM – 6:00 PM", "Interactive Discussion on Mahabharata · Amphitheatre (Open for All)", ["interactive discussion"]],
      ["6:00 PM onwards", "Nritya Naada · Amphitheatre (Open for All)", ["nritya naada"]],
      ["7:00 PM onwards", "The Warrior's Path and Mahabharata: A Mirror to Humanity · Auditorium", ["warrior's path", "mirror to humanity"]],
      ["Post-show", "Meet the RASA Artists · Amphitheatre (Open for All)", ["meet the rasa artists"]],
    ],
  },
];

/** Same PDF generator as WhatsApp — fetched from backend. */
async function downloadTicketsPdf(list: PassBooking[]) {
  const primary = list[0];
  if (!primary?.customerEmail) {
    throw new Error("Missing booking email for PDF download");
  }
  const response = await fetch(`${API_BASE}/bookings/ticket-pdf`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      bookingIds: list.map((p) => p.id),
      email: primary.customerEmail,
    }),
  });
  if (!response.ok) {
    const json = (await response.json().catch(() => null)) as { message?: string | string[] } | null;
    const message = json?.message;
    throw new Error(
      Array.isArray(message) ? message.join(", ") : message || "Could not download ticket PDF",
    );
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `RASA-Tickets-${primary.bookingReference}.pdf`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
