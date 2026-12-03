/**
 * Unresolved work queue — evidence-first register (no posting).
 * Sections count separately; overlaps are intentional; legacy review_cases stay quarantined.
 * Never invents receipts, costs, or “customer owes” totals. Blank stays Incomplete ≠ $0.
 */

import { paymentUnallocatedCents } from './expected-commissions';
import {
  supplierCostOrUnknown,
  UNLINKED_GAP_LABEL,
  unlinkedReceiptGapCents,
} from './sale-unlinked';
import { workspacePath, workspaceRecordUrl } from './workspace-routes';

/** Live actionable sections (shown in the default list). */
export const UNRESOLVED_DEFAULT_SECTIONS = [
  'no_sale',
  'no_obligation',
  'sale_unlinked',
  'unallocated_receipt',
  'open_tasks',
] as const;

/** Quarantine only — collapsed, never mixed into the default total. */
export const UNRESOLVED_QUARANTINE_SECTION = 'legacy_review' as const;

export const UNRESOLVED_SECTIONS = [
  ...UNRESOLVED_DEFAULT_SECTIONS,
  UNRESOLVED_QUARANTINE_SECTION,
] as const;

export type UnresolvedSectionId = (typeof UNRESOLVED_SECTIONS)[number];
export type UnresolvedDefaultSectionId = (typeof UNRESOLVED_DEFAULT_SECTIONS)[number];

export const UNRESOLVED_SECTION_LABELS: Record<UnresolvedSectionId, string> = {
  no_sale: 'No sale / charge posted',
  no_obligation: 'No supplier obligation posted',
  sale_unlinked: 'Sale without linked receipt',
  unallocated_receipt: 'Receipt not fully allocated',
  open_tasks: 'Open tasks',
  legacy_review: 'Legacy review cases',
};

/** Page banner — never a posting engine. */
export const UNRESOLVED_PAGE_COPY =
  'Source evidence · Needs review — confirm before posting. This list does not create money.';

export const UNRESOLVED_QUARANTINE_HINT =
  'old migration flags, not new questions';

export type UnresolvedRowTarget =
  | { kind: 'booking'; booking_id: string; tab?: 'payments' | 'costs' }
  | { kind: 'payment'; payment_id: string }
  | { kind: 'credits' }
  | { kind: 'refunds' }
  | { kind: 'todo' }
  | { kind: 'none' };

export type UnresolvedRow = {
  id: string;
  section: UnresolvedSectionId;
  title: string;
  detail?: string;
  booking_id?: string;
  payment_id?: string;
  task_id?: string;
  /** Known remainder only; null = Incomplete (never invent $0). */
  amount_cents?: number | null;
  /** Posted sale on a sale-without-receipt row. */
  posted_sale_cents?: number | null;
  /** Linked customer receipts on a sale-without-receipt row. */
  linked_receipt_cents?: number | null;
  /** Exact label for the arithmetic gap. Never a collectible balance. */
  difference_label?: string;
  customer_label?: string;
  booking_code?: string;
  /** Blank supplier cost stays null. */
  supplier_cost_cents?: number | null;
  target: UnresolvedRowTarget;
};

export type UnresolvedSection = {
  id: UnresolvedSectionId;
  label: string;
  count: number;
  rows: UnresolvedRow[];
  /** False for legacy quarantine — excluded from the default list. */
  inDefaultList: boolean;
  quarantined: boolean;
};

export type UnresolvedRegister = {
  sections: UnresolvedSection[];
  /** Per-section counts only — never one summed badge. */
  counts: Record<UnresolvedSectionId, number>;
};

function isCancelled(booking: { reservation_status?: string | null }): boolean {
  return String(booking.reservation_status || '') === 'Cancelled';
}

/** Live booking with no posted customer charge (Unknown ≠ $0). */
export function bookingHasNoSalePosted(booking: {
  reservation_status?: string | null;
  sale?: number | null;
  itinerary?: { sale_known?: boolean | null } | null;
}): boolean {
  if (isCancelled(booking)) return false;
  if (booking.itinerary?.sale_known === false) return true;
  if (booking.sale == null || !Number.isFinite(Number(booking.sale))) return true;
  return false;
}

