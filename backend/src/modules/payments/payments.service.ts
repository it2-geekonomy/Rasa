import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, BookingStatus } from '@prisma/client';
import Razorpay = require('razorpay');
import { PrismaService } from '../../common/prisma/prisma.service';
import { pageArgs, pageMeta } from '../../common/utils/pagination';
import { ListPaymentsQueryDto, VerifyPaymentDto } from './dto/payment.dto';
import { TicketMailer } from '../tickets/ticket-mailer.service';
import { TicketWhatsappService } from '../tickets/ticket-whatsapp.service';
import { InventoryService } from '../sessions/inventory.service';
import { TicketsService } from '../tickets/tickets.service';
import {
  clampRazorpayNotes,
  clampRazorpayText,
  checkoutSignature,
  razorpayCheckoutDescription,
  signaturesMatch,
  webhookSignature,
} from './razorpay.util';

type Tx = Prisma.TransactionClient;

type CapturedPayment = {
  paymentRowId: string;
  paymentId: string;
  signature?: string;
  seatIds: string[];
};

type CaptureResult = {
  outcome: 'ignored' | 'already' | 'late' | 'confirmed';
  booking: Prisma.BookingGetPayload<{ include: typeof bookingInclude }> | null;
};

const FUSION_SLUG = 'fusion-express';
const FUSION_DEPENDENT_SLUGS = new Set([
  'kathak-and-bharatanatyam',
  'dance-alchemy-and-nimishambha',
  'three-forces-agam-band',
]);

export type CheckoutPayload = {
  keyId: string;
  orderId: string;
  amount: number;
  currency: 'INR';
  paymentId: string;
  description: string;
  notes: Record<string, string>;
};

function money(value: Prisma.Decimal | number) {
  return Math.round(Number(value) * 100) / 100;
}

