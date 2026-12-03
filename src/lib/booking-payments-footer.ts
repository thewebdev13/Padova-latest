/**
 * Mock booking Payments tab footer: Paid · Balance + customer-credit leftover hint.
 * Incomplete when Unknown — never invent $0.
 */

export type BookingPaymentsFooter = {
  paid_cents: number | null;
  balance_cents: number | null;
  paid_display: string;
  balance_display: string;
  balance_tone: 'ok' | 'warn' | 'neutral';
  /** Mock leftover-credit explanation (always safe; no invented amount). */
  credit_hint: string;
};

function asCents(v: unknown): number | null {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : null;
}

export const BOOKING_PAYMENTS_CREDIT_HINT =
  "If a payment is more than this booking needs, the extra can go to another booking or stay as the customer's credit.";

/**
 * Footer values for the booking Payments tab.
 * When canSale is false, returns null (footer hidden).
 */
export function bookingPaymentsFooter(input: {
  paid?: number | null;
  customer_balance?: number | null;
  canSale: boolean;
}): BookingPaymentsFooter | null {
  if (!input.canSale) return null;
  const paid = asCents(input.paid);
  const balance = asCents(input.customer_balance);
  return {
    paid_cents: paid,
    balance_cents: balance,
    paid_display: paid == null ? 'Incomplete' : '',
    balance_display:
      balance == null ? 'Incomplete' : balance <= 0 ? 'Paid' : '',
    balance_tone:
      balance == null ? 'neutral' : balance > 0 ? 'warn' : 'ok',
    credit_hint: BOOKING_PAYMENTS_CREDIT_HINT,
  };
}
