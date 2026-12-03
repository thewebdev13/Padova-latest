/**
 * Map New booking form state → profit driver cents for computeDraftProfit.
 * Unknown / blank stays null (Incomplete) — never invent $0.
 * Formulas: SHMUEL-PROFIT-RULES.md via profit-by-how-booked.ts
 */

import type {
  ProfitComputeOptions,
  ProfitDriverInput,
  ProfitFamily,
  PnrCreatedBy,
} from '@/lib/profit-by-how-booked';
import {
  REFERRER_SHARE_BPS_DEFAULT,
  defaultOurCommissionSharePercent,
} from '@/lib/profit-by-how-booked';
import type { GdsCommissionable } from '@/lib/gds-commissionable';

function usdToCents(raw: unknown): number | null {
  const text = String(raw ?? '').trim();
  if (!text) return null;
  if (!/^-?\d+(\.\d{1,2})?$/.test(text)) return null;
  const negative = text.startsWith('-');
  const [dollars, fraction = ''] = text.replace(/^-/, '').split('.');
  const cents = Number(dollars) * 100 + Number(fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(cents)) return null;
  return negative ? -cents : cents;
}

function wholePoints(raw: unknown): number | null {
  const text = String(raw ?? '').trim();
  if (!text || !/^\d+$/.test(text)) return null;
  const n = Number(text);
  return Number.isSafeInteger(n) ? n : null;
}

/** “1.2” ¢/pt → 120 (hundredths of a cent). */
function centsPerPointStored(raw: unknown): number | null {
  const text = String(raw ?? '').trim();
  if (!text || !/^\d+(\.\d{1,4})?$/.test(text)) return null;
  const n = Math.round(Number(text) * 100);
  return Number.isSafeInteger(n) && n >= 0 ? n : null;
}

