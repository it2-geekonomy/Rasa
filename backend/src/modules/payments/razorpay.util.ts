import { createHmac, timingSafeEqual } from 'crypto';

/** Razorpay Checkout `description` and note values must not exceed 255 characters. */
export const RAZORPAY_MAX_TEXT = 255;

export function clampRazorpayText(value: string, max = RAZORPAY_MAX_TEXT): string {
  const singleLine = value.replace(/\s+/g, ' ').trim();
  if (singleLine.length <= max) {
    return singleLine;
  }
  if (max <= 1) {
    return singleLine.slice(0, max);
  }
  return `${singleLine.slice(0, max - 1)}…`;
}

export function clampRazorpayNotes(notes: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(notes)) {
    out[clampRazorpayText(key, 64)] = clampRazorpayText(value, RAZORPAY_MAX_TEXT);
  }
  return out;
}

/** Human-readable checkout line for Razorpay modal — always within length limits. */
export function razorpayCheckoutDescription(input: {
  eventTitle?: string;
  eventTitles?: string[];
  bookingReference?: string;
  bookingReferences?: string[];
}): string {
  const refs = (
    input.bookingReferences?.length
      ? input.bookingReferences
      : input.bookingReference
        ? [input.bookingReference]
        : []
  ).filter(Boolean);
  const titles = (
    input.eventTitles?.length ? input.eventTitles : input.eventTitle ? [input.eventTitle] : []
  ).filter(Boolean);

  if (refs.length > 1) {
    return clampRazorpayText(`RASA · Cart (${refs.length} bookings) · ${refs.join(', ')}`);
  }

  const ref = refs[0] ?? '';
  if (titles.length > 1) {
    const label =
      titles.length <= 3
        ? titles.join(' + ')
        : `${titles.slice(0, 2).join(' + ')} +${titles.length - 2} more`;
    const base = ref ? `RASA · ${label} · ${ref}` : `RASA · ${label}`;
    return clampRazorpayText(base);
  }

  const title = titles[0] ?? 'Festival tickets';
  const base = ref ? `RASA · ${title} · ${ref}` : `RASA · ${title}`;
  if (base.length <= RAZORPAY_MAX_TEXT) {
    return base;
  }
  if (!ref) {
    return clampRazorpayText(base);
  }
  const head = 'RASA · ';
  const suffix = ` · ${ref}`;
  const titleRoom = RAZORPAY_MAX_TEXT - head.length - suffix.length;
  const shortTitle =
    titleRoom > 4
      ? title.length > titleRoom
        ? `${title.slice(0, titleRoom - 1)}…`
        : title
      : 'Tickets';
  return clampRazorpayText(`${head}${shortTitle}${suffix}`);
}

export function checkoutSignature(orderId: string, paymentId: string, secret: string) {
  return createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
}

export function webhookSignature(rawBody: Buffer, secret: string) {
  return createHmac('sha256', secret).update(rawBody).digest('hex');
}

export function signaturesMatch(expected: string, actual: string) {
  const left = Buffer.from(expected);
  const right = Buffer.from(actual);
  if (left.length !== right.length) {
    return false;
  }
  return timingSafeEqual(left, right);
}
