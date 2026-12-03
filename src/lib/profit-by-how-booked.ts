/**
 * PDF Feedback 1 #2 — profit by how booked / Booked through.
 *
 * Authoritative formulas: `/Applications/MAMP/htdocs/testdo/feedbak2-dec/SHMUEL-PROFIT-RULES.md`
 * (Shmuel confirmed Dec 2026). Incomplete until required drivers are filled; never invent
 * missing money as $0; never blind Sale−Cost alone when a method has its own rule.
 */

import type { HowBookedPreset } from '@/lib/entry-options';
import {
  SRULY_PNR_FEE_CENTS,
  SRULY_VOUCHER_EXTRA_FEE_CENTS,
} from '@/lib/sruly-fees';

export type ProfitFamily =
  | 'cash_gds'
  | 'capital_one'
  | 'amex_travel'
  | 'points_award'
  | 'outside_seller'
  | 'hotel_commission'
  | 'fhr'
  | 'voucher'
  | 'other';

export type ProfitDriverKey =
  | 'sale'
  | 'ticket_cost'
  | 'gross_commission'
  | 'our_commission_share_bps'
  | 'airline_gds_commission'
  | 'cap1_cost'
  | 'cap1_face_credit'
  | 'voucher_cost_on_cap1'
  | 'credits_rewards_earned'
  | 'price_match_credit'
  | 'amex_cost'
  | 'amex_points_credits_earned'
  | 'points_used'
  | 'cost_per_point_cents'
  | 'points_cost_total'
  | 'taxes_cash'
  | 'seller_paid'
  | 'hotel_cost'
  | 'hotel_commission_amount'
  | 'hotel_commission_percent'
  | 'program_credits'
  | 'voucher_cost'
  | 'marriott_extra_10'
  | 'fees_charged'
  | 'extras'
  | 'referrer_payout'
  | 'referrer_share_bps';

export type PnrCreatedBy = 'sruly' | 'us';
export type GdsCommissionableAnswer = 'Yes' | 'No' | 'Unknown';

export type ProfitDriverInput = Partial<Record<ProfitDriverKey, number | null | undefined>>;

export type ProfitComputeOptions = {
  /** Cash / GDS: fare commissionable? Drives Sruly rule #1 vs #2. */
  gds_commissionable?: GdsCommissionableAnswer | '' | null;
  /** Sruly commissionable: who created the PNR → default our share 50% / 60%. */
  pnr_created_by?: PnrCreatedBy | '' | null;
  /** Sruly non-commissionable: voucher used → +$30 cost (rule #1). */
  sruly_voucher_used?: boolean | null;
  /** Referrer on → 20% of post-fee profit (rule #13). */
  referrer_enabled?: boolean | null;
};

export type ProfitBreakdownLine = {
  id: string;
  label: string;
  /** Signed cents contribution (+ income / − cost). Null = missing. */
  amount_cents: number | null;
  detail?: string;
  tone?: 'plus' | 'minus' | 'neutral' | 'missing';
};

export type DraftProfitResult = {
  family: ProfitFamily;
  rule_label: string;
  /** False once Shmuel rules are applied (SHMUEL-PROFIT-RULES.md). */
  formula_unconfirmed: boolean;
  status: 'ok' | 'incomplete';
  profit_cents: number | null;
  /** Staff-facing Incomplete copy (PDF: “Incomplete – needs info”). */
  incomplete_label: string;
  missing_hint: string;
  breakdown: ProfitBreakdownLine[];
};

type ProfitRule = {
  family: ProfitFamily;
  label: string;
  compute: (
    d: ProfitDriverInput,
    opts: ProfitComputeOptions,
  ) => {
    profit_cents: number;
    breakdown: ProfitBreakdownLine[];
  };
};

const INCOMPLETE_LABEL = 'Incomplete – needs info';
/** Shmuel #13 — referrer is 20% of profit after all fees. */
export const REFERRER_SHARE_BPS_DEFAULT = 2000;
/** Shmuel #2 — our share when Sruly created the PNR. */
export const SRULY_PNR_OUR_SHARE_BPS = 5000;
/** Shmuel #2 — our share when we created the PNR. */
export const WE_CREATED_PNR_OUR_SHARE_BPS = 6000;
/** Shmuel #3 — hotel commission via Sruly: 90% to us. */
export const HOTEL_SRULY_OUR_SHARE_BPS = 9000;

function n(v: number | null | undefined): number | null {
  if (v == null || !Number.isFinite(v)) return null;
  return Math.trunc(v);
}

