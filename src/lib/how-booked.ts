import type { HowBookedPreset } from '@/lib/entry-options';

/** Plan v1 — which New Booking panels matter for each How-booked preset. */
export type HowBookedVisibility = {
  showBookedThrough: boolean;
  showSourceProfile: boolean;
  showCap1Hints: boolean;
  showPointsFunding: boolean;
  showOutsideSeller: boolean;
  showVoucherFunding: boolean;
  showHotelCommissionHints: boolean;
  showFhrHints: boolean;
  showSrulyFeeHints: boolean;
  /** Preferred first payment-card type label in booking-entry componentTypes. */
  defaultPaymentType: string;
  /** Narrow Cost & Payment type list for this preset (empty = all types). */
  paymentTypes: string[];
};

const ALL_PAYMENT_TYPES = [
  'Padova payment',
  'Customer card',
  'Outside seller',
  'Owned value',
  'Other',
];

const ALL_HIDDEN: HowBookedVisibility = {
  showBookedThrough: false,
  showSourceProfile: false,
  showCap1Hints: false,
  showPointsFunding: false,
  showOutsideSeller: false,
  showVoucherFunding: false,
  showHotelCommissionHints: false,
  showFhrHints: false,
  showSrulyFeeHints: false,
  defaultPaymentType: 'Padova payment',
  paymentTypes: ALL_PAYMENT_TYPES,
};

/**
 * Progressive disclosure: portal-reward / Amex Pay With Points / Chase Points Boost
 * stay behind FHR (or explicit mechanism) — never on a normal cash booking.
 */
export function howBookedShowsPortalRewardPath(
  preset: HowBookedPreset | '' | null | undefined,
): boolean {
  return howBookedVisibility(preset).showFhrHints;
}

export function howBookedVisibility(preset: HowBookedPreset | '' | null | undefined): HowBookedVisibility {
  if (!preset)
    return { ...ALL_HIDDEN, showBookedThrough: true, defaultPaymentType: 'Padova payment' };

  switch (preset) {
    case 'Cash / GDS':
      return {
        ...ALL_HIDDEN,
        showBookedThrough: true,
        showSrulyFeeHints: true,
        defaultPaymentType: 'Padova payment',
        paymentTypes: ['Padova payment', 'Customer card', 'Other'],
      };
    case 'Capital One':
      return {
        ...ALL_HIDDEN,
        showBookedThrough: true,
        showSourceProfile: true,
        showCap1Hints: true,
        defaultPaymentType: 'Padova payment',
        // Card amount + old Cap1 credit; price-match credit is after save.
        paymentTypes: ['Padova payment', 'Owned value', 'Customer card', 'Other'],
      };
    case 'Points (Padova-owned)':
      return {
        ...ALL_HIDDEN,
        showBookedThrough: true,
        showPointsFunding: true,
        defaultPaymentType: 'Owned value',
        paymentTypes: ['Owned value', 'Padova payment', 'Other'],
      };
    case 'Outside seller':
      return {
        ...ALL_HIDDEN,
        showBookedThrough: true,
        showOutsideSeller: true,
        defaultPaymentType: 'Outside seller',
        paymentTypes: ['Outside seller', 'Other', 'Padova payment'],
      };
    case 'Hotel with commission':
      return {
        ...ALL_HIDDEN,
        showBookedThrough: true,
        showHotelCommissionHints: true,
        showSrulyFeeHints: true,
        defaultPaymentType: 'Padova payment',
        paymentTypes: ['Padova payment', 'Outside seller', 'Customer card', 'Other'],
      };
    case 'Voucher / credit':
      return {
        ...ALL_HIDDEN,
        showBookedThrough: true,
        showVoucherFunding: true,
        // Optional +$30 when voucher used on a Sruly GDS booking (never auto).
        showSrulyFeeHints: true,
        defaultPaymentType: 'Owned value',
        paymentTypes: ['Owned value', 'Padova payment', 'Other'],
      };
    case 'Hotel at program rate (FHR)':
      return {
        ...ALL_HIDDEN,
        showBookedThrough: true,
        // Plan: whose account (always someone else's) — reuse Cap1-style profile picker.
        showSourceProfile: true,
        showFhrHints: true,
        defaultPaymentType: 'Padova payment',
        paymentTypes: ['Padova payment', 'Owned value', 'Other'],
      };
    case 'Other':
      return {
        ...ALL_HIDDEN,
        showBookedThrough: true,
        showOutsideSeller: true,
        defaultPaymentType: 'Other',
        paymentTypes: ALL_PAYMENT_TYPES,
      };
    default:
      return { ...ALL_HIDDEN, showBookedThrough: true, defaultPaymentType: 'Padova payment' };
  }
}

/**
 * Plan QA #3: Cost & Payment must not default to “Purchased from seller”.
 * Seed from how-booked visibility (blank → Padova payment). Cap1 / Outside
 * seller / Points presets still override when staff picks How booked.
 */
export function defaultBookingCostComponentSeed(opts?: {
  howBooked?: HowBookedPreset | '' | null;
  booked_on?: string | null;
}): {
  type: string;
  unit: 'money';
  payment_status: 'Unpaid';
  entry_placeholder: true;
  supplied?: string;
  date?: string;
} {
  const vis = howBookedVisibility(opts?.howBooked);
  const date = String(opts?.booked_on || '').trim();
  return {
    type: vis.defaultPaymentType,
    unit: 'money',
    payment_status: 'Unpaid',
    entry_placeholder: true,
    ...(vis.defaultPaymentType === 'Outside seller'
      ? { supplied: 'Complete Booking / Ticket' }
      : {}),
    ...(date ? { date } : {}),
  };
}

/** Cap1 Travel portal card spend is not a Padova-saved payment_account by default. */
export function cap1PortalCardAllowsMissingAccount(args: {
  howBooked?: string | null;
  channel?: string | null;
}): boolean {
  if (args.howBooked === 'Capital One') return true;
  return /capital\s*one/i.test(String(args.channel || ''));
}

/** Short staff hint under the selected preset (Plan field matrix). */
export function howBookedHint(preset: HowBookedPreset | '' | null | undefined): string {
  if (!preset) return 'Choose how it was booked before filling cost details.';
  switch (preset) {
    case 'Cash / GDS':
      return 'Commissionable? Yes → 50%/60% our share (editable). No → $50/PNR (+$30 if voucher).';
    case 'Capital One':
      return 'Cap1 cost; credit at face value; voucher at cost-to-us; card rewards optional.';
    case 'Points (Padova-owned)':
      return 'Sale − (points × cost-to-us) − cash taxes. Program + points used.';
    case 'Outside seller':
      return 'Sale − amount paid to the seller. Unpaid stays on to-do.';
    case 'Hotel with commission':
      return 'Sruly hotel commission: 90% to us; expected counts in month booked. Waiting list until received.';
    case 'Voucher / credit':
      return 'Voucher/credit at cost-to-us — never face value.';
    case 'Hotel at program rate (FHR)':
      return 'Hotel credits (FHR/Citi/Amex) at what we paid for them. No default commission.';
    case 'Other':
      return 'Sale − cost only. Enter what Padova actually paid.';
    default:
      return '';
  }
}
