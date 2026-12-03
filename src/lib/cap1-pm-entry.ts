/**
 * Capital One / PM sheet facts on a live booking.
 * Evidence only — never invents a second sale, receipt, or Cap1 asset.
 * Same Cap1 trip ≠ second booking (Cap1 Reference is a confirmation, not a new booking).
 */

export type Cap1PmFormKey =
  | 'booking_source_confirmation'
  | 'pm_account_under'
  | 'pm_website'
  | 'pm_original_rate'
  | 'pm_new_rate'
  | 'pm_payed_cc'
  | 'pm_payed_tc'
  | 'pm_travel_credit'
  | 'pm_denied_rate'
  | 'pm_denied_amount'
  | 'pm_worked'
  | 'pm_notes'
  | 'pm_good_agent'
  | 'pm_agents_to_avoid'
  | 'pm_not_cap1';

/** Form key → sheet-evidence original_fields key. */
export const CAP1_PM_EVIDENCE_KEYS: Array<{
  form: Cap1PmFormKey;
  evidence: string;
  label: string;
  /** Money-ish evidence — CTA only, never auto-post. */
  moneyHint?: 'payed_cc' | 'payed_tc' | 'travel_credit';
  reviewOnly?: boolean;
}> = [
  {
    form: 'booking_source_confirmation',
    evidence: 'cap1_reference',
    label: 'Cap1 Reference',
    reviewOnly: true,
  },
  {
    form: 'pm_account_under',
    evidence: 'account_under',
    label: 'Account Under',
    reviewOnly: true,
  },
  { form: 'pm_website', evidence: 'website', label: 'Website', reviewOnly: true },
  {
    form: 'pm_original_rate',
    evidence: 'original_rate_text',
    label: 'Original Rate',
    reviewOnly: true,
  },
  { form: 'pm_new_rate', evidence: 'new_rate_text', label: 'New rate', reviewOnly: true },
  {
    form: 'pm_payed_cc',
    evidence: 'payed_cc_text',
    label: 'Payed CC',
    moneyHint: 'payed_cc',
  },
  {
    form: 'pm_payed_tc',
    evidence: 'payed_tc_text',
    label: 'Payed TC',
    moneyHint: 'payed_tc',
  },
  {
    form: 'pm_travel_credit',
    evidence: 'travel_credit_text',
    label: 'Travel Credit',
    moneyHint: 'travel_credit',
  },
  {
    form: 'pm_denied_rate',
    evidence: 'denied_rate_text',
    label: 'Denied Rate',
    reviewOnly: true,
  },
  {
    form: 'pm_denied_amount',
    evidence: 'denied_amount_text',
    label: 'Denied Amount',
    reviewOnly: true,
  },
  { form: 'pm_worked', evidence: 'worked', label: 'Worked', reviewOnly: true },
  { form: 'pm_notes', evidence: 'notes', label: 'NOTES', reviewOnly: true },
  {
    form: 'pm_good_agent',
    evidence: 'good_agent',
    label: 'Good Agent',
    reviewOnly: true,
  },
  {
    form: 'pm_agents_to_avoid',
    evidence: 'agents_to_avoid',
    label: 'Agents to avoid',
    reviewOnly: true,
  },
  {
    form: 'pm_not_cap1',
    evidence: 'not_cap1',
    label: 'Not Cap1',
    reviewOnly: true,
  },
];

function text(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'boolean') return value ? 'TRUE' : '';
  return String(value).trim();
}

/** Build original_fields-compatible evidence from Cap1 entry form values. */
export function buildCap1PmEvidenceFields(
  values: Record<string, unknown> | null | undefined,
): Record<string, string> {
  const out: Record<string, string> = {};
  if (!values) return out;
  for (const row of CAP1_PM_EVIDENCE_KEYS) {
    const raw = values[row.form];
    const v =
      row.form === 'pm_not_cap1'
        ? raw === true || raw === 'TRUE' || raw === 'true' || raw === '1'
          ? 'TRUE'
          : ''
        : text(raw);
    if (v) out[row.evidence] = v;
  }
  return out;
}

