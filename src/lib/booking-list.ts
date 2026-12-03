/**
 * Plan v1 — Bookings home list “at a glance” fields.
 * Never invent how-booked or cost; blank stays blank / Incomplete ≠ $0.
 */

import {
  isActiveReservationStatus,
  isCompletedReservationStatus,
} from './booking-status';

/** Plan Bookings row columns (money columns gated by permissions in UI). */
export const PLAN_BOOKING_LIST_COLUMNS = [
  'Date booked',
  'Trip / booking',
  'Customer / traveler',
  'Travel date',
  'PNR',
  'How booked',
  'Status',
  'Price / balance',
  'Cost',
  'Confirmed / expected',
] as const;

/** Clickable mock Bookings home columns (money gated in UI). */
export const MOCK_BOOKING_HOME_COLUMNS = [
  'Customer',
  'Booking',
  'Sale',
  'Cost',
  'Paid',
  'Balance',
  'Status',
] as const;

/**
 * Mock primary list filters (rule 02): All · Owed to me · Seller unpaid · Needs review · Drafts.
 * Drafts = non-live intake/sheet drafts only (never mixed into All).
 * Needs dates stays available under More filters (Excel-exit), not the mock top row.
 */
export type BookingPrimaryFilter =
  | 'All'
  | 'Owed'
  | 'Needs dates'
  | 'Incomplete'
  | 'Seller unpaid'
  | 'Needs review'
  | 'Drafts';

export const BOOKING_PRIMARY_FILTERS: ReadonlyArray<BookingPrimaryFilter> = [
  'All',
  'Owed',
  'Seller unpaid',
  'Needs review',
  'Drafts',
];

/** Sheet / history draft tagged Missing dates (never invent a day). */
export function bookingDraftIsMissingDates(draft: {
  title?: string | null;
  kind?: string | null;
  history_tag?: string | null;
  itinerary?: { history_tag?: string | null; history_tags?: string[] | null } | null;
}): boolean {
  const title = String(draft.title || '');
  if (/^Missing dates\b/i.test(title)) return true;
  const tag = String(draft.history_tag || draft.itinerary?.history_tag || '');
  if (tag === 'Missing dates') return true;
  const tags = draft.itinerary?.history_tags;
  return Array.isArray(tags) && tags.includes('Missing dates');
}

/**
 * Integer cents when the draft actually has a sale.
 * Sheet rows store `sale_cents`. The booking form stores a dollar string in `sale`.
 * Explicit 0 stays 0. Blank stays null (Unknown ≠ $0).
 */
export function draftListSaleCents(source: {
  sale_cents?: unknown;
  sale?: unknown;
}): number | null {
  const fromSheet = integerCents(source.sale_cents);
  if (fromSheet != null) return fromSheet;
  return dollarOrIntegerCents(source.sale);
}

/** Sheet `cost` is integer cents (0 is explicit). A form dollar string is converted. Blank stays null. */
export function draftListCostCents(source: { cost?: unknown; funding_cost?: unknown }): number | null {
  const raw = source.cost !== undefined && source.cost !== null && source.cost !== ''
    ? source.cost
    : source.funding_cost;
  return dollarOrIntegerCents(raw);
}

/** Paid is unknown on a sheet draft unless a real amount was stored. Never invent $0. */
export function draftListPaidCents(source: { paid?: unknown; paid_now?: unknown }): number | null {
  const raw =
    source.paid !== undefined && source.paid !== null && source.paid !== ''
      ? source.paid
      : source.paid_now;
  return dollarOrIntegerCents(raw);
}

/** Status pill for the Drafts table. Missing dates wins over a generic Draft label. */
export function draftListStatusLabel(draft: {
  title?: string | null;
  kind?: string | null;
  history_tag?: string | null;
  itinerary?: { history_tag?: string | null; history_tags?: string[] | null } | null;
}): string {
  if (bookingDraftIsMissingDates(draft)) return 'Missing dates';
  const tag = String(draft.history_tag || draft.itinerary?.history_tag || '');
  if (tag === 'Needs Review' || /^Needs Review\b/i.test(String(draft.title || '')))
    return 'Needs review';
  if (draft.kind === 'voucher_sale') return 'Voucher';
  if (draft.kind === 'historical_booking') return 'Needs review';
  return 'Draft';
}

/** Email / WhatsApp only — a sheet draft has no intake channel and must not grow a chip. */
export function draftListSourceChip(source: string | null | undefined): string | null {
  const s = String(source || '').trim().toLowerCase();
  if (!s) return null;
  if (s.includes('email') || s.includes('gmail')) return 'Email';
  if (s.includes('whatsapp')) return 'WhatsApp';
  return null;
}

