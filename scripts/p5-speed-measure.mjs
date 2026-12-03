/**
 * Prompt 5/8 — cold login → Dashboard → Bookings → New booking performance.
 * Usage: node scripts/p5-speed-measure.mjs [--label before|after] [--runs 3]
 */
import { readFileSync, mkdirSync, writeFileSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = process.env.PADOVA_BASE || 'http://127.0.0.1:3000';
const label = (() => {
  const i = process.argv.indexOf('--label');
  return i >= 0 ? process.argv[i + 1] : 'run';
})();
const runs = (() => {
  const i = process.argv.indexOf('--runs');
  return i >= 0 ? Math.max(1, Number(process.argv[i + 1]) || 3) : 3;
})();
const outPath = path.resolve(`.tmp/p5-speed-${label}.json`);
mkdirSync(path.dirname(outPath), { recursive: true });
const creds = JSON.parse(readFileSync('.data/ui-qa/local-owner.json', 'utf8'));
const CHROME =
  process.env.PUPPETEER_EXECUTABLE_PATH ||
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

function median(nums) {
  const a = [...nums].sort((x, y) => x - y);
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : Math.round((a[m - 1] + a[m]) / 2);
}

function fieldBytes(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj || {})) {
    out[k] = Buffer.byteLength(JSON.stringify(v ?? null), 'utf8');
  }
  return Object.entries(out)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 25)
    .map(([k, bytes]) => ({ key: k, bytes }));
}

async function loginCookies(page) {
  const loginRes = await page.evaluate(
    async ({ base, email, password }) => {
      const t0 = performance.now();
      const r = await fetch(`${base}/api/auth`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: base },
        credentials: 'include',
        body: JSON.stringify({ email, password }),
      });
      const text = await r.text();
      return { status: r.status, text, ms: Math.round(performance.now() - t0) };
    },
    { base, email: creds.email, password: creds.password },
  );
  if (loginRes.status !== 200) throw new Error(`login ${loginRes.status}: ${loginRes.text}`);
  return loginRes;
}