/** “10” % → 1000 bps. “50” → 5000. */
function percentToBps(raw: unknown): number | null {
  const text = String(raw ?? '').trim().replace(/%$/, '');
  if (!text || !/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const n = Math.round(Number(text) * 100);
  return Number.isSafeInteger(n) && n >= 0 && n <= 10000 ? n : null;
}

export function parsePnrCreatedBy(raw: unknown): PnrCreatedBy | null {
  const s = String(raw ?? '')
    .trim()
    .toLowerCase();
  if (s === 'sruly') return 'sruly';
  if (s === 'us' || s === 'we' || s === 'padova') return 'us';
  return null;
}

export function parseSrulyVoucherUsed(raw: unknown): boolean | null {
  const s = String(raw ?? '')
    .trim()
    .toLowerCase();
  if (s === 'yes' || s === 'true' || s === '1') return true;
  if (s === 'no' || s === 'false' || s === '0') return false;
  return null;
}

export function buildProfitComputeOptions(values: Record<string, unknown>): ProfitComputeOptions {
  const gds = String(values.gds_commissionable || '').trim();
  const referrerOn = Boolean(
    String(values.referrer_note || '').trim() ||
      String(values.referrer_share || '').trim() ||
      String(values.referrer_amount || '').trim() ||
      String(values.profit_referrer_payout || '').trim(),
  );
  return {
    gds_commissionable: (['Yes', 'No', 'Unknown'].includes(gds)
      ? (gds as GdsCommissionable)
      : null) as ProfitComputeOptions['gds_commissionable'],
    pnr_created_by: parsePnrCreatedBy(values.pnr_created_by),
    sruly_voucher_used: parseSrulyVoucherUsed(values.sruly_voucher_used),
    referrer_enabled: referrerOn || null,
  };
}

export function buildDraftProfitDrivers(input: {
  family: ProfitFamily | null;
  saleCents: number | null | undefined;
  costCents: number | null | undefined;
  values: Record<string, unknown>;
  /** First cost component (points quantity / quoted rate). */
  primaryComponent?: Record<string, unknown> | null;
}): ProfitDriverInput {
  const v = input.values;
  const sale = input.saleCents ?? null;
  const cost = input.costCents ?? null;
  // Sruly PNR/voucher fees are dedicated breakdown lines — do not double-count
  // additional_charge when it was only used as the old fee-chip dump.
  const feeNote = String(v.additional_charge_note || '');
  const feesFromAdditional =
    /booking fee|sruly voucher|pnr/i.test(feeNote) &&
    !String(v.profit_fees_override || '').trim()
      ? null
      : usdToCents(v.additional_charge);

  const referrerShare =
    percentToBps(v.referrer_share) ??
    percentToBps(v.profit_referrer_share) ??
    (String(v.referrer_note || '').trim() || String(v.referrer_amount || '').trim()
      ? REFERRER_SHARE_BPS_DEFAULT
      : null);
  const referrerTyped = usdToCents(v.referrer_amount) ?? usdToCents(v.profit_referrer_payout);
  const extras = usdToCents(v.profit_extras);
  const marriott = usdToCents(v.profit_marriott_extra_10);

  const pnrCreated = parsePnrCreatedBy(v.pnr_created_by);
  const ourShareRaw = String(v.profit_our_commission_share || '').trim();
  const ourShareBps =
    percentToBps(ourShareRaw) ??
    (pnrCreated ? percentToBps(defaultOurCommissionSharePercent(pnrCreated)) : null);

  const base: ProfitDriverInput = {
    sale,
    fees_charged: feesFromAdditional,
    referrer_payout: referrerTyped,
    referrer_share_bps: referrerShare,
    extras,
    marriott_extra_10: marriott,
    our_commission_share_bps: ourShareBps,
  };

  const family = input.family;
  if (!family) return base;

  const comp = input.primaryComponent ?? {};
  const pointsFromComp = wholePoints(comp.quantity);
  const cppFromComp =
    String(comp.rate_unit || '') === 'cents per point'
      ? centsPerPointStored(comp.quoted_rate)
      : null;

  switch (family) {
    case 'cash_gds':
    case 'other':
      return {
        ...base,
        ticket_cost: cost,
        gross_commission:
          usdToCents(v.profit_gross_commission) ?? usdToCents(v.profit_airline_gds_commission),
        airline_gds_commission: usdToCents(v.profit_airline_gds_commission),
      };
    case 'fhr':
      return {
        ...base,
        ticket_cost: cost,
      };
    case 'capital_one':
      return {
        ...base,
        cap1_cost: cost,
        cap1_face_credit: usdToCents(v.profit_cap1_face_credit),
        voucher_cost_on_cap1: usdToCents(v.profit_voucher_cost_on_cap1),
        credits_rewards_earned: usdToCents(v.profit_credits_rewards_earned),
        price_match_credit: usdToCents(v.profit_price_match_credit),
      };
    case 'amex_travel':
      return {
        ...base,
        amex_cost: cost,
        amex_points_credits_earned: usdToCents(v.profit_amex_points_credits_earned),
        credits_rewards_earned: usdToCents(v.profit_credits_rewards_earned),
      };
    case 'points_award':
      return {
        ...base,
        points_used: wholePoints(v.profit_points_used) ?? pointsFromComp,
        cost_per_point_cents: centsPerPointStored(v.profit_cost_per_point) ?? cppFromComp,
        points_cost_total: usdToCents(v.profit_points_cost_total) ?? cost,
        taxes_cash: usdToCents(v.profit_taxes_cash) ?? usdToCents(v.tax_amount),
      };
    case 'outside_seller':
      return {
        ...base,
        seller_paid: cost,
      };
    case 'hotel_commission':
      return {
        ...base,
        hotel_cost: cost,
        gross_commission:
          usdToCents(v.profit_gross_commission) ?? usdToCents(v.commission_gross),
        hotel_commission_amount:
          usdToCents(v.profit_hotel_commission_amount) ??
          // When only gross is entered, leave amount null so compute applies 90%.
          null,
        hotel_commission_percent: percentToBps(v.profit_hotel_commission_percent),
      };
    case 'voucher':
      return {
        ...base,
        voucher_cost: cost,
      };
    default:
      return { ...base, ticket_cost: cost };
  }
}

/** Keys persisted under operational_entry.draft_profit_drivers (and sibling GDS answers). */
export const DRAFT_PROFIT_DRIVER_FORM_KEYS = [
  'profit_credits_rewards_earned',
  'profit_price_match_credit',
  'profit_amex_points_credits_earned',
  'profit_points_used',
  'profit_cost_per_point',
  'profit_points_cost_total',
  'profit_taxes_cash',
  'profit_hotel_commission_amount',
  'profit_hotel_commission_percent',
  'profit_airline_gds_commission',
  'profit_gross_commission',
  'profit_our_commission_share',
  'profit_cap1_face_credit',
  'profit_voucher_cost_on_cap1',
  'profit_marriott_extra_10',
  'profit_program_credits',
  'profit_referrer_payout',
  'profit_referrer_share',
  'profit_extras',
  'pnr_created_by',
  'sruly_voucher_used',
  'gds_commissionable',
] as const;

export type DraftProfitDriverFormKey = (typeof DRAFT_PROFIT_DRIVER_FORM_KEYS)[number];

/** Persistable string bag (no invented money). */
export function draftProfitDriversForSave(values: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of DRAFT_PROFIT_DRIVER_FORM_KEYS) {
    const raw = String(values[key] ?? '').trim();
    if (raw) out[key] = raw.slice(0, 80);
  }
  return out;
}

/**
 * Re-open Edit from operational_entry.draft_profit_drivers (+ top-level gds_commissionable).
 * Blank keys stay omitted — never invent $0.
 */
export function seedDraftProfitDriversFromOperational(
  operational: Record<string, unknown> | null | undefined,
): Partial<Record<DraftProfitDriverFormKey, string>> {
  const op = operational && typeof operational === 'object' ? operational : {};
  const bag =
    op.draft_profit_drivers && typeof op.draft_profit_drivers === 'object'
      ? (op.draft_profit_drivers as Record<string, unknown>)
      : {};
  const out: Partial<Record<DraftProfitDriverFormKey, string>> = {};
  for (const key of DRAFT_PROFIT_DRIVER_FORM_KEYS) {
    const fromBag = String(bag[key] ?? '').trim();
    const fromTop =
      key === 'gds_commissionable' ? String(op.gds_commissionable ?? '').trim() : '';
    const raw = fromBag || fromTop;
    if (raw) out[key] = raw.slice(0, 80);
  }
  return out;
}
