/**
 * Plan-aligned dashboard analytics.
 * Uses booked sale / confirmed+expected profit / receipts already on snapshot.
 * Incomplete ≠ $0. Company-wide profit totals stay Owner-gated by the caller.
 */

import { bookingProfitPair, dashboardProfitTotals } from './dashboard-todo';
import {
  MIX_NEEDS_DATES,
  MIX_UNCLASSIFIED,
  normalizeMixProductLabel,
} from './dashboard-chart-layout';

export type DashboardRangePreset = 'today' | 'week' | 'month' | 'year' | 'all' | 'custom';

/**
 * 2026 accounting sheet coverage for All-time / This year KPIs.
 * Drafts hold Sale Price (Missing dates / Needs review) — never invent a booked day.
 * When represented_* is present, Overview Sales/Bookings/mix use sheet coverage (not every DB booking).
 */
export type SheetDraftCoverageInput = {
  draft_count: number;
  draft_sale_cents: number;
  draft_zero?: number;
  draft_nonzero?: number;
  incomplete_reason?: string | null;
  /** Sheet-primary: live sheet booking count from loadSheetSaleCoverage. */
  live_bookings?: number;
  live_sale_cents?: number;
  live_nonzero?: number;
  live_zero?: number;
  /** Sheet-primary totals (live + drafts). */
  represented_rows?: number;
  represented_sale_cents?: number;
  represented_nonzero?: number;
  represented_zero?: number;
};

/** Channel stamped on 2026 accounting sheet posts (see history-accounting-rehearsal). */
export const SHEET_ACCOUNTING_CHANNEL = '2026 accounting sheet';

export type DateRange = {
  start: string; // YYYY-MM-DD inclusive
  end: string; // YYYY-MM-DD inclusive
  label: string;
  preset: DashboardRangePreset;
};

export type PeriodPair = {
  current: DateRange;
  previous: DateRange;
};

export type MoneyRollup = {
  /** Sum of known cents; null when nothing known yet. */
  known_cents: number | null;
  incomplete: boolean;
  known_count: number;
  incomplete_count: number;
  /** Honest reason when Incomplete (e.g. sheet drafts hold Sale Price). */
  incomplete_reason?: string | null;
};

export type AnalyticsBooking = {
  id?: string;
  booked_on?: string | null;
  created_at?: string | null;
  sale?: number | null;
  funding_cost?: number | null;
  profit?: number | null;
  expected_commission?: number | null;
  received_commission?: number | null;
  customer_balance?: number | null;
  paid?: number | null;
  product?: string | null;
  /** Route / summary used only to refine blank/Other mix labels (display). */
  summary?: string | null;
  route?: string | null;
  reservation_status?: string | null;
  customer_id?: string | null;
  /** Booking channel (sheet posts use SHEET_ACCOUNTING_CHANNEL). */
  channel?: string | null;
  /** Explicit sheet flag when channel is unavailable. */
  sheet_accounting?: boolean;
};

export function isSheetAccountingBooking(b: AnalyticsBooking): boolean {
  if (b.sheet_accounting === true) return true;
  return String(b.channel || '') === SHEET_ACCOUNTING_CHANNEL;
}

export type AnalyticsPayment = {
  paid_on?: string | null;
  direction?: string | null;
  amount?: number | null;
  current_amount?: number | null;
  allocated?: number | null;
};

export type AnalyticsParty = {
  id?: string;
  created_at?: string | null;
  roles?: string[] | string | null;
  kind?: string | null;
};

export type SeriesPoint = {
  key: string;
  label: string;
  current_cents: number | null;
  previous_cents: number | null;
  /** Real booking count in bucket (0 = none that day/week — not money). */
  current_bookings: number;
  previous_bookings: number;
  incomplete?: boolean;
};

export type ProductSlice = {
  product: string;
  sale_cents: number | null;
  booking_count: number;
  incomplete: boolean;
};

