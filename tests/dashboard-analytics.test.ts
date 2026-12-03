import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  addDaysISO,
  buildDashboardAnalytics,
  compareMetric,
  daysInclusive,
  formatChangePct,
  resolvePeriodPair,
  trendFromChange,
} from '../src/lib/dashboard-analytics';

test('mix infers Flight from route/summary when product is Other', () => {
  const a = buildDashboardAnalytics({
    today: '2026-11-27',
    preset: 'month',
    bookings: [
      {
        booked_on: '2026-11-05',
        sale: 50000,
        product: 'Other',
        summary: 'TLV-DMM',
        reservation_status: 'Booked',
      },
      {
        booked_on: '2026-11-06',
        sale: 40000,
        product: 'Other',
        summary: 'Customer deposit only',
        reservation_status: 'Booked',
      },
    ],
  });
  assert.equal(a.bookings.current, 2);
  assert.ok(a.products.some((p) => p.product === 'Flight' && p.booking_count === 1));
  assert.ok(a.products.some((p) => p.product === 'Unclassified' && p.booking_count === 1));
  const mixTotal = a.products.reduce((n, p) => n + p.booking_count, 0);
  assert.equal(mixTotal, 2);
});

test('month default compares MTD to same day count in prior month', () => {
  const pair = resolvePeriodPair({ today: '2026-11-27', preset: 'month' });
  assert.equal(pair.current.start, '2026-11-01');
  assert.equal(pair.current.end, '2026-11-27');
  assert.equal(pair.previous.start, '2026-10-01');
  assert.equal(pair.previous.end, '2026-10-27');
  assert.equal(daysInclusive(pair.current.start, pair.current.end), 27);
  assert.equal(daysInclusive(pair.previous.start, pair.previous.end), 27);
});

test('custom range uses equal-length prior window', () => {
  const pair = resolvePeriodPair({
    today: '2026-11-27',
    preset: 'custom',
    customStart: '2026-11-10',
    customEnd: '2026-11-20',
  });
  assert.equal(pair.current.start, '2026-11-10');
  assert.equal(pair.current.end, '2026-11-20');
  assert.equal(pair.previous.end, '2026-11-09');
  assert.equal(pair.previous.start, '2026-10-30');
  assert.equal(
    daysInclusive(pair.current.start, pair.current.end),
    daysInclusive(pair.previous.start, pair.previous.end),
  );
});

test('month series uses day buckets (~30); empty days stay null sale (no fake $0)', () => {
  const a = buildDashboardAnalytics({
    today: '2026-11-27',
    preset: 'month',
    bookings: [
      {
        booked_on: '2026-11-05',
        sale: 100000,
        profit: 15000,
        expected_commission: 0,
        received_commission: 0,
        product: 'Flight',
        reservation_status: 'Booked',
      },
    ],
  });
  assert.equal(a.series.length, 27, 'MTD day buckets Nov 1–27');
  assert.ok(a.series.some((p) => p.current_cents === 100000 && p.current_bookings === 1));
  assert.ok(a.series.some((p) => p.current_cents == null), 'empty days are null ≠ $0');
  assert.ok(a.series.some((p) => p.current_bookings === 0), 'empty days have 0 bookings');
});

test('week series uses day buckets (≤7)', () => {
  const a = buildDashboardAnalytics({
    today: '2026-11-27',
    preset: 'week',
    bookings: [
      {
        booked_on: '2026-11-25',
        sale: 50000,
        product: 'Hotel',
        reservation_status: 'Booked',
      },
    ],
  });
  assert.ok(a.series.length >= 1 && a.series.length <= 7, 'week day buckets');
  assert.ok(a.series.some((p) => p.current_bookings === 1 && p.key === '2026-11-25'));
});