/** Seed form fields from stored details.pm_evidence / Cap1 confirmation. */
export function seedCap1PmFormFromDetails(
  details: Record<string, unknown> | null | undefined,
): Record<string, string | boolean> {
  const evidence = {
    ...((details?.pm_evidence as Record<string, unknown>) || {}),
  };
  const out: Record<string, string | boolean> = {};
  const cap1Ref =
    text(details?.booking_source_confirmation) ||
    text(Array.isArray(details?.booking_source_confirmation)
      ? (details?.booking_source_confirmation as unknown[])[0]
      : '') ||
    text(evidence.cap1_reference);
  if (cap1Ref) out.booking_source_confirmation = cap1Ref;
  for (const row of CAP1_PM_EVIDENCE_KEYS) {
    if (row.form === 'booking_source_confirmation') continue;
    const v = text(evidence[row.evidence]);
    if (!v) continue;
    if (row.form === 'pm_not_cap1') out.pm_not_cap1 = /^(true|yes|1)$/i.test(v);
    else out[row.form] = v;
  }
  return out;
}

export type LiveCap1EvidenceSource = {
  source_system: 'live-cap1-entry';
  tab: 'Capital One';
  row: null;
  original_fields: Record<string, string>;
  kind: 'cap1_pm_entry';
  /** Explicit: never a second booking / sale. */
  not_a_second_booking: true;
};

/** Synthetic historical_sources row for SheetEvidencePanel (payments stay 0 until staff posts). */
export function liveCap1EvidenceSource(
  values: Record<string, unknown> | null | undefined,
): LiveCap1EvidenceSource | null {
  const fields = buildCap1PmEvidenceFields(values);
  if (!Object.keys(fields).length) return null;
  return {
    source_system: 'live-cap1-entry',
    tab: 'Capital One',
    row: null,
    original_fields: fields,
    kind: 'cap1_pm_entry',
    not_a_second_booking: true,
  };
}

/**
 * Merge import historical_sources + live Cap1 PM / PRIMARY evidence for the panel.
 * Live Cap1 facts win on duplicate keys (same trip, staff-entered).
 * Paid Cash / TC voucher / online price from Simple are evidence only (never auto-post).
 */
export function bookingSheetEvidenceSources(booking: {
  itinerary?: {
    historical_sources?: Array<Record<string, unknown>> | null;
    details?: Record<string, unknown> | null;
    operational_entry?: Record<string, unknown> | null;
  } | null;
  travel?: { details?: Record<string, unknown> | null } | null;
} | null | undefined): Array<Record<string, unknown>> {
  const hist = Array.isArray(booking?.itinerary?.historical_sources)
    ? [...booking!.itinerary!.historical_sources!]
    : [];
  const details =
    (booking?.itinerary?.details as Record<string, unknown>) ||
    (booking?.travel?.details as Record<string, unknown>) ||
    {};
  const operational = (booking?.itinerary?.operational_entry as Record<string, unknown>) || {};
  const fromDetails = (details.pm_evidence as Record<string, string>) || {};
  const fromOps = (operational.pm_evidence as Record<string, string>) || {};
  const mergedFields: Record<string, string> = { ...fromOps, ...fromDetails };
  // Cap1 Reference often lives as booking_source_confirmation on details.
  const cap1 =
    text(details.booking_source_confirmation) ||
    (Array.isArray(details.booking_source_confirmation)
      ? text((details.booking_source_confirmation as unknown[])[0])
      : '') ||
    text(mergedFields.cap1_reference);
  if (cap1) mergedFields.cap1_reference = cap1;
  // PRIMARY Simple/Expand evidence (Prompts 4–5) — CTAs only until staff posts.
  const paidStatus = text(details.paid_text);
  if (paidStatus) mergedFields.paid_text = paidStatus;
  const paidCash = text(details.paid_cash_text);
  if (paidCash) mergedFields.paid_cash_text = paidCash;
  const tcVoucher = text(details.tc_voucher_paid_text);
  if (tcVoucher) mergedFields.tc_voucher_paid_text = tcVoucher;
  const online = text(details.online_price_text);
  if (online) mergedFields.online_price_text = online;
  if (!Object.keys(mergedFields).length) return hist;
  const hasCap1 =
    Boolean(cap1) ||
    Object.keys(fromOps).length > 0 ||
    Object.keys(fromDetails).length > 0;
  return [
    ...hist,
    {
      source_system: hasCap1 ? 'live-cap1-entry' : 'live-sheet-entry',
      tab: hasCap1 ? 'Capital One' : 'PRIMARY',
      row: null,
      original_fields: mergedFields,
      kind: hasCap1 ? 'cap1_pm_entry' : 'primary_sheet_entry',
      not_a_second_booking: true,
    },
  ];
}

/** Cap1 "Price given to client" = Sale on live create (authoritative). */
export function cap1PriceGivenAlignsWithSaleHint(): string {
  return 'Price given to client = Sale price $ above (authoritative). Never invent a second sale from PM.';
}
