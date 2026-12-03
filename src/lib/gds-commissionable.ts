/**
 * Cash / GDS via Sruly — commissionable yes/no.
 * Confirmed: SHMUEL-PROFIT-RULES.md
 * - Not commissionable → $50/PNR cost; +$30 if voucher used (rule #1).
 * - Commissionable → no $50; our share 50% (Sruly created PNR) / 60% (we created), editable (rule #2).
 * Never invent commission amounts.
 */

export const GDS_COMMISSIONABLE_OPTIONS = ['Yes', 'No', 'Unknown'] as const;
export type GdsCommissionable = (typeof GDS_COMMISSIONABLE_OPTIONS)[number];

export const GDS_COMMISSIONABLE_NOTES_SRULY =
  'Sruly GDS commissionable — our share 50% (Sruly PNR) / 60% (we created); editable';

/** @deprecated Use GDS_COMMISSIONABLE_NOTES_SRULY (Shmuel 50/60). Kept for older imports. */
export const GDS_COMMISSIONABLE_NOTES_50_50 = GDS_COMMISSIONABLE_NOTES_SRULY;

export function isGdsCommissionable(value: unknown): value is GdsCommissionable {
  return (GDS_COMMISSIONABLE_OPTIONS as readonly string[]).includes(String(value || ''));
}

export function notesIndicateSruly5050(notes: unknown): boolean {
  const s = String(notes ?? '');
  return /50\s*\/\s*50|50\s*%\s*\/\s*50|~50\/50|gds commissionable|60\s*%|sruly.*share/i.test(
    s,
  );
}

/**
 * Expected amount is Padova net under an even split → gross = 2×net, retained = net.
 * Only when exact; never invent. Prefer explicit % from PNR creator when known.
 */
export function grossRetainedFromNet5050(netCents: number): {
  gross: number;
  retained: number;
} | null {
  if (!Number.isInteger(netCents) || netCents <= 0) return null;
  const gross = netCents * 2;
  const retained = netCents;
  return { gross, retained };
}

/** Seed Money Back expected commission from GDS commissionable answer. */
export function gdsCommissionExpectedSeed(
  answer: GdsCommissionable | '' | null | undefined,
): { expected: 'Yes' | 'No' | 'Unknown'; notes?: string } | undefined {
  if (answer === 'Yes')
    return { expected: 'Yes', notes: GDS_COMMISSIONABLE_NOTES_SRULY };
  if (answer === 'No') return { expected: 'No' };
  if (answer === 'Unknown') return { expected: 'Unknown' };
  return undefined;
}

export function gdsCommissionableHint(
  answer: GdsCommissionable | '' | null | undefined,
): string {
  switch (answer) {
    case 'Yes':
      return 'Commissionable: no $50 PNR fee. Our share 50% if Sruly created the PNR, 60% if we did — editable. Enter gross commission. Amount stays Unknown until Confirm — never invent.';
    case 'No':
      return 'Not commissionable: $50 per PNR is a cost. If a voucher is used, +$30. No commission expected.';
    case 'Unknown':
      return 'Commissionable unknown — stays Unknown, not $0. Confirm later.';
    default:
      return 'Is the fare commissionable? Yes → 50%/60% share (editable). No → $50/PNR (+$30 if voucher).';
  }
}
