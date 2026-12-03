/**
 * Bank / ScanPay / sheet-note confirm queue.
 * Rows are proposals. Nothing here inserts a receipt.
 * One source id posts at most one receipt. A ScanPay fee is not the sale.
 * An already-posted card-fee batch is not replayed, and a fee split is never invented.
 */

import type { MoneyCameInSeed } from '@/lib/money-came-in';

export const MATCH_PAGE_COPY = 'Nothing is posted until you save the receipt.';

export type MatchMethod = 'bank' | 'scanpay' | 'sheet_note';

export type MatchSource = {
  /** Stable bank line, ScanPay invoice, or sheet-note id. Never a receipt id. */
  id: string;
  method: MatchMethod;
  /** YYYY-MM-DD when known. Blank stays Incomplete. */
  date?: string | null;
  /** Deposit / sale cents. null = Unknown, never $0. */
  amount_cents?: number | null;
  raw_text: string;
  reference?: string | null;
  /** Processor fee, separate from the customer receipt. */
  fee_cents?: number | null;
  /** This row is only a fee, not money to post as a sale. */
  fee_only?: boolean;
  /** Already-posted proportional card-fee batch. Do not replay. */
  card_fee_batch?: boolean;
  /** Receipt method when the source names one. */
  payment_method?: string | null;
};

export type MatchCandidate = {
  id: string;
  code?: string | null;
  customer?: string | null;
  customer_id?: string | null;
  customer_balance?: number | null;
  booked_on?: string | null;
  confirmation?: string | null;
};

export type MatchRowStatus = 'suggested' | 'needs_review' | 'dismissed' | 'posted';

export type MatchRow = {
  source: MatchSource;
  status: MatchRowStatus;
  suggested_customer: string | null;
  suggested_customer_id: string | null;
  suggested_booking_id: string | null;
  suggested_booking_code: string | null;
  /** Other bookings named in the same text. One receipt can cover them. */
  also_booking_ids: string[];
  why: string;
  /** Review must not open Money came in for this row. */
  blocked: boolean;
};

export type MatchReviewSeed = MoneyCameInSeed & {
  source_id: string;
  also_booking_ids?: string[];
};

export type MatchReceipt = {
  source_id: string;
  amount_cents: number;
  allocations: Array<{ booking_id: string; amount_cents: number }>;
  customer_card_fee_cents: number;
  card_fee_splits: Array<{ booking_id: string; amount_cents: number }>;
};

export type MatchLedger = {
  receipts: MatchReceipt[];
};

export const MATCH_EMPTY_LEDGER: MatchLedger = { receipts: [] };

export function matchMethodLabel(method: MatchMethod): string {
  if (method === 'bank') return 'Bank';
  if (method === 'scanpay') return 'ScanPay';
  return 'Sheet note';
}

function clean(value: unknown): string {
  return String(value ?? '').trim();
}

function owedCents(booking: MatchCandidate): number | null {
  if (booking.customer_balance == null || !Number.isFinite(Number(booking.customer_balance)))
    return null;
  const n = Math.trunc(Number(booking.customer_balance));
  return n > 0 ? n : null;
}

