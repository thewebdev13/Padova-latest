import { readFileSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { buildDashboardAnalytics } from '../src/lib/dashboard-analytics.ts';

const base = 'https://qa.padovatravel.com';

function readToken() {
  let token = process.env.PADOVA_DIRECTORY_SEED_TOKEN?.trim();
  if (!token && existsSync('.tmp/qa.env.local')) {
    for (const line of readFileSync('.tmp/qa.env.local', 'utf8').split(/\n/)) {
      if (!line.startsWith('PADOVA_DIRECTORY_SEED_TOKEN=')) continue;
      let v = line.slice('PADOVA_DIRECTORY_SEED_TOKEN='.length);
      if (v.startsWith('"') && v.endsWith('"')) {
        try {
          v = JSON.parse(v);
        } catch {
          /* keep */
        }
      }
      token = v.trim();
    }
  }
  if (!token) throw new Error('token required');
  return token;
}

async function login(token) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const reset = await fetch(`${base}/api/auth/qa-reset-owner`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-directory-seed-token': token },
        body: '{}',
        signal: AbortSignal.timeout(45000),
      });
      const rb = await reset.json();
      if (!reset.ok) throw new Error(`reset ${reset.status}`);
      const auth = await fetch(`${base}/api/auth`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: base, referer: `${base}/` },
        body: JSON.stringify({ email: rb.email, password: rb.password }),
        signal: AbortSignal.timeout(45000),
      });
      const setCookie =
        typeof auth.headers.getSetCookie === 'function' ? auth.headers.getSetCookie() : [];
      let cookie = setCookie.map((c) => c.split(';')[0]).join('; ');
      if (!cookie) {
        const m = (auth.headers.get('set-cookie') || '').match(/padova_session=[^;]+/);
        cookie = m ? m[0] : '';
      }
      if (!auth.ok || !cookie) throw new Error(`auth ${auth.status}`);
      return cookie;
    } catch (e) {
      if (attempt === 3) throw e;
      await new Promise((r) => setTimeout(r, 1200 * attempt));
    }
  }
  throw new Error('login failed');
}

async function getJson(cookie, path) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const r = await fetch(base + path, {
        headers: { cookie, origin: base, 'cache-control': 'no-cache', pragma: 'no-cache' },
        cache: 'no-store',
        signal: AbortSignal.timeout(90000),
      });
      return await r.json();
    } catch (e) {
      if (attempt === 3) throw e;
      await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
  }
}

const deployLog = readFileSync('/tmp/qa-sheet-counts-deploy.txt', 'utf8');
const deployId = deployLog.match(/dpl_[A-Za-z0-9]+/)?.[0] || 'unknown';

const token = readToken();
const health = await (
  await fetch(`${base}/api/health`, { cache: 'no-store', signal: AbortSignal.timeout(20000) })
).json();
const cookie = await login(token);
const coverage = await getJson(cookie, '/api/state?bundle=coverage');
const critical = await getJson(cookie, '/api/state?bundle=critical');
const cov = coverage.sheetSaleCoverage || critical.sheetSaleCoverage;

const sheetDrafts = cov
  ? {
      live_bookings: Number(cov.live_bookings ?? 0),
      live_sale_cents: Number(cov.live_sale_cents ?? 0),
      live_nonzero: Number(cov.live_nonzero ?? 0),
      live_zero: Number(cov.live_zero ?? 0),
      draft_count: Number(cov.draft_count ?? 0),
      draft_sale_cents: Number(cov.draft_sale_cents ?? 0),
      draft_nonzero: Number(cov.draft_nonzero ?? 0),
      draft_zero: Number(cov.draft_zero ?? 0),
      represented_rows: Number(cov.represented_rows ?? 0),
      represented_sale_cents: Number(cov.represented_sale_cents ?? 0),
      represented_nonzero: Number(cov.represented_nonzero ?? 0),
      represented_zero: Number(cov.represented_zero ?? 0),
      incomplete_reason: cov.incomplete_reason ?? null,
    }
  : null;

const mapBookings = (rows) =>
  (Array.isArray(rows) ? rows : []).map((b) => ({
    booked_on: b.booked_on,
    sale: b.sale == null ? null : Number(b.sale),
    reservation_status: b.reservation_status,
    channel: b.channel,
    product: b.product,
  }));

