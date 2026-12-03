/**
 * Mock booking Costs tab: quick-add buttons → existing `fund` command
 * (no second ledger). Labels match mock; kinds map onto FUNDING_KINDS.
 */

export const BOOKING_COST_QUICK_ADDS = [
  { id: 'points', label: '+ Points', fundDefaults: { kind: 'Points' } },
  { id: 'stock', label: '+ From my stock', fundDefaults: { kind: 'Voucher' } },
  { id: 'cash_card', label: '+ Cash or card', fundDefaults: { kind: 'Card' } },
  { id: 'fee', label: '+ Fee', fundDefaults: { kind: 'Cash' } },
  { id: 'other', label: '+ Other', fundDefaults: {} as Record<string, string> },
] as const;

export type BookingCostQuickAddId = (typeof BOOKING_COST_QUICK_ADDS)[number]['id'];

/**
 * Mock + Plan: after cancel, purchase stays in stock at its cost.
 * Chips seed existing commands — never invent amounts (Unknown stays Incomplete).
 */
export const BOOKING_COST_CANCEL_DISPOSITIONS = [
  {
    id: 'reuse',
    label: 'Reuse on another booking',
    kind: 'fund' as const,
    defaults: (bookingId: string) => ({
      booking_id: bookingId,
      kind: 'Voucher',
    }),
    hint: 'Hold / pull from stock on the next booking — amount stays Unknown until you enter it.',
  },
  {
    id: 'sell',
    label: 'Sell the points',
    kind: 'sell_asset' as const,
    defaults: (_bookingId: string) => ({}),
    hint: 'Sell leftover points or voucher from Travel Assets — enter the real sale price.',
  },
  {
    id: 'seller_refund',
    label: 'Seller refunds me',
    kind: 'cancel' as const,
    defaults: (bookingId: string) => ({
      booking_id: bookingId,
      reason: 'Seller refund expected — cost held until received (amount Unknown until confirmed).',
    }),
    hint: 'Record cancellation / supplier refund expected — never invent the refund amount.',
  },
  {
    id: 'write_off',
    label: 'Write off',
    kind: 'note' as const,
    defaults: (bookingId: string) => ({
      record_type: 'booking',
      record_id: bookingId,
      body: 'Write off remaining cost as loss — amount Incomplete until confirmed (Unknown ≠ $0).',
    }),
    hint: 'Document a loss write-off; set the exact amount only when known.',
  },
] as const;

export type BookingCostCancelDispositionId =
  (typeof BOOKING_COST_CANCEL_DISPOSITIONS)[number]['id'];

export function bookingCostCancelDispositionById(id: string) {
  return BOOKING_COST_CANCEL_DISPOSITIONS.find((d) => d.id === id) ?? null;
}

/** Active (non-reversed) funding lines count as detail. Unknown ≠ invent. */
export function bookingCostHasDetailLines(
  funding: ReadonlyArray<{ reversed?: boolean | null } | null | undefined> | null | undefined,
): boolean {
  if (!Array.isArray(funding)) return false;
  return funding.some((f) => f != null && !f.reversed);
}

/**
 * When there are no detail lines, surface the simple-screen acquisition cost
 * (cents) for the mock empty copy. Incomplete / Unknown → null (never invent $0).
 */
export function bookingCostSimpleSummaryCents(
  hasDetailLines: boolean,
  fundingCostCents: number | null | undefined,
  costIncomplete: boolean,
): number | null {
  if (hasDetailLines || costIncomplete) return null;
  if (fundingCostCents == null || !Number.isFinite(Number(fundingCostCents))) return null;
  return Math.trunc(Number(fundingCostCents));
}