/** Booking cell: route/product when known. Do not repeat the Missing dates prefix as the title. */
export function draftListBookingSummary(draft: {
  title?: string | null;
  summary?: string | null;
  intake_product?: string | null;
  product?: string | null;
  intake_route?: string | null;
  route?: string | null;
  intake_pnr?: string | null;
  confirmations?: string | null;
}): { title: string; subline: string } {
  const product = String(draft.intake_product || draft.product || '').trim();
  const route = String(draft.intake_route || draft.route || '').trim();
  const pnr = String(draft.intake_pnr || draft.confirmations || '').trim();
  const summary = String(draft.summary || '').trim();
  const stripped = String(draft.title || '')
    .replace(/^(Missing dates|Needs Review)(\s·\s|\s+)?/i, '')
    .trim();
  const title =
    [product, route].filter(Boolean).join(' · ') ||
    summary ||
    (stripped && !/^blank customer\b/i.test(stripped) ? stripped : '') ||
    'Draft';
  const subline = [pnr && pnr !== title ? pnr : ''].filter(Boolean).join(' · ');
  return { title, subline };
}

function integerCents(value: unknown): number | null {
  if (value == null || value === '') return null;
  if (typeof value === 'string' && /[.]/.test(value)) return null;
  const n = typeof value === 'number' ? value : Number(String(value).replace(/[$,\s]/g, ''));
  if (!Number.isFinite(n)) return null;
  return Math.trunc(n);
}

/** Dollar string ("1,234.56") → cents. Integer (sheet/promote) stays cents. Blank → null. */
function dollarOrIntegerCents(value: unknown): number | null {
  if (value == null || value === '') return null;
  if (typeof value === 'string') {
    const cleaned = value.replace(/[$,\s]/g, '');
    if (!cleaned) return null;
    if (/[.]/.test(cleaned)) {
      const dollars = Number(cleaned);
      return Number.isFinite(dollars) ? Math.round(dollars * 100) : null;
    }
    return integerCents(cleaned);
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    if (!Number.isInteger(value)) return Math.round(value * 100);
    return Math.trunc(value);
  }
  return null;
}

/** Live booking tagged Missing dates from sheet import. */
export function bookingListIsMissingDates(booking: {
  itinerary?: { history_tags?: string[] | null; history_tag?: string | null } | null;
  travel_start?: string | null;
  booked_on?: string | null;
}): boolean {
  const tags = booking.itinerary?.history_tags;
  if (Array.isArray(tags) && tags.includes('Missing dates')) return true;
  if (String(booking.itinerary?.history_tag || '') === 'Missing dates') return true;
  return false;
}

export function bookingListMissingDatesCount(
  bookings: ReadonlyArray<Parameters<typeof bookingListIsMissingDates>[0]>,
  drafts?: ReadonlyArray<Parameters<typeof bookingDraftIsMissingDates>[0]>,
): number {
  let n = 0;
  for (const b of bookings) {
    if (bookingListIsMissingDates(b)) n += 1;
  }
  for (const d of drafts ?? []) {
    if (bookingDraftIsMissingDates(d)) n += 1;
  }
  return n;
}

/**
 * Plan Bookings list: PNR / confirmation visible at a glance.
 * Blank stays null (UI shows Unknown) — never invent a code from booking number.
 */
export function bookingListPnr(booking: {
  confirmations?: string | null;
}): string | null {
  const raw = booking.confirmations;
  if (raw == null) return null;
  const s = String(raw).trim();
  return s || null;
}

/**
 * Mock Booking cell subline: `PDV · through: c1 · c2` when known.
 * Never invent through or confirmations — blank parts stay omitted.
 */
export function bookingListBookingSubline(booking: {
  code?: string | null;
  confirmations?: string | null;
  itinerary?: { operational_entry?: { how_booked?: string | null } | null } | null;
  channel?: string | null;
}): string {
  const code = String(booking.code || '').trim();
  const through =
    bookingListHowBooked(booking) ||
    (String(booking.channel || '').trim() &&
    !/^unknown$/i.test(String(booking.channel || '').trim())
      ? String(booking.channel).trim()
      : null);
  const conf = bookingListPnr(booking);
  const mid =
    through && conf ? `${through}: ${conf}` : through || conf || null;
  return [code, mid].filter(Boolean).join(' · ') || '—';
}

