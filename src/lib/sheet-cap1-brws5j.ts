/**
 * Canonical Cap1 sheet fixture BRWS5J — verified from Master + PM CSVs.
 * Used by local tests; never invent alternate economics.
 *
 * Master (personal sof tlv / padawer fam): online funding split + cost.
 * PM: Original Rate, Payed CC, Payed TC, new rate, Travel Credit.
 */

export const SHEET_CAP1_BRWS5J = {
  airline_confirmation: 'BRWS5J',
  original_rate_cents: 79_060,
  payed_cc_cents: 61_252,
  payed_tc_cents: 17_808,
  new_rate_cents: 59_268,
  travel_credit_cents: 19_792,
} as const;

/** Travel Credit must equal Original Rate − new rate (sheet identity). */
export function sheetCap1TravelCreditCents(
  originalRateCents: number,
  newRateCents: number,
): number {
  return Math.trunc(originalRateCents) - Math.trunc(newRateCents);
}

/** Existing TC used + card must fund original (sheet identity). */
export function sheetCap1OriginalFundingOk(opts: {
  original_rate_cents: number;
  payed_cc_cents: number;
  payed_tc_cents: number;
}): boolean {
  return (
    Math.trunc(opts.payed_cc_cents) + Math.trunc(opts.payed_tc_cents) ===
    Math.trunc(opts.original_rate_cents)
  );
}

/**
 * New credit is a NEW Padova asset from the price match.
 * Reusing it later must not count the same economics as profit again.
 */
export function sheetCap1NoDoubleProfitOnReuse(opts: {
  /** Profit booked when Cap1 settled (sale − new_rate, etc.) — opaque here. */
  first_recognition_done: boolean;
  /** Whether reuse of travel_credit_cents adds that face again into profit. */
  reuse_adds_face_to_profit: boolean;
}): boolean {
  if (!opts.first_recognition_done) return true;
  return opts.reuse_adds_face_to_profit === false;
}
