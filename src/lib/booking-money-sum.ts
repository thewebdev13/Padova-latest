/**
 * Mock booking overview money strip: Sale · Paid · Cost · Profit · Balance.
 * Incomplete ≠ invent $0. ACL hides profit without permission.
 * Confirmed vs Expected profit detail stays off this first strip (Money Back / ACL).
 */

export type BookingMoneySumId = 'sale' | 'paid' | 'cost' | 'profit' | 'balance';

export type BookingMoneySumItem = {
  id: BookingMoneySumId;
  label: string;
  /** Integer cents when known; null = Incomplete / not shown. */
  cents: number | null;
  /** Display when cents is null (Incomplete) or permission hide. */
  display: string;
  tone: 'neutral' | 'ok' | 'warn' | 'loss';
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
  /** Confirmed / certain profit for the strip (single Profit cell). */
  profit_cents?: number | null;
  /** @deprecated Expected profit is not shown on the first money strip. */
  expected_profit_cents?: number | null;
  profit_incomplete?: boolean;
  /** Ignored on strip — always show plain "Incomplete" (no essay labels). */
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
  const profit = asCents(input.profit_cents);
  const profitIncomplete = Boolean(input.profit_incomplete) || profit == null;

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

  const profitItem: BookingMoneySumItem = {
    id: 'profit',
    label: 'Profit',
    cents: input.canProfit && !profitIncomplete ? profit : null,
    display: !input.canProfit ? '—' : profitIncomplete ? 'Incomplete' : '',
    tone:
      !input.canProfit || profitIncomplete || profit == null
        ? 'neutral'
        : profit < 0
          ? 'loss'
          : 'ok',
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

  return [saleItem, paidItem, costItem, profitItem, balanceItem].filter((i) => i.visible);
}
