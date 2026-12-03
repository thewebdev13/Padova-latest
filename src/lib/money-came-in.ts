/**
 * Plan + mock “Money came in”: one customer receipt, tick open-balance bookings,
 * amounts fill oldest-first capped at owed, leftover = held customer credit.
 * Never invents sale or Unknown=$0. Allocate only when left > 0.
 */

export type MoneyCameInBooking = {
  id: string;
  booked_on?: string | null;
  code?: string | null;
  customer?: string | null;
  customer_id?: string | null;
  /** Booking AR in integer cents. null/non-finite = Unknown (not open for fill). */
  customer_balance?: number | null;
  /** Optional confirmation / PNR line for list display. */
  confirmation?: string | null;
};

export type MoneyCameInAllocationLine = {
  booking_id: string;
  amount_cents: number;
};

/** Known positive customer_balance only — Unknown ≠ open AR. */
export function moneyCameInOwedCents(booking: MoneyCameInBooking): number | null {
  if (booking.customer_balance == null || !Number.isFinite(Number(booking.customer_balance)))
    return null;
  const n = Math.trunc(Number(booking.customer_balance));
  return n > 0 ? n : null;
}

/**
 * Open-balance bookings for the tick list.
 * PDF Feedback 1 #12c: require From (partyId) first — empty payer → no list (not everyone’s AR).
 */
export function moneyCameInOpenBookings(
  bookings: MoneyCameInBooking[],
  partyId?: string | null,
): MoneyCameInBooking[] {
  const party = String(partyId || '').trim();
  if (!party) return [];
  return bookings
    .filter((b) => {
      if (moneyCameInOwedCents(b) == null) return false;
      return String(b.customer_id || '') === party;
    })
    .sort(
      (a, b) =>
        String(a.booked_on || '').localeCompare(String(b.booked_on || '')) ||
        String(a.id).localeCompare(String(b.id)),
    );
}

/** Oldest-first open AR among an already-scoped booking list (fill helper; no From gate). */
function moneyCameInOrderedOpen(bookings: MoneyCameInBooking[]): MoneyCameInBooking[] {
  return bookings
    .filter((b) => moneyCameInOwedCents(b) != null)
    .sort(
      (a, b) =>
        String(a.booked_on || '').localeCompare(String(b.booked_on || '')) ||
        String(a.id).localeCompare(String(b.id)),
    );
}

/**
 * Plan: card fee is a separate charge line on exactly one booking.
 * Blank/0 fee → OK with any allocation count; Unknown ≠ invent $0.
 */
export function moneyCameInCardFeeAllocationError(
  customerCardFeeCents: number | null | undefined,
  allocationCount: number,
  opts?: { divide?: boolean; splits?: Array<{ amount_cents: number }> | null },
): string | null {
  const fee = Number(customerCardFeeCents ?? 0);
  if (!Number.isFinite(fee) || fee <= 0) return null;
  const feeCents = Math.trunc(fee);
  if (opts?.divide) {
    const splits = opts.splits ?? [];
    if (!splits.length || splits.length !== allocationCount)
      return 'Enter each booking’s share of the fee. The split is not calculated for you.';
    if (splits.some((s) => !Number.isSafeInteger(s.amount_cents) || s.amount_cents <= 0))
      return 'Enter each booking’s share of the fee. The split is not calculated for you.';
    const sum = splits.reduce((n, s) => n + s.amount_cents, 0);
    if (sum !== feeCents) return 'Fee shares must add up to the card fee on this receipt.';
    return null;
  }
  if (allocationCount !== 1)
    return 'Allocate the card payment to exactly one booking when posting a card fee';
  return null;
}

/**
 * Among selected open bookings, fill receipt amount oldest-first capped at owed.
 * Leftover stays unallocated (customer credit). Never allocates $0 lines.
 */
