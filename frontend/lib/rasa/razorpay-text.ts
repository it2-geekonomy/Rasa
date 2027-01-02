/** Keep Razorpay Checkout modal fields within API limits (description = 255 chars). */
export const RAZORPAY_MAX_TEXT = 255;

export function clampRazorpayText(value: string, max = RAZORPAY_MAX_TEXT): string {
  const singleLine = value.replace(/\s+/g, " ").trim();
  if (singleLine.length <= max) return singleLine;
  if (max <= 1) return singleLine.slice(0, max);
  return `${singleLine.slice(0, max - 1)}…`;
}

export function clampRazorpayNotes(notes: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(notes)) {
    out[clampRazorpayText(key, 64)] = clampRazorpayText(value, RAZORPAY_MAX_TEXT);
  }
  return out;
}