/**
 * Live booking with no posted supplier obligation on the ledger.
 * Missing live cost ≠ proof the sheet lacks a cost — label as obligation gap only.
 */
export function bookingHasNoSupplierObligationPosted(booking: {
  reservation_status?: string | null;
  funding_cost?: number | null;
  supplier_cost_incomplete?: boolean | null;
  itinerary?: { cost_status?: string | null } | null;
}): boolean {
  if (isCancelled(booking)) return false;
  const costStatus = String(booking.itinerary?.cost_status || '').trim();
  if (costStatus === 'No supplier cost') return false;
  if (booking.supplier_cost_incomplete) return true;
  if (booking.funding_cost == null || !Number.isFinite(Number(booking.funding_cost))) return true;
  // Attention parity: zero funding with no explicit “No supplier cost” / still Pending.
  if (Number(booking.funding_cost) === 0 && (!costStatus || costStatus === 'Pending')) return true;
  return false;
}

/** Customer receipt with open remainder — held credit / allocate later, never “refund this”. */
export function paymentIsUnallocatedReceipt(payment: {
  direction?: string | null;
  current_amount?: unknown;
  allocated?: unknown;
  commission_allocated?: unknown;
}): boolean {
  if (String(payment.direction || '') !== 'customer') return false;
  const left = paymentUnallocatedCents({
    current_amount: payment.current_amount,
    allocated: payment.allocated,
    commission_allocated: payment.commission_allocated,
    direction: 'customer',
  });
  return left != null && left > 0;
}

export function unresolvedRowHref(row: Pick<UnresolvedRow, 'target'>): string | null {
  const t = row.target;
  if (t.kind === 'booking') return workspaceRecordUrl('booking', t.booking_id);
  if (t.kind === 'payment') return workspaceRecordUrl('payment', t.payment_id);
  if (t.kind === 'credits') return workspacePath('Credits & points');
  if (t.kind === 'refunds') return workspacePath('Refunds');
  if (t.kind === 'todo') return workspacePath('To-do');
  return null;
}

/**
 * There is no single “Unresolved” badge total.
 * Returns null always so UI/tests never treat a sum as the page number.
 * Quarantine is excluded from any default-list arithmetic callers might invent.
 */
export function unresolvedCombinedBadgeTotal(
  _register: UnresolvedRegister | null | undefined,
): null {
  return null;
}

/** Sum of default-section counts only (may double-count overlaps). For tests — not a UI badge. */
export function unresolvedDefaultSectionCountSum(register: UnresolvedRegister): number {
  let n = 0;
  for (const id of UNRESOLVED_DEFAULT_SECTIONS) n += register.counts[id] ?? 0;
  return n;
}

/** Quarantine count alone (legacy migration flags). */
export function unresolvedQuarantineCount(register: UnresolvedRegister): number {
  return register.counts.legacy_review ?? 0;
}

