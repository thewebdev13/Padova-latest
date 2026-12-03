/**
 * Plan Phase 3 — cost-line settlement fields:
 * paid or unpaid, paid date, paid to.
 * Never invent $0: unknown cost / unknown settlement → Incomplete.
 */

export type FundingSettlementStatus = 'Paid' | 'Unpaid' | 'Incomplete';

export type FundingSettlement = {
  status: FundingSettlementStatus;
  /** ISO date (YYYY-MM-DD) when known. */
  paid_on: string | null;
  /** Party / payee label when known. */
  paid_to: string | null;
};

function asCents(v: unknown): number | null {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : null;
}

function asDay(v: unknown): string | null {
  if (v == null || v === '') return null;
  const s = String(v).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
}

/**
 * Derive Plan cost-line paid/unpaid from funding + obligation facts.
 * Inventory uses (Padova asset, no seller payable) count as Paid on the use date.
 */
export function fundingCostLineSettlement(input: {
  cost_cents?: unknown;
  reversed?: boolean | null;
  asset_id?: string | null;
  /** Explicit Padova inventory use (no supplier obligation). */
  inventory_use?: boolean | null;
  seller_name?: string | null;
  effective_on?: string | null;
  obligation_amount_cents?: unknown;
  obligation_remaining_cents?: unknown;
  /** Latest supplier payment date settling this obligation. */
  paid_on?: string | null;
}): FundingSettlement {
  const paid_to = String(input.seller_name || '').trim() || null;
  const effective = asDay(input.effective_on);
  const paidOn = asDay(input.paid_on);

  if (input.reversed) {
    return { status: 'Incomplete', paid_on: null, paid_to };
  }

  const cost = asCents(input.cost_cents);
  if (cost == null) {
    return { status: 'Incomplete', paid_on: null, paid_to };
  }

  if (input.inventory_use === true) {
    return { status: 'Paid', paid_on: effective, paid_to: paid_to || 'Inventory' };
  }

  const remaining = asCents(input.obligation_remaining_cents);
  const obligationAmount = asCents(input.obligation_amount_cents);

  if (remaining != null) {
    if (remaining <= 0) {
      return { status: 'Paid', paid_on: paidOn || effective, paid_to };
    }
    return { status: 'Unpaid', paid_on: null, paid_to };
  }

  if (obligationAmount != null) {
    // Obligation known but remaining unknown → Incomplete ≠ invent paid.
    return { status: 'Incomplete', paid_on: null, paid_to };
  }

  // No supplier obligation row.
  if (cost === 0) {
    return { status: 'Paid', paid_on: effective, paid_to };
  }

  if (input.asset_id && !paid_to) {
    // Padova stock use without a seller payable.
    return { status: 'Paid', paid_on: effective, paid_to: 'Inventory' };
  }

  if (paid_to) {
    return { status: 'Unpaid', paid_on: null, paid_to };
  }

  return { status: 'Incomplete', paid_on: null, paid_to: null };
}

export function fundingSettlementBadgeTone(
  status: FundingSettlementStatus,
): 'green' | 'amber' | 'gray' {
  if (status === 'Paid') return 'green';
  if (status === 'Unpaid') return 'amber';
  return 'gray';
}

/** One-line Plan label: Paid · 2026-11-26 · Acme Seller */
export function fundingSettlementSummary(s: FundingSettlement): string {
  const parts: string[] = [s.status];
  if (s.status === 'Paid' && s.paid_on) parts.push(s.paid_on);
  if (s.paid_to) parts.push(s.paid_to);
  return parts.join(' · ');
}

/**
 * Mock Costs “Paying the seller”: seed supplier `payment` when a seller is owed.
 * Never invents amount — only prefill when remaining cents are known and > 0.
 */