async function oneColdRun(runIndex) {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--window-size=1440,900'],
    defaultViewport: { width: 1440, height: 900 },
  });
  const page = await browser.newPage();
  page.setDefaultTimeout(120000);

  const longTasks = [];
  const stateCalls = [];
  await page.evaluateOnNewDocument(() => {
    window.__p5 = { longTasks: [], stateCalls: [] };
    try {
      const obs = new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          if (e.entryType === 'longtask') {
            window.__p5.longTasks.push({
              start: Math.round(e.startTime),
              duration: Math.round(e.duration),
            });
          }
        }
      });
      obs.observe({ entryTypes: ['longtask'] });
    } catch {
      /* older chrome */
    }
    const orig = window.fetch;
    window.fetch = async function (input, init) {
      const url = typeof input === 'string' ? input : input?.url || '';
      const t0 = performance.now();
      const res = await orig.apply(this, arguments);
      if (/\/api\/state/.test(url)) {
        const clone = res.clone();
        let bytes = 0;
        try {
          const buf = await clone.arrayBuffer();
          bytes = buf.byteLength;
        } catch {
          /* ignore */
        }
        window.__p5.stateCalls.push({
          url,
          status: res.status,
          ms: Math.round(performance.now() - t0),
          bytes,
          at: Math.round(performance.now()),
        });
      }
      return res;
    };
  });

  const navTTFB = { home: null, dashboard: null };
  page.on('response', async (res) => {
    try {
      const u = res.url();
      if (u === base + '/' || u === base) {
        const t = res.timing?.();
        navTTFB.home = {
          status: res.status(),
          ttfb_ms: t ? Math.round(t.receiveHeadersEnd) : null,
        };
      }
    } catch {
      /* ignore */
    }
  });

  await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
  const login = await loginCookies(page);

  const dashNavStart = Date.now();
  await page.goto(base + '/w/dashboard', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () =>
      document.querySelector('.sidebar') &&
      (/Sales|Priced|Dashboard|All-time/i.test(document.body.innerText) ||
        document.querySelector('.metric-value')),
    { timeout: 90000 },
  );
  // Wait critical ready (boot phase or bookings present)
  await page.waitForFunction(
    () => {
      const t = document.body.innerText || '';
      return (
        /\$1,053,111|1,053,111|Priced\s*783|783 priced/i.test(t) ||
        document.querySelectorAll('.dash-tx-row, .metric-value').length > 2
      );
    },
    { timeout: 90000 },
  );
  const dashboardInteractiveMs = Date.now() - dashNavStart;
  await new Promise((r) => setTimeout(r, 400));

  // Bookings
  const bookStart = Date.now();
  await page.goto(base + '/w/transactions', { waitUntil: 'domcontentloaded' });
  const bookingsFirstPaintMs = await page
    .waitForFunction(
      () =>
        document.querySelector('.booking-table-home tbody tr, .intake-draft-card, .list-empty') ||
        /No bookings/i.test(document.body.innerText),
      { timeout: 90000 },
    )
    .then(() => Date.now() - bookStart)
    .catch(() => null);
  const bookingsBlankMs = bookingsFirstPaintMs;
  await new Promise((r) => setTimeout(r, 500));

  // SPA tab switch Bookings → should reuse critical (no deferred)
  await page.goto(base + '/w/dashboard', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelector('.sidebar'), { timeout: 60000 });
  await new Promise((r) => setTimeout(r, 400));
  const spaStateBefore = await page.evaluate(() => window.__p5.stateCalls.length);
  const spaBookingsMs = await page.evaluate(async () => {
    const t0 = performance.now();
    const btn = [...document.querySelectorAll('.nav-item, button, a')].find((el) =>
      /^Bookings\b/i.test((el.textContent || '').replace(/\s+/g, ' ').trim()),
    );
    if (!btn) return { ok: false, reason: 'no Bookings nav' };
    btn.click();
    await new Promise((resolve) => {
      const start = performance.now();
      const tick = () => {
        if (
          document.querySelector('.booking-table-home tbody tr, .intake-draft-card') ||
          /No bookings/i.test(document.body.innerText)
        )
          return resolve();
        if (performance.now() - start > 15000) return resolve();
        requestAnimationFrame(tick);
      };
      tick();
    });
    return { ok: true, ms: Math.round(performance.now() - t0) };
  });
  await new Promise((r) => setTimeout(r, 200));
  const spaStateAfter = await page.evaluate(() => window.__p5.stateCalls.length);
  const spa_state_calls = spaStateAfter - spaStateBefore;

  // Search keystroke — count /api/state during typing
  const stateBeforeSearch = await page.evaluate(() => window.__p5.stateCalls.length);
  const searchLatency = await page.evaluate(async () => {
    const input = document.querySelector('#bookings-search, input[aria-label*="Search booking" i], .directory-search input, input[type="search"]');
    if (!input) return { ok: false, reason: 'no search input' };
    input.focus();
    const times = [];
    for (const ch of 'polter') {
      const t0 = performance.now();
      input.value = (input.value || '') + ch;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      times.push(Math.round(performance.now() - t0));
    }
    return { ok: true, perKeyMs: times, maxMs: Math.max(...times) };
  });
  await new Promise((r) => setTimeout(r, 300));
  const stateAfterSearch = await page.evaluate(() => window.__p5.stateCalls.length);
  const state_calls_during_type = stateAfterSearch - stateBeforeSearch;

  // Clear search
  await page.evaluate(() => {
    const input = document.querySelector('#bookings-search, input[type="search"]');
    if (input) {
      input.value = '';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });

  // New booking keystroke
  await page.goto(base + '/w/new-booking', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => document.querySelector('.booking-entry, form, input') && document.querySelector('.sidebar'),
    { timeout: 90000 },
  );
  await new Promise((r) => setTimeout(r, 600));
  const stateBeforeNb = await page.evaluate(() => window.__p5.stateCalls.length);
  const newBookingKeystroke = await page.evaluate(async () => {
    const candidates = [
      ...document.querySelectorAll(
        'input[aria-label*="Customer" i], input[placeholder*="Customer" i], .search-select-control input, .booking-entry input[type="text"]',
      ),
    ].filter((el) => el.offsetParent !== null);
    const input = candidates[0];
    if (!input) return { ok: false, reason: 'no input' };
    input.focus();
    const times = [];
    for (const ch of 'test') {
      const t0 = performance.now();
      input.value = (input.value || '') + ch;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      times.push(Math.round(performance.now() - t0));
    }
    return { ok: true, perKeyMs: times, maxMs: Math.max(...times) };
  });
  await new Promise((r) => setTimeout(r, 400));
  const stateAfterNb = await page.evaluate(() => window.__p5.stateCalls.length);
  const new_booking_state_during_type = stateAfterNb - stateBeforeNb;

  const p5 = await page.evaluate(() => ({
    longTasks: window.__p5.longTasks,
    stateCalls: window.__p5.stateCalls,
  }));

  const bundles = {};
  for (const c of p5.stateCalls) {
    const m = String(c.url).match(/bundle=([a-z]+)/);
    const key = m ? m[1] : /type=/.test(c.url) ? 'detail' : /revision=/.test(c.url) ? 'revision' : 'other';
    if (!bundles[key]) bundles[key] = { calls: 0, bytes: 0, ms: [] };
    bundles[key].calls += 1;
    bundles[key].bytes += c.bytes || 0;
    bundles[key].ms.push(c.ms);
  }
  for (const k of Object.keys(bundles)) {
    bundles[k].median_ms = median(bundles[k].ms);
    bundles[k].max_ms = Math.max(...bundles[k].ms);
  }

  // Server-side size probe with cookies (same session)
  const sizeProbe = await page.evaluate(async (base) => {
    const out = {};
    for (const b of ['coverage', 'critical', 'deferred']) {
      const t0 = performance.now();
      const r = await fetch(`${base}/api/state?bundle=${b}`, { cache: 'no-store', credentials: 'include' });
      const buf = await r.arrayBuffer();
      const json = JSON.parse(new TextDecoder().decode(buf));
      const keys = {};
      for (const [k, v] of Object.entries(json)) {
        const n = Array.isArray(v) ? v.length : v && typeof v === 'object' ? Object.keys(v).length : null;
        keys[k] = {
          bytes: new TextEncoder().encode(JSON.stringify(v ?? null)).length,
          len: n,
        };
      }
      const nonemptyModules = ['movements', 'journal', 'assets', 'commissions', 'referrals', 'referralOrganizations', 'programs']
        .filter((k) => Array.isArray(json[k]) && json[k].length > 0);
      out[b] = {
        status: r.status,
        bytes: buf.byteLength,
        ms: Math.round(performance.now() - t0),
        snapshot_wire: json.snapshot_wire || null,
        snapshot_bundle: json.snapshot_bundle || null,
        bookings: Array.isArray(json.bookings) ? json.bookings.length : 0,
        parties: Array.isArray(json.parties) ? json.parties.length : 0,
        payments: Array.isArray(json.payments) ? json.payments.length : 0,
        nonempty_modules: nonemptyModules,
        top_fields: Object.entries(keys)
          .sort((a, b) => b[1].bytes - a[1].bytes)
          .slice(0, 12)
          .map(([k, v]) => ({ key: k, bytes: v.bytes, len: v.len })),
      };
      if (b === 'critical' && Array.isArray(json.bookings) && json.bookings[0]) {
        const sample = json.bookings[0];
        const itin = sample.itinerary || {};
        out.critical_booking_sample_keys = Object.keys(sample);
        out.critical_itinerary_keys = Object.keys(itin);
        out.critical_operational_entry_keys = itin.operational_entry
          ? Object.keys(itin.operational_entry)
          : [];
      }
    }
    return out;
  }, base);

  // Bookings page must not have pulled partnerships/accounting inventories into critical
  const bookingsPageDeferred = p5.stateCalls.some((c) => /bundle=deferred/.test(c.url));

  const result = {
    run: runIndex,
    login_ms: login.ms,
    dashboard_interactive_ms: dashboardInteractiveMs,
    bookings_first_paint_ms: bookingsBlankMs,
    spa_bookings: { ...spaBookingsMs, state_calls: spa_state_calls },
    search: { ...searchLatency, state_calls_during_type },
    new_booking: { ...newBookingKeystroke, state_calls_during_type: new_booking_state_during_type },
    long_tasks: p5.longTasks,
    long_task_count: p5.longTasks.length,
    long_task_max_ms: p5.longTasks.length ? Math.max(...p5.longTasks.map((t) => t.duration)) : 0,
    bundles_from_nav: bundles,
    size_probe: sizeProbe,
    bookings_triggered_deferred: bookingsPageDeferred,
    nav_ttfb: navTTFB,
  };

  await browser.close();
  return result;
}

