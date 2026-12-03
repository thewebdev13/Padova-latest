/**
 * Sale without a linked receipt.
 * The difference is unlinked evidence. It is not a collectible balance.
 * One confirmed source posts at most one receipt. No bulk link.
 * Sheet Paid text, WhatsApp, and a name match are not source payments.
 * A promised refund, an unknown-purpose invoice, a voucher refund with no
 * date or account, an unpaid asset, and a card-fee batch are not received cash.
 */

import { confirmMatchReceipt, type MatchLedger, type MatchSource } from '@/lib/match-queue';

export const UNLINKED_GAP_LABEL = 'Unlinked — not a balance';

export const NO_SOURCE_REVIEW_REASON =
  'No source payment, bank line, or owner-confirmed invoice. This row stays in review.';

export const ONE_BOOKING_LINK_REASON =
  'Save attaches one confirmed payment to one booking.';

export const LINK_EVIDENCE = [
  'bank_line',
  'scanpay_invoice',
  'owner_confirmed_invoice',
  'sheet_paid_text',
  'whatsapp',
  'name_match',
  'promised_provider_refund',
  'purpose_unknown',
  'voucher_refund_date_unknown',
  'asset_not_yet_paid',
  'card_fee_batch',
] as const;

export type LinkEvidence = (typeof LINK_EVIDENCE)[number];

const POSTABLE_EVIDENCE = new Set<LinkEvidence>([
  'bank_line',
  'scanpay_invoice',
  'owner_confirmed_invoice',
]);

export type LinkCandidate = {
  id: string;
  evidence: LinkEvidence;
  /** null = unknown. Never treat unknown as zero. */
  amount_cents?: number | null;
  date?: string | null;
  reference?: string | null;
  raw_text?: string | null;
  /** Bookings this source explicitly names. A customer name is not enough. */
  booking_ids?: string[];
  booking_codes?: string[];
  payment_method?: string | null;
  /** Set when this source is already one receipt. Allocate it; do not insert another. */
  existing_receipt_id?: string | null;
  fee_only?: boolean;
};

export type LinkReceipt = {
  source_id: string;
  receipt_id: string;
  amount_cents: number;
  allocations: Array<{ booking_id: string; amount_cents: number }>;
};

export type FindSourceOutcome =
  | { action: 'review'; reason: string; candidates: [] }
  | { action: 'open'; candidates: LinkCandidate[] };

export type SaveLinkResult = {
  receipts: LinkReceipt[];
  inserted: number;
  allocated: number;
  error?: string;
};

function clean(value: unknown): string {
  return String(value ?? '').trim();
}

