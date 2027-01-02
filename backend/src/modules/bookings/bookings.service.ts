import { randomBytes } from 'crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BookingMode, Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { pageArgs, pageMeta } from '../../common/utils/pagination';
import { InventoryService } from '../sessions/inventory.service';
import {
  CancelPendingBookingsDto,
  CreateBookingDto,
  CreateCartBookingDto,
  TicketPdfDto,
} from './dto/booking.dto';
import { ListBookingsQueryDto } from '../payments/dto/payment.dto';
import { bookingInclude, PaymentsService } from '../payments/payments.service';
import { TicketMailer } from '../tickets/ticket-mailer.service';
import { qrDataUrl } from '../tickets/ticket-qr';
import { buildTicketPdfBuffer } from '../tickets/ticket-pdf.builder';
import { TicketWhatsappService } from '../tickets/ticket-whatsapp.service';

const FUSION_BOGO_EXCLUDED_ROWS = new Set(['X', 'Y', 'Z', 'ZA', 'ZB', 'ZC']);

function isFusionBogoEligibleRow(rowLabel: string) {
  return !FUSION_BOGO_EXCLUDED_ROWS.has(rowLabel);
}

const ticketPdfInclude = {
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
      startAt: true,
      endAt: true,
      event: { select: { title: true } },
      venue: { select: { name: true } },
    },
  },
} satisfies Prisma.BookingInclude;

type AttendeeRecord = {
  name: string;
  email?: string;
  phone?: string;
  eventSeatId?: string;
  seatLabel?: string;
};