test('analytics uses real booking sale/profit; Incomplete ≠ $0; cancelled excluded', () => {
  const a = buildDashboardAnalytics({
    today: '2026-11-27',
    preset: 'month',
    bookings: [
      {
        booked_on: '2026-11-05',
        sale: 100000,
        funding_cost: 80000,
        profit: 15000,
        expected_commission: 5000,
        received_commission: 0,
        product: 'Flight',
        reservation_status: 'Booked',
        customer_balance: 20000,
      },
      {
        booked_on: '2026-11-10',
        sale: null,
        profit: null,
        product: 'Hotel',
        reservation_status: 'Booked',
        customer_balance: null,
      },
      {
        booked_on: '2026-11-12',
        sale: 50000,
        profit: 8000,
        reservation_status: 'Cancelled',
        product: 'Flight',
      },
      {
        booked_on: '2026-10-05',
        sale: 60000,
        funding_cost: 50000,
        profit: 10000,
        expected_commission: 0,
        received_commission: 0,
        product: 'Flight',
        reservation_status: 'Booked',
      },
    ],
    payments: [
      {
        paid_on: '2026-11-06',
        direction: 'customer',
        amount: 80000,
        allocated: 50000,
      },
      {
        paid_on: '2026-10-06',
        direction: 'customer',
        amount: 40000,
        allocated: 40000,
      },
      {
        paid_on: '2026-11-08',
        direction: 'supplier',
        amount: 25000,
        allocated: 25000,
      },
    ],
    parties: [
      { id: 'p1', created_at: '2026-11-03T12:00:00Z', roles: ['customer'] },
      { id: 'p2', created_at: '2026-10-03T12:00:00Z', roles: ['customer'] },
    ],
  });

  assert.equal(a.bookings.current, 2);
  assert.equal(a.bookings.previous, 1);
  assert.equal(a.sales.current.known_cents, 100000);
  assert.equal(a.sales.current.incomplete, true);
  assert.equal(a.sales.previous.known_cents, 60000);
  // Confirmed strips outstanding commission: 15000 - 5000 = 10000
  assert.equal(a.confirmed_profit.current.known_cents, 10000);
  assert.equal(a.confirmed_profit.current.incomplete, true);
  assert.equal(a.expected_profit.current.known_cents, 15000);
  assert.equal(a.customer_receipts.current.known_cents, 80000);
  assert.equal(a.supplier_payments.current.known_cents, 25000);
  assert.equal(a.unallocated_credit_cents, 30000);
  assert.equal(a.outstanding_ar_cents, 20000);
  assert.equal(a.outstanding_ar_incomplete, true);
  assert.equal(a.new_customers.current, 1);
  assert.equal(a.new_customers.previous, 1);
  assert.ok(a.products.some((p) => p.product === 'Flight' && p.sale_cents === 100000));
  assert.ok(a.series.length > 0);
});

test('Booking mix product slices sum equals Bookings card (Unclassified for blank/Other)', () => {
  const a = buildDashboardAnalytics({
    today: '2026-11-27',
    preset: 'month',
    bookings: [
      {
        booked_on: '2026-11-05',
        sale: 100000,
        product: 'Flight',
        reservation_status: 'Booked',
      },
      {
        booked_on: '2026-11-06',
        sale: 20000,
        product: 'Other',
        reservation_status: 'Booked',
      },
      {
        booked_on: '2026-11-07',
        sale: 30000,
        product: 'Hotel',
        reservation_status: 'Booked',
      },
    ],
  });
  assert.equal(a.bookings.current, 3);
  const mixTotal = a.products.reduce((n, p) => n + p.booking_count, 0);
  assert.equal(mixTotal, a.bookings.current);
  assert.ok(a.products.some((p) => p.product === 'Unclassified' && p.booking_count === 1));
  assert.ok(a.products.some((p) => p.product === 'Flight' && p.booking_count === 1));
});