export function bookingListHowBooked(booking: {
  itinerary?: { operational_entry?: { how_booked?: string | null } | null } | null;
}): string | null {
  const raw = booking.itinerary?.operational_entry?.how_booked;
  if (raw == null || String(raw).trim() === '') return null;
  return String(raw).trim();
}

/** Plan How booked filter label — blank stays Unknown (never invent a method). */
export function bookingListHowBookedFilterValue(booking: {
  itinerary?: { operational_entry?: { how_booked?: string | null } | null } | null;
}): string {
  return bookingListHowBooked(booking) || 'Unknown';
}

/** Distinct How booked values present on the list (Unknown last when present). */
export function bookingListHowBookedOptions(
  bookings: ReadonlyArray<{
    itinerary?: { operational_entry?: { how_booked?: string | null } | null } | null;
  }>,
): string[] {
  const seen = new Set<string>();
  let hasUnknown = false;
  for (const b of bookings) {
    const v = bookingListHowBooked(b);
    if (v) seen.add(v);
    else hasUnknown = true;
  }
  const known = [...seen].sort((a, b) => a.localeCompare(b));
  return hasUnknown ? [...known, 'Unknown'] : known;
}

export function bookingMatchesHowBookedFilter(
  booking: {
    itinerary?: { operational_entry?: { how_booked?: string | null } | null } | null;
  },
  filter: string,
): boolean {
  if (!filter || filter === 'All') return true;
  return bookingListHowBookedFilterValue(booking) === filter;
}

export function bookingListIsCancelled(booking: {
  reservation_status?: string | null;
}): boolean {
  return String(booking.reservation_status || '') === 'Cancelled';
}

/** Plan Held PNRs — count for Bookings home quick filter (Unknown status ≠ Held). */
export function bookingListHeldCount(
  bookings: ReadonlyArray<{ reservation_status?: string | null }>,
): number {
  let n = 0;
  for (const b of bookings) {
    if (String(b.reservation_status || '') === 'Held') n += 1;
  }
  return n;
}

/** Toggle Held filter: Held ↔ All (never invents other statuses). */
export function toggleBookingHeldFilter(current: string): string {
  return current === 'Held' ? 'All' : 'Held';
}

/** Plan cancelled rows — count for Bookings home quick filter. */
export function bookingListCancelledCount(
  bookings: ReadonlyArray<{ reservation_status?: string | null }>,
): number {
  let n = 0;
  for (const b of bookings) {
    if (bookingListIsCancelled(b)) n += 1;
  }
  return n;
}

/** Toggle Cancelled filter: Cancelled ↔ All (never invents other statuses). */
export function toggleBookingCancelledFilter(current: string): string {
  return current === 'Cancelled' ? 'All' : 'Cancelled';
}

/** Plan refund-pending bookings — count for Bookings home quick filter. */
export function bookingListRefundPendingCount(
  bookings: ReadonlyArray<{ reservation_status?: string | null }>,
): number {
  let n = 0;
  for (const b of bookings) {
    if (String(b.reservation_status || '') === 'Refund Pending') n += 1;
  }
  return n;
}

/** Toggle Refund Pending filter: Refund Pending ↔ All (never invents other statuses). */
export function toggleBookingRefundPendingFilter(current: string): string {
  return current === 'Refund Pending' ? 'All' : 'Refund Pending';
}

/**
 * Plan mock “Owed to me”: known positive customer_balance only.
 * Unknown / blank / ≤0 → not owed (never invent AR).
 * Cancelled skipped.
 */
export function bookingListIsOwed(booking: {
  customer_balance?: number | null;
  reservation_status?: string | null;
}): boolean {
  if (bookingListIsCancelled(booking)) return false;
  if (booking.customer_balance == null || !Number.isFinite(Number(booking.customer_balance)))
    return false;
  return Math.trunc(Number(booking.customer_balance)) > 0;
}

/** Count bookings with known positive customer balance for Bookings home. */
export function bookingListOwedCount(
  bookings: ReadonlyArray<{
    customer_balance?: number | null;
    reservation_status?: string | null;
  }>,
): number {
  let n = 0;
  for (const b of bookings) {
    if (bookingListIsOwed(b)) n += 1;
  }
  return n;
}

/**
 * Plan mock “Total owed to me”: sum of known positive customer balances.
 * Unknown AR on any open booking → incomplete note; never invent those as $0.
 */
