/**
 * PDF Feedback 1 #3 — each Enter / + Money came in is its own receipt line.
 * Draft boxes are the next payment only. They clear after a line is added.
 */
import { decimalUnits } from '@/lib/entry-options';

export type EntryPaymentLine = {
  id: string;
  amount_cents: number;
  method: string;
  reference: string;
  customer_card_fee_cents: number;
  padova_card_cost_cents: number;
  /** Saved receipt. Present only when this line was loaded from the ledger. */
  payment_id?: string;
  /** Ledger paid-on date (YYYY-MM-DD). Draft lines omit this and show as Today. */
  paid_on?: string;
};

function optionalFeeCents(text: string | undefined): number | null {
  const raw = String(text ?? '').trim();
  if (!raw) return 0;
  try {
    const cents = decimalUnits(raw);
    if (cents < 0) return null;
    return cents;
  } catch {
    return null;
  }
}

export function addEntryPaymentLine(
  lines: EntryPaymentLine[],
  draft: {
    id: string;
    amountText: string;
    method: string;
    reference?: string;
    customerCardFeeText?: string;
    padovaCardCostText?: string;
  },
): { ok: true; lines: EntryPaymentLine[] } | { ok: false; error: string } {
  const amountText = String(draft.amountText ?? '').trim();
  if (!amountText) {
    return { ok: false, error: 'Enter an amount before adding a payment.' };
  }
  let amount_cents: number;
  try {
    amount_cents = decimalUnits(amountText);
  } catch {
    return { ok: false, error: 'Use an amount with at most two decimals.' };
  }
  if (amount_cents <= 0) {
    return { ok: false, error: 'Enter an amount before adding a payment.' };
  }
  const method = String(draft.method || '').trim();
  if (!method) return { ok: false, error: 'Choose a payment method.' };
  const customer_card_fee_cents = optionalFeeCents(draft.customerCardFeeText);
  const padova_card_cost_cents = optionalFeeCents(draft.padovaCardCostText);
  if (customer_card_fee_cents == null || padova_card_cost_cents == null) {
    return { ok: false, error: 'Card fee amounts cannot be negative.' };
  }
  return {
    ok: true,
    lines: [
      ...lines,
      {
        id: draft.id,
        amount_cents,
        method,
        reference: String(draft.reference ?? '').trim(),
        customer_card_fee_cents,
        padova_card_cost_cents,
      },
    ],
  };
}

export function removeEntryPaymentLine(lines: EntryPaymentLine[], id: string): EntryPaymentLine[] {
  return lines.filter((line) => line.payment_id || line.id !== id);
}

export function entryPaymentLinesCents(
  lines: EntryPaymentLine[],
  opts?: { skipRecorded?: boolean },
): number {
  return lines.reduce((sum, line) => {
    if (opts?.skipRecorded && line.payment_id) return sum;
    return sum + (Number.isSafeInteger(line.amount_cents) ? line.amount_cents : 0);
  }, 0);
}
