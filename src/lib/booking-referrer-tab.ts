/**
 * Mock Referrer tab: name, share of profit, amount.
 * Plan: the share is a Money Back line (money out) and is payable when
 * the commission is confirmed. Off until a referrer is added. Unknown ≠ $0.
 */

import { formatReferralRateLabel } from '@/lib/referrer-defaults';
import { referralGateBlocksPayable, resolveReferralPayableWhen } from '@/lib/referrer-payable';

export type BookingReferrerTabStatus = 'expected' | 'confirmed' | 'received' | 'voided' | 'denied';

export type BookingReferrerTabRow = {
  id: string;
  name: string;
  share: string;
  shareIncomplete: boolean;
  amountCents: number | null;
  payableWhen: string;
  status: BookingReferrerTabStatus;
};

function finiteInt(value: unknown): number | null {
  if (value == null || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return Math.trunc(n);
}

function statusOf(row: Record<string, unknown>): BookingReferrerTabStatus {
  const status = String(row.status || '').toLowerCase();
  if (/void|cancel/.test(status)) return 'voided';
  if (/denied|reject/.test(status)) return 'denied';
  if (
    referralGateBlocksPayable({
      payable_when: row.payable_when == null ? null : String(row.payable_when),
      after_receipt: row.after_receipt === true,
      hold_reason: row.hold_reason == null ? null : String(row.hold_reason),
      status: row.status == null ? null : String(row.status),
    })
  )
    return 'expected';
  const outstanding = finiteInt(row.outstanding);
  const paid = finiteInt(row.paid) ?? 0;
  const accrued = finiteInt(row.accrued) ?? 0;
  if (outstanding != null && outstanding <= 0 && paid > 0) return 'received';
  if (paid > 0 || accrued > 0) return 'confirmed';
  return 'expected';
}

export function bookingReferrerStatusLabel(status: BookingReferrerTabStatus): string {
  if (status === 'received') return 'Paid';
  if (status === 'confirmed') return 'Payable';
  if (status === 'voided') return 'Voided';
  if (status === 'denied') return 'Denied';
  return 'Owed when commission is confirmed';
}

export function bookingReferrerTabRows(
  referrals: Array<Record<string, unknown>> | null | undefined,
  bookingId: string,
): BookingReferrerTabRow[] {
  const id = String(bookingId);
  return (referrals ?? [])
    .filter((row) => String(row.booking_id) === id)
    .map((row) => {
      const rate = finiteInt(row.rate_bps);
      const amount = finiteInt(row.expected_due) ?? finiteInt(row.outstanding);
      const name = String(row.referrer || '').trim();
      return {
        id: String(row.id),
        name: name || 'Incomplete',
        share: rate == null ? 'Incomplete' : formatReferralRateLabel(rate),
        shareIncomplete: rate == null,
        amountCents: amount,
        payableWhen: resolveReferralPayableWhen({
          payable_when: row.payable_when == null ? null : String(row.payable_when),
          after_receipt: row.after_receipt === true,
        }),
        status: statusOf(row),
      };
    });
}