const paymentSelect = {
  id: true,
  bookingId: true,
  amount: true,
  currency: true,
  status: true,
  provider: true,
  razorpayOrderId: true,
  razorpayPaymentId: true,
  paidAt: true,
  createdAt: true,
} satisfies Prisma.PaymentSelect;

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly tickets: TicketsService,
    private readonly mailer: TicketMailer,
    private readonly whatsapp: TicketWhatsappService,
    private readonly inventory: InventoryService,
  ) {}

  async createCheckout(bookingId: string): Promise<CheckoutPayload> {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        bookingSeats: { select: { eventSeatId: true } },
        session: {
          select: {
            sessionName: true,
            event: { select: { title: true, slug: true, bookingMode: true } },
          },
        },
      },
    });
    if (!booking) {
      throw new NotFoundException('Booking not found');
    }
    if (booking.bookingStatus !== BookingStatus.PENDING) {
      throw new ConflictException('This booking is no longer awaiting payment');
    }
    await this.assertReservation(booking);
    const { keyId, keySecret } = this.credentials(booking.bookingReference);
    const amount = this.toPaise(booking.totalAmount);
    const notes = clampRazorpayNotes({
      source: 'rasa',
      project: 'RASA Festival',
      bookingId: booking.id,
      bookingReference: booking.bookingReference,
      event: booking.session.event.title,
      eventSlug: booking.session.event.slug,
      bookingMode: booking.session.event.bookingMode,
      sessionName: booking.session.sessionName ?? '',
      quantity: String(booking.quantity),
      amountInr: String(booking.totalAmount),
    });
    const description = razorpayCheckoutDescription({
      eventTitle: booking.session.event.title,
      bookingReference: booking.bookingReference,
    });
    let orderId: string;
    try {
      const client = new Razorpay({ key_id: keyId, key_secret: keySecret });
      const order = await client.orders.create({
        amount,
        currency: 'INR',
        receipt: clampRazorpayText(booking.bookingReference, 40),
        notes,
      });
      orderId = order.id;
    } catch (error) {
      const detail = razorpayError(error);
      this.logger.error(`Razorpay order failed for ${booking.bookingReference}: ${detail}`);
      const rejectedKeys = detail === 'Authentication failed';
      throw new BadGatewayException(
        rejectedKeys
          ? `Razorpay rejected the API keys. Booking ${booking.bookingReference} stays pending.`
          : `Could not start checkout for ${booking.bookingReference}: ${detail}`,
      );
    }

    const payment = await this.prisma.payment.create({
      data: {
        bookingId: booking.id,
        amount: booking.totalAmount,
        currency: 'INR',
        status: 'CREATED',
        razorpayOrderId: orderId,
      },
      select: paymentSelect,
    });
    return {
      keyId,
      orderId,
      amount,
      currency: 'INR',
      paymentId: payment.id,
      description,
      notes,
    };
  }

  async createCartCheckout(bookingIds: string[]) {
    if (bookingIds.length === 1) {
      return this.createCheckout(bookingIds[0]);
    }
    const bookings = await this.prisma.booking.findMany({
      where: { id: { in: bookingIds } },
      select: {
        id: true,
        bookingReference: true,
        totalAmount: true,
        quantity: true,
        bookingStatus: true,
        paymentStatus: true,
        session: {
          select: {
            sessionName: true,
            event: { select: { title: true, slug: true, bookingMode: true } },
          },
        },
      },
    });
    if (bookings.length !== bookingIds.length) {
      throw new NotFoundException('One or more bookings were not found');
    }
    const total = bookings.reduce(
      (sum, b) => sum.plus(b.totalAmount),
      new Prisma.Decimal(0),
    );
    const amount = this.toPaise(total);
    if (amount <= 0) {
      throw new BadRequestException('Free bookings do not need Razorpay checkout');
    }

    const ordered = bookingIds
      .map((id) => bookings.find((b) => b.id === id))
      .filter((b): b is (typeof bookings)[number] => Boolean(b));
    const eventTitles = ordered.map((b) => b.session.event.title);
    const bookingReferences = ordered.map((b) => b.bookingReference);
    const eventBreakdown = ordered
      .map((b) => `${b.session.event.title}=${b.totalAmount}`)
      .join(' | ');
    const notes = clampRazorpayNotes({
      source: 'rasa',
      project: 'RASA Festival',
      cart: 'true',
      cartBookingIds: bookingIds.join(','),
      bookingReferences: bookingReferences.join(','),
      events: eventTitles.join(' | '),
      eventSlugs: ordered.map((b) => b.session.event.slug).join(','),
      eventBreakdown,
      amountInr: String(total),
    });
    const description = razorpayCheckoutDescription({
      eventTitles,
      bookingReferences,
    });

    const { keyId, keySecret } = this.credentials();
    const client = new Razorpay({ key_id: keyId, key_secret: keySecret });
    let orderId: string;
    try {
      const order = await client.orders.create({
        amount,
        currency: 'INR',
        receipt: clampRazorpayText(bookings[0].bookingReference, 40),
        notes,
      });
      orderId = order.id;
    } catch (error) {
      const detail = razorpayError(error);
      this.logger.error(`Razorpay cart order failed: ${detail}`);
      throw new BadGatewayException(
        detail.includes('Authentication failed')
          ? 'Razorpay rejected the API keys. Check RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend/.env.'
          : 'Could not start Razorpay checkout. Your bookings stay pending.',
      );
    }

    const primary = await this.prisma.payment.create({
      data: {
        bookingId: bookings[0].id,
        provider: 'RAZORPAY',
        razorpayOrderId: orderId,
        amount: bookings[0].totalAmount,
        currency: 'INR',
        status: 'CREATED',
      },
    });
    for (let index = 1; index < bookings.length; index += 1) {
      await this.prisma.payment.create({
        data: {
          bookingId: bookings[index].id,
          provider: 'RAZORPAY_CART',
          razorpayOrderId: `${orderId}#${index}`,
          amount: bookings[index].totalAmount,
          currency: 'INR',
          status: 'CREATED',
        },
      });
    }

    return {
      keyId,
      orderId,
      amount,
      currency: 'INR',
      paymentId: primary.id,
      description,
      notes,
    };
  }

  async verify(dto: VerifyPaymentDto) {
    const { keySecret } = this.credentials();
    const expected = checkoutSignature(dto.razorpayOrderId, dto.razorpayPaymentId, keySecret);
    if (!signaturesMatch(expected, dto.razorpaySignature)) {
      throw new UnauthorizedException('Invalid payment signature');
    }
    const { result, companions } = await this.captureOrder({
      orderId: dto.razorpayOrderId,
      paymentId: dto.razorpayPaymentId,
      signature: dto.razorpaySignature,
      skipCompanionsWhenLate: true,
    });
    this.deliverConfirmed([result, ...companions]);
    if (result.outcome === 'late') {
      throw new ConflictException(
        'Payment was received after the reservation expired. The seats were not confirmed.',
      );
    }
    return result.booking;
  }

  async handleWebhook(rawBody: Buffer, signature: string, body: unknown) {
    const secret = this.config.get<string>('razorpay.webhookSecret') ?? '';
    if (!secret) {
      throw new ServiceUnavailableException('Razorpay webhook secret is not configured');
    }
    const expected = webhookSignature(rawBody, secret);
    if (!signature || !signaturesMatch(expected, signature)) {
      throw new UnauthorizedException('Invalid webhook signature');
    }
    const event = body as {
      event?: string;
      payload?: {
        payment?: {
          entity?: { id?: string; order_id?: string; amount?: number; status?: string };
        };
      };
    };
    const payment = event.payload?.payment?.entity;
    const orderId = payment?.order_id;
    const paymentId = payment?.id;
    if (!orderId || !paymentId) {
      return { received: true, ignored: true };
    }
    if (event.event === 'payment.captured' || event.event === 'order.paid') {
      const { result, companions } = await this.captureOrder({
        orderId,
        paymentId,
        amountPaise: payment?.amount,
      });
      this.deliverConfirmed([result, ...companions]);
      if (result.outcome === 'ignored') {
        return { received: true, ignored: true };
      }
      return { received: true, outcome: result.outcome };
    }
    if (event.event === 'payment.failed') {
      try {
        await this.markFailed(orderId, paymentId);
      } catch (err) {
        // Never 500 a failed-payment webhook — Razorpay retries forever and floods logs.
        this.logger.error(
          `markFailed failed for order=${orderId} payment=${paymentId}: ${
            err instanceof Error ? err.message : String(err)
          }`,
        );
      }
      return { received: true, outcome: 'failed' };
    }
    return { received: true, ignored: true };
  }

  async getSummary() {
    const payments = await this.prisma.payment.findMany({
      select: {
        amount: true,
        status: true,
        booking: {
          select: {
            session: {
              select: {
                event: { select: { id: true, title: true } },
              },
            },
          },
        },
      },
    });

    const totals = {
      capturedRevenue: 0,
      capturedCount: 0,
      pendingCount: 0,
      pendingAmount: 0,
      failedCount: 0,
      failedAmount: 0,
      refundedCount: 0,
      refundedAmount: 0,
    };
    const byShow = new Map<
      string,
      { eventId: string; title: string; capturedPayments: number; capturedRevenue: number }
    >();

    for (const payment of payments) {
      const amount = money(payment.amount);
      if (payment.status === 'CAPTURED') {
        totals.capturedRevenue = money(totals.capturedRevenue + amount);
        totals.capturedCount += 1;
        const event = payment.booking.session.event;
        const current = byShow.get(event.id) ?? {
          eventId: event.id,
          title: event.title,
          capturedPayments: 0,
          capturedRevenue: 0,
        };
        current.capturedPayments += 1;
        current.capturedRevenue = money(current.capturedRevenue + amount);
        byShow.set(event.id, current);
      } else if (payment.status === 'CREATED' || payment.status === 'AUTHORIZED') {
        totals.pendingCount += 1;
        totals.pendingAmount = money(totals.pendingAmount + amount);
      } else if (payment.status === 'FAILED') {
        totals.failedCount += 1;
        totals.failedAmount = money(totals.failedAmount + amount);
      } else if (payment.status === 'REFUNDED') {
        totals.refundedCount += 1;
        totals.refundedAmount = money(totals.refundedAmount + amount);
      }
    }

    return {
      ...totals,
      paymentCount: payments.length,
      byShow: [...byShow.values()].sort(
        (a, b) => b.capturedRevenue - a.capturedRevenue || a.title.localeCompare(b.title),
      ),
    };
  }

  async findAll(query: ListPaymentsQueryDto) {
    const { page, limit, skip, take } = pageArgs(query.page, query.limit);
    const where: Prisma.PaymentWhereInput = {
      ...(query.bookingId ? { bookingId: query.bookingId } : {}),
      ...(query.status ? { status: query.status } : {}),
    };
    const [data, total] = await Promise.all([
      this.prisma.payment.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        select: paymentSelect,
      }),
      this.prisma.payment.count({ where }),
    ]);
    return { data, meta: pageMeta(total, page, limit) };
  }

  /**
   * Ops recovery when Razorpay captured money after the seat hold expired.
   * Matches primary + cart companion payment ids (`pay_xxx`, `pay_xxx#1`, …)
   * and any other cart rows sharing the same Razorpay order id.
   */
  async recoverLatePayment(
    razorpayPaymentId: string,
    bookingReferences?: string[],
  ) {
    const baseId = razorpayPaymentId.split('#')[0];
    const refs = (bookingReferences ?? []).map((ref) => ref.trim()).filter(Boolean);

    let primary = await this.prisma.payment.findFirst({
      where: {
        OR: [
          { razorpayPaymentId: baseId },
          { razorpayPaymentId: { startsWith: `${baseId}#` } },
        ],
      },
      orderBy: { createdAt: 'asc' },
    });

    // Fallback: cart notes / Razorpay description had booking refs but payment id never landed.
    if (!primary?.razorpayOrderId && refs.length > 0) {
      primary = await this.prisma.payment.findFirst({
        where: { booking: { bookingReference: { in: refs } } },
        orderBy: { createdAt: 'asc' },
      });
    }
    if (!primary?.razorpayOrderId) {
      throw new NotFoundException(
        `No payment row found for ${baseId}${refs.length ? ` / refs ${refs.join(',')}` : ''}`,
      );
    }
    const orderId = primary.razorpayOrderId.split('#')[0];
    const payments = await this.prisma.payment.findMany({
      where: {
        OR: [
          { razorpayOrderId: orderId },
          { razorpayOrderId: { startsWith: `${orderId}#` } },
          ...(refs.length > 0
            ? [{ booking: { bookingReference: { in: refs } } }]
            : []),
        ],
      },
      include: {
        booking: {
          include: {
            bookingSeats: { select: { eventSeatId: true, price: true } },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
    // De-dupe if both order-id and reference filters matched the same rows.
    const seen = new Set<string>();
    const uniquePayments = payments.filter((row) => {
      if (seen.has(row.id)) return false;
      seen.add(row.id);
      return true;
    });
    if (uniquePayments.length === 0) {
      throw new NotFoundException(`No payment rows found for order ${orderId}`);
    }

    const confirmedIds: string[] = [];
    const results: Array<{
      bookingId: string;
      reference: string;
      outcome: 'confirmed' | 'already' | 'seats_unavailable' | 'seats_missing';
    }> = [];

    for (const payment of uniquePayments) {
      const booking = payment.booking;
      if (booking.bookingStatus === BookingStatus.CONFIRMED) {
        results.push({
          bookingId: booking.id,
          reference: booking.bookingReference,
          outcome: 'already',
        });
        continue;
      }

      // cancelPending deletes booking_seats but attendees JSON still has eventSeatId.
      const seatIdsFromRows = booking.bookingSeats.map((line) => line.eventSeatId);
      const seatIdsFromAttendees = readAttendeeSeatIds(booking.attendees);
      const seatIds =
        seatIdsFromRows.length > 0 ? seatIdsFromRows : seatIdsFromAttendees;

      // Paid seat shows must have seat ids; free capacity items may have none.
      if (seatIds.length === 0 && Number(booking.totalAmount) > 0) {
        results.push({
          bookingId: booking.id,
          reference: booking.bookingReference,
          outcome: 'seats_missing',
        });
        continue;
      }

      const recovered = await this.prisma.$transaction(async (tx) => {
        if (seatIds.length > 0) {
          const booked = await tx.eventSeat.updateMany({
            where: {
              id: { in: seatIds },
              status: { in: ['AVAILABLE', 'HELD'] },
            },
            data: { status: 'BOOKED', holdToken: null, holdExpiresAt: null },
          });
          if (booked.count !== seatIds.length) {
            return false;
          }
          // Restore booking_seats if cancelPending wiped them.
          if (seatIdsFromRows.length === 0) {
            const priced = await tx.eventSeat.findMany({
              where: { id: { in: seatIds } },
              select: { id: true, price: true },
            });
            const priceById = new Map(priced.map((row) => [row.id, row.price]));
            await tx.bookingSeat.createMany({
              data: seatIds.map((eventSeatId) => ({
                bookingId: booking.id,
                eventSeatId,
                price: priceById.get(eventSeatId) ?? new Prisma.Decimal(0),
              })),
              skipDuplicates: true,
            });
          }
        }
        const companionOrdinal = uniquePayments
          .filter((row) => row.razorpayOrderId !== orderId)
          .findIndex((row) => row.id === payment.id);
        await this.writeCapturedPayment(tx, payment.id, {
          paymentId:
            payment.razorpayOrderId === orderId
              ? baseId
              : `${baseId}#${companionOrdinal + 1}`,
        });
        await tx.booking.update({
          where: { id: booking.id },
          data: {
            bookingStatus: 'CONFIRMED',
            paymentStatus: 'CAPTURED',
            bookedAt: new Date(),
          },
        });
        await this.tickets.issue(tx, booking.id);
        return true;
      });

      results.push({
        bookingId: booking.id,
        reference: booking.bookingReference,
        outcome: recovered ? 'confirmed' : 'seats_unavailable',
      });
      if (recovered) confirmedIds.push(booking.id);
    }

    if (confirmedIds.length > 0) {
      void this.mailer.deliverBatch(confirmedIds);
      void this.whatsapp.deliverBatch(confirmedIds);
    }

    const blocked = results.filter(
      (row) => row.outcome === 'seats_unavailable' || row.outcome === 'seats_missing',
    );
    if (blocked.length > 0 && confirmedIds.length === 0) {
      throw new ConflictException(
        `Cannot recover ${blocked.map((row) => `${row.reference}:${row.outcome}`).join(', ')}. Refund ${baseId} in Razorpay if seats are gone.`,
      );
    }
    return { paymentId: baseId, results };
  }

  async confirmFree(tx: Tx, bookingId: string) {
    const result = await this.finalize(tx, bookingId, null);
    if (!result.taken) {
      throw new ConflictException('One or more seats are no longer held for this booking');
    }
    return result.booking;
  }

  private deliverConfirmed(results: CaptureResult[]) {
    const confirmedIds: string[] = [];
    for (const item of results) {
      if (item.outcome === 'confirmed' && item.booking) {
        confirmedIds.push(item.booking.id);
      }
    }
    if (confirmedIds.length > 0) {
      void this.mailer.deliverBatch(confirmedIds);
      void this.whatsapp.deliverBatch(confirmedIds);
    }
  }

  private async captureOrder(input: {
    orderId: string;
    paymentId: string;
    signature?: string;
    amountPaise?: number;
    skipCompanionsWhenLate?: boolean;
  }) {
    const rows = await this.prisma.payment.findMany({
      where: { razorpayOrderId: { startsWith: `${input.orderId}#` } },
      select: {
        razorpayOrderId: true,
        amount: true,
        booking: { select: { session: { select: { event: { select: { slug: true } } } } } },
      },
      orderBy: { createdAt: 'asc' },
    });
    const companionInputs = rows.flatMap((row, index) =>
      row.razorpayOrderId
        ? [
            {
              fusion: row.booking.session.event.slug === FUSION_SLUG,
              capture: {
                orderId: row.razorpayOrderId,
                paymentId: `${input.paymentId}#${index + 1}`,
                signature: input.signature,
              },
            },
          ]
        : [],
    );

    const companions: CaptureResult[] = [];
    let pending = companionInputs;

    try {
      // Fusion Express unlocks the other cart shows, so settle it before them.
      const fusionCompanions = companionInputs.filter((row) => row.fusion);
      if (fusionCompanions.length > 0) {
        const primary = await this.prisma.payment.findUnique({
          where: { razorpayOrderId: input.orderId },
          select: { amount: true },
        });
        if (primary) {
          if (input.amountPaise !== undefined) {
            const expectedTotal = rows.reduce(
              (sum, row) => sum.plus(row.amount),
              new Prisma.Decimal(primary.amount),
            );
            if (input.amountPaise !== this.toPaise(expectedTotal)) {
              throw new BadRequestException('Payment amount does not match the booking');
            }
          }
          for (const row of fusionCompanions) {
            companions.push(await this.capture(row.capture));
          }
          pending = companionInputs.filter((row) => !row.fusion);
        }
      }

      const result = await this.capture({
        orderId: input.orderId,
        paymentId: input.paymentId,
        signature: input.signature,
        amountPaise: input.amountPaise,
      });
      if (input.skipCompanionsWhenLate && result.outcome === 'late') {
        return { result, companions };
      }
      for (const row of pending) {
        try {
          companions.push(await this.capture(row.capture));
        } catch (error) {
          this.deliverConfirmed([result]);
          throw error;
        }
      }
      return { result, companions };
    } catch (error) {
      this.deliverConfirmed(companions);
      throw error;
    }
  }

  private async capture(input: {
    orderId: string;
    paymentId: string;
    signature?: string;
    amountPaise?: number;
  }): Promise<CaptureResult> {
    return this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findUnique({
        where: { razorpayOrderId: input.orderId },
      });
      if (!payment) {
        return { outcome: 'ignored' as const, booking: null };
      }
      if (input.amountPaise !== undefined) {
        const companions = await tx.payment.findMany({
          where: { razorpayOrderId: { startsWith: `${input.orderId}#` } },
          select: { amount: true },
        });
        const expectedTotal = companions.reduce(
          (sum, row) => sum.plus(row.amount),
          new Prisma.Decimal(payment.amount),
        );
        if (input.amountPaise !== this.toPaise(expectedTotal)) {
          throw new BadRequestException('Payment amount does not match the booking');
        }
      }
      await tx.$queryRaw`
        SELECT id FROM bookings WHERE id = CAST(${payment.bookingId} AS uuid) FOR UPDATE
      `;
      const booking = await tx.booking.findUnique({
        where: { id: payment.bookingId },
        include: { bookingSeats: { select: { eventSeatId: true } } },
      });
      if (!booking) {
        throw new NotFoundException('Booking not found');
      }
      const current = await tx.payment.findUnique({ where: { id: payment.id } });
      if (
        booking.bookingStatus === BookingStatus.CONFIRMED &&
        current?.razorpayPaymentId === input.paymentId
      ) {
        return { outcome: 'already' as const, booking: await this.loadBooking(tx, booking.id) };
      }
      const captured = {
        paymentRowId: payment.id,
        paymentId: input.paymentId,
        signature: input.signature,
        seatIds: booking.bookingSeats.map((line) => line.eventSeatId),
      };
      // Only the first sighting of a capture may revive a booking, so a replayed
      // webhook cannot undo a later refund handled by ops.
      const firstCapture = current?.status !== 'CAPTURED' && current?.status !== 'REFUNDED';

      if (booking.bookingStatus !== BookingStatus.PENDING) {
        if (
          firstCapture &&
          (booking.bookingStatus === BookingStatus.CANCELLED ||
            booking.bookingStatus === BookingStatus.EXPIRED) &&
          (await this.reclaimReleasedBooking(tx, booking, input.orderId))
        ) {
          await this.confirmCaptured(tx, booking.id, captured);
          this.logger.log(
            `Recovered late capture order=${input.orderId} payment=${input.paymentId} booking=${booking.id} from=${booking.bookingStatus}`,
          );
          return { outcome: 'confirmed' as const, booking: await this.loadBooking(tx, booking.id) };
        }
        // Money already taken but seats were released — keep payment CAPTURED for ops/refund.
        await this.writeCapturedPayment(tx, payment.id, input);
        await tx.booking.update({
          where: { id: booking.id },
          data: { paymentStatus: 'CAPTURED' },
        });
        this.logger.warn(
          `Late capture order=${input.orderId} payment=${input.paymentId} booking=${booking.id} status=${booking.bookingStatus}`,
        );
        return { outcome: 'late' as const, booking: await this.loadBooking(tx, booking.id) };
      }
      const result = await this.finalize(tx, booking.id, captured, async () => {
        if (!firstCapture) return false;
        const reclaimed = await this.reclaimReleasedBooking(tx, booking, input.orderId);
        if (reclaimed) {
          this.logger.log(
            `Recovered late capture order=${input.orderId} payment=${input.paymentId} booking=${booking.id} from=PENDING`,
          );
        }
        return reclaimed;
      });
      return {
        outcome: result.taken ? ('confirmed' as const) : ('late' as const),
        booking: result.booking,
      };
    });
  }

  private async finalize(
    tx: Tx,
    bookingId: string,
    captured: CapturedPayment | null,
    reclaim?: () => Promise<boolean>,
  ) {
    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      include: { bookingSeats: { select: { eventSeatId: true } } },
    });
    if (!booking) {
      throw new NotFoundException('Booking not found');
    }
    const seatIds = captured?.seatIds ?? booking.bookingSeats.map((line) => line.eventSeatId);
    if (seatIds.length > 0) {
      await this.lockSeats(tx, seatIds);
      const held = await tx.eventSeat.count({
        where: { id: { in: seatIds }, status: 'HELD' },
      });
      if (held === seatIds.length) {
        await tx.eventSeat.updateMany({
          where: { id: { in: seatIds }, status: 'HELD' },
          data: { status: 'BOOKED', holdToken: null, holdExpiresAt: null },
        });
      } else if (!(reclaim && (await reclaim()))) {
        if (captured) {
          await this.writeCapturedPayment(tx, captured.paymentRowId, {
            paymentId: captured.paymentId,
            signature: captured.signature,
          });
          await tx.booking.update({
            where: { id: bookingId },
            data: { bookingStatus: 'EXPIRED', paymentStatus: 'CAPTURED' },
          });
        }
        return { taken: false, booking: await this.loadBooking(tx, bookingId) };
      }
    }
    if (captured) {
      await this.confirmCaptured(tx, bookingId, captured);
      return { taken: true, booking: await this.loadBooking(tx, bookingId) };
    }
    await tx.payment.create({
      data: {
        bookingId,
        provider: 'NONE',
        amount: booking.totalAmount,
        currency: booking.currency,
        status: 'CAPTURED',
        paidAt: new Date(),
      },
    });
    await this.confirmBooking(tx, bookingId);
    return { taken: true, booking: await this.loadBooking(tx, bookingId) };
  }

  private async confirmCaptured(tx: Tx, bookingId: string, captured: CapturedPayment) {
    await this.writeCapturedPayment(tx, captured.paymentRowId, {
      paymentId: captured.paymentId,
      signature: captured.signature,
    });
    await this.confirmBooking(tx, bookingId);
  }

  private async confirmBooking(tx: Tx, bookingId: string) {
    await tx.booking.update({
      where: { id: bookingId },
      data: {
        bookingStatus: 'CONFIRMED',
        paymentStatus: 'CAPTURED',
        bookedAt: new Date(),
      },
    });
    await this.tickets.issue(tx, bookingId);
  }

  private async lockSeats(tx: Tx, seatIds: string[]) {
    await tx.$queryRaw`
      SELECT id FROM event_seats
      WHERE id IN (${Prisma.join(seatIds.map((id) => Prisma.sql`CAST(${id} AS uuid)`))})
      ORDER BY id
      FOR UPDATE
    `;
  }

  /**
   * Take back a released booking's seats or capacity when they are still free.
   * Leaves everything untouched and returns false when they are not.
   */
  private async reclaimReleasedBooking(
    tx: Tx,
    booking: {
      id: string;
      eventSessionId: string;
      bookingStatus: BookingStatus;
      quantity: number;
      discountAmount: Prisma.Decimal;
      attendees: Prisma.JsonValue | null;
      bookingSeats: { eventSeatId: string }[];
    },
    orderId: string,
  ) {
    const session = await tx.eventSession.findUnique({
      where: { id: booking.eventSessionId },
      select: {
        status: true,
        event: { select: { slug: true, status: true, bookingMode: true } },
      },
    });
    if (!session || session.status === 'CANCELLED' || session.event.status !== 'PUBLISHED') {
      return false;
    }

    if (FUSION_DEPENDENT_SLUGS.has(session.event.slug)) {
      const baseOrderId = orderId.split('#')[0];
      const fusion = await tx.payment.findFirst({
        where: {
          bookingId: { not: booking.id },
          OR: [
            { razorpayOrderId: baseOrderId },
            { razorpayOrderId: { startsWith: `${baseOrderId}#` } },
          ],
          booking: { session: { event: { slug: FUSION_SLUG } } },
        },
        select: { booking: { select: { bookingStatus: true } } },
      });
      if (fusion && fusion.booking.bookingStatus !== BookingStatus.CONFIRMED) {
        return false;
      }
    }

    if (session.event.bookingMode !== 'SEAT_BASED') {
      if (session.event.bookingMode === 'CAPACITY_BASED') {
        try {
          await this.inventory.assertCapacity(tx, booking.eventSessionId, booking.quantity);
        } catch (error) {
          if (error instanceof ConflictException) return false;
          throw error;
        }
      }
      return true;
    }

    const fromRows = booking.bookingSeats.map((line) => line.eventSeatId);
    const seatIds = fromRows.length > 0 ? fromRows : readAttendeeSeatIds(booking.attendees);
    if (seatIds.length === 0 || seatIds.length < booking.quantity) {
      return false;
    }

    await this.lockSeats(tx, seatIds);
    const seats = await tx.eventSeat.findMany({
      where: { id: { in: seatIds } },
      select: {
        id: true,
        eventSessionId: true,
        status: true,
        allocationOwner: true,
        price: true,
        bookingSeats: {
          where: {
            bookingId: { not: booking.id },
            booking: { bookingStatus: { in: ['PENDING', 'CONFIRMED'] } },
          },
          select: { id: true },
        },
      },
    });
    if (seats.length !== seatIds.length) return false;
    if (fromRows.length === 0 && seats.some((seat) => seat.eventSessionId !== booking.eventSessionId)) {
      return false;
    }
    const ownsHold = booking.bookingStatus === BookingStatus.PENDING && fromRows.length > 0;
    const free = seats.every(
      (seat) =>
        seat.allocationOwner === 'RASA' &&
        seat.bookingSeats.length === 0 &&
        (seat.status === 'AVAILABLE' || (ownsHold && seat.status === 'HELD')),
    );
    if (!free) return false;

    await tx.eventSeat.updateMany({
      where: { id: { in: seatIds } },
      data: { status: 'BOOKED', holdToken: null, holdExpiresAt: null },
    });
    if (fromRows.length === 0) {
      const priceById = new Map(seats.map((seat) => [seat.id, seat.price]));
      let discountLeft = new Prisma.Decimal(booking.discountAmount);
      await tx.bookingSeat.createMany({
        data: seatIds.map((eventSeatId) => {
          const price = priceById.get(eventSeatId) ?? new Prisma.Decimal(0);
          const complimentary = price.greaterThan(0) && discountLeft.greaterThanOrEqualTo(price);
          if (complimentary) discountLeft = discountLeft.minus(price);
          return {
            bookingId: booking.id,
            eventSeatId,
            price: complimentary ? new Prisma.Decimal(0) : price,
          };
        }),
      });
    }
    return true;
  }

  private async markFailed(orderId: string, paymentId: string) {
    const payments = await this.prisma.payment.findMany({
      where: {
        OR: [
          { razorpayOrderId: orderId },
          { razorpayOrderId: { startsWith: `${orderId}#` } },
        ],
      },
      orderBy: { createdAt: 'asc' },
    });
    // Cart checkouts create one Payment row per booking (orderId, orderId#1, …).
    // razorpay_payment_id is UNIQUE, so companions must get distinct synthetic ids —
    // same pattern as captureCartCompanions (`paymentId#1`, …).
    let companionIndex = 0;
    const ttlMs = (this.config.get<number>('holds.ttlMinutes') ?? 12) * 60 * 1000;
    const holdExpiresAt = new Date(Date.now() + ttlMs);
    for (const payment of payments) {
      if (payment.status === 'CAPTURED') continue;
      const isPrimary = payment.razorpayOrderId === orderId;
      const nextPaymentId =
        payment.razorpayPaymentId ??
        (isPrimary ? paymentId : `${paymentId}#fail${++companionIndex}`);
      try {
        await this.prisma.payment.updateMany({
          where: { id: payment.id, status: { not: 'CAPTURED' } },
          data: { status: 'FAILED', razorpayPaymentId: nextPaymentId },
        });
      } catch (err) {
        if (
          err instanceof Prisma.PrismaClientKnownRequestError &&
          err.code === 'P2002'
        ) {
          // Id already stored on another row (e.g. older buggy webhook). Still mark FAILED.
          await this.prisma.payment.updateMany({
            where: { id: payment.id, status: { not: 'CAPTURED' } },
            data: { status: 'FAILED' },
          });
        } else {
          throw err;
        }
      }
      await this.prisma.booking.updateMany({
        where: { id: payment.bookingId, bookingStatus: 'PENDING' },
        data: { paymentStatus: 'FAILED' },
      });
      // Card/UPI retries burn the seat-hold clock — refresh so a later success can still confirm.
      await this.prisma.eventSeat.updateMany({
        where: {
          status: 'HELD',
          bookingSeats: {
            some: { bookingId: payment.bookingId, booking: { bookingStatus: 'PENDING' } },
          },
        },
        data: { holdExpiresAt },
      });
    }
  }

  /** Persist CAPTURED payment id; clear any stale duplicate unique ids from buggy failed webhooks. */
  private async writeCapturedPayment(
    tx: Tx,
    paymentRowId: string,
    input: { paymentId: string; signature?: string },
  ) {
    await tx.payment.updateMany({
      where: {
        razorpayPaymentId: input.paymentId,
        id: { not: paymentRowId },
      },
      data: { razorpayPaymentId: null },
    });
    await tx.payment.update({
      where: { id: paymentRowId },
      data: {
        status: 'CAPTURED',
        razorpayPaymentId: input.paymentId,
        razorpaySignature: input.signature,
        paidAt: new Date(),
      },
    });
  }

  private async assertReservation(booking: {
    id: string;
    createdAt: Date;
    bookingSeats: { eventSeatId: string }[];
  }) {
    if (booking.bookingSeats.length === 0) {
      const ttlMs = (this.config.get<number>('holds.ttlMinutes') ?? 12) * 60 * 1000;
      if (booking.createdAt.getTime() + ttlMs <= Date.now()) {
        throw new ConflictException('This reservation has expired');
      }
      return;
    }
    const held = await this.prisma.eventSeat.count({
      where: {
        id: { in: booking.bookingSeats.map((line) => line.eventSeatId) },
        status: 'HELD',
      },
    });
    if (held !== booking.bookingSeats.length) {
      throw new ConflictException('This reservation has expired');
    }
  }

  private credentials(reference?: string) {
    const keyId = (this.config.get<string>('razorpay.keyId') ?? '').trim();
    const keySecret = (this.config.get<string>('razorpay.keySecret') ?? '').trim();
    if (!keyId || !keySecret) {
      const suffix = reference ? ` Booking ${reference} stays pending.` : '';
      throw new ServiceUnavailableException(`Razorpay is not configured.${suffix}`);
    }
    return { keyId, keySecret };
  }

  private toPaise(amount: Prisma.Decimal | number) {
    return new Prisma.Decimal(amount).mul(100).toDecimalPlaces(0).toNumber();
  }

  private loadBooking(tx: Tx, id: string) {
    return tx.booking.findUniqueOrThrow({ where: { id }, include: bookingInclude });
  }
}