export function fundingSellerPayPaymentDefaults(input: {
  settlement: FundingSettlement;
  seller_id?: string | null;
  booking_id: string;
  obligation_remaining_cents?: unknown;
}): {
  direction: 'supplier';
  party_id: string;
  booking_id: string;
  amount?: string;
} | null {
  const sellerId = String(input.seller_id || '').trim();
  if (!sellerId) return null;
  if (input.settlement.status === 'Paid') return null;
  const remaining = asCents(input.obligation_remaining_cents);
  const defaults: {
    direction: 'supplier';
    party_id: string;
    booking_id: string;
    amount?: string;
  } = {
    direction: 'supplier',
    party_id: sellerId,
    booking_id: String(input.booking_id),
  };
  if (remaining != null && remaining > 0) {
    defaults.amount = (remaining / 100).toFixed(2);
  }
  return defaults;
}

/** Known unpaid remainder for display (null = Unknown ≠ invent $0). */
export function fundingSellerPayRemainingCents(
  obligation_remaining_cents?: unknown,
): number | null {
  const remaining = asCents(obligation_remaining_cents);
  if (remaining == null) return null;
  return remaining > 0 ? remaining : 0;
}

export type FundingSellerPayDetailItem = {
  id: string;
  label: string;
  value: string;
  incomplete?: boolean;
};

/**
 * Mock Paying the seller detail fields: Amount · Date paid · How · Reference.
 * Uses posted settlement evidence only — blank stays Incomplete (never invent).
 */
export function fundingSellerPayDetailItems(input: {
  settlement: FundingSettlement;
  /** Cents still owed when Unpaid (null = Unknown). */
  obligation_remaining_cents?: unknown;
  /** Cents already settled onto the obligation (null = Unknown). */
  paid_amount_cents?: unknown;
  paid_method?: unknown;
  paid_reference?: unknown;
  formatMoney: (cents: number) => string;
  formatDate: (isoDay: string) => string;
}): FundingSellerPayDetailItem[] {
  const status = input.settlement.status;
  const remaining = asCents(input.obligation_remaining_cents);
  const paidAmount = asCents(input.paid_amount_cents);
  const method = String(input.paid_method || '').trim();
  const reference = String(input.paid_reference || '').trim();
  const paidOn = input.settlement.paid_on;

  let amountValue: string;
  let amountIncomplete = false;
  if (status === 'Paid') {
    if (paidAmount != null && paidAmount > 0) amountValue = input.formatMoney(paidAmount);
    else if (paidAmount === 0) amountValue = input.formatMoney(0);
    else {
      amountValue = 'Incomplete';
      amountIncomplete = true;
    }
  } else if (status === 'Unpaid') {
    if (remaining != null) amountValue = input.formatMoney(remaining);
    else {
      amountValue = 'Incomplete';
      amountIncomplete = true;
    }
  } else {
    amountValue = 'Incomplete';
    amountIncomplete = true;
  }

  const dateValue =
    status === 'Paid'
      ? paidOn
        ? input.formatDate(paidOn)
        : 'Incomplete'
      : status === 'Unpaid'
        ? 'Not yet paid'
        : 'Incomplete';
  const dateIncomplete = status === 'Paid' ? !paidOn : status === 'Incomplete';

  const howValue =
    status === 'Paid'
      ? method || 'Incomplete'
      : status === 'Unpaid'
        ? '—'
        : 'Incomplete';
  const howIncomplete = status === 'Paid' ? !method : status === 'Incomplete';

  const refValue =
    status === 'Paid'
      ? reference || '—'
      : status === 'Unpaid'
        ? '—'
        : 'Incomplete';
  // Reference optional when Paid — blank is — not Incomplete.
  const refIncomplete = status === 'Incomplete';

  return [
    { id: 'amount', label: 'Amount', value: amountValue, incomplete: amountIncomplete },
    { id: 'date_paid', label: 'Date paid', value: dateValue, incomplete: dateIncomplete },
    { id: 'how', label: 'How', value: howValue, incomplete: howIncomplete },
    { id: 'reference', label: 'Reference', value: refValue, incomplete: refIncomplete },
  ];
}