function textHasCode(text: string, code: string): boolean {
  const token = clean(code);
  if (token.length < 4) return false;
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|[^A-Za-z0-9])${escaped}(?:[^A-Za-z0-9]|$)`, 'i').test(text);
}

function mentionedByCode(text: string, bookings: MatchCandidate[]): MatchCandidate[] {
  return bookings.filter((b) => textHasCode(text, clean(b.code)));
}

function mentionedCustomers(text: string, bookings: MatchCandidate[]): string[] {
  const hay = text.toLowerCase();
  const names = [...new Set(bookings.map((b) => clean(b.customer)).filter((n) => n.length >= 4))];
  return names.filter((n) => hay.includes(n.toLowerCase()));
}

function byOldest(a: MatchCandidate, b: MatchCandidate): number {
  return (
    clean(a.booked_on).localeCompare(clean(b.booked_on)) || clean(a.id).localeCompare(clean(b.id))
  );
}

export function centsToAmountText(cents: number | null | undefined): string | undefined {
  if (cents == null || !Number.isSafeInteger(Math.trunc(Number(cents)))) return undefined;
  const n = Math.trunc(Number(cents));
  if (n <= 0) return undefined;
  return (n / 100).toFixed(2);
}

export function paymentMethodForSource(source: MatchSource): string | undefined {
  const named = clean(source.payment_method);
  if (named) return named;
  const t = source.raw_text.toLowerCase();
  if (t.includes('zelle')) return 'Zelle';
  if (t.includes('check')) return 'Check';
  if (t.includes('paypal')) return 'PayPal';
  if (/\bcash\b/.test(t)) return 'Cash';
  if (t.includes('wire')) return 'Wire';
  if (t.includes('ach')) return 'ACH';
  if (source.method === 'scanpay' || t.includes('card')) return 'Card';
  if (source.method === 'bank') return 'Bank';
  return undefined;
}

function suggest(source: MatchSource, bookings: MatchCandidate[]): Omit<MatchRow, 'source'> {
  if (source.card_fee_batch) {
    return {
      status: 'needs_review',
      suggested_customer: null,
      suggested_customer_id: null,
      suggested_booking_id: null,
      suggested_booking_code: null,
      also_booking_ids: [],
      why: 'Already-posted card-fee batch. It is not replayed.',
      blocked: true,
    };
  }
  if (source.fee_only) {
    return {
      status: 'needs_review',
      suggested_customer: null,
      suggested_customer_id: null,
      suggested_booking_id: null,
      suggested_booking_code: null,
      also_booking_ids: [],
      why: 'ScanPay fee stays a fee, separate from the customer sale.',
      blocked: true,
    };
  }
  const amountKnown =
    source.amount_cents != null &&
    Number.isSafeInteger(Math.trunc(Number(source.amount_cents))) &&
    Math.trunc(Number(source.amount_cents)) > 0;
  const named = mentionedByCode(source.raw_text, bookings);
  if (named.length === 1) {
    const b = named[0];
    if (!amountKnown) {
      return {
        status: 'needs_review',
        suggested_customer: clean(b.customer) || null,
        suggested_customer_id: clean(b.customer_id) || null,
        suggested_booking_id: null,
        suggested_booking_code: null,
        also_booking_ids: [],
        why: 'Amount is unknown. No receipt is suggested.',
        blocked: false,
      };
    }
    return {
      status: 'suggested',
      suggested_customer: clean(b.customer) || null,
      suggested_customer_id: clean(b.customer_id) || null,
      suggested_booking_id: b.id,
      suggested_booking_code: clean(b.code) || null,
      also_booking_ids: [],
      why: 'Booking code is in the text.',
      blocked: false,
    };
  }
  if (named.length > 1) {
    if (!amountKnown) {
      return {
        status: 'needs_review',
        suggested_customer: null,
        suggested_customer_id: null,
        suggested_booking_id: null,
        suggested_booking_code: null,
        also_booking_ids: [],
        why: 'Amount is unknown. No receipt is suggested.',
        blocked: false,
      };
    }
    const payers = new Set(
      named.map((b) => clean(b.customer_id) || clean(b.customer).toLowerCase()).filter(Boolean),
    );
    if (payers.size > 1) {
      return {
        status: 'needs_review',
        suggested_customer: null,
        suggested_customer_id: null,
        suggested_booking_id: null,
        suggested_booking_code: null,
        also_booking_ids: [],
        why: 'Text names bookings for more than one customer. No booking was guessed.',
        blocked: false,
      };
    }
    const ordered = [...named].sort(byOldest);
    const primary = ordered[0];
    return {
      status: 'suggested',
      suggested_customer: clean(primary.customer) || null,
      suggested_customer_id: clean(primary.customer_id) || null,
      suggested_booking_id: primary.id,
      suggested_booking_code: clean(primary.code) || null,
      also_booking_ids: ordered.map((b) => b.id),
      why: 'Text names these bookings. One receipt can cover them after you confirm.',
      blocked: false,
    };
  }
  const customers = mentionedCustomers(source.raw_text, bookings);
  if (customers.length === 1) {
    const name = customers[0];
    const open = bookings
      .filter((b) => clean(b.customer).toLowerCase() === name.toLowerCase() && owedCents(b) != null)
      .sort(byOldest);
    if (!amountKnown) {
      return {
        status: 'needs_review',
        suggested_customer: name,
        suggested_customer_id: clean(open[0]?.customer_id) || null,
        suggested_booking_id: null,
        suggested_booking_code: null,
        also_booking_ids: [],
        why: 'Amount is unknown. No booking was guessed.',
        blocked: false,
      };
    }
    if (open.length === 1) {
      const b = open[0];
      return {
        status: 'suggested',
        suggested_customer: name,
        suggested_customer_id: clean(b.customer_id) || null,
        suggested_booking_id: b.id,
        suggested_booking_code: clean(b.code) || null,
        also_booking_ids: [],
        why: 'Customer name matches their only open balance.',
        blocked: false,
      };
    }
    return {
      status: 'needs_review',
      suggested_customer: name,
      suggested_customer_id: clean(open[0]?.customer_id) || null,
      suggested_booking_id: null,
      suggested_booking_code: null,
      also_booking_ids: [],
      why:
        open.length > 1
          ? 'Customer matches more than one open booking. No booking was guessed.'
          : 'Customer name is in the text, but no open balance was found. No booking was guessed.',
      blocked: false,
    };
  }
  return {
    status: 'needs_review',
    suggested_customer: null,
    suggested_customer_id: null,
    suggested_booking_id: null,
    suggested_booking_code: null,
    also_booking_ids: [],
    why: amountKnown
      ? 'No single booking in the text. No booking was guessed.'
      : 'Amount is unknown and no booking is named.',
    blocked: false,
  };
}

export function buildMatchQueue(
  sources: MatchSource[],
  bookings: MatchCandidate[],
  opts?: { dismissed_ids?: string[]; held_ids?: string[]; posted_ids?: string[] },
): MatchRow[] {
  const dismissed = new Set((opts?.dismissed_ids ?? []).map(clean).filter(Boolean));
  const held = new Set((opts?.held_ids ?? []).map(clean).filter(Boolean));
  const posted = new Set((opts?.posted_ids ?? []).map(clean).filter(Boolean));
  return sources.map((source) => {
    const base = suggest(source, bookings);
    if (posted.has(source.id)) {
      return { source, ...base, status: 'posted', blocked: true };
    }
    if (dismissed.has(source.id)) {
      return { source, ...base, status: 'dismissed', blocked: true };
    }
    if (held.has(source.id)) {
      return {
        source,
        ...base,
        status: 'needs_review',
        suggested_booking_id: null,
        suggested_booking_code: null,
        also_booking_ids: [],
        why: 'Held for review. No booking was guessed.',
        blocked: false,
      };
    }
    return { source, ...base };
  });
}

/** Opens Money came in on the suggested booking. Does not post. */
export function matchReviewSeed(row: MatchRow): MatchReviewSeed | null {
  if (row.blocked || row.status !== 'suggested') return null;
  const booking_id = clean(row.suggested_booking_id);
  if (!booking_id) return null;
  const amount_text = centsToAmountText(row.source.amount_cents);
  if (!amount_text) return null;
  const party_id = clean(row.suggested_customer_id) || undefined;
  const method = paymentMethodForSource(row.source);
  const reference = clean(row.source.reference) || row.source.id;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(clean(row.source.date))
    ? clean(row.source.date)
    : undefined;
  const also = row.also_booking_ids.map(clean).filter(Boolean);
  return {
    source_id: row.source.id,
    booking_id,
    ...(party_id ? { party_id } : {}),
    amount_text,
    ...(method ? { method } : {}),
    reference,
    ...(date ? { date } : {}),
    ...(also.length ? { also_booking_ids: also } : {}),
  };
}

/**
 * Human-entered fee shares only. Returns null unless every share was supplied
 * and the shares add up to the fee. Never divides the fee for them.
 */
export function cardFeeSplitOrNull(input: {
  divide: boolean;
  fee_cents: number;
  splits?: Array<{ booking_id: string; amount_cents: number }> | null;
}): Array<{ booking_id: string; amount_cents: number }> | null {
  if (!input.divide) return null;
  const fee = Math.trunc(Number(input.fee_cents));
  if (!Number.isSafeInteger(fee) || fee <= 0) return null;
  const splits = input.splits ?? [];
  if (!splits.length) return null;
  const lines: Array<{ booking_id: string; amount_cents: number }> = [];
  for (const split of splits) {
    const booking_id = clean(split.booking_id);
    const amount_cents = Math.trunc(Number(split.amount_cents));
    if (!booking_id || !Number.isSafeInteger(amount_cents) || amount_cents <= 0) return null;
    lines.push({ booking_id, amount_cents });
  }
  const sum = lines.reduce((n, line) => n + line.amount_cents, 0);
  if (sum !== fee) return null;
  return lines;
}

export function confirmMatchReceipt(
  ledger: MatchLedger,
  input: {
    source_id: string;
    amount_cents: number;
    allocations: Array<{ booking_id: string; amount_cents: number }>;
    customer_card_fee_cents?: number;
    divide_fee?: boolean;
    fee_splits?: Array<{ booking_id: string; amount_cents: number }> | null;
    card_fee_batch?: boolean;
    fee_only?: boolean;
  },
): { ledger: MatchLedger; inserted: number; error?: string } {
  const source_id = clean(input.source_id);
  if (!source_id)
    return { ledger, inserted: 0, error: 'This confirmation has no bank or ScanPay id.' };
  if (input.card_fee_batch)
    return { ledger, inserted: 0, error: 'Already-posted card-fee batch is not replayed.' };
  if (input.fee_only)
    return { ledger, inserted: 0, error: 'A ScanPay fee is not a customer receipt.' };
  if (ledger.receipts.some((r) => r.source_id === source_id)) return { ledger, inserted: 0 };
  const amount_cents = Math.trunc(Number(input.amount_cents));
  if (!Number.isSafeInteger(amount_cents) || amount_cents <= 0)
    return { ledger, inserted: 0, error: 'Enter a payment amount greater than zero.' };
  const allocations: Array<{ booking_id: string; amount_cents: number }> = [];
  for (const line of input.allocations) {
    const booking_id = clean(line.booking_id);
    const lineCents = Math.trunc(Number(line.amount_cents));
    if (!booking_id || !Number.isSafeInteger(lineCents) || lineCents <= 0) continue;
    allocations.push({ booking_id, amount_cents: lineCents });
  }
  const allocated = allocations.reduce((n, line) => n + line.amount_cents, 0);
  if (allocated > amount_cents)
    return { ledger, inserted: 0, error: 'Allocations cannot exceed the receipt.' };
  const fee = Math.trunc(Number(input.customer_card_fee_cents ?? 0));
  const feeCents = Number.isSafeInteger(fee) && fee > 0 ? fee : 0;
  let card_fee_splits: Array<{ booking_id: string; amount_cents: number }> = [];
  if (feeCents > 0) {
    if (input.divide_fee) {
      const splits = cardFeeSplitOrNull({
        divide: true,
        fee_cents: feeCents,
        splits: input.fee_splits,
      });
      if (!splits)
        return {
          ledger,
          inserted: 0,
          error: 'Enter each booking’s share of the fee. The split is not calculated for you.',
        };
      card_fee_splits = splits;
    } else if (allocations.length !== 1) {
      return {
        ledger,
        inserted: 0,
        error: 'Allocate the card payment to exactly one booking when posting a card fee',
      };
    }
  }
  const receipt: MatchReceipt = {
    source_id,
    amount_cents,
    allocations,
    customer_card_fee_cents: feeCents,
    card_fee_splits,
  };
  return { ledger: { receipts: [...ledger.receipts, receipt] }, inserted: 1 };
}

/** Local synthetic rows only. Does not read a bank file. */
export function syntheticMatchSources(bookings: MatchCandidate[]): MatchSource[] {
  const open = bookings.filter((b) => owedCents(b) != null).sort(byOldest);
  const sources: MatchSource[] = [];
  const first = open[0];
  const second = open[1];
  if (first && clean(first.code) && clean(first.customer)) {
    const owed = owedCents(first) ?? 0;
    sources.push({
      id: `synth-bank-${clean(first.code)}`,
      method: 'bank',
      date: '2026-12-01',
      amount_cents: Math.min(owed, 15_000),
      raw_text: `Bank credit ${first.customer} ${first.code}`,
      reference: `synth-bank-${clean(first.code)}`,
      payment_method: 'Bank',
    });
  }
  if (first && second && clean(first.code) && clean(second.code)) {
    const a = owedCents(first) ?? 0;
    const b = owedCents(second) ?? 0;
    sources.push({
      id: 'synth-bank-two-bookings',
      method: 'bank',
      date: '2026-12-01',
      amount_cents: Math.min(a + b, 50_000),
      raw_text: `Wire covering ${first.code} and ${second.code}`,
      reference: 'synth-bank-two-bookings',
      payment_method: 'Wire',
    });
  }
  sources.push(
    {
      id: 'synth-sheet-paid-note',
      method: 'sheet_note',
      date: '2026-04-15',
      amount_cents: null,
      raw_text: 'Paid Via Zelle 4/15/2026',
      reference: 'synth-sheet-paid-note',
    },
    {
      id: 'synth-weak-deposit',
      method: 'bank',
      date: '2026-12-01',
      amount_cents: 5_000,
      raw_text: 'ACH credit received',
      reference: 'synth-weak-deposit',
      payment_method: 'ACH',
    },
    {
      id: 'synth-scanpay-fee',
      method: 'scanpay',
      date: '2026-12-01',
      amount_cents: null,
      fee_cents: 290,
      fee_only: true,
      raw_text: 'ScanPay processing fee 2.90',
      reference: 'synth-scanpay-fee',
      payment_method: 'Card',
    },
    {
      id: 'synth-card-fee-batch',
      method: 'scanpay',
      date: '2026-11-01',
      amount_cents: 10_000,
      card_fee_batch: true,
      raw_text: 'Proportional card-fee batch already posted',
      reference: 'synth-card-fee-batch',
      payment_method: 'Card',
    },
  );
  if (first && clean(first.code)) {
    sources.push({
      id: 'synth-scanpay-sale',
      method: 'scanpay',
      date: '2026-12-01',
      amount_cents: Math.min(owedCents(first) ?? 0, 20_000) || 20_000,
      fee_cents: 580,
      raw_text: `ScanPay paid invoice ${first.code}. Fee is separate.`,
      reference: 'synth-scanpay-sale',
      payment_method: 'Card',
    });
  }
  return sources;
}

export function matchSourceIdsAlreadyPosted(
  sources: MatchSource[],
  paymentReferences: Array<string | null | undefined>,
): string[] {
  const refs = new Set(paymentReferences.map(clean).filter(Boolean));
  return sources
    .filter((s) => refs.has(s.id) || (clean(s.reference) && refs.has(clean(s.reference))))
    .map((s) => s.id);
}