test('All time sheet-primary: 783 / 105311100¢; mix center == Bookings; excludes nonsheet', () => {
  const a = buildDashboardAnalytics({
    today: '2026-11-30',
    preset: 'all',
    bookings: [
      {
        booked_on: '2026-03-01',
        sale: 77458730,
        product: 'Flight',
        reservation_status: 'Booked',
        channel: '2026 accounting sheet',
      },
      // Nonsheet residual must not inflate All-time KPIs.
      {
        booked_on: '2026-11-01',
        sale: 3293274,
        product: 'Flight',
        reservation_status: 'Booked',
        channel: 'Unknown',
      },
    ],
    sheetDrafts: {
      live_bookings: 602,
      live_sale_cents: 77458730,
      live_nonzero: 596,
      live_zero: 6,
      draft_count: 181,
      draft_sale_cents: 27852370,
      draft_nonzero: 176,
      draft_zero: 5,
      represented_rows: 783,
      represented_sale_cents: 105311100,
      represented_nonzero: 772,
      represented_zero: 11,
      incomplete_reason: '181 sheet drafts need dates/review',
    },
  });
  assert.equal(a.bookings.current, 783);
  assert.equal(a.sales.current.known_cents, 105311100);
  assert.equal(a.sales.current.known_count, 772, 'Avg sale uses nonzero sheet sales');
  assert.equal(a.sheet_sale_nonzero, 772);
  assert.equal(a.sheet_sale_zero, 11);
  assert.equal(a.sales.current.incomplete, true);
  assert.match(String(a.sales.current.incomplete_reason), /181 sheet drafts/);
  assert.equal(a.sheet_drafts_included, 181);
  assert.equal(a.other_bookings_excluded, 1);
  assert.match(String(a.other_bookings_note), /1 other booking.*not in 2026 sheet/);
  const mixTotal = a.products.reduce((n, p) => n + p.booking_count, 0);
  assert.equal(mixTotal, a.bookings.current);
  assert.ok(a.products.some((p) => p.product === 'Needs dates' && p.booking_count === 181));
  // Snapshot has 1 sheet Flight + pad missing live → Unclassified so center stays 783.
  assert.ok(a.products.some((p) => p.product === 'Flight' && p.booking_count === 1));
  assert.ok(a.products.some((p) => p.product === 'Unclassified' && p.booking_count === 601));
});

test('All time without coverage totals: legacy draft fold (no sheet-primary)', () => {
  const a = buildDashboardAnalytics({
    today: '2026-11-30',
    preset: 'all',
    bookings: [
      {
        booked_on: '2026-03-01',
        sale: 100000,
        product: 'Flight',
        reservation_status: 'Booked',
      },
      {
        booked_on: '2026-06-01',
        sale: 0,
        product: 'Other',
        reservation_status: 'Booked',
      },
    ],
    sheetDrafts: {
      draft_count: 2,
      draft_sale_cents: 50000,
      incomplete_reason: '2 sheet drafts need dates/review',
    },
  });
  assert.equal(a.bookings.current, 4);
  assert.equal(a.sales.current.known_cents, 150000);
  assert.equal(a.other_bookings_excluded, null);
  const mixTotal = a.products.reduce((n, p) => n + p.booking_count, 0);
  assert.equal(mixTotal, a.bookings.current);
});

test('This month does not fold undated sheet drafts into Sales', () => {
  const a = buildDashboardAnalytics({
    today: '2026-11-30',
    preset: 'month',
    bookings: [
      {
        booked_on: '2026-11-05',
        sale: 3700000,
        product: 'Flight',
        reservation_status: 'Booked',
        channel: '2026 accounting sheet',
      },
      {
        booked_on: '2026-11-06',
        sale: 10000,
        product: 'Flight',
        reservation_status: 'Booked',
        channel: 'Unknown',
      },
    ],
    sheetDrafts: {
      live_bookings: 602,
      draft_count: 181,
      draft_sale_cents: 27852370,
      represented_rows: 783,
      represented_sale_cents: 105311100,
      represented_nonzero: 772,
      incomplete_reason: 'should not appear in month',
    },
  });
  assert.equal(a.bookings.current, 2, 'month keeps booked_on filter; all channels');
  assert.equal(a.sales.current.known_cents, 3710000);
  assert.equal(a.sheet_drafts_included, 0);
  assert.equal(a.sheet_sale_nonzero, null, 'month must not show All-time 772/11');
  assert.equal(a.sheet_sale_zero, null);
  assert.equal(a.sales.current.incomplete_reason ?? null, null);
  assert.equal(a.other_bookings_excluded, null);
});

