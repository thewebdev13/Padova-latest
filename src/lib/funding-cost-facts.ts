/**
 * Mock Costs card facts: Kind · Date bought · Seller · Program or account.
 * Blank stays Incomplete — never invent dates or names.
 */

export type FundingCostFactItem = {
  id: string;
  label: string;
  value: string;
  incomplete?: boolean;
};

function present(value: unknown): string {
  if (value == null) return '';
  return String(value).trim();
}

function dayIso(value: unknown): string {
  const raw = present(value);
  if (!raw) return '';
  const day = raw.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : '';
}

/**
 * Read-only mock facts for one funding cost line.
 * `formatDate` should match Plan one-date-style (`dateLabel`); blank day → Incomplete.
 */
export function fundingCostFactItems(input: {
  kind_label?: string | null;
  effective_on?: unknown;
  seller_name?: unknown;
  /** Program / account / batch name (asset or typed program). */
  program?: unknown;
  /** Padova stock use — Seller reads as My stock (not Incomplete). */
  inventory_use?: boolean | null;
  formatDate: (isoDay: string) => string;
}): FundingCostFactItem[] {
  const kind = present(input.kind_label) || 'Other';
  const day = dayIso(input.effective_on);
  const sellerRaw = present(input.seller_name);
  const seller =
    sellerRaw || (input.inventory_use ? 'My stock' : '');
  const program = present(input.program);

  return [
    {
      id: 'kind',
      label: 'Kind',
      value: kind,
    },
    {
      id: 'date_bought',
      label: 'Date bought',
      value: day ? input.formatDate(day) : 'Incomplete',
      incomplete: !day,
    },
    {
      id: 'seller',
      label: 'Seller',
      value: seller || 'Incomplete',
      incomplete: !seller,
    },
    {
      id: 'program',
      label: 'Program or account',
      value: program || 'Incomplete',
      incomplete: !program,
    },
  ];
}

/** Mock card title: Cost {n} · {kind}. */
export function fundingCostCardTitle(index: number, kindLabel: string): string {
  const n = Number.isFinite(index) && index >= 0 ? Math.trunc(index) + 1 : 1;
  const kind = present(kindLabel) || 'Other';
  return `Cost ${n} · ${kind}`;
}
