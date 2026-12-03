/**
 * Plan QA #8 — most Needs attention rows on synthetic/practice ledgers are soft
 * incomplete fields, not money work. Default surfaces to money-critical kinds;
 * soft ops stay under All (never invent amounts).
 */

export type AttentionScope = 'money' | 'all';

/** Kinds that affect cash, AR/AP, Money Back, refunds, or incomplete sale/cost. */
export const ATTENTION_MONEY_KINDS = new Set<string>([
  'Customer balance',
  'Supplier balance',
  'Supplier allocation',
  'Incomplete booking',
  'Missing sale price',
  'Commission',
  'Commission details',
  'Refund',
  'Credit request',
  'Asset acquisition',
  'Payment allocation',
  'Rewards deficit',
]);

export function attentionIsMoneyCritical(kind: string | null | undefined): boolean {
  return ATTENTION_MONEY_KINDS.has(String(kind || '').trim());
}

export function filterAttentionByScope<T extends { kind?: string | null }>(
  rows: T[],
  scope: AttentionScope,
): T[] {
  if (scope === 'all') return rows;
  return rows.filter((row) => attentionIsMoneyCritical(row.kind));
}

export function attentionMoneyCount(
  rows: Array<{ kind?: string | null }> | null | undefined,
): number {
  if (!rows?.length) return 0;
  return rows.filter((row) => attentionIsMoneyCritical(row.kind)).length;
}