export function buildUnresolvedRegister(input: {
  bookings?: Array<{
    id?: string | null;
    code?: string | null;
    customer?: string | null;
    summary?: string | null;
    reservation_status?: string | null;
    sale?: number | null;
    /** Linked customer receipts. null = unknown, not zero. */
    paid?: number | null;
    funding_cost?: number | null;
    supplier_cost_incomplete?: boolean | null;
    itinerary?: {
      sale_known?: boolean | null;
      cost_status?: string | null;
    } | null;
  }>;
  payments?: Array<{
    id?: string | null;
    party?: string | null;
    party_id?: string | null;
    reference?: string | null;
    direction?: string | null;
    current_amount?: unknown;
    allocated?: unknown;
    commission_allocated?: unknown;
    paid_on?: string | null;
  }>;
  tasks?: Array<{
    id?: string | null;
    title?: string | null;
    status?: string | null;
    due_on?: string | null;
    record_type?: string | null;
    record_id?: string | null;
    notes?: string | null;
  }>;
  sourceReviews?: Array<{
    id?: string | null;
    category?: string | null;
    title?: string | null;
    status?: string | null;
    created_at?: string | null;
  }>;
  /** Authoritative open legacy count when sample rows are capped (e.g. LIMIT 100). */
  sourceReviewCount?: number | null;
}): UnresolvedRegister {
  const noSale: UnresolvedRow[] = [];
  const noObligation: UnresolvedRow[] = [];
  const saleUnlinked: UnresolvedRow[] = [];
  const unallocated: UnresolvedRow[] = [];
  const openTasks: UnresolvedRow[] = [];
  const legacy: UnresolvedRow[] = [];

  for (const b of input.bookings ?? []) {
    const id = String(b.id || '').trim();
    if (!id) continue;
    const code = String(b.code || '').trim() || 'Booking';
    const customer = String(b.customer || '').trim();
    const summary = String(b.summary || '').trim();
    const detail = [customer, summary].filter(Boolean).join(' · ') || undefined;

    if (bookingHasNoSalePosted(b)) {
      noSale.push({
        id: `no_sale:${id}`,
        section: 'no_sale',
        title: `${code} · No sale / charge posted`,
        detail: detail || 'Customer sale remains Incomplete — confirm before posting.',
        booking_id: id,
        amount_cents: null,
        target: { kind: 'booking', booking_id: id, tab: 'payments' },
      });
    }

    if (bookingHasNoSupplierObligationPosted(b)) {
      noObligation.push({
        id: `no_obligation:${id}`,
        section: 'no_obligation',
        title: `${code} · No supplier obligation posted`,
        detail:
          detail ||
          'Live ledger has no posted seller obligation — sheet cost may still exist. Confirm before posting.',
        booking_id: id,
        amount_cents: null,
        supplier_cost_cents: supplierCostOrUnknown(b.funding_cost),
        target: { kind: 'booking', booking_id: id, tab: 'payments' },
      });
    }

    const gap = unlinkedReceiptGapCents(b);
    const posted = b.sale == null ? null : Math.trunc(Number(b.sale));
    const linked = b.paid == null ? null : Math.trunc(Number(b.paid));
    if (gap != null && posted != null && linked != null) {
      saleUnlinked.push({
        id: `sale_unlinked:${id}`,
        section: 'sale_unlinked',
        title: `${customer || 'Customer'} · ${code}`,
        detail: UNLINKED_GAP_LABEL,
        customer_label: customer || 'Customer',
        booking_code: code,
        booking_id: id,
        amount_cents: gap,
        posted_sale_cents: posted,
        linked_receipt_cents: linked,
        difference_label: UNLINKED_GAP_LABEL,
        supplier_cost_cents: supplierCostOrUnknown(b.funding_cost),
        target: { kind: 'booking', booking_id: id, tab: 'payments' },
      });
    }
  }

  saleUnlinked.sort(
    (a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id),
  );

  for (const p of input.payments ?? []) {
    const id = String(p.id || '').trim();
    if (!id || !paymentIsUnallocatedReceipt(p)) continue;
    const left = paymentUnallocatedCents({
      current_amount: p.current_amount,
      allocated: p.allocated,
      commission_allocated: p.commission_allocated,
      direction: 'customer',
    });
    const party = String(p.party || '').trim() || 'Customer';
    const reference = String(p.reference || '').trim() || 'No reference';
    unallocated.push({
      id: `unallocated:${id}`,
      section: 'unallocated_receipt',
      title: `${party} · Receipt not fully allocated`,
      detail: `${reference} · Remainder left — allocate when ready (not automatic refund).`,
      payment_id: id,
      amount_cents: left,
      target: { kind: 'payment', payment_id: id },
    });
  }

  for (const t of input.tasks ?? []) {
    const id = String(t.id || '').trim();
    if (!id || String(t.status || '') !== 'Open') continue;
    const recordType = String(t.record_type || '').trim();
    const recordId = String(t.record_id || '').trim();
    let target: UnresolvedRowTarget = { kind: 'todo' };
    let booking_id: string | undefined;
    if (recordType === 'booking' && recordId) {
      target = { kind: 'booking', booking_id: recordId, tab: 'payments' };
      booking_id = recordId;
    } else if (recordType === 'payment' && recordId) {
      target = { kind: 'payment', payment_id: recordId };
    } else if (recordType === 'refund' && recordId) {
      target = { kind: 'refunds' };
    } else if (recordType === 'asset' && recordId) {
      target = { kind: 'credits' };
    }
    openTasks.push({
      id: `task:${id}`,
      section: 'open_tasks',
      title: String(t.title || '').trim() || 'Open task',
      detail: t.due_on ? `Due ${String(t.due_on).slice(0, 10)}` : undefined,
      task_id: id,
      booking_id,
      target,
    });
  }

  for (const r of input.sourceReviews ?? []) {
    const id = String(r.id || '').trim();
    if (!id) continue;
    if (String(r.status || '').toLowerCase() === 'resolved') continue;
    const category = String(r.category || '').trim();
    legacy.push({
      id: `legacy:${id}`,
      section: 'legacy_review',
      title: String(r.title || '').trim() || 'Legacy review case',
      detail: category
        ? `${category} · ${UNRESOLVED_QUARANTINE_HINT}`
        : UNRESOLVED_QUARANTINE_HINT,
      target: { kind: 'none' },
    });
  }

  const legacyCount =
    input.sourceReviewCount != null && Number.isFinite(Number(input.sourceReviewCount))
      ? Math.max(Math.trunc(Number(input.sourceReviewCount)), legacy.length)
      : legacy.length;

  const sections: UnresolvedSection[] = [
    {
      id: 'no_sale',
      label: UNRESOLVED_SECTION_LABELS.no_sale,
      count: noSale.length,
      rows: noSale,
      inDefaultList: true,
      quarantined: false,
    },
    {
      id: 'no_obligation',
      label: UNRESOLVED_SECTION_LABELS.no_obligation,
      count: noObligation.length,
      rows: noObligation,
      inDefaultList: true,
      quarantined: false,
    },
    {
      id: 'sale_unlinked',
      label: UNRESOLVED_SECTION_LABELS.sale_unlinked,
      count: saleUnlinked.length,
      rows: saleUnlinked,
      inDefaultList: true,
      quarantined: false,
    },
    {
      id: 'unallocated_receipt',
      label: UNRESOLVED_SECTION_LABELS.unallocated_receipt,
      count: unallocated.length,
      rows: unallocated,
      inDefaultList: true,
      quarantined: false,
    },
    {
      id: 'open_tasks',
      label: UNRESOLVED_SECTION_LABELS.open_tasks,
      count: openTasks.length,
      rows: openTasks,
      inDefaultList: true,
      quarantined: false,
    },
    {
      id: 'legacy_review',
      label: UNRESOLVED_SECTION_LABELS.legacy_review,
      count: legacyCount,
      rows: legacy,
      inDefaultList: false,
      quarantined: true,
    },
  ];

  const counts = {
    no_sale: noSale.length,
    no_obligation: noObligation.length,
    sale_unlinked: saleUnlinked.length,
    unallocated_receipt: unallocated.length,
    open_tasks: openTasks.length,
    legacy_review: legacyCount,
  } satisfies Record<UnresolvedSectionId, number>;

  return { sections, counts };
}

/** Default-list rows only (excludes quarantine). */
export function unresolvedDefaultRows(register: UnresolvedRegister): UnresolvedRow[] {
  const out: UnresolvedRow[] = [];
  for (const section of register.sections) {
    if (!section.inDefaultList) continue;
    out.push(...section.rows);
  }
  return out;
}

export function unresolvedSectionById(
  register: UnresolvedRegister,
  id: UnresolvedSectionId | 'All',
): UnresolvedSection | null {
  if (id === 'All') return null;
  return register.sections.find((s) => s.id === id) ?? null;
}