export function bookingListOwedTotal(
  bookings: ReadonlyArray<{
    customer_balance?: number | null;
    reservation_status?: string | null;
  }>,
): { owed_cents: number; incomplete: boolean; count: number } {
  let owed = 0;
  let incomplete = false;
  let count = 0;
  for (const b of bookings) {
    if (bookingListIsCancelled(b)) continue;
    if (b.customer_balance == null || !Number.isFinite(Number(b.customer_balance))) {
      incomplete = true;
      continue;
    }
    const bal = Math.trunc(Number(b.customer_balance));
    if (bal > 0) {
      owed += bal;
      count += 1;
    }
  }
  return { owed_cents: owed, incomplete, count };
}

/** Compact Bookings toolbar label for total owed. */
export function bookingListOwedTotalLabel(
  total: { owed_cents: number; incomplete: boolean },
  formatMoney: (cents: number) => string,
): string {
  const base = formatMoney(total.owed_cents);
  return total.incomplete ? `${base} · Incomplete` : base;
}

/** Toggle Owed filter on/off (independent of reservation status chips). */
export function toggleBookingOwedFilter(current: boolean): boolean {
  return !current;
}

/**
 * Plan: sellers paid ASAP — known positive supplier_balance on a non-cancelled booking.
 * Unknown / blank / ≤0 → not unpaid (never invent).
 */
export function bookingListIsSellerUnpaid(booking: {
  supplier_balance?: number | null;
  reservation_status?: string | null;
}): boolean {
  if (bookingListIsCancelled(booking)) return false;
  if (booking.supplier_balance == null || !Number.isFinite(Number(booking.supplier_balance)))
    return false;
  return Math.trunc(Number(booking.supplier_balance)) > 0;
}

export function bookingListSellerUnpaidCount(
  bookings: ReadonlyArray<{
    supplier_balance?: number | null;
    reservation_status?: string | null;
  }>,
): number {
  let n = 0;
  for (const b of bookings) {
    if (bookingListIsSellerUnpaid(b)) n += 1;
  }
  return n;
}

/**
 * Mock “Needs review”: refund pending, missing sale, or incomplete cost — never invent.
 */
export function bookingListNeedsReview(booking: {
  reservation_status?: string | null;
  sale?: number | null;
  cost_incomplete?: boolean | null;
  funding_cost?: number | null;
}): boolean {
  if (String(booking.reservation_status || '') === 'Refund Pending') return true;
  if (booking.sale == null || !Number.isFinite(Number(booking.sale))) return true;
  if (booking.cost_incomplete) return true;
  return false;
}

export function bookingListNeedsReviewCount(
  bookings: ReadonlyArray<{
    reservation_status?: string | null;
    sale?: number | null;
    cost_incomplete?: boolean | null;
    funding_cost?: number | null;
  }>,
): number {
  let n = 0;
  for (const b of bookings) {
    if (bookingListNeedsReview(b)) n += 1;
  }
  return n;
}

/** Mock primary filter match; All → true. */
export function bookingMatchesPrimaryFilter(
  booking: {
    customer_balance?: number | null;
    supplier_balance?: number | null;
    reservation_status?: string | null;
    sale?: number | null;
    cost_incomplete?: boolean | null;
    funding_cost?: number | null;
    itinerary?: { history_tags?: string[] | null; history_tag?: string | null } | null;
    travel_start?: string | null;
    booked_on?: string | null;
  },
  filter: BookingPrimaryFilter | string | null | undefined,
): boolean {
  const f = String(filter || 'All').trim() || 'All';
  if (f === 'All') return true;
  // Drafts filter is non-live only — never mix draft rows into the live bookings table.
  if (f === 'Drafts') return false;
  if (f === 'Owed') return bookingListIsOwed(booking);
  if (f === 'Seller unpaid') return bookingListIsSellerUnpaid(booking);
  if (f === 'Needs dates') return bookingListIsMissingDates(booking);
  // Incomplete = money/review gaps (Unknown ≠ $0); alias for legacy Needs review.
  if (f === 'Incomplete' || f === 'Needs review') return bookingListNeedsReview(booking);
  return true;
}

/**
 * Follow-up chips for a row (mock). Highest priority first.
 * Never invents chips from blank facts.
 */
export function bookingListFollowUpChips(booking: {
  customer_balance?: number | null;
  supplier_balance?: number | null;
  reservation_status?: string | null;
  sale?: number | null;
  cost_incomplete?: boolean | null;
}): string[] {
  const chips: string[] = [];
  if (bookingListIsSellerUnpaid(booking)) chips.push('Seller unpaid');
  if (String(booking.reservation_status || '') === 'Refund Pending') chips.push('Refund pending');
  if (bookingListIsOwed(booking)) chips.push('Balance open');
  if (booking.sale == null || !Number.isFinite(Number(booking.sale))) chips.push('Needs price');
  else if (booking.cost_incomplete) chips.push('Needs review');
  return chips;
}