/** Blank stays unknown. A known zero stays zero. */
export function supplierCostOrUnknown(value: unknown): number | null {
  if (value == null || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return Math.trunc(n);
}

function knownCents(value: unknown): number | null {
  if (value == null || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return Math.trunc(n);
}

function knownPositive(value: unknown): number | null {
  const n = knownCents(value);
  if (n == null || n <= 0) return null;
  return n;
}

function textHasCode(text: string, code: string): boolean {
  const token = clean(code);
  if (token.length < 4) return false;
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|[^A-Za-z0-9])${escaped}(?:[^A-Za-z0-9]|$)`, 'i').test(text);
}

export function blockedLinkReason(evidence: LinkEvidence): string | null {
  switch (evidence) {
    case 'promised_provider_refund':
      return 'A promised provider refund is not received cash.';
    case 'purpose_unknown':
      return 'The invoice purpose is unknown. It is not posted as received.';
    case 'voucher_refund_date_unknown':
      return 'This voucher refund has no known date or account. It is not posted as received.';
    case 'asset_not_yet_paid':
      return 'This asset is not yet paid. It is not posted as received.';
    case 'card_fee_batch':
      return 'Already-posted card-fee batch is not replayed.';
    case 'sheet_paid_text':
      return 'Sheet Paid text is not a source payment.';
    case 'whatsapp':
      return 'A WhatsApp note is not a source payment.';
    case 'name_match':
      return 'A name match does not link a receipt. People stay separate.';
    default:
      return null;
  }
}

export function linkEvidenceCanPost(candidate: Pick<LinkCandidate, 'evidence' | 'fee_only'>): boolean {
  if (candidate.fee_only) return false;
  if (blockedLinkReason(candidate.evidence)) return false;
  return POSTABLE_EVIDENCE.has(candidate.evidence);
}

/**
 * Posted sale minus linked customer receipts.
 * Unknown sale or unknown linked receipts → null (do not invent the gap).
 * Does not read a customer balance and does not treat blank cost as zero.
 */
export function unlinkedReceiptGapCents(booking: {
  reservation_status?: string | null;
  sale?: unknown;
  paid?: unknown;
  itinerary?: { sale_known?: boolean | null } | null;
}): number | null {
  if (String(booking.reservation_status || '') === 'Cancelled') return null;
  if (booking.itinerary?.sale_known === false) return null;
  const sale = knownCents(booking.sale);
  const linked = knownCents(booking.paid);
  if (sale == null || linked == null) return null;
  if (sale <= 0 || sale <= linked) return null;
  return sale - linked;
}

function namesThisBooking(
  candidate: LinkCandidate,
  booking: { id: string; code?: string | null },
): boolean {
  const id = clean(booking.id);
  const code = clean(booking.code);
  const ids = (candidate.booking_ids ?? []).map(clean).filter(Boolean);
  if (ids.length) return ids.includes(id);
  const codes = (candidate.booking_codes ?? []).map(clean).filter(Boolean);
  if (code && codes.some((item) => item.toLowerCase() === code.toLowerCase())) return true;
  if (code && candidate.raw_text && textHasCode(candidate.raw_text, code)) return true;
  return false;
}

/** Opens candidates for one booking. Does not post. */
export function findSourceForGap(
  booking: { id: string; code?: string | null },
  candidates: LinkCandidate[],
): FindSourceOutcome {
  const open = candidates.filter(
    (candidate) =>
      linkEvidenceCanPost(candidate) &&
      knownPositive(candidate.amount_cents) != null &&
      namesThisBooking(candidate, booking),
  );
  if (!open.length) {
    const namedBlocked = candidates.filter((candidate) => namesThisBooking(candidate, booking));
    const reason =
      namedBlocked.length === 1
        ? blockedLinkReason(namedBlocked[0].evidence) ||
          (namedBlocked[0].fee_only ? 'A fee is not a customer receipt.' : NO_SOURCE_REVIEW_REASON)
        : NO_SOURCE_REVIEW_REASON;
    return { action: 'review', reason, candidates: [] };
  }
  return { action: 'open', candidates: open };
}

export function oneBookingLinkOnly(bookingIds: string[]): string | null {
  const ids = [...new Set(bookingIds.map(clean).filter(Boolean))];
  if (ids.length !== 1) return ONE_BOOKING_LINK_REASON;
  return null;
}

function remainder(receipt: LinkReceipt): number {
  const used = receipt.allocations.reduce((sum, line) => sum + line.amount_cents, 0);
  return receipt.amount_cents - used;
}

function toLedger(receipts: LinkReceipt[]): MatchLedger {
  return {
    receipts: receipts.map((receipt) => ({
      source_id: receipt.source_id,
      amount_cents: receipt.amount_cents,
      allocations: receipt.allocations,
      customer_card_fee_cents: 0,
      card_fee_splits: [],
    })),
  };
}

function fromAdded(receipt: MatchLedger['receipts'][number], receiptId: string): LinkReceipt {
  return {
    source_id: receipt.source_id,
    receipt_id: receiptId,
    amount_cents: receipt.amount_cents,
    allocations: receipt.allocations,
  };
}

/**
 * Human Save for one source and one booking.
 * An existing source allocates the receipt already on the ledger.
 */
export function saveOneLink(
  receipts: LinkReceipt[],
  input: {
    candidate: LinkCandidate;
    booking_id: string;
    amount_cents: number;
    allocate_cents: number;
  },
): SaveLinkResult {
  const booking_id = clean(input.booking_id);
  if (!booking_id) return { receipts, inserted: 0, allocated: 0, error: ONE_BOOKING_LINK_REASON };
  const blocked =
    blockedLinkReason(input.candidate.evidence) ||
    (input.candidate.fee_only ? 'A fee is not a customer receipt.' : null);
  if (blocked || !linkEvidenceCanPost(input.candidate))
    return { receipts, inserted: 0, allocated: 0, error: blocked || NO_SOURCE_REVIEW_REASON };
  const amount_cents = knownPositive(input.amount_cents);
  const allocate_cents = knownPositive(input.allocate_cents);
  if (amount_cents == null || allocate_cents == null)
    return { receipts, inserted: 0, allocated: 0, error: 'Enter a payment amount greater than zero.' };
  if (allocate_cents > amount_cents)
    return { receipts, inserted: 0, allocated: 0, error: 'Allocations cannot exceed the receipt.' };

  const source_id = clean(input.candidate.id);
  const existing = receipts.find(
    (receipt) =>
      receipt.source_id === source_id ||
      (input.candidate.existing_receipt_id &&
        receipt.receipt_id === input.candidate.existing_receipt_id),
  );
  if (input.candidate.existing_receipt_id && !existing)
    return {
      receipts,
      inserted: 0,
      allocated: 0,
      error: 'This source is already one receipt. Allocate that receipt.',
    };
  if (existing) {
    if (existing.allocations.some((line) => line.booking_id === booking_id))
      return { receipts, inserted: 0, allocated: 0 };
    if (allocate_cents > remainder(existing))
      return {
        receipts,
        inserted: 0,
        allocated: 0,
        error: 'This receipt is already fully allocated. A second receipt is not created.',
      };
    return {
      receipts: receipts.map((receipt) =>
        receipt === existing
          ? {
              ...receipt,
              allocations: [...receipt.allocations, { booking_id, amount_cents: allocate_cents }],
            }
          : receipt,
      ),
      inserted: 0,
      allocated: 1,
    };
  }

  const confirmed = confirmMatchReceipt(toLedger(receipts), {
    source_id,
    amount_cents,
    allocations: [{ booking_id, amount_cents: allocate_cents }],
    card_fee_batch: input.candidate.evidence === 'card_fee_batch',
    fee_only: Boolean(input.candidate.fee_only),
  });
  if (confirmed.error || confirmed.inserted !== 1)
    return {
      receipts,
      inserted: 0,
      allocated: 0,
      error: confirmed.error || 'This source is already one receipt.',
    };
  const added = confirmed.ledger.receipts.find((receipt) => receipt.source_id === source_id);
  if (!added) return { receipts, inserted: 0, allocated: 0, error: 'This source did not post.' };
  return {
    receipts: [...receipts, fromAdded(added, `receipt:${source_id}`)],
    inserted: 1,
    allocated: added.allocations.length ? 1 : 0,
  };
}

/** Save one chosen source. Refuses a list of bookings and any source Find source did not open. */
export function saveConfirmedGapLink(
  receipts: LinkReceipt[],
  booking: { id: string; code?: string | null },
  candidates: LinkCandidate[],
  choice: {
    source_id: string;
    amount_cents: number;
    allocate_cents: number;
    booking_ids?: string[];
  },
): SaveLinkResult {
  if (choice.booking_ids) {
    const bulk = oneBookingLinkOnly(choice.booking_ids);
    if (bulk) return { receipts, inserted: 0, allocated: 0, error: bulk };
  }
  const candidate = candidates.find((item) => item.id === choice.source_id);
  if (!candidate)
    return { receipts, inserted: 0, allocated: 0, error: 'That source is not on this booking.' };
  const blocked =
    blockedLinkReason(candidate.evidence) ||
    (candidate.fee_only ? 'A fee is not a customer receipt.' : null);
  if (blocked) return { receipts, inserted: 0, allocated: 0, error: blocked };
  const found = findSourceForGap(booking, candidates);
  if (found.action !== 'open' || !found.candidates.some((item) => item.id === candidate.id))
    return { receipts, inserted: 0, allocated: 0, error: found.action === 'review' ? found.reason : NO_SOURCE_REVIEW_REASON };
  return saveOneLink(receipts, {
    candidate,
    booking_id: booking.id,
    amount_cents: choice.amount_cents,
    allocate_cents: choice.allocate_cents,
  });
}

/** Synthetic local proposals only. Sheet notes stay sheet notes. Does not read a bank file. */
export function linkCandidatesFromMatchSources(
  sources: MatchSource[],
  bookings: Array<{ id: string; code?: string | null }>,
): LinkCandidate[] {
  return sources.map((source) => {
    const named = bookings.filter((booking) => textHasCode(source.raw_text, clean(booking.code)));
    let evidence: LinkEvidence = 'sheet_paid_text';
    if (source.card_fee_batch) evidence = 'card_fee_batch';
    else if (source.method === 'bank') evidence = 'bank_line';
    else if (source.method === 'scanpay') evidence = 'scanpay_invoice';
    return {
      id: source.id,
      evidence,
      amount_cents: source.amount_cents,
      date: source.date,
      reference: source.reference,
      raw_text: source.raw_text,
      booking_ids: named.map((booking) => booking.id),
      booking_codes: named.map((booking) => clean(booking.code)).filter(Boolean),
      payment_method: source.payment_method,
      fee_only: Boolean(source.fee_only),
    };
  });
}

export function linkCandidateMatchSource(candidate: LinkCandidate): MatchSource | null {
  if (!linkEvidenceCanPost(candidate)) return null;
  const amount = knownPositive(candidate.amount_cents);
  if (amount == null) return null;
  const method = candidate.evidence === 'scanpay_invoice' ? 'scanpay' : 'bank';
  return {
    id: candidate.id,
    method,
    date: candidate.date,
    amount_cents: amount,
    raw_text: clean(candidate.raw_text) || candidate.id,
    reference: clean(candidate.reference) || candidate.id,
    payment_method: candidate.payment_method,
    fee_only: false,
    card_fee_batch: false,
  };
}

/** Generic promised-only refund. Not received cash. No customer totals. */
export function promisedProviderRefundFixture(bookingId: string): LinkCandidate {
  return {
    id: 'synth-promised-provider-refund',
    evidence: 'promised_provider_refund',
    amount_cents: 100,
    date: null,
    raw_text: 'Provider refund was only promised. Not received cash.',
    booking_ids: [bookingId],
  };
}
