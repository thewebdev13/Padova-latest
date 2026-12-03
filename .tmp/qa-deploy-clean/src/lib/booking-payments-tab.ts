/**
 * Mock booking Payments tab rows: Date · Amount · Method · Reference.
 * Built from customer allocation lines — never invent amounts.
 */

export type BookingPaymentTabRow = {
  id: string;
  /** Parent payment id for Correct — never invent. */
  payment_id: string | null;
  date: string;
  amount_cents: number | null;
  method: string;
  reference: string;
  incomplete: boolean;
};

function asCents(v: unknown): number | null {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : null;
}

/** Customer payment lines for the booking Payments table. */
export function bookingPaymentTabRows(
  allocations: Array<Record<string, unknown>> | null | undefined,
): BookingPaymentTabRow[] {
  const list = Array.isArray(allocations) ? allocations : [];
  return list
    .filter((r) => String(r.direction || '') === 'customer')
    .map((r) => {
      const amount = asCents(r.amount);
      const date = String(r.effective_on || r.date || r.received_on || '').trim();
      const methodRaw = String(r.method || '').trim();
      const method = methodRaw || 'Unknown';
      const reference = String(r.reference || '').trim();
      const paymentId = String(r.payment_id || r.id || '').trim() || null;
      return {
        id: String(r.id || `${date}-${method}-${amount}`),
        payment_id: paymentId,
        date: date || 'Incomplete',
        amount_cents: amount,
        method,
        reference,
        incomplete: amount == null || !date,
      };
    });
}

/** Prefill amount for inline Money came in (balance owed, never invent when Unknown). */
export function bookingPaymentInlineDefaultAmount(balanceCents: number | null | undefined): string {
  if (balanceCents == null || !Number.isFinite(Number(balanceCents))) return '';
  const n = Math.trunc(Number(balanceCents));
  if (n <= 0) return '';
  return (n / 100).toFixed(2);
}