export type DashboardAnalytics = {
  period: PeriodPair;
  bookings: {
    current: number;
    previous: number;
  };
  sales: { current: MoneyRollup; previous: MoneyRollup };
  cost: { current: MoneyRollup; previous: MoneyRollup };
  confirmed_profit: { current: MoneyRollup; previous: MoneyRollup };
  expected_profit: { current: MoneyRollup; previous: MoneyRollup };
  customer_receipts: { current: MoneyRollup; previous: MoneyRollup };
  supplier_payments: { current: MoneyRollup; previous: MoneyRollup };
  outstanding_ar_cents: number | null;
  outstanding_ar_incomplete: boolean;
  unallocated_credit_cents: number | null;
  unallocated_incomplete: boolean;
  new_customers: { current: number; previous: number };
  series: SeriesPoint[];
  products: ProductSlice[];
  /** Sheet draft Sale Price folded into All-time / This year. */
  sheet_drafts_included: number;
  /**
   * Sheet Sale Price nonzero / zero counts from loadSheetSaleCoverage (live + drafts).
   * Set only when sheet-primary (All time / This year) — never month/week/today mislabels.
   */
  sheet_sale_nonzero: number | null;
  sheet_sale_zero: number | null;
  /**
   * Non-sheet bookings in the same All-time / Year universe (excluded from primary KPIs).
   * Null when sheet-primary is not active.
   */
  other_bookings_excluded: number | null;
  /** Honest caption when other_bookings_excluded > 0. */
  other_bookings_note: string | null;
};

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

export function parseISODate(iso: string): { y: number; m: number; d: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '').slice(0, 10));
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (!Number.isFinite(y) || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return { y, m: mo, d };
}

