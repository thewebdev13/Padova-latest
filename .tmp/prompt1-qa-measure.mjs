/**
 * Prompt 1 read-only QA measure via authenticated /api/state.
 * No password reset, no import, no deletes.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const base = 'https://qa.padovatravel.com';
const creds = JSON.parse(readFileSync('.data/ui-qa/qa-owner.json', 'utf8'));

function cookieFrom(res) {
  const setCookie = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  let cookie = setCookie.map((c) => c.split(';')[0]).join('; ');
  if (!cookie) {
    const raw = res.headers.get('set-cookie') || '';
    const m = raw.match(/padova_session=[^;]+/);
    cookie = m ? m[0] : '';
  }
  return cookie;
}

function isSheetSource(itin) {
  const sources = itin?.historical_sources;
  if (!Array.isArray(sources)) return false;
  return sources.some((s) => {
    const sys = String(s?.source_system || '');
    return (
      sys === '2026-accounting-csv' ||
      sys === '2026-accounting-xlsx' ||
      sys.includes('2026-accounting')
    );
  });
}

function saleOf(b) {
  if (b.sale == null || b.sale === '') return null;
  const n = Number(b.sale);
  return Number.isFinite(n) ? n : null;
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function monthToDate(todayIso) {
  const [y, m] = todayIso.split('-').map(Number);
  return { start: `${y}-${pad2(m)}-01`, end: todayIso };
}

function inRange(d, range) {
  const x = String(d || '').slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(x) && x >= range.start && x <= range.end;
}

function activityDate(b) {
  const booked = String(b.booked_on || '').slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(booked)) return booked;
  const created = String(b.created_at || '').slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(created)) return created;
  return null;
}

const auth = await fetch(`${base}/api/auth`, {
  method: 'POST',
  headers: {
    'content-type': 'application/json',
    origin: base,
    referer: `${base}/`,
  },
  body: JSON.stringify({ email: creds.email, password: creds.password }),
});
const authJson = await auth.json().catch(() => ({}));
const cookie = cookieFrom(auth);
if (!auth.ok || !cookie) {
  console.log(
    JSON.stringify(
      { step: 'auth', status: auth.status, error: authJson.error || authJson, hasCookie: !!cookie },
      null,
      2,
    ),
  );
  process.exit(2);
}

const stateRes = await fetch(`${base}/api/state`, {
  headers: { cookie, origin: base },
  cache: 'no-store',
  signal: AbortSignal.timeout(90000),
});
const text = await stateRes.text();
if (!stateRes.ok) {
  console.log(
    JSON.stringify({ step: 'state', status: stateRes.status, body: text.slice(0, 400) }, null, 2),
  );
  process.exit(3);
}
mkdirSync('.tmp', { recursive: true });
writeFileSync('.tmp/qa-state-prompt1.json', text);
const state = JSON.parse(text);
const bookings = Array.isArray(state.bookings) ? state.bookings : [];
const drafts = Array.isArray(state.bookingDrafts) ? state.bookingDrafts : [];

const sheetBookings = bookings.filter((b) => isSheetSource(b.itinerary));
const sheetByChannel = bookings.filter(
  (b) =>
    String(b.channel || '') === '2026 accounting sheet' ||
    /2026 accounting/i.test(String(b.channel || '')),
);
const sheetIds = new Set([...sheetBookings, ...sheetByChannel].map((b) => b.id));
const sheetUnion = bookings.filter((b) => sheetIds.has(b.id));

const sheetDrafts = drafts.filter(
  (d) =>
    d?.entry?.source_system === '2026-accounting-csv' ||
    d?.entry?.history_tag === 'Missing dates' ||
    String(d?.title || '').startsWith('Missing dates'),
);

let saleSum = 0;
let nonzero = 0;
let zero = 0;
let nullSale = 0;
let incompleteCost = 0;
let missingDatesFlag = 0;
let recordedCostPresent = 0;
for (const b of sheetUnion) {
  const s = saleOf(b);
  if (s == null) nullSale += 1;
  else {
    saleSum += s;
    if (s === 0) zero += 1;
    else nonzero += 1;
  }
  if (b.cost_incomplete || b.supplier_cost_incomplete) incompleteCost += 1;
  const sources = b.itinerary?.historical_sources;
  if (Array.isArray(sources) && sources.some((x) => x?.original_fields?.missing_dates))
    missingDatesFlag += 1;
  if (b.itinerary?.recorded_cost_cents != null || b.funding_cost != null) recordedCostPresent += 1;
}

let allSaleSum = 0;
let allNonzero = 0;
let allZero = 0;
let allNull = 0;
for (const b of bookings) {
  if (String(b.status || '').toLowerCase() === 'cancelled') continue;
  const s = saleOf(b);
  if (s == null) allNull += 1;
  else {
    allSaleSum += s;
    if (s === 0) allZero += 1;
    else allNonzero += 1;
  }
}

const today = new Date().toISOString().slice(0, 10);
const mtd = monthToDate(today);
let mtdSale = 0;
let mtdCount = 0;
let mtdIncomplete = 0;
let mtdSheetSale = 0;
let mtdSheetCount = 0;
let yearSale = 0;
let yearCount = 0;
const monthBuckets = new Map();
for (const b of bookings) {
  if (String(b.status || '').toLowerCase() === 'cancelled') continue;
  const d = activityDate(b);
  const s = saleOf(b);
  if (d && inRange(d, mtd)) {
    if (s == null) mtdIncomplete += 1;
    else {
      mtdSale += s;
      mtdCount += 1;
      if (sheetIds.has(b.id)) {
        mtdSheetSale += s;
        mtdSheetCount += 1;
      }
    }
  }
  if (s != null && d && d.startsWith('2026-')) {
    yearSale += s;
    yearCount += 1;
    const ym = d.slice(0, 7);
    monthBuckets.set(ym, (monthBuckets.get(ym) || 0) + s);
  }
}

const draftSaleSum = sheetDrafts.reduce((acc, d) => {
  const s = d?.entry?.sale_cents;
  return acc + (Number.isFinite(Number(s)) ? Number(s) : 0);
}, 0);

const report = {
  measured_at: new Date().toISOString(),
  host: base,
  today,
  health_bookings_total: bookings.length,
  payments_total: Array.isArray(state.payments) ? state.payments.length : null,
  drafts_total: drafts.length,
  sheet: {
    bookings_by_historical_sources: sheetBookings.length,
    bookings_by_channel: sheetByChannel.length,
    bookings_union: sheetUnion.length,
    drafts_missing_dates_like: sheetDrafts.length,
    draft_sale_sum_cents: draftSaleSum,
    draft_sale_sum_usd: (draftSaleSum / 100).toFixed(2),
    sale_sum_cents: saleSum,
    sale_sum_usd: (saleSum / 100).toFixed(2),
    nonzero,
    zero,
    null_sale: nullSale,
    cost_incomplete_count: incompleteCost,
    missing_dates_flag_on_itin: missingDatesFlag,
    recorded_or_funding_cost_present: recordedCostPresent,
    union_plus_drafts: sheetUnion.length + sheetDrafts.length,
    union_plus_drafts_sale_cents: saleSum + draftSaleSum,
  },
  all_noncancelled: {
    sale_sum_cents: allSaleSum,
    sale_sum_usd: (allSaleSum / 100).toFixed(2),
    nonzero: allNonzero,
    zero: allZero,
    null_sale: allNull,
  },
  dashboard_mtd: {
    period: mtd,
    manual_mtd_sale_cents: mtdSale,
    manual_mtd_sale_usd: (mtdSale / 100).toFixed(2),
    manual_mtd_count_with_sale: mtdCount,
    manual_mtd_incomplete_sale: mtdIncomplete,
    manual_mtd_sheet_sale_cents: mtdSheetSale,
    manual_mtd_sheet_count: mtdSheetCount,
    year_2026_sale_cents: yearSale,
    year_2026_sale_usd: (yearSale / 100).toFixed(2),
    year_2026_count: yearCount,
    month_buckets_usd: Object.fromEntries(
      [...monthBuckets.entries()]
        .sort()
        .map(([k, v]) => [k, (v / 100).toFixed(2)]),
    ),
  },
  acceptance: {
    rows: 783,
    nonzero: 772,
    zero: 11,
    sum_cents: 105311099,
    sum_usd: '1053110.99',
  },
  delta_vs_acceptance: {
    live_sheet_bookings_vs_783: sheetUnion.length - 783,
    live_sheet_plus_drafts_vs_783: sheetUnion.length + sheetDrafts.length - 783,
    live_sheet_sale_cents_vs_accept: saleSum - 105311099,
    live_sheet_sale_usd_delta: ((saleSum - 105311099) / 100).toFixed(2),
    live_sheet_plus_draft_sale_vs_accept: saleSum + draftSaleSum - 105311099,
  },
};

writeFileSync('.tmp/qa-sheet-gap-prompt1.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