test('This year sheet-primary matches All-time coverage totals', () => {
  const a = buildDashboardAnalytics({
    today: '2026-11-30',
    preset: 'year',
    bookings: [
      {
        booked_on: '2026-03-01',
        sale: 50000,
        product: 'Hotel',
        reservation_status: 'Booked',
        channel: '2026 accounting sheet',
      },
      {
        booked_on: '2026-04-01',
        sale: 99999,
        product: 'Flight',
        reservation_status: 'Booked',
        channel: 'GDS',
      },
    ],
    sheetDrafts: {
      live_bookings: 1,
      live_sale_cents: 50000,
      live_nonzero: 1,
      live_zero: 0,
      draft_count: 2,
      draft_sale_cents: 25000,
      draft_nonzero: 2,
      draft_zero: 0,
      represented_rows: 3,
      represented_sale_cents: 75000,
      represented_nonzero: 3,
      represented_zero: 0,
      incomplete_reason: '2 sheet drafts need dates/review',
    },
  });
  assert.equal(a.bookings.current, 3);
  assert.equal(a.sales.current.known_cents, 75000);
  assert.equal(a.sheet_sale_nonzero, 3);
  assert.equal(a.sheet_sale_zero, 0);
  assert.equal(a.other_bookings_excluded, 1);
  const mixTotal = a.products.reduce((n, p) => n + p.booking_count, 0);
  assert.equal(mixTotal, a.bookings.current);
});

test('Year preset is full calendar year (not YTD)', () => {
  const pair = resolvePeriodPair({ today: '2026-11-30', preset: 'year' });
  assert.equal(pair.current.start, '2026-01-01');
  assert.equal(pair.current.end, '2026-12-31');
  assert.equal(pair.current.label, 'Year 2026');
});

test('trend helpers: up / down / flat / unknown', () => {
  assert.equal(trendFromChange(12.5), 'up');
  assert.equal(trendFromChange(-3), 'down');
  assert.equal(trendFromChange(0), 'flat');
  assert.equal(trendFromChange(null), 'unknown');
  assert.equal(formatChangePct(12.54), '+12.5%');
  assert.equal(formatChangePct(-3), '-3.0%');
  assert.equal(formatChangePct(null), '—');
  const cmp = compareMetric(
    { known_cents: 12000, incomplete: false, known_count: 1, incomplete_count: 0 },
    { known_cents: 10000, incomplete: false, known_count: 1, incomplete_count: 0 },
  );
  assert.equal(cmp.trend, 'up');
  assert.ok(cmp.change_pct != null && Math.abs(cmp.change_pct - 20) < 0.01);
});

test('addDaysISO stays calendar-correct across month boundary', () => {
  assert.equal(addDaysISO('2026-11-01', -1), '2026-10-31');
  assert.equal(addDaysISO('2026-02-28', 1), '2026-03-01');
});

test('Dashboard wires analytics filter + panel; profit gated by canTotalProfit', () => {
  const src = readFileSync(join(process.cwd(), 'src/app/workspace.tsx'), 'utf8');
  assert.match(src, /buildDashboardAnalytics/);
  assert.match(src, /DashboardDateFilter/);
  assert.match(src, /DashboardAnalyticsPanel/);
  assert.match(src, /dashboardRangePreset/);
  assert.match(src, /showProfit=\{canTotalProfit\}/);
  assert.match(src, /preset: dashboardRangePreset/);
  assert.match(src, /represented_nonzero/);
  assert.match(src, /represented_zero/);
  // Operational widgets retained (Travel card + quick strip under Operations).
  assert.match(src, /title="Travel"/);
  assert.match(src, /Traveling today/);
  assert.match(src, /dash-quick-strip/);
  const panel = readFileSync(join(process.cwd(), 'src/components/dashboard-analytics.tsx'), 'utf8');
  assert.match(panel, /sheet_sale_nonzero/);
  assert.match(panel, /sheet_sale_zero/);
  assert.match(panel, /Non-zero entries/);
  assert.match(panel, /Zero-value entries/);
  assert.match(panel, /Priced entries/);
  assert.match(panel, /dash-kpi-grid-primary/);
  assert.match(panel, /dash-kpi-grid-secondary/);
  assert.match(panel, /No activity in range/);
  // Values come from analytics fields — not literal KPI literals in JSX.
  assert.doesNotMatch(panel, /value=\{["']772["']\}/);
  assert.doesNotMatch(panel, /value=\{["']11["']\}/);
  assert.doesNotMatch(panel, />772</);
  assert.doesNotMatch(panel, /Zero-value entries[\s\S]{0,40}>11</);
});