/** One follow-up pill. Drops a chip that repeats the reservation label. */
export function bookingListVisibleFollowUps(
  booking: Parameters<typeof bookingListFollowUpChips>[0],
  statusLabel: string,
): string[] {
  const status = statusLabel.trim().toLowerCase();
  const seen = new Set<string>();
  const out: string[] = [];
  for (const chip of bookingListFollowUpChips(booking)) {
    const key = chip.trim().toLowerCase();
    if (!key || key === status || seen.has(key)) continue;
    seen.add(key);
    out.push(chip);
  }
  return out;
}

/** One primary chip + remaining count for “+N more”. */
export function bookingListPrimaryFollowUp(booking: Parameters<typeof bookingListFollowUpChips>[0]): {
  primary: string | null;
  more: number;
} {
  const chips = bookingListFollowUpChips(booking);
  return { primary: chips[0] ?? null, more: Math.max(0, chips.length - 1) };
}

/** Soft list status tones — light Excel readability, never neon / dark. */
export type BookingListBadgeTone = 'green' | 'amber' | 'red' | 'gray' | 'rose' | '';

/** Active/Booked = calm green; Cancelled = soft rose; Held/Refund = amber. */
export function bookingListReservationBadgeTone(
  status: string | null | undefined,
): BookingListBadgeTone {
  const s = String(status || '').trim();
  if (!s) return 'gray';
  if (s === 'Cancelled') return 'rose';
  if (s === 'Refund Pending' || s === 'Held') return 'amber';
  if (isActiveReservationStatus(s) || isCompletedReservationStatus(s)) return 'green';
  return 'gray';
}

/**
 * Follow-up chips (Balance open, Seller unpaid, Needs…) — soft amber/rose, not loud red.
 * Balance open uses rose so it stays distinct from Incomplete amber.
 */
export function bookingListFollowUpBadgeTone(
  label: string | null | undefined,
): BookingListBadgeTone {
  const t = String(label || '').trim();
  if (!t) return 'gray';
  if (/^Balance open$/i.test(t)) return 'rose';
  return 'amber';
}

/** Plan Active (stored Booked) — count for Bookings home quick filter. */
export function bookingListActiveCount(
  bookings: ReadonlyArray<{ reservation_status?: string | null }>,
): number {
  let n = 0;
  for (const b of bookings) {
    if (isActiveReservationStatus(b.reservation_status)) n += 1;
  }
  return n;
}

/** Toggle Active filter using stored Booked status. */
export function toggleBookingActiveFilter(current: string): string {
  return current === 'Booked' ? 'All' : 'Booked';
}

/** Plan Completed (stored Traveled) — count for Bookings home quick filter. */
export function bookingListCompletedCount(
  bookings: ReadonlyArray<{ reservation_status?: string | null }>,
): number {
  let n = 0;
  for (const b of bookings) {
    if (isCompletedReservationStatus(b.reservation_status)) n += 1;
  }
  return n;
}

/** Toggle Completed filter using stored Traveled status. */
export function toggleBookingCompletedFilter(current: string): string {
  return current === 'Traveled' ? 'All' : 'Traveled';
}

/** YYYY-MM-DD booked_on for list subline — never invent today. */
export function bookingListBookedOn(booking: { booked_on?: string | null }): string | null {
  const raw = booking.booked_on;
  if (raw == null || raw === '') return null;
  const s = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  return null;
}

/** YYYY-MM-DD travel_start — blank stays null (never invent today). */
export function bookingListTravelStart(booking: {
  travel_start?: string | null;
}): string | null {
  const raw = booking.travel_start;
  if (raw == null || raw === '') return null;
  const s = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  return null;
}

/** Plan Bookings list sort: newest booked (default) or soonest travel. */
export type BookingListSort = 'booked_desc' | 'travel_asc';

export const BOOKING_LIST_SORT_OPTIONS: ReadonlyArray<{
  value: BookingListSort;
  label: string;
}> = [
  { value: 'booked_desc', label: 'Date booked (newest)' },
  { value: 'travel_asc', label: 'Travel date (soonest)' },
];