export function toISODate(y: number, m: number, d: number): string {
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

export function addDaysISO(iso: string, days: number): string {
  const p = parseISODate(iso);
  if (!p) return iso;
  const dt = new Date(Date.UTC(p.y, p.m - 1, p.d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return toISODate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function daysInclusive(start: string, end: string): number {
  const a = parseISODate(start);
  const b = parseISODate(end);
  if (!a || !b) return 0;
  const ms =
    Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d);
  return Math.floor(ms / 86400000) + 1;
}

function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

function startOfWeekMonday(iso: string): string {
  const p = parseISODate(iso);
  if (!p) return iso;
  const dt = new Date(Date.UTC(p.y, p.m - 1, p.d));
  const dow = dt.getUTCDay(); // 0 Sun
  const back = dow === 0 ? 6 : dow - 1;
  dt.setUTCDate(dt.getUTCDate() - back);
  return toISODate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

function formatRangeLabel(start: string, end: string, preset: DashboardRangePreset): string {
  if (preset === 'today') return start;
  if (start === end) return start;
  return `${start} → ${end}`;
}

/**
 * Build current + previous comparable ranges.
 * Incomplete periods use the same number of elapsed days in the prior period
 * (e.g. Nov 1–27 vs Oct 1–27).
 */
export function resolvePeriodPair(input: {
  today: string;
  preset: DashboardRangePreset;
  customStart?: string | null;
  customEnd?: string | null;
}): PeriodPair {
  const today = String(input.today).slice(0, 10);
  const t = parseISODate(today) ?? parseISODate(new Date().toISOString().slice(0, 10))!;

  if (input.preset === 'custom') {
    const start = String(input.customStart || today).slice(0, 10);
    const end = String(input.customEnd || today).slice(0, 10);
    const ordered = start <= end ? { start, end } : { start: end, end: start };
    const span = daysInclusive(ordered.start, ordered.end);
    const prevEnd = addDaysISO(ordered.start, -1);
    const prevStart = addDaysISO(prevEnd, -(span - 1));
    return {
      current: {
        ...ordered,
        preset: 'custom',
        label: formatRangeLabel(ordered.start, ordered.end, 'custom'),
      },
      previous: {
        start: prevStart,
        end: prevEnd,
        preset: 'custom',
        label: formatRangeLabel(prevStart, prevEnd, 'custom'),
      },
    };
  }

  if (input.preset === 'today') {
    const prev = addDaysISO(today, -1);
    return {
      current: { start: today, end: today, preset: 'today', label: today },
      previous: { start: prev, end: prev, preset: 'today', label: prev },
    };
  }

  if (input.preset === 'week') {
    const start = startOfWeekMonday(today);
    const span = daysInclusive(start, today);
    const prevEnd = addDaysISO(start, -1);
    const prevStart = addDaysISO(prevEnd, -(span - 1));
    return {
      current: {
        start,
        end: today,
        preset: 'week',
        label: formatRangeLabel(start, today, 'week'),
      },
      previous: {
        start: prevStart,
        end: prevEnd,
        preset: 'week',
        label: formatRangeLabel(prevStart, prevEnd, 'week'),
      },
    };
  }

  if (input.preset === 'all') {
    return {
      current: {
        start: '1900-01-01',
        end: '9999-12-31',
        preset: 'all',
        label: 'All time',
      },
      previous: {
        start: '1900-01-01',
        end: '1900-01-01',
        preset: 'all',
        label: '—',
      },
    };
  }

  if (input.preset === 'year') {
    // Full calendar year (not YTD) so 2026 sheet booked_on through Dec is visible.
    const start = toISODate(t.y, 1, 1);
    const end = toISODate(t.y, 12, 31);
    const prevStart = toISODate(t.y - 1, 1, 1);
    const prevEnd = toISODate(t.y - 1, 12, 31);
    return {
      current: {
        start,
        end,
        preset: 'year',
        label: `Year ${t.y}`,
      },
      previous: {
        start: prevStart,
        end: prevEnd,
        preset: 'year',
        label: `Year ${t.y - 1}`,
      },
    };
  }

  // Default: month — MTD vs same day count in prior month
  const start = toISODate(t.y, t.m, 1);
  const span = daysInclusive(start, today);
  let py = t.y;
  let pm = t.m - 1;
  if (pm < 1) {
    pm = 12;
    py -= 1;
  }
  const prevMonthDays = daysInMonth(py, pm);
  const prevStart = toISODate(py, pm, 1);
  const prevEndDay = Math.min(span, prevMonthDays);
  const prevEnd = toISODate(py, pm, prevEndDay);
  return {
    current: {
      start,
      end: today,
      preset: 'month',
      label: `${t.y}-${pad2(t.m)} to date`,
    },
    previous: {
      start: prevStart,
      end: prevEnd,
      preset: 'month',
      label: `${py}-${pad2(pm)} comparable`,
    },
  };
}

export function dateInRange(dateLike: string | null | undefined, range: DateRange): boolean {
  const d = String(dateLike || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  return d >= range.start && d <= range.end;
}

function bookingActivityDate(b: AnalyticsBooking): string | null {
  const booked = String(b.booked_on || '').slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(booked)) return booked;
  const created = String(b.created_at || '').slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(created)) return created;
  return null;
}

function emptyRollup(): MoneyRollup {
  return { known_cents: null, incomplete: false, known_count: 0, incomplete_count: 0 };
}

function addKnown(roll: MoneyRollup, cents: number) {
  roll.known_cents = (roll.known_cents ?? 0) + cents;
  roll.known_count += 1;
}

function addIncomplete(roll: MoneyRollup) {
  roll.incomplete = true;
  roll.incomplete_count += 1;
}

function percentChange(current: number | null, previous: number | null): number | null {
  if (current == null || previous == null) return null;
  if (previous === 0) return current === 0 ? 0 : null;
  return ((current - previous) / Math.abs(previous)) * 100;
}

export function trendFromChange(changePct: number | null): 'up' | 'down' | 'flat' | 'unknown' {
  if (changePct == null || !Number.isFinite(changePct)) return 'unknown';
  if (Math.abs(changePct) < 0.05) return 'flat';
  return changePct > 0 ? 'up' : 'down';
}

export function formatChangePct(changePct: number | null): string {
  if (changePct == null || !Number.isFinite(changePct)) return '—';
  const sign = changePct > 0 ? '+' : '';
  return `${sign}${changePct.toFixed(1)}%`;
}

function partyIsCustomer(p: AnalyticsParty): boolean {
  const roles = p.roles;
  if (Array.isArray(roles)) return roles.map(String).includes('customer');
  if (typeof roles === 'string') return roles.includes('customer');
  return p.kind === 'person' || p.kind === 'Person';
}

type BucketMode = 'day' | 'week' | 'month';

function bucketModeFor(preset: DashboardRangePreset, range: DateRange): BucketMode {
  if (preset === 'year' || preset === 'all') return 'month';
  const span = daysInclusive(range.start, range.end);
  // Week ≈ 7 days, month MTD ≈ 30 days — always day bars so staff can read the calendar.
  if (span > 62) return 'month';
  return 'day';
}

function includeUndatedBookings(preset: DashboardRangePreset): boolean {
  return preset === 'all' || preset === 'year';
}

/** Sheet drafts only fold into All-time / full Year — never invent a month bucket. */
function includeSheetDrafts(preset: DashboardRangePreset): boolean {
  return preset === 'all' || preset === 'year';
}

function bucketKey(date: string, mode: BucketMode): string {
  if (mode === 'month') return date.slice(0, 7);
  if (mode === 'week') return startOfWeekMonday(date);
  return date;
}

function bucketLabel(key: string): string {
  if (/^\d{4}-\d{2}$/.test(key)) {
    const [y, m] = key.split('-');
    const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${names[Number(m) - 1] ?? m} ${y}`;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(key)) {
    return `${Number(key.slice(5, 7))}/${Number(key.slice(8, 10))}`;
  }
  return key;
}

function enumerateBuckets(range: DateRange, mode: BucketMode): string[] {
  const keys: string[] = [];
  if (mode === 'month') {
    let cur = range.start.slice(0, 7);
    const end = range.end.slice(0, 7);
    while (cur <= end) {
      keys.push(cur);
      const y = Number(cur.slice(0, 4));
      const m = Number(cur.slice(5, 7));
      const nm = m === 12 ? 1 : m + 1;
      const ny = m === 12 ? y + 1 : y;
      cur = `${ny}-${pad2(nm)}`;
    }
    return keys;
  }
  if (mode === 'week') {
    let d = startOfWeekMonday(range.start);
    const endWeek = startOfWeekMonday(range.end);
    while (d <= endWeek) {
      // Only include weeks that overlap the range.
      const weekEnd = addDaysISO(d, 6);
      if (weekEnd >= range.start && d <= range.end) keys.push(d);
      d = addDaysISO(d, 7);
    }
    return keys;
  }
  let d = range.start;
  while (d <= range.end) {
    keys.push(d);
    d = addDaysISO(d, 1);
  }
  return keys;
}

function shiftBucketKey(
  key: string,
  mode: BucketMode,
  current: DateRange,
  previous: DateRange,
): string | null {
  const curKeys = enumerateBuckets(current, mode);
  const prevKeys = enumerateBuckets(previous, mode);
  const idx = curKeys.indexOf(key);
  if (idx < 0 || idx >= prevKeys.length) return null;
  return prevKeys[idx];
}

/**
 * Aggregate dashboard analytics for one selected period pair.
 * Cancelled bookings excluded from sale/profit rollups (same as dashboardProfitTotals).
 */
export function buildDashboardAnalytics(input: {
  today: string;
  preset: DashboardRangePreset;
  customStart?: string | null;
  customEnd?: string | null;
  bookings: AnalyticsBooking[];
  payments?: AnalyticsPayment[];
  parties?: AnalyticsParty[];
  /** 2026 accounting sheet drafts with Sale Price (Missing dates / Needs review). */
  sheetDrafts?: SheetDraftCoverageInput | null;
}): DashboardAnalytics {
  const period = resolvePeriodPair({
    today: input.today,
    preset: input.preset,
    customStart: input.customStart,
    customEnd: input.customEnd,
  });

  const filterBookings = (range: DateRange) =>
    input.bookings.filter((b) => {
      if (b.reservation_status === 'Cancelled') return false;
      if (includeUndatedBookings(range.preset)) {
        const d = bookingActivityDate(b);
        if (d == null) return true;
        return dateInRange(d, range);
      }
      const d = bookingActivityDate(b);
      return d != null && dateInRange(d, range);
    });

  const rollSales = (rows: AnalyticsBooking[]): MoneyRollup => {
    const roll = emptyRollup();
    for (const b of rows) {
      if (b.sale == null || !Number.isFinite(Number(b.sale))) addIncomplete(roll);
      else addKnown(roll, Number(b.sale));
    }
    return roll;
  };

  const rollCost = (rows: AnalyticsBooking[]): MoneyRollup => {
    const roll = emptyRollup();
    for (const b of rows) {
      if (b.funding_cost == null || !Number.isFinite(Number(b.funding_cost))) addIncomplete(roll);
      else addKnown(roll, Number(b.funding_cost));
    }
    return roll;
  };

  const rollProfit = (
    rows: AnalyticsBooking[],
    which: 'confirmed' | 'expected',
  ): MoneyRollup => {
    const roll = emptyRollup();
    const totals = dashboardProfitTotals(
      rows.map((b) => ({
        profit: b.profit == null ? null : Number(b.profit),
        expected_commission:
          b.expected_commission == null ? null : Number(b.expected_commission),
        received_commission:
          b.received_commission == null ? null : Number(b.received_commission),
        cost_incomplete: b.profit == null,
        reservation_status: b.reservation_status ?? undefined,
      })),
    );
    // Prefer per-booking known subtotal even when overall incomplete.
    for (const b of rows) {
      const pair = bookingProfitPair({
        profit: b.profit == null ? null : Number(b.profit),
        expected_commission:
          b.expected_commission == null ? null : Number(b.expected_commission),
        received_commission:
          b.received_commission == null ? null : Number(b.received_commission),
        cost_incomplete: b.profit == null,
        reservation_status: b.reservation_status ?? undefined,
      });
      if (pair.incomplete || pair.confirmed_cents == null || pair.expected_cents == null) {
        addIncomplete(roll);
      } else {
        addKnown(roll, which === 'confirmed' ? pair.confirmed_cents : pair.expected_cents);
      }
    }
    if (totals.incomplete) roll.incomplete = true;
    return roll;
  };

  const rollPayments = (
    range: DateRange,
    direction: 'customer' | 'supplier',
  ): MoneyRollup => {
    const roll = emptyRollup();
    for (const p of input.payments ?? []) {
      if (p.direction !== direction) continue;
      if (!dateInRange(p.paid_on, range)) continue;
      const amt = p.amount ?? p.current_amount;
      if (amt == null || !Number.isFinite(Number(amt))) addIncomplete(roll);
      else addKnown(roll, Number(amt));
    }
    return roll;
  };

  const periodBookings = filterBookings(period.current);
  const previousPeriodBookings =
    period.current.preset === 'all' ? [] : filterBookings(period.previous);
  const sheetDrafts =
    includeSheetDrafts(period.current.preset) && input.sheetDrafts
      ? input.sheetDrafts
      : null;
  const sheetDraftCount = sheetDrafts ? Number(sheetDrafts.draft_count ?? 0) : 0;
  const sheetDraftSale = sheetDrafts ? Number(sheetDrafts.draft_sale_cents ?? 0) : 0;
  // Sheet-primary: All-time / Year KPIs use loadSheetSaleCoverage when sheet rows exist.
  // Empty coverage (0 rows) leaves normal all-bookings analytics (local/dev without sheet).
  const sheetPrimary =
    Boolean(sheetDrafts) &&
    sheetDrafts!.represented_rows != null &&
    Number.isFinite(Number(sheetDrafts!.represented_rows)) &&
    Number(sheetDrafts!.represented_rows) > 0 &&
    sheetDrafts!.represented_sale_cents != null &&
    Number.isFinite(Number(sheetDrafts!.represented_sale_cents));
  const otherBookingsExcluded = sheetPrimary
    ? periodBookings.filter((b) => !isSheetAccountingBooking(b)).length
    : 0;
  const currentBookings = sheetPrimary
    ? periodBookings.filter((b) => isSheetAccountingBooking(b))
    : periodBookings;
  const previousBookings = sheetPrimary
    ? previousPeriodBookings.filter((b) => isSheetAccountingBooking(b))
    : previousPeriodBookings;
  const representedRows = sheetPrimary ? Number(sheetDrafts!.represented_rows) : null;
  const representedSale = sheetPrimary ? Number(sheetDrafts!.represented_sale_cents) : null;
  const representedNonzero = sheetPrimary
    ? (() => {
        if (
          sheetDrafts!.represented_nonzero != null &&
          Number.isFinite(Number(sheetDrafts!.represented_nonzero))
        )
          return Number(sheetDrafts!.represented_nonzero);
        if (sheetDrafts!.live_nonzero != null || sheetDrafts!.draft_nonzero != null)
          return Number(sheetDrafts!.live_nonzero ?? 0) + Number(sheetDrafts!.draft_nonzero ?? 0);
        return null;
      })()
    : null;
  const representedZero = sheetPrimary
    ? (() => {
        if (
          sheetDrafts!.represented_zero != null &&
          Number.isFinite(Number(sheetDrafts!.represented_zero))
        )
          return Number(sheetDrafts!.represented_zero);
        if (sheetDrafts!.live_zero != null || sheetDrafts!.draft_zero != null)
          return Number(sheetDrafts!.live_zero ?? 0) + Number(sheetDrafts!.draft_zero ?? 0);
        if (
          representedRows != null &&
          representedNonzero != null &&
          Number.isFinite(representedRows) &&
          Number.isFinite(representedNonzero)
        )
          return Math.max(0, representedRows - representedNonzero);
        return null;
      })()
    : null;

  let outstanding: number | null = 0;
  let outstandingIncomplete = false;
  for (const b of input.bookings) {
    if (b.reservation_status === 'Cancelled') continue;
    if (b.customer_balance == null || !Number.isFinite(Number(b.customer_balance))) {
      outstandingIncomplete = true;
      continue;
    }
    outstanding += Math.max(0, Number(b.customer_balance));
  }
  if (outstandingIncomplete && outstanding === 0) outstanding = null;

  let unallocated: number | null = 0;
  let unallocIncomplete = false;
  for (const p of input.payments ?? []) {
    if (p.direction !== 'customer') continue;
    const amt = p.amount ?? p.current_amount;
    if (amt == null || p.allocated == null) {
      if (amt != null && p.allocated == null) unallocIncomplete = true;
      continue;
    }
    const left = Number(amt) - Number(p.allocated);
    if (Number.isFinite(left) && left > 0) unallocated += left;
  }
  if (unallocIncomplete && unallocated === 0) unallocated = null;

  const countNewCustomers = (range: DateRange) =>
    (input.parties ?? []).filter((p) => {
      if (!partyIsCustomer(p)) return false;
      return dateInRange(p.created_at, range);
    }).length;

  // Time series: sale + booking count by bucket. Empty sale stays null (never invent $0).
  const mode = bucketModeFor(period.current.preset, period.current);
  // All-time: only months that actually have bookings (do not enumerate 1900→9999).
  const seriesRange =
    period.current.preset === 'all'
      ? (() => {
          const dates = currentBookings
            .map((b) => bookingActivityDate(b))
            .filter((d): d is string => Boolean(d));
          if (!dates.length) {
            return {
              ...period.current,
              start: input.today.slice(0, 7) + '-01',
              end: input.today,
            };
          }
          dates.sort();
          return {
            ...period.current,
            start: dates[0].slice(0, 7) + '-01',
            end: dates[dates.length - 1],
          };
        })()
      : period.current;
  const curBuckets = enumerateBuckets(seriesRange, mode);
  type Cell = { cents: number; incomplete: boolean; activity: boolean; bookings: number };
  const curMap = new Map<string, Cell>();
  for (const k of curBuckets) curMap.set(k, { cents: 0, incomplete: false, activity: false, bookings: 0 });
  for (const b of currentBookings) {
    const d = bookingActivityDate(b);
    if (!d) continue;
    const key = bucketKey(d, mode);
    const cell = curMap.get(key) ?? { cents: 0, incomplete: false, activity: false, bookings: 0 };
    cell.activity = true;
    cell.bookings += 1;
    if (b.sale == null || !Number.isFinite(Number(b.sale))) cell.incomplete = true;
    else cell.cents += Number(b.sale);
    curMap.set(key, cell);
  }

  const prevMap = new Map<string, Cell>();
  for (const b of previousBookings) {
    const d = bookingActivityDate(b);
    if (!d) continue;
    const key = bucketKey(d, mode);
    const cell = prevMap.get(key) ?? { cents: 0, incomplete: false, activity: false, bookings: 0 };
    cell.activity = true;
    cell.bookings += 1;
    if (b.sale == null || !Number.isFinite(Number(b.sale))) cell.incomplete = true;
    else cell.cents += Number(b.sale);
    prevMap.set(key, cell);
  }

  const series: SeriesPoint[] = curBuckets.map((key) => {
    const cur = curMap.get(key) ?? { cents: 0, incomplete: false, activity: false, bookings: 0 };
    const prevKey =
      period.current.preset === 'all'
        ? null
        : shiftBucketKey(key, mode, seriesRange, period.previous);
    const prev = prevKey ? prevMap.get(prevKey) : undefined;
    const currentCents =
      !cur.activity ? null : cur.incomplete && cur.cents === 0 ? null : cur.cents;
    const previousCents =
      !prev || !prev.activity
        ? null
        : prev.incomplete && prev.cents === 0
          ? null
          : prev.cents;
    return {
      key,
      label: mode === 'week' ? `Week of ${bucketLabel(key)}` : bucketLabel(key),
      current_cents: currentCents,
      previous_cents: previousCents,
      current_bookings: cur.bookings,
      previous_bookings: prev?.bookings ?? 0,
      incomplete: cur.incomplete,
    };
  });

  const productMap = new Map<string, ProductSlice>();
  for (const b of currentBookings) {
    const product = normalizeMixProductLabel(
      b.product,
      [b.summary, b.route].filter(Boolean).join(' '),
    );
    const slice = productMap.get(product) ?? {
      product,
      sale_cents: 0,
      booking_count: 0,
      incomplete: false,
    };
    slice.booking_count += 1;
    if (b.sale == null || !Number.isFinite(Number(b.sale))) {
      slice.incomplete = true;
      if (slice.sale_cents === 0) slice.sale_cents = null;
    } else {
      slice.sale_cents = (slice.sale_cents ?? 0) + Number(b.sale);
    }
    productMap.set(product, slice);
  }
  // Pad mix when snapshot sheet rows < coverage live count so center still equals KPI.
  // Missing live rows have no product on the wire → Unclassified (honest), not a fake "Other".
  if (sheetPrimary && representedRows != null) {
    const coverageLive = Number(sheetDrafts!.live_bookings ?? currentBookings.length);
    const missingLive = Math.max(0, coverageLive - currentBookings.length);
    if (missingLive > 0) {
      const unc = productMap.get(MIX_UNCLASSIFIED) ?? {
        product: MIX_UNCLASSIFIED,
        sale_cents: 0,
        booking_count: 0,
        incomplete: false,
      };
      unc.booking_count += missingLive;
      productMap.set(MIX_UNCLASSIFIED, unc);
    }
  }
  if (sheetDraftCount > 0 && includeSheetDrafts(period.current.preset)) {
    productMap.set(MIX_NEEDS_DATES, {
      product: MIX_NEEDS_DATES,
      sale_cents: sheetDraftSale,
      booking_count: sheetDraftCount,
      incomplete: true,
    });
  }
  const products = [...productMap.values()].sort(
    (a, b) => (b.sale_cents ?? 0) - (a.sale_cents ?? 0),
  );

  let salesCurrent: MoneyRollup;
  if (sheetPrimary && representedSale != null && representedRows != null) {
    // Prefer coverage cents (includes coalesce for $0 sheet rows) over snapshot rollup.
    salesCurrent = emptyRollup();
    salesCurrent.known_cents = representedSale;
    // Avg sale divisor = nonzero sheet sales (zeros do not dilute).
    const nonzero =
      representedNonzero != null && Number.isFinite(representedNonzero) && representedNonzero > 0
        ? representedNonzero
        : Math.max(1, representedRows);
    salesCurrent.known_count = nonzero;
    if (sheetDraftCount > 0) {
      salesCurrent.incomplete = true;
      salesCurrent.incomplete_count = sheetDraftCount;
      salesCurrent.incomplete_reason =
        sheetDrafts?.incomplete_reason ??
        `${sheetDraftCount} sheet drafts need dates/review`;
    }
  } else {
    salesCurrent = rollSales(currentBookings);
    if (sheetDraftCount > 0) {
      // Legacy fold when coverage totals are absent — drafts only.
      addKnown(salesCurrent, sheetDraftSale);
      salesCurrent.known_count += Math.max(0, sheetDraftCount - 1);
      salesCurrent.incomplete = true;
      salesCurrent.incomplete_count += sheetDraftCount;
      salesCurrent.incomplete_reason =
        sheetDrafts?.incomplete_reason ??
        `${sheetDraftCount} sheet drafts need dates/review`;
    }
  }
  const salesPrevious = rollSales(previousBookings);

  const bookingsCurrent =
    sheetPrimary && representedRows != null
      ? representedRows
      : currentBookings.length + (sheetDraftCount > 0 ? sheetDraftCount : 0);

  const otherNote =
    sheetPrimary && otherBookingsExcluded > 0
      ? `${otherBookingsExcluded} other booking${otherBookingsExcluded === 1 ? '' : 's'} not in 2026 sheet`
      : null;

  return {
    period,
    bookings: {
      current: bookingsCurrent,
      previous: previousBookings.length,
    },
    sales: { current: salesCurrent, previous: salesPrevious },
    cost: { current: rollCost(currentBookings), previous: rollCost(previousBookings) },
    confirmed_profit: {
      current: rollProfit(currentBookings, 'confirmed'),
      previous: rollProfit(previousBookings, 'confirmed'),
    },
    expected_profit: {
      current: rollProfit(currentBookings, 'expected'),
      previous: rollProfit(previousBookings, 'expected'),
    },
    customer_receipts: {
      current: rollPayments(period.current, 'customer'),
      previous:
        period.current.preset === 'all'
          ? emptyRollup()
          : rollPayments(period.previous, 'customer'),
    },
    supplier_payments: {
      current: rollPayments(period.current, 'supplier'),
      previous:
        period.current.preset === 'all'
          ? emptyRollup()
          : rollPayments(period.previous, 'supplier'),
    },
    outstanding_ar_cents: outstanding,
    outstanding_ar_incomplete: outstandingIncomplete,
    unallocated_credit_cents: unallocated,
    unallocated_incomplete: unallocIncomplete,
    new_customers: {
      current: countNewCustomers(period.current),
      previous: period.current.preset === 'all' ? 0 : countNewCustomers(period.previous),
    },
    series,
    products,
    sheet_drafts_included: includeSheetDrafts(period.current.preset) ? sheetDraftCount : 0,
    sheet_sale_nonzero: sheetPrimary ? representedNonzero : null,
    sheet_sale_zero: sheetPrimary ? representedZero : null,
    other_bookings_excluded: sheetPrimary ? otherBookingsExcluded : null,
    other_bookings_note: otherNote,
  };
}

export function compareMetric(
  current: MoneyRollup | number | null,
  previous: MoneyRollup | number | null,
): {
  current_cents: number | null;
  previous_cents: number | null;
  change_pct: number | null;
  trend: 'up' | 'down' | 'flat' | 'unknown';
  incomplete: boolean;
} {
  const cur =
    typeof current === 'number' || current == null
      ? { known_cents: current, incomplete: current == null }
      : current;
  const prev =
    typeof previous === 'number' || previous == null
      ? { known_cents: previous, incomplete: previous == null }
      : previous;
  const change = percentChange(cur.known_cents, prev.known_cents);
  return {
    current_cents: cur.known_cents,
    previous_cents: prev.known_cents,
    change_pct: change,
    trend: trendFromChange(change),
    incomplete: Boolean(cur.incomplete),
  };
}