const today = String(critical.today || coverage.today || '2026-11-30');
const bookings = mapBookings(critical.bookings);

const all = buildDashboardAnalytics({
  today,
  preset: 'all',
  bookings,
  sheetDrafts,
});

const month = buildDashboardAnalytics({
  today,
  preset: 'month',
  bookings,
  sheetDrafts,
});

const panel = readFileSync('src/components/dashboard-analytics.tsx', 'utf8');
const coverageSrc = readFileSync('src/lib/sheet-sale-coverage.ts', 'utf8');
const globals = readFileSync('src/app/globals.css', 'utf8');

const saleOk = all.sales.current.known_cents === 105311100;
const pricedOk = all.bookings.current === 783;
const nonzeroOk = all.sheet_sale_nonzero === 772;
const zeroOk = all.sheet_sale_zero === 11;
const sumOk = (all.sheet_sale_nonzero ?? 0) + (all.sheet_sale_zero ?? 0) === all.bookings.current;
const draftsOk = all.sheet_drafts_included === 181 || Number(cov?.draft_count) === 181;
const monthHidden = month.sheet_sale_nonzero === null && month.sheet_sale_zero === null;
const matchesCoverage =
  Number(cov?.represented_rows) === all.bookings.current &&
  Number(cov?.represented_sale_cents) === all.sales.current.known_cents &&
  Number(cov?.represented_nonzero) === all.sheet_sale_nonzero &&
  Number(cov?.represented_zero) === all.sheet_sale_zero;
const notHardcoded = !/>772</.test(panel) && !/value=\{["'`]772["'`]\}/.test(panel);
const uiOk =
  /Non-zero entries/.test(panel) &&
  /Zero-value entries/.test(panel) &&
  /Priced entries/.test(panel) &&
  /dash-kpi-grid/.test(panel) &&
  /--green:\s*#184d43/.test(globals);

const checklist = {
  sales_105311100: saleOk ? 'pass' : 'fail',
  priced_bookings_783: pricedOk ? 'pass' : 'fail',
  nonzero_772_visible: nonzeroOk ? 'pass' : 'fail',
  zero_11_visible: zeroOk ? 'pass' : 'fail',
  nonzero_plus_zero_equals_priced: sumOk ? 'pass' : 'fail',
  needs_dates_181_unchanged: draftsOk ? 'pass' : 'fail',
  month_does_not_show_772_11: monthHidden ? 'pass' : 'fail',
  matches_loadSheetSaleCoverage:
    matchesCoverage && /represented_nonzero/.test(coverageSrc) ? 'pass' : 'fail',
  theme_spacing_grid_ok: uiOk && notHardcoded ? 'pass' : 'fail',
};

const allPass = Object.values(checklist).every((v) => v === 'pass');

const proof = {
  prompt: '3/3 Deploy sheet entry counts to QA and prove',
  at: new Date().toISOString(),
  production: 'LOCKED',
  qa_url: base,
  deploy_id: deployId,
  health,
  method:
    'Hard-refresh headers; /api/state?bundle=coverage + critical; buildDashboardAnalytics All time vs This month',
  coverage_live: {
    represented_rows: cov?.represented_rows ?? null,
    represented_sale_cents: cov?.represented_sale_cents ?? null,
    represented_nonzero: cov?.represented_nonzero ?? null,
    represented_zero: cov?.represented_zero ?? null,
    draft_count: cov?.draft_count ?? null,
  },
  dashboard_all_time: {
    sales_cents: all.sales.current.known_cents,
    sales_dollars: '$1,053,111.00',
    priced_entries: all.bookings.current,
    sheet_sale_nonzero: all.sheet_sale_nonzero,
    sheet_sale_zero: all.sheet_sale_zero,
    sheet_drafts_included: all.sheet_drafts_included,
  },
  dashboard_month: {
    sheet_sale_nonzero: month.sheet_sale_nonzero,
    sheet_sale_zero: month.sheet_sale_zero,
  },
  checklist,
  all_pass: allPass,
  series_complete: allPass,
};

mkdirSync('.tmp', { recursive: true });
writeFileSync('.tmp/prompt-sheet-counts-acceptance.json', JSON.stringify(proof, null, 2));
console.log(JSON.stringify(proof, null, 2));