@Injectable()
export class BookingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly inventory: InventoryService,
    private readonly payments: PaymentsService,
    private readonly mailer: TicketMailer,
    private readonly whatsapp: TicketWhatsappService,
    private readonly config: ConfigService,
  ) {}

  async create(dto: CreateBookingDto) {
    const session = await this.prisma.eventSession.findUnique({
      where: { id: dto.eventSessionId },
      include: { event: { select: { bookingMode: true, title: true, slug: true, status: true } } },
    });
    if (!session) {
      throw new NotFoundException('Session not found');
    }
    if (session.event.status !== 'PUBLISHED') {
      throw new BadRequestException(`${session.event.title} is not open for booking`);
    }

    if (
      session.event.slug === 'three-forces-agam-band' &&
      session.event.bookingMode === BookingMode.SEAT_BASED &&
      dto.holdToken
    ) {
      await this.assertThreeForcesAeHasFusion(
        this.prisma,
        [{ holdToken: dto.holdToken, eventSessionId: dto.eventSessionId, slug: session.event.slug }],
        false,
      );
    }

    const booking = await this.prisma.$transaction(async (tx) => {
      await this.inventory.expireStaleReservations(tx, session.id);
      if (session.event.bookingMode === BookingMode.SEAT_BASED) {
        return this.createSeatBooking(tx, dto, session.price, {
          complimentarySeatIds:
            session.event.slug === 'fusion-express' ? dto.complimentaryEventSeatIds : undefined,
        });
      }
      return this.createCapacityBooking(tx, dto, session);
    });

    if (new Prisma.Decimal(booking.totalAmount).isZero()) {
      void this.mailer.deliver(booking.id);
      void this.whatsapp.deliver(booking.id);
      return { booking, checkout: null };
    }
    const checkout = await this.payments.createCheckout(booking.id);
    const refreshed = await this.prisma.booking.findUniqueOrThrow({
      where: { id: booking.id },
      include: bookingInclude,
    });
    return { booking: refreshed, checkout };
  }

  async createCart(dto: CreateCartBookingDto) {
    const FUSION_SLUG = 'fusion-express';
    const FUSION_INCLUDED_SLUGS = new Set([
      'kathak-and-bharatanatyam',
      'dance-alchemy-and-nimishambha',
    ]);

    const seenSessions = new Set<string>();
    for (const item of dto.items) {
      if (seenSessions.has(item.eventSessionId)) {
        throw new BadRequestException('Duplicate session in cart');
      }
      seenSessions.add(item.eventSessionId);
    }

    const created = await this.prisma.$transaction(async (tx) => {
      // Load sessions first so we can process Fusion Express before included Saturday shows
      const entries = await Promise.all(
        dto.items.map(async (item) => {
          const session = await tx.eventSession.findUnique({
            where: { id: item.eventSessionId },
            include: {
              event: { select: { id: true, slug: true, title: true, status: true, bookingMode: true } },
            },
          });
          if (!session) {
            throw new NotFoundException('Session not found');
          }
          if (session.event.status !== 'PUBLISHED') {
            throw new BadRequestException(`${session.event.title} is not open for booking`);
          }
          if (session.status === 'CANCELLED' || session.status === 'SOLD_OUT') {
            throw new ConflictException('This session is not available for booking');
          }
          return { item, session };
        }),
      );

      await this.assertThreeForcesAeHasFusion(
        tx,
        entries.map(({ item, session }) => ({
          holdToken: item.holdToken,
          eventSessionId: item.eventSessionId,
          slug: session.event.slug,
        })),
        true,
      );

      for (const { session } of entries) {
        await this.inventory.expireStaleReservations(tx, session.id);
      }

      // Process Fusion Express first to know how many complimentary seats it unlocks
      const ordered = [
        ...entries.filter((e) => e.session.event.slug === FUSION_SLUG),
        ...entries.filter((e) => e.session.event.slug !== FUSION_SLUG),
      ];

      let fusionSeatCount = 0;
      const results = [];
      for (const { item, session } of ordered) {
        const complimentarySeatIds = item.complimentaryEventSeatIds ?? [];
        if (complimentarySeatIds.length > 0 && session.event.slug !== FUSION_SLUG) {
          throw new BadRequestException('Complimentary Fusion seats can only be added to Fusion Express');
        }
        const singleDto: CreateBookingDto = {
          eventSessionId: item.eventSessionId,
          holdToken: item.holdToken,
          quantity: item.quantity,
          attendees: item.attendees,
          customerName: dto.customerName,
          customerEmail: dto.customerEmail,
          customerPhone: dto.customerPhone,
          complimentaryEventSeatIds: complimentarySeatIds,
        };
        const isIncludedSatShow =
          fusionSeatCount > 0 && FUSION_INCLUDED_SLUGS.has(session.event.slug);

        // Defer confirmation for ₹0 items until we know whether the cart also has paid items;
        // this prevents free items from confirming + emailing before Razorpay payment succeeds.
        const booking =
          session.event.bookingMode === BookingMode.SEAT_BASED
            ? await this.createSeatBooking(
                tx,
                singleDto,
                session.price,
                session.event.slug === FUSION_SLUG
                  ? { complimentarySeatIds, deferFreeConfirm: true }
                  : isIncludedSatShow
                    ? { freeSeatsCount: fusionSeatCount, deferFreeConfirm: true }
                    : { deferFreeConfirm: true },
              )
            : await this.createCapacityBooking(tx, singleDto, session, {
                deferFreeConfirm: true,
              });

        if (session.event.slug === FUSION_SLUG) {
          fusionSeatCount += booking.quantity;
        }
        results.push(booking);
      }

      const cartTotal = results.reduce(
        (sum, b) => sum.plus(b.totalAmount),
        new Prisma.Decimal(0),
      );
      if (cartTotal.isZero()) {
        const confirmed = [];
        for (const b of results) {
          confirmed.push(await this.payments.confirmFree(tx, b.id));
        }
        return confirmed;
      }
      return results;
    });

    const freeConfirmed = created.filter((b) => b.bookingStatus === 'CONFIRMED');
    if (freeConfirmed.length > 0) {
      const freeIds = freeConfirmed.map((b) => b.id);
      void this.mailer.deliverBatch(freeIds);
      void this.whatsapp.deliverBatch(freeIds);
    }

    const pendingPaid = created.filter((b) => b.bookingStatus !== 'CONFIRMED');
    if (pendingPaid.length === 0) {
      return { bookings: created, checkout: null };
    }

    const checkout = await this.payments.createCartCheckout(pendingPaid.map((b) => b.id));
    const refreshed = await this.prisma.booking.findMany({
      where: { id: { in: created.map((b) => b.id) } },
      include: bookingInclude,
      orderBy: { createdAt: 'asc' },
    });
    return { bookings: refreshed, checkout };
  }

  async retryCheckout(bookingId: string) {
    const checkout = await this.payments.createCheckout(bookingId);
    const booking = await this.prisma.booking.findUniqueOrThrow({
      where: { id: bookingId },
      include: bookingInclude,
    });
    return { booking, checkout };
  }

  async cancelPending(dto: CancelPendingBookingsDto) {
    const email = dto.email.toLowerCase();
    return this.prisma.$transaction(async (tx) => {
      if (dto.bookingIds.length === 0) return { cancelled: 0 };
      await tx.$queryRaw`
        SELECT id FROM bookings
        WHERE id IN (${Prisma.join(dto.bookingIds.map((id) => Prisma.sql`CAST(${id} AS uuid)`))})
        ORDER BY id
        FOR UPDATE
      `;
      const pending = await tx.booking.findMany({
        where: {
          id: { in: dto.bookingIds },
          customerEmail: email,
          bookingStatus: 'PENDING',
        },
        include: { bookingSeats: { select: { eventSeatId: true } } },
      });
      if (pending.length === 0) return { cancelled: 0 };

      const ids = pending.map((b) => b.id);
      const seatIds = pending.flatMap((b) => b.bookingSeats.map((s) => s.eventSeatId));

      await tx.booking.updateMany({
        where: { id: { in: ids } },
        data: { bookingStatus: 'CANCELLED', paymentStatus: 'FAILED' },
      });
      await tx.payment.updateMany({
        where: { bookingId: { in: ids }, status: 'CREATED' },
        data: { status: 'FAILED' },
      });
      if (seatIds.length > 0) {
        await tx.bookingSeat.deleteMany({
          where: { bookingId: { in: ids } },
        });
        await tx.eventSeat.updateMany({
          where: { id: { in: seatIds }, status: 'HELD' },
          data: { status: 'AVAILABLE', holdToken: null, holdExpiresAt: null },
        });
      }
      return { cancelled: ids.length };
    });
  }

  async findAll(query: ListBookingsQueryDto) {
    const { page, limit, skip, take } = pageArgs(query.page, query.limit);
    const search = query.search?.trim();
    const where: Prisma.BookingWhereInput = {
      ...(query.eventSessionId ? { eventSessionId: query.eventSessionId } : {}),
      ...(query.bookingStatus ? { bookingStatus: query.bookingStatus } : {}),
      ...(query.bookingStatus === 'CANCELLED'
        ? { tickets: { some: { status: 'CANCELLED' } } }
        : {}),
      ...(query.bookingMode ? { session: { event: { bookingMode: query.bookingMode } } } : {}),
      ...(query.email ? { customerEmail: query.email.toLowerCase() } : {}),
      ...(search
        ? {
            OR: [
              { bookingReference: { contains: search, mode: 'insensitive' } },
              { customerName: { contains: search, mode: 'insensitive' } },
              { customerEmail: { contains: search, mode: 'insensitive' } },
              { customerPhone: { contains: search } },
            ],
          }
        : {}),
    };
    const [data, total] = await Promise.all([
      this.prisma.booking.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        include: bookingInclude,
      }),
      this.prisma.booking.count({ where }),
    ]);
    return { data, meta: pageMeta(total, page, limit) };
  }

  async findOne(id: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id },
      include: bookingInclude,
    });
    if (!booking) {
      throw new NotFoundException('Booking not found');
    }
    return booking;
  }

  async lookup(reference: string, email: string) {
    const booking = await this.prisma.booking.findFirst({
      where: { bookingReference: { equals: reference.trim(), mode: 'insensitive' } },
      select: { id: true, customerEmail: true },
    });
    if (!booking || booking.customerEmail !== email.toLowerCase()) {
      throw new NotFoundException('Booking not found');
    }
    return this.status(booking.id, email);
  }

  async status(id: string, email: string) {
    const booking = await this.findOne(id);
    if (booking.customerEmail !== email.toLowerCase()) {
      throw new NotFoundException('Booking not found');
    }
    const siteUrl = (this.config.get<string>('siteUrl') ?? 'https://rasafestival.com').trim();
    const tickets = await Promise.all(
      booking.tickets.map(async (ticket) => {
        const { qrToken, ...rest } = ticket;
        return {
          ...rest,
          seatLabel: ticket.bookingSeat?.eventSeat.seat.seatLabel ?? null,
          showTitle: ticket.session?.event.title ?? null,
          qrDataUrl: qrToken ? await qrDataUrl(qrToken, siteUrl) : null,
        };
      }),
    );
    return { ...booking, tickets };
  }

  /** Same PDF WhatsApp sends — used by website Download PDF. */
  async buildCustomerTicketPdf(dto: TicketPdfDto) {
    const email = dto.email.toLowerCase();
    const uniqueIds = [...new Set(dto.bookingIds.filter(Boolean))];
    const bookings = await this.prisma.booking.findMany({
      where: { id: { in: uniqueIds }, bookingStatus: 'CONFIRMED' },
      include: ticketPdfInclude,
      orderBy: { createdAt: 'asc' },
    });
    const ready = bookings.filter((b) => b.tickets.length > 0 && b.customerEmail === email);
    if (ready.length === 0) {
      throw new NotFoundException('No confirmed tickets found for that email');
    }
    const siteUrl = (this.config.get<string>('siteUrl') ?? 'https://rasafestival.com').trim();
    const buffer = await buildTicketPdfBuffer(ready, siteUrl);
    const filename = `RASA-Tickets-${ready[0].bookingReference}.pdf`;
    return { buffer, filename };
  }

  /**
   * Every seat on Three Forces / Agam Band requires a matching Fusion Express seat.
   * Single-show checkout cannot satisfy this — reject Agam Band holds without Fusion.
   */
  private async assertThreeForcesAeHasFusion(
    db: Prisma.TransactionClient | PrismaService,
    entries: Array<{ holdToken?: string; eventSessionId: string; slug: string }>,
    allowWithFusionInCart: boolean,
  ) {
    const friday = entries.find((e) => e.slug === 'three-forces-agam-band' && e.holdToken);
    if (!friday?.holdToken) return;

    const heldCount = await db.eventSeat.count({
      where: {
        holdToken: friday.holdToken,
        eventSessionId: friday.eventSessionId,
        status: 'HELD',
      },
    });
    if (heldCount <= 0) return;

    if (!allowWithFusionInCart) {
      throw new BadRequestException(
        `Three Forces, One Stage and Agam Band require ${heldCount} matching Fusion Express seat${heldCount === 1 ? '' : 's'} in the same booking. Add both shows to your cart and checkout together.`,
      );
    }

    const fusion = entries.find((e) => e.slug === 'fusion-express' && e.holdToken);
    if (!fusion?.holdToken) {
      throw new BadRequestException(
        `Agam Band seats require ${heldCount} Fusion Express seat${heldCount === 1 ? '' : 's'} in the same booking.`,
      );
    }
    const fusionHeld = await db.eventSeat.count({
      where: {
        holdToken: fusion.holdToken,
        eventSessionId: fusion.eventSessionId,
        status: 'HELD',
      },
    });
    if (fusionHeld < heldCount) {
      throw new BadRequestException(
        `Agam Band seats require at least ${heldCount} Fusion Express seat${heldCount === 1 ? '' : 's'} (you have ${fusionHeld}).`,
      );
    }
  }

  private async createSeatBooking(
    tx: Prisma.TransactionClient,
    dto: CreateBookingDto,
    _sessionPrice: Prisma.Decimal,
    options?: { freeSeatsCount?: number; complimentarySeatIds?: string[]; deferFreeConfirm?: boolean },
  ) {
    if (!dto.holdToken) {
      throw new BadRequestException('A seat hold is required');
    }
    const now = new Date();
    const checkoutToken = randomBytes(32).toString('hex');
    const claimed = await tx.eventSeat.updateMany({
      where: {
        holdToken: dto.holdToken,
        status: 'HELD',
        holdExpiresAt: { gt: now },
        bookingSeats: {
          none: {
            booking: { bookingStatus: { in: ['PENDING', 'CONFIRMED'] } },
          },
        },
      },
      data: {
        holdToken: checkoutToken,
        holdExpiresAt: new Date(Date.now() + this.ttlMs()),
      },
    });
    if (claimed.count === 0) {
      throw new BadRequestException('The seat hold is missing or has expired');
    }
    const held = await tx.eventSeat.findMany({
      where: { eventSessionId: dto.eventSessionId, holdToken: checkoutToken },
      include: { seat: { select: { seatLabel: true, rowLabel: true } } },
    });
    if (held.length === 0) {
      throw new BadRequestException('The seat hold is missing or has expired');
    }
    const covered = await tx.eventSeat.findMany({
      where: { holdToken: checkoutToken, eventSessionId: { not: dto.eventSessionId } },
      select: { id: true },
    });
    if (dto.attendees && dto.attendees.length !== held.length) {
      throw new BadRequestException('Provide one attendee for each held seat');
    }
    const subtotal = held.reduce(
      (sum, seat) => sum.plus(seat.price),
      new Prisma.Decimal(0),
    );
    const complimentaryIds = new Set(options?.complimentarySeatIds ?? []);
    if (complimentaryIds.size > 0) {
      const heldById = new Map(held.map((seat) => [seat.id, seat]));
      for (const id of complimentaryIds) {
        const seat = heldById.get(id);
        if (!seat) {
          throw new BadRequestException('A complimentary Fusion seat is not in this hold');
        }
        if (!isFusionBogoEligibleRow(seat.seat.rowLabel)) {
          throw new BadRequestException(
            'Complimentary Fusion Express seats are not available for rows X–ZC',
          );
        }
      }
      const eligiblePaidCount = held.filter(
        (seat) => !complimentaryIds.has(seat.id) && isFusionBogoEligibleRow(seat.seat.rowLabel),
      ).length;
      if (complimentaryIds.size > eligiblePaidCount) {
        throw new BadRequestException(
          'Fusion Express includes one complimentary seat for each paid Fusion seat outside rows X–ZC',
        );
      }
    }
    const freeSeatIds =
      complimentaryIds.size > 0
        ? complimentaryIds
        : new Set(held.slice(0, Math.min(options?.freeSeatsCount ?? 0, held.length)).map((seat) => seat.id));
    const discountAmount = held
      .filter((seat) => freeSeatIds.has(seat.id))
      .reduce((sum, seat) => sum.plus(seat.price), new Prisma.Decimal(0));
    const totalAmount = Prisma.Decimal.max(new Prisma.Decimal(0), subtotal.minus(discountAmount));

    const attendees: AttendeeRecord[] = held.map((seat, index) => ({
      name: dto.attendees?.[index]?.name ?? dto.customerName,
      email: dto.attendees?.[index]?.email ?? dto.customerEmail,
      phone: dto.attendees?.[index]?.phone ?? dto.customerPhone,
      eventSeatId: seat.id,
      seatLabel: seat.seat.seatLabel,
    }));
    const booking = await this.insertBooking(tx, {
      eventSessionId: dto.eventSessionId,
      customerName: dto.customerName,
      customerEmail: dto.customerEmail,
      customerPhone: dto.customerPhone,
      quantity: held.length,
      subtotal,
      discountAmount,
      totalAmount,
      attendees,
    });
    await tx.bookingSeat.createMany({
      data: [
        ...held.map((seat) => ({
          bookingId: booking.id,
          eventSeatId: seat.id,
          price: freeSeatIds.has(seat.id) ? 0 : seat.price,
        })),
        ...covered.map((seat) => ({
          bookingId: booking.id,
          eventSeatId: seat.id,
          price: 0,
        })),
      ],
    });
    if (totalAmount.isZero() && !options?.deferFreeConfirm) {
      return this.payments.confirmFree(tx, booking.id);
    }
    return tx.booking.findUniqueOrThrow({ where: { id: booking.id }, include: bookingInclude });
  }

  private async createCapacityBooking(
    tx: Prisma.TransactionClient,
    dto: CreateBookingDto,
    session: { id: string; price: Prisma.Decimal; event: { bookingMode: BookingMode } },
    options?: { deferFreeConfirm?: boolean },
  ) {
    if (!dto.quantity) {
      throw new BadRequestException('Quantity is required');
    }
    if (!dto.attendees || dto.attendees.length !== dto.quantity) {
      throw new BadRequestException('Provide one attendee for each place');
    }
    if (session.event.bookingMode === BookingMode.CAPACITY_BASED) {
      await this.inventory.assertCapacity(tx, session.id, dto.quantity);
    }
    const subtotal = new Prisma.Decimal(session.price).mul(dto.quantity);
    const attendees: AttendeeRecord[] = dto.attendees.map((attendee) => ({
      name: attendee.name,
      email: attendee.email ?? dto.customerEmail,
      phone: attendee.phone ?? dto.customerPhone,
    }));
    const booking = await this.insertBooking(tx, {
      eventSessionId: session.id,
      customerName: dto.customerName,
      customerEmail: dto.customerEmail,
      customerPhone: dto.customerPhone,
      quantity: dto.quantity,
      subtotal,
      attendees,
    });
    if (subtotal.isZero() && !options?.deferFreeConfirm) {
      return this.payments.confirmFree(tx, booking.id);
    }
    return tx.booking.findUniqueOrThrow({ where: { id: booking.id }, include: bookingInclude });
  }

  private async insertBooking(
    tx: Prisma.TransactionClient,
    input: {
      eventSessionId: string;
      customerName: string;
      customerEmail: string;
      customerPhone: string;
      quantity: number;
      subtotal: Prisma.Decimal;
      discountAmount?: Prisma.Decimal;
      totalAmount?: Prisma.Decimal;
      attendees: AttendeeRecord[];
    },
  ) {
    const discountAmount = input.discountAmount ?? new Prisma.Decimal(0);
    const totalAmount = input.totalAmount ?? input.subtotal;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        return await tx.booking.create({
          data: {
            bookingReference: `RASA${randomBytes(5).toString('hex').toUpperCase()}`,
            eventSessionId: input.eventSessionId,
            customerName: input.customerName.trim(),
            customerEmail: input.customerEmail.toLowerCase(),
            customerPhone: input.customerPhone.replace(/\s+/g, ''),
            quantity: input.quantity,
            subtotal: input.subtotal,
            discountAmount,
            totalAmount,
            attendees: input.attendees as unknown as Prisma.InputJsonValue,
          },
        });
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002' &&
          attempt < 4
        ) {
          continue;
        }
        throw error;
      }
    }
    throw new BadRequestException('Could not create a booking reference');
  }

  private ttlMs() {
    return (this.config.get<number>('holds.ttlMinutes') ?? 12) * 60 * 1000;
  }
}
