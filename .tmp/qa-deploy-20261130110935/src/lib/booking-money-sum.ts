/**
 * Mock booking overview money strip: Sale · Paid · Cost · Confirmed · Expected · Balance.
 * Plan: two profit numbers — Incomplete ≠ invent $0. ACL hides profit without permission.
 */

export type BookingMoneySumId =
  | 'sale'
  | 'paid'
  | 'cost'
  | 'profit_confirmed'
  | 'profit_expected'
  | 'balance';

export type BookingMoneySumItem = {
  id: BookingMoneySumId;
  label: string;
  /** Integer cents when known; null = Incomplete / not shown. */
  cents: number | null;
  /** Display when cents is null (Incomplete reason) or permission hide. */
  display: string;
  tone: 'neutral' | 'ok' | 'warn';
  visible: boolean;
};

function asCents(v: unknown): number | null {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : null;
}

export function bookingMoneySumItems(input: {
  sale?: number | null;
  paid?: number | null;
  funding_cost?: number | null;
  customer_balance?: number | null;
  sale_known?: boolean | null;
  cost_incomplete?: boolean;
  /** Confirmed profit (certain money/credits). */
  profit_cents?: number | null;
  /** Expected profit (adds commissions not yet confirmed). */
  expected_profit_cents?: number | null;
  profit_incomplete?: boolean;
  profit_incomplete_label?: string | null;
  canSale: boolean;
  canCosts: boolean;
  canProfit: boolean;
}): BookingMoneySumItem[] {
  const saleKnown = input.sale_known !== false;
  const sale = asCents(input.sale);
  const paid = asCents(input.paid);
  const cost = asCents(input.funding_cost);
  const balance = asCents(input.customer_balance);
  const confirmed = asCents(input.profit_cents);
  const expected = asCents(input.expected_profit_cents);
  const incompleteProfit = input.profit_incomplete
    ? String(input.profit_incomplete_label || 'Incomplete').trim() || 'Incomplete'
    : null;

  const saleItem: BookingMoneySumItem = {
    id: 'sale',
    label: 'Sale',
    cents: input.canSale && saleKnown ? sale : null,
    display: !input.canSale
      ? '—'
      : !saleKnown || sale == null
        ? 'Incomplete'
        : '',
    tone: 'neutral',
    visible: input.canSale,
  };

  const paidItem: BookingMoneySumItem = {
    id: 'paid',
    label: 'Paid',
    cents: input.canSale ? paid : null,
    display: !input.canSale ? '—' : paid == null ? 'Incomplete' : '',
    tone: 'neutral',
    visible: input.canSale,
  };

  const costItem: BookingMoneySumItem = {
    id: 'cost',
    label: 'Cost',
    cents: input.canCosts && !input.cost_incomplete ? cost : null,
    display: !input.canCosts
      ? '—'
      : input.cost_incomplete || cost == null
        ? 'Incomplete'
        : '',
    tone: 'neutral',
    visible: input.canCosts,
  };

  const confirmedIncomplete =
    incompleteProfit || confirmed == null
      ? incompleteProfit || 'Incomplete'
      : null;
  const expectedIncomplete =
    incompleteProfit || expected == null
      ? incompleteProfit || 'Incomplete'
      : null;

  const confirmedItem: BookingMoneySumItem = {
    id: 'profit_confirmed',
    label: 'Confirmed',
    cents: input.canProfit && !confirmedIncomplete ? confirmed : null,
    display: !input.canProfit ? '—' : confirmedIncomplete || 'Incomplete',
    tone:
      input.canProfit && !confirmedIncomplete && confirmed != null && confirmed >= 0
        ? 'ok'
        : 'neutral',
    visible: input.canProfit,
  };

  const expectedItem: BookingMoneySumItem = {
    id: 'profit_expected',
    label: 'Expected',
    cents: input.canProfit && !expectedIncomplete ? expected : null,
    display: !input.canProfit ? '—' : expectedIncomplete || 'Incomplete',
    tone:
      input.canProfit && !expectedIncomplete && expected != null && expected >= 0
        ? 'ok'
        : 'neutral',
    visible: input.canProfit,
  };

  let balanceTone: BookingMoneySumItem['tone'] = 'neutral';
  if (input.canSale && balance != null) {
    balanceTone = balance > 0 ? 'warn' : 'ok';
  }
  const balanceItem: BookingMoneySumItem = {
    id: 'balance',
    label: 'Balance',
    cents: input.canSale ? balance : null,
    display: !input.canSale
      ? '—'
      : balance == null
        ? 'Incomplete'
        : balance <= 0
          ? 'Paid'
          : '',
    tone: balanceTone,
    visible: input.canSale,
  };

  return [
    saleItem,
    paidItem,
    costItem,
    confirmedItem,
    expectedItem,
    balanceItem,
  ].filter((i) => i.visible);
}
