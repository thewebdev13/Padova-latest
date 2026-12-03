/**
 * Commission split belongs to this booking.
 * 10% agency keep / 90% Padova net applies only when staff mark this booking
 * as an IATA collecting-agency deal. A 9% keep or a fixed amount stays possible
 * on that booking alone. Unknown stays unknown — never invent a split.
 */

export const IATA_AGENCY_KEEP_BPS = 1000;
export const IATA_PADOVA_NET_BPS = 9000;

/** Exact integer cents. Null when the percent does not land on a cent. */
export function splitFromKeepBps(
  grossCents: number,
  keepBps: number,
): { retained: number; net: number } | null {
  if (!Number.isInteger(grossCents) || grossCents <= 0) return null;
  if (!Number.isInteger(keepBps) || keepBps < 0 || keepBps > 10000) return null;
  const numerator = BigInt(grossCents) * BigInt(keepBps);
  if (numerator % 10000n !== 0n) return null;
  const retained = Number(numerator / 10000n);
  return { retained, net: grossCents - retained };
}

/**
 * Retained cents stored on a posted receivable.
 * IATA + untouched split + blank keep → 10%. Any other booking keeps the entered amount (0 if blank).
 */
export function postedRetainedCents(input: {
  grossCents: number;
  isIataPartner: boolean;
  retainedCents?: number | null;
  splitChanged: boolean;
}): number {
  const given = input.retainedCents == null ? 0 : Math.trunc(Number(input.retainedCents));
  if (!input.isIataPartner) return given;
  if (input.splitChanged) return given;
  if (given > 0) return given;
  const split = splitFromKeepBps(input.grossCents, IATA_AGENCY_KEEP_BPS);
  return split ? split.retained : given;
}

/** Terms saved on the booking when how-booked is hotel commission. No global 10/90 note. */
export function hotelCommissionEntryTerms(input: {
  collectingAgency: boolean;
  grossCents?: number;
  splitChanged: boolean;
  keepBps?: number | null;
  fixedRetainedCents?: number | null;
  expectedOn?: string | null;
  actualCents?: number | null;
  actualOn?: string | null;
}): {
  expected: 'Yes';
  collecting_agency?: true;
  amount?: number;
  agency_retained?: number;
  agency_keep_bps?: number;
  split_changed?: true;
  due_on?: string;
  actual_amount?: number;
  actual_on?: string;
} {
  const gross = input.grossCents;
  let agency_retained: number | undefined;
  let agency_keep_bps: number | undefined;
  if (input.splitChanged && input.keepBps != null && gross != null) {
    const split = splitFromKeepBps(gross, input.keepBps);
    if (split) {
      agency_retained = split.retained;
      agency_keep_bps = input.keepBps;
    }
  } else if (input.splitChanged && input.fixedRetainedCents != null) {
    agency_retained = input.fixedRetainedCents;
  } else if (input.collectingAgency && gross != null) {
    const split = splitFromKeepBps(gross, IATA_AGENCY_KEEP_BPS);
    if (split) {
      agency_retained = split.retained;
      agency_keep_bps = IATA_AGENCY_KEEP_BPS;
    }
  }
  const expectedOn =
    input.expectedOn && /^\d{4}-\d{2}-\d{2}/.test(input.expectedOn)
      ? input.expectedOn.slice(0, 10)
      : undefined;
  const actualOn =
    input.actualOn && /^\d{4}-\d{2}-\d{2}/.test(input.actualOn)
      ? input.actualOn.slice(0, 10)
      : undefined;
  return {
    expected: 'Yes',
    ...(input.collectingAgency ? { collecting_agency: true as const } : {}),
    ...(gross != null ? { amount: gross } : {}),
    ...(agency_retained != null ? { agency_retained } : {}),
    ...(agency_keep_bps != null ? { agency_keep_bps } : {}),
    ...(input.splitChanged ? { split_changed: true as const } : {}),
    ...(expectedOn ? { due_on: expectedOn } : {}),
    ...(input.actualCents != null ? { actual_amount: input.actualCents } : {}),
    ...(actualOn ? { actual_on: actualOn } : {}),
  };
}