function line(
  id: string,
  label: string,
  amount_cents: number | null,
  detail?: string,
): ProfitBreakdownLine {
  if (amount_cents == null) {
    return { id, label, amount_cents: null, detail: detail ?? 'not entered yet', tone: 'missing' };
  }
  if (amount_cents > 0) return { id, label, amount_cents, detail, tone: 'plus' };
  if (amount_cents < 0) return { id, label, amount_cents, detail, tone: 'minus' };
  return { id, label, amount_cents, detail, tone: 'neutral' };
}

function extrasLines(d: ProfitDriverInput): ProfitBreakdownLine[] {
  const extras = n(d.extras);
  return extras ? [line('extras', 'Extras', extras)] : [];
}

function marriottLines(d: ProfitDriverInput): {
  cost: number;
  lines: ProfitBreakdownLine[];
} {
  // Shmuel #4 — Marriott customers’ extra 10%: typed amount only (never auto-calc).
  const amt = n(d.marriott_extra_10);
  if (amt == null || amt === 0) return { cost: 0, lines: [] };
  return {
    cost: amt,
    lines: [line('marriott', 'Marriott extra 10% (typed)', -amt, '10% of room rate — staff-entered')],
  };
}

/**
 * Shmuel #13 — compute fees/costs first, then referrer = share of that profit.
 * Default 20%. Negative post-fee profit → no referrer payout (do not invent).
 */
function applyReferrer(
  preReferrer: number,
  breakdown: ProfitBreakdownLine[],
  d: ProfitDriverInput,
  opts: ProfitComputeOptions,
): { profit_cents: number; breakdown: ProfitBreakdownLine[] } {
  const enabled =
    Boolean(opts.referrer_enabled) ||
    (n(d.referrer_payout) != null && n(d.referrer_payout)! > 0) ||
    (n(d.referrer_share_bps) != null && n(d.referrer_share_bps)! > 0);
  if (!enabled) {
    return { profit_cents: preReferrer, breakdown };
  }
  const explicit = n(d.referrer_payout);
  const shareBps = n(d.referrer_share_bps) ?? REFERRER_SHARE_BPS_DEFAULT;
  let payout: number;
  let detail: string;
  if (explicit != null && explicit > 0 && !opts.referrer_enabled && n(d.referrer_share_bps) == null) {
    // Legacy typed payout only (no referrer flag / share) — keep exact cents.
    payout = explicit;
    detail = 'typed payout';
  } else {
    // Confirmed: 20% (or override share) of post-fee profit.
    payout = preReferrer > 0 ? Math.round((preReferrer * shareBps) / 10000) : 0;
    detail = `${(shareBps / 100).toFixed(0)}% of post-fee profit`;
  }
  if (payout <= 0) {
    return { profit_cents: preReferrer, breakdown };
  }
  return {
    profit_cents: preReferrer - payout,
    breakdown: [...breakdown, line('referrer', 'Referrer payout', -payout, detail)],
  };
}

function defaultOurShareBps(pnrCreatedBy: ProfitComputeOptions['pnr_created_by']): number {
  // Shmuel #2 — 50% if Sruly created PNR, 60% if we created it.
  if (pnrCreatedBy === 'us') return WE_CREATED_PNR_OUR_SHARE_BPS;
  return SRULY_PNR_OUR_SHARE_BPS;
}

/**
 * Confirmed rules from SHMUEL-PROFIT-RULES.md — each compute cites its rule number.
 */