function razorpayError(error: unknown) {
  if (error instanceof Error && error.message) return error.message;
  if (error && typeof error === 'object') {
    const body = error as { error?: { description?: string; code?: string } };
    return body.error?.description || body.error?.code || 'unknown error';
  }
  return 'unknown error';
}

export const bookingInclude = {
  session: {
    select: {
      id: true,
      sessionName: true,
      startAt: true,
      endAt: true,
      event: { select: { id: true, title: true, bookingMode: true } },
      venue: { select: { id: true, name: true } },
    },
  },
  bookingSeats: {
    include: {
      eventSeat: {
        include: {
          seat: { select: { seatLabel: true, rowLabel: true, seatNumber: true, seatType: true } },
        },
      },
    },
  },
  payments: {
    orderBy: { createdAt: 'desc' as const },
    select: paymentSelect,
  },
  tickets: {
    orderBy: { ticketNumber: 'asc' as const },
    include: {
      session: {
        select: {
          sessionName: true,
          startAt: true,
          endAt: true,
          event: { select: { title: true } },
          venue: { select: { name: true } },
        },
      },
      bookingSeat: {
        select: {
          eventSeat: {
            select: {
              seat: { select: { seatLabel: true, rowLabel: true, seatNumber: true } },
            },
          },
        },
      },
    },
  },
} satisfies Prisma.BookingInclude;

function readAttendeeSeatIds(value: Prisma.JsonValue | null | undefined): string[] {
  if (!Array.isArray(value)) return [];
  const ids: string[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const eventSeatId = (item as Record<string, unknown>).eventSeatId;
    if (typeof eventSeatId === 'string' && eventSeatId.length > 0) {
      ids.push(eventSeatId);
    }
  }
  return [...new Set(ids)];
}
