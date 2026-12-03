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
      // Detail joins payments.paid_on; PDF #12a — never use “Incomplete” as a payment date.
      const date = String(
        r.paid_on || r.effective_on || r.date || r.received_on || r.created_at || '',
      )
        .trim()
        .slice(0, 10);
      const methodRaw = String(r.method || '').trim();
      const method = methodRaw || 'Unknown';
      const reference = String(r.reference || '').trim();
      const paymentId = String(r.payment_id || r.id || '').trim() || null;
      return {
        id: String(r.id || `${date}-${method}-${amount}`),
        payment_id: paymentId,
        // Prefer a real ISO date; blank stays blank for the renderer (not the word Incomplete).
        date,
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

/**
 * Seed Money came in **on this booking** (no Payments-page jump).
 * amount/method/reference/date stay in memory seed — not inventing receipts.
 */
export function bookingInlineMoneyCameInSeed(opts: {
  booking_id: string;
  party_id?: string | null;
  amount_text?: string | null;
  method?: string | null;
  reference?: string | null;
  date?: string | null;
}): {
  booking_id: string;
  party_id?: string;
  amount_text?: string;
  method?: string;
  reference?: string;
  date?: string;
} {
  const booking_id = String(opts.booking_id || '').trim();
  const party_id = String(opts.party_id || '').trim() || undefined;
  const amount_text = String(opts.amount_text || '').trim() || undefined;
  const method = String(opts.method || '').trim() || undefined;
  const reference = String(opts.reference || '').trim() || undefined;
  const date = String(opts.date || '').trim() || undefined;
  return {
    booking_id,
    ...(party_id ? { party_id } : {}),
    ...(amount_text ? { amount_text } : {}),
    ...(method ? { method } : {}),
    ...(reference ? { reference } : {}),
    ...(date ? { date } : {}),
  };
}