function compareBookedDesc(
  a: { booked_on?: string | null },
  b: { booked_on?: string | null },
): number {
  const ba = bookingListBookedOn(a);
  const bb = bookingListBookedOn(b);
  if (ba && bb) return bb.localeCompare(ba);
  if (ba && !bb) return -1;
  if (!ba && bb) return 1;
  return 0;
}

/** Sort Bookings list rows; blank travel/booked dates sort last ≠ invent. */
export function compareBookingsForList(
  a: { booked_on?: string | null; travel_start?: string | null },
  b: { booked_on?: string | null; travel_start?: string | null },
  sort: BookingListSort,
): number {
  if (sort === 'travel_asc') {
    const ta = bookingListTravelStart(a);
    const tb = bookingListTravelStart(b);
    if (ta && tb) {
      const byTravel = ta.localeCompare(tb);
      return byTravel || compareBookedDesc(a, b);
    }
    if (ta && !tb) return -1;
    if (!ta && tb) return 1;
    return compareBookedDesc(a, b);
  }
  return compareBookedDesc(a, b);
}

/** YYYY from booked_on — blank stays null (never invent this year). */
export function bookingListBookedYear(booking: {
  booked_on?: string | null;
}): string | null {
  const on = bookingListBookedOn(booking);
  return on ? on.slice(0, 4) : null;
}

/** Distinct booked years newest-first for the Bookings Year filter. */
export function bookingListYearOptions(
  bookings: ReadonlyArray<{ booked_on?: string | null }>,
): string[] {
  const years = new Set<string>();
  for (const b of bookings) {
    const y = bookingListBookedYear(b);
    if (y) years.add(y);
  }
  return [...years].sort((a, b) => b.localeCompare(a));
}

/**
 * Plan Bookings Year filter (date booked).
 * All → match; Unknown → blank booked_on only; YYYY → that year.
 * Never invents a year for blank booked_on.
 */
export function bookingMatchesYearFilter(
  booking: { booked_on?: string | null },
  year: string | null | undefined,
): boolean {
  const y = String(year || '').trim();
  if (!y || y === 'All') return true;
  const bookedYear = bookingListBookedYear(booking);
  if (y === 'Unknown') return bookedYear == null;
  return bookedYear === y;
}

/**
 * Plan: click a Bookings row to expand details (not navigate away).
 * Colspan = fixed Plan columns + optional money + trailing chevron.
 */
export function bookingListColumnCount(flags: {
  canSale?: boolean;
  canCosts?: boolean;
  canBookingProfit?: boolean;
}): number {
  // Date booked · Trip · Customer · Travel · PNR · How booked · Status · chevron
  let n = 8;
  if (flags.canSale) n += 1;
  if (flags.canCosts) n += 1;
  if (flags.canBookingProfit) n += 1;
  return n;
}

export function toggleExpandedBookingId(
  current: string | null | undefined,
  clickedId: string,
): string | null {
  const id = String(clickedId || '').trim();
  if (!id) return current ?? null;
  return current === id ? null : id;
}

/** One Plan expand-panel fact — blank stays Unknown / omitted ≠ invent. */
export type BookingListExpandFact = { label: string; value: string };

/**
 * Plan: click-to-expand shows glance facts without leaving the list.
 * Only includes values the caller already resolved (money gated by permissions).
 */
export function bookingListExpandFacts(input: {
  code?: string | null;
  howBooked?: string | null;
  pnr?: string | null;
  statusLabel?: string | null;
  customer?: string | null;
  travelers?: string | null;
  travelLabel?: string | null;
  bookedOnLabel?: string | null;
  priceLabel?: string | null;
  balanceLabel?: string | null;
  costLabel?: string | null;
}): BookingListExpandFact[] {
  const push = (out: BookingListExpandFact[], label: string, raw: string | null | undefined) => {
    const value = raw == null ? '' : String(raw).trim();
    if (!value) return;
    out.push({ label, value });
  };
  const facts: BookingListExpandFact[] = [];
  push(facts, 'Booking', input.code);
  push(facts, 'Customer', input.customer);
  push(facts, 'Travelers', input.travelers);
  push(facts, 'Travel', input.travelLabel);
  push(facts, 'Date booked', input.bookedOnLabel);
  push(facts, 'PNR', input.pnr ?? 'Unknown');
  push(facts, 'How booked', input.howBooked);
  push(facts, 'Status', input.statusLabel ?? 'Unknown');
  push(facts, 'Price', input.priceLabel);
  push(facts, 'Balance', input.balanceLabel);
  push(facts, 'Cost', input.costLabel);
  return facts;
}