export const PROFIT_RULES: Record<ProfitFamily, ProfitRule> = {
  cash_gds: {
    family: 'cash_gds',
    label: 'Sruly / Cash / GDS',
    compute: (d, opts) => {
      const sale = n(d.sale)!;
      const cost = n(d.ticket_cost)!;
      const fees = n(d.fees_charged) ?? 0;
      const marriott = marriottLines(d);
      const extras = n(d.extras) ?? 0;
      const commissionable = opts.gds_commissionable;

      if (commissionable === 'Yes') {
        // Shmuel #2 — commissionable: no $50; our share 50%/60% (editable).
        const gross = n(d.gross_commission) ?? n(d.airline_gds_commission)!;
        const shareBps =
          n(d.our_commission_share_bps) ?? defaultOurShareBps(opts.pnr_created_by);
        const ourShare = Math.round((gross * shareBps) / 10000);
        const who =
          opts.pnr_created_by === 'us'
            ? 'we created PNR'
            : opts.pnr_created_by === 'sruly'
              ? 'Sruly created PNR'
              : 'share override';
        const pre =
          sale - cost + ourShare + extras - fees - marriott.cost;
        const breakdown = [
          line('sale', 'Sale to customer', sale),
          line('cost', 'Ticket cost', -cost),
          line(
            'our_commission',
            'Our commission share',
            ourShare,
            `${(shareBps / 100).toFixed(0)}% of gross · ${who}`,
          ),
          ...extrasLines(d),
          ...(fees ? [line('fees', 'Fees charged (cost to us)', -fees)] : []),
          ...marriott.lines,
        ];
        return applyReferrer(pre, breakdown, d, opts);
      }

      // Shmuel #1 — not commissionable: $50/PNR cost; +$30 if voucher used.
      const pnrFee = SRULY_PNR_FEE_CENTS;
      const voucherFee = opts.sruly_voucher_used ? SRULY_VOUCHER_EXTRA_FEE_CENTS : 0;
      const pre = sale - cost - pnrFee - voucherFee + extras - fees - marriott.cost;
      const breakdown = [
        line('sale', 'Sale to customer', sale),
        line('cost', 'Ticket cost', -cost),
        line('pnr_fee', 'Sruly PNR fee', -pnrFee, '$50 per PNR'),
        ...(voucherFee
          ? [line('voucher_fee', 'Sruly voucher fee', -voucherFee, '$30 when voucher used')]
          : []),
        ...extrasLines(d),
        ...(fees ? [line('fees', 'Fees charged (cost to us)', -fees)] : []),
        ...marriott.lines,
      ];
      return applyReferrer(pre, breakdown, d, opts);
    },
  },
  capital_one: {
    family: 'capital_one',
    label: 'Capital One Travel',
    compute: (d, opts) => {
      // Shmuel #5 — Cap1 credit at face value; voucher at cost-to-us.
      // Shmuel #6 — card rewards optional add-to-profit.
      const sale = n(d.sale)!;
      const cost = n(d.cap1_cost)!;
      const face = n(d.cap1_face_credit) ?? 0;
      const voucher = n(d.voucher_cost_on_cap1) ?? 0;
      const rewards = n(d.credits_rewards_earned) ?? 0;
      const pm = n(d.price_match_credit) ?? 0;
      const fees = n(d.fees_charged) ?? 0;
      const extras = n(d.extras) ?? 0;
      const marriott = marriottLines(d);
      const pre =
        sale - cost + face - voucher + rewards + pm + extras - fees - marriott.cost;
      const breakdown = [
        line('sale', 'Sale to customer', sale),
        line('cost', 'Cost on Capital One', -cost),
        ...(face ? [line('face', 'Capital One credit (face)', face)] : []),
        ...(voucher
          ? [line('voucher', 'Voucher cost to us', -voucher, 'never face value')]
          : []),
        ...(rewards ? [line('rewards', 'Card rewards / points earned', rewards)] : []),
        ...(pm ? [line('pm', 'Price-match credit', pm)] : []),
        ...extrasLines(d),
        ...(fees ? [line('fees', 'Fees charged (cost to us)', -fees)] : []),
        ...marriott.lines,
      ];
      return applyReferrer(pre, breakdown, d, opts);
    },
  },
  amex_travel: {
    family: 'amex_travel',
    label: 'Amex Travel / Business Platinum',
    compute: (d, opts) => {
      // Shmuel #7 — cost = discounted price paid; ignore 35% rebate.
      // Shmuel #6 — optional card rewards never required alone.
      const sale = n(d.sale)!;
      const cost = n(d.amex_cost)!;
      const rewards = n(d.amex_points_credits_earned) ?? n(d.credits_rewards_earned) ?? 0;
      const fees = n(d.fees_charged) ?? 0;
      const extras = n(d.extras) ?? 0;
      const marriott = marriottLines(d);
      const pre = sale - cost + rewards + extras - fees - marriott.cost;
      const breakdown = [
        line('sale', 'Sale to customer', sale),
        line('cost', 'Discounted cost we pay', -cost, 'rebate not applied'),
        ...(rewards ? [line('rewards', 'Card rewards / points earned', rewards)] : []),
        ...extrasLines(d),
        ...(fees ? [line('fees', 'Fees charged (cost to us)', -fees)] : []),
        ...marriott.lines,
      ];
      return applyReferrer(pre, breakdown, d, opts);
    },
  },
  points_award: {
    family: 'points_award',
    label: 'Points / Award Booking',
    compute: (d, opts) => {
      // Shmuel #9 — Sale − (points × cost-to-us) − cash taxes.
      const sale = n(d.sale)!;
      const taxes = n(d.taxes_cash)!;
      const pts = n(d.points_used);
      const cpp = n(d.cost_per_point_cents);
      const totalPts = n(d.points_cost_total);
      let pointsCost: number = totalPts ?? 0;
      let detail: string | undefined;
      if (totalPts == null && pts != null && cpp != null) {
        // cost_per_point_cents stores hundredths of a cent (1.2¢ → 120).
        pointsCost = Math.round((pts * cpp) / 100);
        detail = `${pts.toLocaleString()} pts × ${(cpp / 100).toFixed(2)}¢ (cost to us)`;
      }
      const fees = n(d.fees_charged) ?? 0;
      const extras = n(d.extras) ?? 0;
      const marriott = marriottLines(d);
      const pre = sale - pointsCost - taxes + extras - fees - marriott.cost;
      const breakdown = [
        line('sale', 'Sale to customer', sale),
        line('points', 'Points used (cost to us)', -pointsCost, detail),
        line('taxes', 'Taxes paid in cash', -taxes),
        ...extrasLines(d),
        ...(fees ? [line('fees', 'Fees charged (cost to us)', -fees)] : []),
        ...marriott.lines,
      ];
      return applyReferrer(pre, breakdown, d, opts);
    },
  },
  outside_seller: {
    family: 'outside_seller',
    label: 'Outside seller',
    compute: (d, opts) => {
      // Shmuel #10 — Sale − amount paid to seller.
      const sale = n(d.sale)!;
      const seller = n(d.seller_paid)!;
      const fees = n(d.fees_charged) ?? 0;
      const extras = n(d.extras) ?? 0;
      const marriott = marriottLines(d);
      const pre = sale - seller + extras - fees - marriott.cost;
      const breakdown = [
        line('sale', 'Sale to customer', sale),
        line('seller', 'Amount paid to seller', -seller),
        ...extrasLines(d),
        ...(fees ? [line('fees', 'Fees charged (cost to us)', -fees)] : []),
        ...marriott.lines,
      ];
      return applyReferrer(pre, breakdown, d, opts);
    },
  },
  hotel_commission: {
    family: 'hotel_commission',
    label: 'Hotel commission via Sruly',
    compute: (d, opts) => {
      // Shmuel #3 — 90% to us; expected commission counts in profit (month booked).
      const sale = n(d.sale)!;
      const hotel = n(d.hotel_cost)!;
      let ourCommission = n(d.hotel_commission_amount);
      let detail: string | undefined;
      const gross = n(d.gross_commission);
      const pct = n(d.hotel_commission_percent);
      if (ourCommission == null && gross != null) {
        ourCommission = Math.round((gross * HOTEL_SRULY_OUR_SHARE_BPS) / 10000);
        detail = `90% of gross $${(gross / 100).toFixed(2)} · expected in month booked`;
      } else if (ourCommission == null && pct != null) {
        ourCommission = Math.round((hotel * pct) / 10000);
        detail = `${(pct / 100).toFixed(2)}% · expected in month booked`;
      } else if (ourCommission != null) {
        detail = 'our share (90% via Sruly) · expected in month booked';
      } else {
        ourCommission = 0;
      }
      const fees = n(d.fees_charged) ?? 0;
      const extras = n(d.extras) ?? 0;
      const marriott = marriottLines(d);
      const pre = sale - hotel + ourCommission + extras - fees - marriott.cost;
      const breakdown = [
        line('sale', 'Sale to customer', sale),
        line('hotel', 'Hotel cost', -hotel),
        line('commission', 'Expected commission (our share)', ourCommission, detail),
        ...extrasLines(d),
        ...(fees ? [line('fees', 'Fees charged (cost to us)', -fees)] : []),
        ...marriott.lines,
      ];
      return applyReferrer(pre, breakdown, d, opts);
    },
  },
  fhr: {
    family: 'fhr',
    label: 'Hotel credits (FHR / Citi / Amex)',
    compute: (d, opts) => {
      // Shmuel #8 — hotel credits at what we paid (cost-to-us), never face.
      const sale = n(d.sale)!;
      const cost = n(d.ticket_cost)!;
      const fees = n(d.fees_charged) ?? 0;
      const extras = n(d.extras) ?? 0;
      const marriott = marriottLines(d);
      const pre = sale - cost + extras - fees - marriott.cost;
      const breakdown = [
        line('sale', 'Sale to customer', sale),
        line('cost', 'Credit cost to us', -cost, 'not face value'),
        ...extrasLines(d),
        ...(fees ? [line('fees', 'Fees charged (cost to us)', -fees)] : []),
        ...marriott.lines,
      ];
      return applyReferrer(pre, breakdown, d, opts);
    },
  },
  voucher: {
    family: 'voucher',
    label: 'Voucher / credit',
    compute: (d, opts) => {
      // Shmuel #11 — voucher/credit method at cost-to-us, never face.
      const sale = n(d.sale)!;
      const voucher = n(d.voucher_cost)!;
      const fees = n(d.fees_charged) ?? 0;
      const extras = n(d.extras) ?? 0;
      const marriott = marriottLines(d);
      const pre = sale - voucher + extras - fees - marriott.cost;
      const breakdown = [
        line('sale', 'Sale to customer', sale),
        line('voucher', 'Voucher cost to us', -voucher, 'never face value'),
        ...extrasLines(d),
        ...(fees ? [line('fees', 'Fees charged (cost to us)', -fees)] : []),
        ...marriott.lines,
      ];
      return applyReferrer(pre, breakdown, d, opts);
    },
  },
  other: {
    family: 'other',
    label: 'Other (Sale − cost)',
    compute: (d, opts) => {
      // Shmuel #14 — catch-all: clear Sale/Cost only; no invented extras.
      const sale = n(d.sale)!;
      const cost = n(d.ticket_cost)!;
      const fees = n(d.fees_charged) ?? 0;
      const extras = n(d.extras) ?? 0;
      const marriott = marriottLines(d);
      const pre = sale - cost + extras - fees - marriott.cost;
      const breakdown = [
        line('sale', 'Sale to customer', sale),
        line('cost', 'Cost', -cost),
        ...extrasLines(d),
        ...(fees ? [line('fees', 'Fees charged (cost to us)', -fees)] : []),
        ...marriott.lines,
      ];
      return applyReferrer(pre, breakdown, d, opts);
    },
  },
};