const runsOut = [];
for (let i = 1; i <= runs; i++) {
  console.error(`run ${i}/${runs}…`);
  const r = await oneColdRun(i);
  runsOut.push(r);
  console.error(
    `  critical=${r.size_probe.critical?.bytes}B/${r.size_probe.critical?.ms}ms dash=${r.dashboard_interactive_ms}ms book=${r.bookings_first_paint_ms}ms search_state=${r.search.state_calls_during_type}`,
  );
}

const report = {
  label,
  at: new Date().toISOString(),
  production: 'LOCKED',
  base,
  runs: runsOut,
  median: {
    dashboard_interactive_ms: median(runsOut.map((r) => r.dashboard_interactive_ms)),
    bookings_first_paint_ms: median(
      runsOut.map((r) => r.bookings_first_paint_ms).filter((n) => n != null),
    ),
    critical_bytes: median(runsOut.map((r) => r.size_probe.critical?.bytes || 0)),
    critical_ms: median(runsOut.map((r) => r.size_probe.critical?.ms || 0)),
    coverage_bytes: median(runsOut.map((r) => r.size_probe.coverage?.bytes || 0)),
    coverage_ms: median(runsOut.map((r) => r.size_probe.coverage?.ms || 0)),
    deferred_bytes: median(runsOut.map((r) => r.size_probe.deferred?.bytes || 0)),
    search_max_key_ms: median(runsOut.map((r) => r.search.maxMs || 0)),
    new_booking_max_key_ms: median(runsOut.map((r) => r.new_booking.maxMs || 0)),
    long_task_max_ms: median(runsOut.map((r) => r.long_task_max_ms)),
    spa_bookings_ms: median(
      runsOut.map((r) => r.spa_bookings?.ms).filter((n) => n != null),
    ),
  },
  pass_checks: {
    search_state_calls_during_type_zero: runsOut.every((r) => r.search.state_calls_during_type === 0),
    bookings_no_deferred_on_path: runsOut.every((r) => !r.bookings_triggered_deferred),
    critical_modules_empty: runsOut.every(
      (r) => (r.size_probe.critical?.nonempty_modules || []).length === 0,
    ),
    spa_bookings_no_state_refetch: runsOut.every((r) => (r.spa_bookings?.state_calls || 0) === 0),
  },
  critical_top_fields: runsOut[0]?.size_probe.critical?.top_fields || [],
  notes: [
    'TTFB for /api/state captured in size_probe.*.ms (request start→body).',
    'Bookings must stay on critical — partnerships/accounting only via deferred on those routes.',
  ],
};

writeFileSync(outPath, JSON.stringify(report, null, 2));
console.log(JSON.stringify({ outPath, median: report.median, pass_checks: report.pass_checks }, null, 2));
