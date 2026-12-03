/**
 * Sheet Paid / Payed / TC / denied evidence on a booking.
 * Display + CTA only — never invents a payment, credit asset, or second sale.
 */

export type SheetEvidenceKind =
  | 'paid'
  | 'paid_cash'
  | 'tc_voucher'
  | 'payed_cc'
  | 'payed_tc'
  | 'travel_credit'
  | 'denied'
  | 'not_cap1'
  | 'agent_note'
  | 'notes'
  | 'cap1_context'
  | 'other';

export type SheetEvidenceHint = {
  id: string;
  kind: SheetEvidenceKind;
  label: string;
  value: string;
  source: string;
  /** Suggest Money came in (customer receipt) — staff must confirm. */
  postReceiptCta: boolean;
  /** Suggest Credits & points / Cap1 review — never auto-acquire. */
  creditsCta: boolean;
  /** Review / notes only — not money. */
  reviewOnly: boolean;
};

const MONEY_FIELDS: Array<{
  key: RegExp;
  kind: SheetEvidenceKind;
  label: string;
  postReceiptCta: boolean;
  creditsCta: boolean;
}> = [
  { key: /^paid_text$|^paid$/, kind: 'paid', label: 'Paid (sheet)', postReceiptCta: true, creditsCta: false },
  {
    key: /^paid_cash/,
    kind: 'paid_cash',
    label: 'Paid Cash (sheet)',
    postReceiptCta: true,
    creditsCta: false,
  },
  {
    key: /^tc_voucher|^tc_text/,
    kind: 'tc_voucher',
    label: 'TC voucher paid (sheet)',
    postReceiptCta: false,
    creditsCta: true,
  },
  {
    key: /^payed_cc/,
    kind: 'payed_cc',
    label: 'Payed CC (PM)',
    postReceiptCta: true,
    creditsCta: false,
  },
  {
    key: /^payed_tc/,
    kind: 'payed_tc',
    label: 'Payed TC (PM)',
    postReceiptCta: false,
    creditsCta: true,
  },
  {
    key: /^travel_credit/,
    kind: 'travel_credit',
    label: 'Travel Credit (PM)',
    postReceiptCta: false,
    creditsCta: true,
  },
];

const REVIEW_FIELDS: Array<{ key: RegExp; kind: SheetEvidenceKind; label: string }> = [
  { key: /^denied_/, kind: 'denied', label: 'Denied (PM)' },
  { key: /^not_cap1/, kind: 'not_cap1', label: 'Not Cap1 (PM)' },
  { key: /^agents_to_avoid|^good_agent/, kind: 'agent_note', label: 'Agent note (PM)' },
  { key: /^notes$/, kind: 'notes', label: 'Notes (sheet)' },
  { key: /^cap1_reference$/, kind: 'cap1_context', label: 'Cap1 Reference' },
  { key: /^account_under$/, kind: 'cap1_context', label: 'Account Under' },
  { key: /^website$/, kind: 'cap1_context', label: 'Website (PM)' },
  { key: /^original_rate/, kind: 'cap1_context', label: 'Original Rate (PM)' },
  { key: /^new_rate/, kind: 'cap1_context', label: 'New rate (PM)' },
  { key: /^worked$/, kind: 'cap1_context', label: 'Worked (PM)' },
  // Online price = reference only (never sale / never receipt).
  { key: /^online_price/, kind: 'notes', label: 'Online price (reference)' },
];

function sourceLabel(source: Record<string, unknown>): string {
  const system = String(source.source_system || source.workbook_title || '').trim();
  const tab = String(source.tab || source.sheet || '').trim();
  const row = source.row != null ? `row ${source.row}` : '';
  return [system || 'Sheet', tab, row].filter(Boolean).join(' · ');
}

function fieldValue(raw: unknown): string {
  if (raw == null) return '';
  if (typeof raw === 'object') return JSON.stringify(raw);
  return String(raw).trim();
}

/** Collect actionable sheet evidence from booking itinerary.historical_sources. */
export function collectSheetEvidenceHints(
  sources: Array<Record<string, any>> | null | undefined,
): SheetEvidenceHint[] {
  const out: SheetEvidenceHint[] = [];
  const seen = new Set<string>();
  for (const [si, source] of (sources ?? []).entries()) {
    const fields = (source?.original_fields ?? {}) as Record<string, unknown>;
    const src = sourceLabel(source);
    for (const [name, raw] of Object.entries(fields)) {
      const value = fieldValue(raw);
      if (!value || value === 'null' || value === 'false' || value === '[]') continue;
      const key = name.toLowerCase();
      const money = MONEY_FIELDS.find((m) => m.key.test(key));
      if (money) {
        const id = `${money.kind}:${si}:${name}:${value}`;
        if (seen.has(id)) continue;
        seen.add(id);
        out.push({
          id,
          kind: money.kind,
          label: money.label,
          value,
          source: src,
          postReceiptCta: money.postReceiptCta,
          creditsCta: money.creditsCta,
          reviewOnly: false,
        });
        continue;
      }
      const review = REVIEW_FIELDS.find((r) => r.key.test(key));
      if (review) {
        const id = `${review.kind}:${si}:${name}:${value}`;
        if (seen.has(id)) continue;
        seen.add(id);
        out.push({
          id,
          kind: review.kind,
          label: review.label,
          value,
          source: src,
          postReceiptCta: false,
          creditsCta: false,
          reviewOnly: true,
        });
      }
    }
  }
  return out;
}

export function sheetEvidenceHasOpenMoney(hints: SheetEvidenceHint[]): boolean {
  return hints.some((h) => h.postReceiptCta || h.creditsCta);
}

export function sheetEvidenceHasReview(hints: SheetEvidenceHint[]): boolean {
  return hints.some((h) => h.reviewOnly);
}