/** Map How booked preset → profit family. */
export function profitFamilyFromHowBooked(
  how: HowBookedPreset | '' | null | undefined,
): ProfitFamily | null {
  switch (how) {
    case 'Cash / GDS':
      return 'cash_gds';
    case 'Capital One':
      return 'capital_one';
    case 'Points (Padova-owned)':
      return 'points_award';
    case 'Outside seller':
      return 'outside_seller';
    case 'Hotel with commission':
      return 'hotel_commission';
    case 'Hotel at program rate (FHR)':
      return 'fhr';
    case 'Voucher / credit':
      return 'voucher';
    case 'Other':
      return 'other';
    default:
      return null;
  }
}

/** Map Booked through method name → profit family (when How booked blank or synced). */
export function profitFamilyFromMethodName(name: string | null | undefined): ProfitFamily | null {
  const s = String(name || '')
    .trim()
    .toLowerCase();
  if (!s) return null;
  if (/capital\s*one/.test(s)) return 'capital_one';
  if (/amex|american\s*express|business\s*platinum/.test(s)) return 'amex_travel';
  if (/award|points\s*\(padova/.test(s)) return 'points_award';
  if (/outside\s*seller|seller\s*\/\s*source/.test(s)) return 'outside_seller';
  if (/hotel\s*with\s*commission/.test(s)) return 'hotel_commission';
  if (/\bfhr\b|program\s*rate|hotel\s*credit|citi\s*hotel/.test(s)) return 'fhr';
  if (/voucher|airline\s*credit/.test(s)) return 'voucher';
  if (/^gds$|direct\s*airline|direct\s*hotel|direct\s*provider|cash|sruly/.test(s))
    return 'cash_gds';
  if (/\.com|\.net|expedia|kiwi|priceline|skiplagged|kayak|booking\.com/.test(s))
    return 'cash_gds';
  return 'other';
}

/** Infer How booked preset from a Booked through name (single-ask sync). */
export function howBookedFromMethodName(
  name: string | null | undefined,
): HowBookedPreset | '' {
  const family = profitFamilyFromMethodName(name);
  switch (family) {
    case 'capital_one':
      return 'Capital One';
    case 'points_award':
      return 'Points (Padova-owned)';
    case 'outside_seller':
      return 'Outside seller';
    case 'hotel_commission':
      return 'Hotel with commission';
    case 'fhr':
      return 'Hotel at program rate (FHR)';
    case 'voucher':
      return 'Voucher / credit';
    case 'cash_gds':
      return 'Cash / GDS';
    case 'amex_travel':
      // Closest preset; profit family still Amex (rule #7).
      return 'Cash / GDS';
    case 'other':
      return 'Other';
    default:
      return '';
  }
}

export function resolveProfitFamily(input: {
  howBooked?: HowBookedPreset | '' | null;
  methodName?: string | null;
}): ProfitFamily | null {
  const fromHow = profitFamilyFromHowBooked(input.howBooked);
  const fromMethod = profitFamilyFromMethodName(input.methodName);
  // Amex is method-driven even when How booked synced to Cash / GDS.
  if (fromMethod === 'amex_travel') return 'amex_travel';
  if (fromHow) return fromHow;
  return fromMethod;
}

const DRIVER_LABELS: Record<ProfitDriverKey, string> = {
  sale: 'Sale',
  ticket_cost: 'Ticket / trip cost',
  gross_commission: 'Gross commission',
  our_commission_share_bps: 'Our commission share %',
  airline_gds_commission: 'Airline / GDS commission',
  cap1_cost: 'Cost on Capital One',
  cap1_face_credit: 'Capital One credit (face)',
  voucher_cost_on_cap1: 'Voucher cost to us',
  credits_rewards_earned: 'Card rewards / points earned',
  price_match_credit: 'Price-match credit',
  amex_cost: 'Discounted cost we pay',
  amex_points_credits_earned: 'Card rewards / points earned',
  points_used: 'Points used',
  cost_per_point_cents: 'Cost per point',
  points_cost_total: 'Points cost',
  taxes_cash: 'Taxes paid in cash',
  seller_paid: 'Amount paid to seller',
  hotel_cost: 'Hotel cost',
  hotel_commission_amount: 'Expected commission (our share)',
  hotel_commission_percent: 'Hotel commission %',
  program_credits: 'Program credits',
  voucher_cost: 'Voucher cost to us',
  marriott_extra_10: 'Marriott extra 10%',
  fees_charged: 'Fees',
  extras: 'Extras',
  referrer_payout: 'Referrer payout',
  referrer_share_bps: 'Referrer share %',
};

function missingRequired(
  family: ProfitFamily,
  drivers: ProfitDriverInput,
  opts: ProfitComputeOptions,
): { key: ProfitDriverKey | 'gds_commissionable' | 'pnr_created_by' | 'sruly_voucher_used'; label: string } | null {
  if (n(drivers.sale) == null) return { key: 'sale', label: DRIVER_LABELS.sale };

  if (family === 'cash_gds') {
    if (n(drivers.ticket_cost) == null)
      return { key: 'ticket_cost', label: DRIVER_LABELS.ticket_cost };
    const ans = opts.gds_commissionable;
    if (ans !== 'Yes' && ans !== 'No') {
      return {
        key: 'gds_commissionable',
        label: 'Fare commissionable (Yes / No)',
      };
    }
    if (ans === 'Yes') {
      if (n(drivers.gross_commission) == null && n(drivers.airline_gds_commission) == null) {
        return { key: 'gross_commission', label: 'Gross commission to split' };
      }
      if (
        opts.pnr_created_by !== 'sruly' &&
        opts.pnr_created_by !== 'us' &&
        n(drivers.our_commission_share_bps) == null
      ) {
        return {
          key: 'pnr_created_by',
          label: 'Who created the PNR (or our share %)',
        };
      }
    } else if (ans === 'No') {
      // Shmuel #1 — voucher used must be answered (Yes → +$30, No → no fee).
      if (opts.sruly_voucher_used == null) {
        return { key: 'sruly_voucher_used', label: 'Voucher used? (Yes / No)' };
      }
    }
    return null;
  }

  if (family === 'capital_one') {
    if (n(drivers.cap1_cost) == null) return { key: 'cap1_cost', label: DRIVER_LABELS.cap1_cost };
    // Face credit required (enter 0 when none). Card rewards optional (rule #6).
    if (n(drivers.cap1_face_credit) == null) {
      return { key: 'cap1_face_credit', label: DRIVER_LABELS.cap1_face_credit };
    }
    return null;
  }

  if (family === 'amex_travel') {
    if (n(drivers.amex_cost) == null) return { key: 'amex_cost', label: DRIVER_LABELS.amex_cost };
    return null;
  }

  if (family === 'points_award') {
    if (n(drivers.taxes_cash) == null)
      return { key: 'taxes_cash', label: DRIVER_LABELS.taxes_cash };
    const total = n(drivers.points_cost_total);
    const pts = n(drivers.points_used);
    const cpp = n(drivers.cost_per_point_cents);
    if (total == null && (pts == null || cpp == null)) {
      return {
        key: 'points_used',
        label: 'Points used and cost per point (or total points cost)',
      };
    }
    return null;
  }

  if (family === 'outside_seller') {
    if (n(drivers.seller_paid) == null)
      return { key: 'seller_paid', label: DRIVER_LABELS.seller_paid };
    return null;
  }

  if (family === 'hotel_commission') {
    if (n(drivers.hotel_cost) == null)
      return { key: 'hotel_cost', label: DRIVER_LABELS.hotel_cost };
    if (
      n(drivers.hotel_commission_amount) == null &&
      n(drivers.gross_commission) == null &&
      n(drivers.hotel_commission_percent) == null
    ) {
      return {
        key: 'hotel_commission_amount',
        label: 'Expected commission (our 90% share or gross)',
      };
    }
    return null;
  }

  if (family === 'fhr') {
    if (n(drivers.ticket_cost) == null)
      return { key: 'ticket_cost', label: 'Credit cost to us' };
    return null;
  }

  if (family === 'voucher') {
    if (n(drivers.voucher_cost) == null)
      return { key: 'voucher_cost', label: DRIVER_LABELS.voucher_cost };
    return null;
  }

  if (n(drivers.ticket_cost) == null)
    return { key: 'ticket_cost', label: DRIVER_LABELS.ticket_cost };
  return null;
}

/** Draft profit for New booking footer / Expand strip. */
export function computeDraftProfit(input: {
  howBooked?: HowBookedPreset | '' | null;
  methodName?: string | null;
  drivers: ProfitDriverInput;
  gds_commissionable?: GdsCommissionableAnswer | '' | null;
  pnr_created_by?: PnrCreatedBy | '' | null;
  sruly_voucher_used?: boolean | null;
  referrer_enabled?: boolean | null;
}): DraftProfitResult {
  const opts: ProfitComputeOptions = {
    gds_commissionable: input.gds_commissionable,
    pnr_created_by: input.pnr_created_by,
    sruly_voucher_used: input.sruly_voucher_used,
    referrer_enabled: input.referrer_enabled,
  };
  const family = resolveProfitFamily(input);
  if (!family) {
    return {
      family: 'other',
      rule_label: 'How booked not set',
      formula_unconfirmed: false,
      status: 'incomplete',
      profit_cents: null,
      incomplete_label: INCOMPLETE_LABEL,
      missing_hint: 'Choose Booked through / How booked first.',
      breakdown: [],
    };
  }
  const rule = PROFIT_RULES[family];
  const missing = missingRequired(family, input.drivers, opts);
  if (missing) {
    const preview = buildIncompleteBreakdown(family, input.drivers, opts);
    return {
      family,
      rule_label: rule.label,
      formula_unconfirmed: false,
      status: 'incomplete',
      profit_cents: null,
      incomplete_label: INCOMPLETE_LABEL,
      missing_hint: `Add the ${missing.label.toLowerCase()} to see the profit.`,
      breakdown: preview,
    };
  }
  const { profit_cents, breakdown } = rule.compute(input.drivers, opts);
  return {
    family,
    rule_label: rule.label,
    formula_unconfirmed: false,
    status: 'ok',
    profit_cents,
    incomplete_label: INCOMPLETE_LABEL,
    missing_hint: '',
    breakdown,
  };
}

function buildIncompleteBreakdown(
  family: ProfitFamily,
  drivers: ProfitDriverInput,
  opts: ProfitComputeOptions,
): ProfitBreakdownLine[] {
  const sale = n(drivers.sale);
  const lines: ProfitBreakdownLine[] = [line('sale', 'Sale to customer', sale)];
  if (family === 'cash_gds') {
    const cost = n(drivers.ticket_cost);
    lines.push(line('cost', 'Ticket cost', cost == null ? null : -cost));
    if (opts.gds_commissionable === 'Yes') {
      lines.push(
        line(
          'our_commission',
          'Our commission share',
          n(drivers.gross_commission) != null && n(drivers.our_commission_share_bps) != null
            ? Math.round(
                (n(drivers.gross_commission)! * n(drivers.our_commission_share_bps)!) / 10000,
              )
            : null,
        ),
      );
    } else if (opts.gds_commissionable === 'No') {
      lines.push(line('pnr_fee', 'Sruly PNR fee', -SRULY_PNR_FEE_CENTS, '$50 per PNR'));
      if (opts.sruly_voucher_used) {
        lines.push(
          line('voucher_fee', 'Sruly voucher fee', -SRULY_VOUCHER_EXTRA_FEE_CENTS, '$30'),
        );
      } else if (opts.sruly_voucher_used == null) {
        lines.push(line('voucher_fee', 'Sruly voucher fee', null, 'voucher used?'));
      }
    }
  } else if (family === 'capital_one') {
    const cost = n(drivers.cap1_cost);
    lines.push(line('cost', 'Cost on Capital One', cost == null ? null : -cost));
    lines.push(line('face', 'Capital One credit (face)', n(drivers.cap1_face_credit)));
    if (n(drivers.voucher_cost_on_cap1) != null) {
      lines.push(line('voucher', 'Voucher cost to us', -n(drivers.voucher_cost_on_cap1)!));
    }
  } else if (family === 'hotel_commission') {
    const hotel = n(drivers.hotel_cost);
    lines.push(line('hotel', 'Hotel cost', hotel == null ? null : -hotel));
    lines.push(
      line(
        'commission',
        'Expected commission (our share)',
        n(drivers.hotel_commission_amount) ??
          (n(drivers.gross_commission) != null
            ? Math.round((n(drivers.gross_commission)! * HOTEL_SRULY_OUR_SHARE_BPS) / 10000)
            : null),
      ),
    );
  } else if (family === 'points_award') {
    const pts = n(drivers.points_cost_total);
    const taxes = n(drivers.taxes_cash);
    lines.push(line('points', 'Points used (cost to us)', pts == null ? null : -pts));
    lines.push(line('taxes', 'Taxes paid in cash', taxes == null ? null : -taxes));
  } else if (family === 'amex_travel') {
    const cost = n(drivers.amex_cost);
    lines.push(line('cost', 'Discounted cost we pay', cost == null ? null : -cost));
  } else {
    const raw = n(
      drivers.ticket_cost ??
        drivers.seller_paid ??
        drivers.voucher_cost ??
        drivers.hotel_cost,
    );
    lines.push(
      line(
        'cost',
        family === 'outside_seller'
          ? 'Amount paid to seller'
          : family === 'voucher'
            ? 'Voucher cost to us'
            : family === 'fhr'
              ? 'Credit cost to us'
              : 'Cost',
        raw == null ? null : -raw,
      ),
    );
  }
  return lines;
}

export type ProfitDriverField = {
  key: ProfitDriverKey;
  label: string;
  hint?: string;
  required?: boolean;
};

/** Driver fields to show for a family (PDF conditional boxes). */
export function profitDriverFieldsFor(
  family: ProfitFamily | null,
  opts?: ProfitComputeOptions,
): ProfitDriverField[] {
  if (!family) return [];
  const extrasField: ProfitDriverField = {
    key: 'extras',
    label: 'Extras $',
    hint: 'Extra fees / add-ons on this booking',
  };
  const marriottField: ProfitDriverField = {
    key: 'marriott_extra_10',
    label: 'Marriott extra 10% $',
    hint: 'Typed amount only — not auto-calculated',
  };
  const optionalRewards: ProfitDriverField = {
    key: 'credits_rewards_earned',
    label: 'Card rewards / points earned $',
    hint: 'Optional — never blocks Incomplete alone',
  };

  switch (family) {
    case 'cash_gds': {
      if (opts?.gds_commissionable === 'Yes') {
        return [
          {
            key: 'gross_commission',
            label: 'Gross commission $',
            required: true,
            hint: 'Split with Sruly',
          },
          {
            key: 'our_commission_share_bps',
            label: 'Our share %',
            required: true,
            hint: 'Default 50 (Sruly PNR) or 60 (we created) — editable',
          },
          extrasField,
          marriottField,
        ];
      }
      if (opts?.gds_commissionable === 'No') {
        return [extrasField, marriottField];
      }
      return [extrasField];
    }
    case 'capital_one':
      return [
        {
          key: 'cap1_face_credit',
          label: 'Capital One credit (face) $',
          required: true,
          hint: 'Face value — enter 0 if none',
        },
        {
          key: 'voucher_cost_on_cap1',
          label: 'Voucher cost to us $',
          hint: 'If voucher used — cost-to-us, not face',
        },
        optionalRewards,
        { key: 'price_match_credit', label: 'Price-match credit $', hint: 'Optional' },
        extrasField,
        marriottField,
      ];
    case 'amex_travel':
      return [optionalRewards, extrasField, marriottField];
    case 'points_award':
      return [
        { key: 'points_used', label: 'Points used', required: true },
        {
          key: 'cost_per_point_cents',
          label: 'Cost per point (¢)',
          hint: 'What they cost us',
          required: true,
        },
        { key: 'taxes_cash', label: 'Taxes paid in cash $', required: true },
        extrasField,
        marriottField,
      ];
    case 'outside_seller':
      return [extrasField, marriottField];
    case 'hotel_commission':
      return [
        {
          key: 'gross_commission',
          label: 'Gross commission $',
          hint: 'Our share = 90% (Sruly)',
        },
        {
          key: 'hotel_commission_amount',
          label: 'Our expected commission $',
          required: true,
          hint: '90% share — or enter gross above',
        },
        marriottField,
        extrasField,
      ];
    case 'fhr':
      return [extrasField, marriottField];
    case 'voucher':
      return [extrasField, marriottField];
    default:
      return [extrasField, marriottField];
  }
}

/** Default our-share % string for the editable field (50 or 60). */
export function defaultOurCommissionSharePercent(
  pnrCreatedBy: PnrCreatedBy | '' | null | undefined,
): string {
  const bps = defaultOurShareBps(pnrCreatedBy);
  return String(bps / 100);
}