export function moneyCameInFillAllocations(
  amountCents: number,
  bookings: MoneyCameInBooking[],
  selectedIds: Iterable<string>,
): { lines: MoneyCameInAllocationLine[]; leftover_cents: number } {
  const amount = Math.trunc(Number(amountCents));
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    return { lines: [], leftover_cents: Number.isSafeInteger(amount) && amount > 0 ? amount : 0 };
  }
  const selected = new Set([...selectedIds].map(String));
  // Bookings are already payer-scoped by the form; do not re-require From here.
  const ordered = moneyCameInOrderedOpen(bookings).filter((b) => selected.has(String(b.id)));
  let rem = amount;
  const lines: MoneyCameInAllocationLine[] = [];
  for (const b of ordered) {
    if (rem <= 0) break;
    const owed = moneyCameInOwedCents(b);
    if (owed == null) continue;
    const take = Math.min(rem, owed);
    if (!Number.isSafeInteger(take) || take <= 0) continue;
    lines.push({ booking_id: String(b.id), amount_cents: take });
    rem -= take;
  }
  return { lines, leftover_cents: rem };
}

export const MONEY_CAME_IN_MODE = 'money-came-in' as const;

/** Seed keys — never reuse `booking=` (that opens the booking record). */
export const MONEY_CAME_IN_BOOKING_HASH_KEY = 'mci_booking' as const;
export const MONEY_CAME_IN_PARTY_HASH_KEY = 'mci_party' as const;

/** Optional deep-link seed from booking Payments → Money came in. */
export type MoneyCameInSeed = {
  booking_id?: string | null;
  party_id?: string | null;
  /** Optional draft from booking Payments row (not stored in hash). */
  amount_text?: string | null;
  method?: string | null;
  reference?: string | null;
  /** Optional received-on date (YYYY-MM-DD); Money came in form uses when provided. */
  date?: string | null;
  /** Other bookings named on the same proposal. Ticked with the primary; still one receipt. */
  also_booking_ids?: string[] | null;
};

/** Hash flag on Payments: `#mode=money-came-in` (never a second ledger page). */
export function readMoneyCameInMode(
  hash = typeof window !== 'undefined' ? window.location.hash : '',
): boolean {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  return new URLSearchParams(raw).get('mode') === MONEY_CAME_IN_MODE;
}

/** Read booking/party seed from Payments Money came in hash (empty → no seed). */
export function readMoneyCameInSeed(
  hash = typeof window !== 'undefined' ? window.location.hash : '',
): MoneyCameInSeed {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  const params = new URLSearchParams(raw);
  const booking_id = String(params.get(MONEY_CAME_IN_BOOKING_HASH_KEY) || '').trim() || undefined;
  const party_id = String(params.get(MONEY_CAME_IN_PARTY_HASH_KEY) || '').trim() || undefined;
  return { booking_id, party_id };
}

function applyMoneyCameInSeed(params: URLSearchParams, seed: MoneyCameInSeed | null | undefined) {
  if (seed === undefined) return;
  if (!seed) {
    params.delete(MONEY_CAME_IN_BOOKING_HASH_KEY);
    params.delete(MONEY_CAME_IN_PARTY_HASH_KEY);
    return;
  }
  const booking_id = String(seed.booking_id || '').trim();
  const party_id = String(seed.party_id || '').trim();
  if (booking_id) params.set(MONEY_CAME_IN_BOOKING_HASH_KEY, booking_id);
  else params.delete(MONEY_CAME_IN_BOOKING_HASH_KEY);
  if (party_id) params.set(MONEY_CAME_IN_PARTY_HASH_KEY, party_id);
  else params.delete(MONEY_CAME_IN_PARTY_HASH_KEY);
}

/**
 * Merge/clear mode on an existing payments URL without dropping other hash keys.
 * Pass `seed` to set/clear mci_booking / mci_party; omit to leave seed keys as-is when turning on.
 * Turning off always clears seed keys.
 */
export function withMoneyCameInMode(
  hash: string,
  on: boolean,
  seed?: MoneyCameInSeed | null,
): string {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  const params = new URLSearchParams(raw);
  if (on) {
    params.set('mode', MONEY_CAME_IN_MODE);
    applyMoneyCameInSeed(params, seed);
  } else {
    params.delete('mode');
    applyMoneyCameInSeed(params, null);
  }
  const next = params.toString();
  return next ? `#${next}` : '';
}
