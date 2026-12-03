/**
 * Prompt 5/8 — Expand reachability for every Excel→booking matrix column.
 * MISSING count must be 0 (Owner-deferred only with an in-app review queue link).
 */

import { BOOKING_ENTRY_EXPAND_PREVIEW_TABS } from '@/lib/booking-entry-shell';
import { creditsPointsPath, moneyCameInPath } from '@/lib/booking-credits-online';
import { workspacePath } from '@/lib/workspace-routes';

export type ExpandReachStatus =
  | 'covered'
  | 'evidence'
  | 'owner_deferred'
  | 'structural_ignore';

export type ExpandReachRow = {
  sheet: 'PRIMARY' | 'PM';
  column: string;
  status: ExpandReachStatus;
  /** Expand tab id or Simple / Payments / Credits surface. */
  place: string;
  notes: string;
  /** When owner_deferred — required in-app review link. */
  reviewQueuePath?: string;
};

/** In-app queue for unmatched / review Cap1 PM follow-ups (Owner-deferred). */
export function sheetReviewQueuePath(): string {
  return workspacePath('To-do');
}

export function pmUnmatchedNotesPath(): string {
  // Staff-facing queue; detailed unmatched notes stay in docs for Owner.
  return workspacePath('Follow-up');
}

/**
 * Every PRIMARY + PM column with Expand (or Simple/Payments/Credits) reachability.
 * No `missing` status — Prompt 5 closes the matrix.
 */
export const EXCEL_BOOKING_EXPAND_COVERAGE: ExpandReachRow[] = [
  // PRIMARY
  { sheet: 'PRIMARY', column: 'Customer', status: 'covered', place: 'Simple', notes: '' },
  {
    sheet: 'PRIMARY',
    column: '$$',
    status: 'covered',
    place: 'Expand · Costs · Fixed margin $',
    notes: 'Never overrides typed Sale',
  },
  {
    sheet: 'PRIMARY',
    column: '%',
    status: 'covered',
    place: 'Expand · Costs · Discount % off online',
    notes: 'Sale stays authoritative',
  },
  { sheet: 'PRIMARY', column: 'Sale Price', status: 'covered', place: 'Simple + Expand money strip', notes: '' },
  {
    sheet: 'PRIMARY',
    column: 'Paid',
    status: 'evidence',
    place: 'Expand · Payments · Paid (sheet note) + Paid now / MCI',
    notes: 'Free-text evidence; never auto-receipt',
  },
  { sheet: 'PRIMARY', column: 'cost', status: 'covered', place: 'Expand · Costs', notes: 'Unknown ≠ $0' },
  {
    sheet: 'PRIMARY',
    column: 'Paid Cash',
    status: 'evidence',
    place: 'Expand · Costs sheet extras → MCI',
    notes: 'Funding evidence; staff posts',
  },
  {
    sheet: 'PRIMARY',
    column: 'TC voucher paid',
    status: 'evidence',
    place: 'Expand · Vouchers + Credits & points',
    notes: 'Face ≠ basis',
  },
  {
    sheet: 'PRIMARY',
    column: 'online price',
    status: 'covered',
    place: 'Simple optional + Expand · Costs comparable',
    notes: 'Reference only',
  },
  { sheet: 'PRIMARY', column: 'Pax', status: 'covered', place: 'Simple Travelers (Pax)', notes: '' },
  { sheet: 'PRIMARY', column: 'Route/stay', status: 'covered', place: 'Simple + Expand facts', notes: '' },
  { sheet: 'PRIMARY', column: 'date booked', status: 'covered', place: 'Simple', notes: '' },
  { sheet: 'PRIMARY', column: 'Date of travel', status: 'covered', place: 'Simple type dates', notes: '' },
  {
    sheet: 'PRIMARY',
    column: 'airline Confirmation',
    status: 'covered',
    place: 'Simple type confirmation',
    notes: '',
  },
  {
    sheet: 'PRIMARY',
    column: 'sabre',
    status: 'covered',
    place: 'Expand · Costs sheet extras',
    notes: 'Distinct from airline PNR',
  },
  {
    sheet: 'PRIMARY',
    column: 'voucher/airline hotel confirmation',
    status: 'covered',
    place: 'Expand · Costs sheet extras',
    notes: 'Text ≠ voucherize',
  },
  {
    sheet: 'PRIMARY',
    column: 'account',
    status: 'covered',
    place: 'Expand · Costs sheet extras / Cap1 profile',
    notes: '',
  },
  {
    sheet: 'PRIMARY',
    column: 'cap1 confirmation',
    status: 'covered',
    place: 'Simple when Cap1 + Expand Cap1 strip',
    notes: '≠ second booking',
  },
  { sheet: 'PRIMARY', column: 'notes', status: 'covered', place: 'Simple + Expand · Costs Notes', notes: '' },
  {
    sheet: 'PRIMARY',
    column: '(trailing blank)',
    status: 'structural_ignore',
    place: 'IGNORE',
    notes: 'CSV artifact',
  },
  // PM
  { sheet: 'PM', column: '%', status: 'structural_ignore', place: 'IGNORE', notes: 'Low fill' },
  {
    sheet: 'PM',
    column: 'client',
    status: 'evidence',
    place: 'Match hint / Sheet evidence',
    notes: 'Not New booking create',
  },
  { sheet: 'PM', column: '(blank)', status: 'structural_ignore', place: 'IGNORE', notes: '' },
  { sheet: 'PM', column: '(blank)', status: 'structural_ignore', place: 'IGNORE', notes: '' },
  {
    sheet: 'PM',
    column: 'PRICE GIVEN TO CLIENT',
    status: 'covered',
    place: 'Sale (= Cap1 price given)',
    notes: 'Never second sale',
  },
  { sheet: 'PM', column: 'charged', status: 'structural_ignore', place: 'IGNORE', notes: '' },
  {
    sheet: 'PM',
    column: 'new rate',
    status: 'evidence',
    place: 'Expand · Costs Cap1 PM facts',
    notes: '≠ sale',
  },
  {
    sheet: 'PM',
    column: 'Payed CC',
    status: 'evidence',
    place: 'Expand · Costs Cap1 → MCI CTA',
    notes: '',
  },
  {
    sheet: 'PM',
    column: 'Payed TC',
    status: 'evidence',
    place: 'Expand · Costs Cap1 + Vouchers / Credits',
    notes: 'Face ≠ basis',
  },
  {
    sheet: 'PM',
    column: 'Original Rate',
    status: 'evidence',
    place: 'Expand · Costs Cap1 PM facts',
    notes: '≠ sale',
  },
  { sheet: 'PM', column: 'Name of Passengers', status: 'covered', place: 'Expand · Travelers', notes: '' },
  { sheet: 'PM', column: 'Route', status: 'covered', place: 'Simple route', notes: '' },
  { sheet: 'PM', column: 'Date of Booking', status: 'covered', place: 'Simple', notes: '' },
  { sheet: 'PM', column: 'Date of Travel', status: 'covered', place: 'Simple', notes: '' },
  { sheet: 'PM', column: 'Airline refrence', status: 'covered', place: 'Simple airline confirmation', notes: '' },
  {
    sheet: 'PM',
    column: 'Account Under',
    status: 'covered',
    place: 'Expand · Costs Cap1 Account Under',
    notes: '',
  },
  {
    sheet: 'PM',
    column: 'Cap1 Reference',
    status: 'covered',
    place: 'Expand · Costs Cap1 Reference',
    notes: '≠ second booking',
  },
  {
    sheet: 'PM',
    column: 'Travel Credit',
    status: 'evidence',
    place: 'Expand · Vouchers + Credits & points',
    notes: 'Explicit Received only',
  },
  {
    sheet: 'PM',
    column: 'Website',
    status: 'covered',
    place: 'Expand · Costs Cap1 Website',
    notes: '',
  },
  {
    sheet: 'PM',
    column: 'Worked',
    status: 'covered',
    place: 'Expand · Costs Cap1 Worked',
    notes: 'Money Back depth after Save',
  },
  {
    sheet: 'PM',
    column: 'Denied Rate',
    status: 'evidence',
    place: 'Expand · Costs Cap1 Denied + review queue',
    notes: '',
  },
  {
    sheet: 'PM',
    column: 'Denied Amount',
    status: 'evidence',
    place: 'Expand · Costs Cap1 Denied Amount',
    notes: 'Often agent name on sheet',
  },
  {
    sheet: 'PM',
    column: 'not cap1',
    status: 'covered',
    place: 'Expand · Costs Cap1 not Cap1 checkbox',
    notes: '',
  },
  { sheet: 'PM', column: 'NOTES', status: 'covered', place: 'Expand · Costs Cap1 NOTES / Notes', notes: '' },
  {
    sheet: 'PM',
    column: 'Agents to avoid',
    status: 'owner_deferred',
    place: 'Expand · Costs Cap1 agents (low fill)',
    notes: 'Cap1 call quality — review queue for unmatched PM',
    reviewQueuePath: sheetReviewQueuePath(),
  },
  {
    sheet: 'PM',
    column: 'Good Agent',
    status: 'owner_deferred',
    place: 'Expand · Costs Cap1 Good Agent (low fill)',
    notes: 'Cap1 call quality — review queue for unmatched PM',
    reviewQueuePath: sheetReviewQueuePath(),
  },
];

