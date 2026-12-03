/**
 * Cancel / refund before a referral is earned drops the unpaid obligation.
 * Money already paid stays; the booking gets a recovery adjustment and the payout row remains.
 */

export type ReferralCancelEffect = 'retain' | 'drop_unpaid' | 'recover_paid';

export function referralCancelEffect(input: {
  cancellationRule?: string | null;
  paidCents: number;
}): ReferralCancelEffect {
  if (String(input.cancellationRule || '') === 'Retain agreed amount') return 'retain';
  if (Number(input.paidCents) > 0) return 'recover_paid';
  return 'drop_unpaid';
}

export function referralCancelReason(effect: ReferralCancelEffect): string | null {
  if (effect === 'drop_unpaid')
    return 'Booking cancelled — unpaid referral obligation dropped';
  if (effect === 'recover_paid')
    return 'Booking cancelled — paid referral recovery; original payout kept';
  return null;
}