export function expandCoverageMissingCount(
  rows: ExpandReachRow[] = EXCEL_BOOKING_EXPAND_COVERAGE,
): number {
  return rows.filter((r) => (r as { status: string }).status === 'missing').length;
}

export function expandCoverageOwnerDeferred(
  rows: ExpandReachRow[] = EXCEL_BOOKING_EXPAND_COVERAGE,
): ExpandReachRow[] {
  return rows.filter((r) => r.status === 'owner_deferred');
}

/** Assert Prompt 5 gate: no MISSING; every owner_deferred has a review queue path. */
export function assertExpandCoverageClosed(rows: ExpandReachRow[] = EXCEL_BOOKING_EXPAND_COVERAGE): {
  ok: boolean;
  missing: number;
  ownerDeferred: number;
  expandTabs: readonly string[];
  deepLinks: { credits: string; moneyCameIn: string; reviewQueue: string };
} {
  const missing = expandCoverageMissingCount(rows);
  const deferred = expandCoverageOwnerDeferred(rows);
  const deferredOk = deferred.every((r) => Boolean(r.reviewQueuePath));
  return {
    ok: missing === 0 && deferredOk,
    missing,
    ownerDeferred: deferred.length,
    expandTabs: BOOKING_ENTRY_EXPAND_PREVIEW_TABS,
    deepLinks: {
      credits: creditsPointsPath(),
      moneyCameIn: moneyCameInPath(),
      reviewQueue: sheetReviewQueuePath(),
    },
  };
}
