/**
 * Feedback #9 — Bookings list HTML entities (local).
 * Names with & < > quotes / accents must show as typed (same as Dashboard).
 * Artifacts: .data/ui-feedback1-html-entities/
 */
import { readFileSync, mkdirSync, writeFileSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'http://127.0.0.1:3000';
const out = path.resolve('.data/ui-feedback1-html-entities');
mkdirSync(out, { recursive: true });
const creds = JSON.parse(readFileSync('.data/ui-qa/local-owner.json', 'utf8'));

const HOTEL_NAME = 'Marriott & Spa <Miami>';
const FLIGHT_ROUTE = 'TLV ✈ ATH · “mañana” trip';
const SCRIPT_SUMMARY = 'QA F1#9 <script>alert(1)</script> entities';

const cases = [];
const record = (id, expected, ok, detail = {}) => {
  // Keep `id` as the case key (detail may include booking ids).
  cases.push({ id, expected, ok: Boolean(ok), detail });
};

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=1440,1200'],
  defaultViewport: { width: 1440, height: 1200 },
});
const page = await browser.newPage();
page.setDefaultTimeout(90000);

async function shot(name) {
  const file = path.join(out, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  return file;
}

async function login() {
  await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
  const res = await page.evaluate(
    async ({ base, email, password }) => {
      const r = await fetch(`${base}/api/auth`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: base },
        credentials: 'include',
        body: JSON.stringify({ email, password }),
      });
      return { status: r.status, text: await r.text() };
    },
    { base, email: creds.email, password: creds.password },
  );
  if (res.status !== 200) throw new Error(`login ${res.status}: ${res.text}`);
  await page.goto(base + '/w/dashboard', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelector('.sidebar'), { timeout: 60000 });
  await new Promise((r) => setTimeout(r, 600));
}

async function cmd(kind, data) {
  return page.evaluate(
    async (k, d) => {
      const r = await fetch('/api/commands', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: crypto.randomUUID(), kind: k, data: d }),
      });
      const body = await r.json().catch(() => ({}));
      const result = body.result && typeof body.result === 'object' ? body.result : body;
      return {
        ok: r.ok,
        status: r.status,
        error: body.error || null,
        id: result?.id || body.result?.id || null,
        code: result?.code || body.result?.code || null,
        summary: result?.summary || body.result?.summary || null,
        body,
      };
    },
    kind,
    data,
  );
}

function analyze(text) {
  const t = String(text || '');
  return {
    text: t.slice(0, 280),
    hasLtEntity: /&lt;/.test(t),
    hasAmpEntity: /&amp;/.test(t),
    hasGtEntity: /&gt;/.test(t),
    hasLiteralLtGt: /</.test(t) || />/.test(t),
    hasLiteralAmp: /&/.test(t) && !/&amp;/.test(t),
  };
}

try {
  await login();

  const stamp = Date.now().toString(36);
  const today = new Date().toISOString().slice(0, 10);

  const party = await cmd('party', {
    kind: 'person',
    name: `QA F1#9 Customer ${stamp}`,
    roles: ['customer'],
  });
  if (!party.ok || !party.id) throw new Error(`party failed: ${party.error || party.status}`);

  const hotel = await cmd('booking', {
    customer_id: party.id,
    product: 'Hotel',
    channel: 'Direct',
    summary: `Hotel · ${HOTEL_NAME}`,
    booked_on: today,
    travel_start: today,
    travel_end: today,
    sale: 10000,
    travel_components_input: [
      {
        product: 'Hotel',
        summary: HOTEL_NAME,
        travel_start: today,
        travel_end: today,
        details: { hotel_name: HOTEL_NAME, location: HOTEL_NAME },
      },
    ],
    operational: { version: 1, sale_known: true, components: [] },
  });
  const flight = await cmd('booking', {
    customer_id: party.id,
    product: 'Flight',
    channel: 'GDS',
    summary: `Flight · ${FLIGHT_ROUTE}`,
    booked_on: today,
    travel_start: today,
    travel_end: today,
    sale: 20000,
    travel_components_input: [
      {
        product: 'Flight',
        summary: FLIGHT_ROUTE,
        travel_start: today,
        travel_end: today,
        details: { trip_type: 'One Way', route: FLIGHT_ROUTE },
      },
    ],
    operational: { version: 1, sale_known: true, components: [] },
  });
  const scriptBk = await cmd('booking', {
    customer_id: party.id,
    product: 'Flight',
    channel: 'GDS',
    summary: SCRIPT_SUMMARY,
    booked_on: today,
    travel_start: today,
    travel_end: today,
    sale: 1000,
    travel_components_input: [
      {
        product: 'Flight',
        summary: SCRIPT_SUMMARY,
        travel_start: today,
        travel_end: today,
        details: { trip_type: 'One Way', route: SCRIPT_SUMMARY },
      },
    ],
    operational: { version: 1, sale_known: true, components: [] },
  });

  record('seed_hotel', 'Create hotel with & and <>', hotel.ok && hotel.id, {
    id: hotel.id,
    code: hotel.code,
    summary: hotel.summary,
    error: hotel.error,
  });
  record('seed_flight', 'Create flight with quotes/accents', flight.ok && flight.id, {
    id: flight.id,
    code: flight.code,
    summary: flight.summary,
    error: flight.error,
  });
  record('seed_script', 'Create booking with <script> in summary', scriptBk.ok && scriptBk.id, {
    id: scriptBk.id,
    code: scriptBk.code,
    summary: scriptBk.summary,
    error: scriptBk.error,
  });

  // Reload Bookings list so API rows appear.
  await page.goto(base + `/w/transactions?r=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => Boolean(document.querySelector('.booking-table-home, .transactions-page, .sidebar')),
    { timeout: 90000 },
  );
  await new Promise((r) => setTimeout(r, 1500));

  // Bookings page filter only (never the global workspace search).
  const pageSearch = await page.$('#bookings-search');
  if (pageSearch) {
    await pageSearch.click({ clickCount: 3 });
    await page.keyboard.press('Backspace');
    await pageSearch.type(`F1#9 ${stamp}`, { delay: 8 });
  }
  await new Promise((r) => setTimeout(r, 1200));
  await page.keyboard.press('Escape');
  await page.evaluate(() => {
    const table = document.querySelector('.booking-table-home');
    table?.scrollIntoView({ block: 'start' });
  });
  await new Promise((r) => setTimeout(r, 400));

  const list = await page.evaluate(() => {
    const trips = [...document.querySelectorAll('.booking-home-trip')].map((el) => ({
      text: (el.textContent || '').replace(/\s+/g, ' ').trim(),
      html: el.innerHTML,
    }));
    return {
      trips,
      bodyHasLtEntity: /&lt;/.test(document.body.innerText || ''),
      bodyHasAmpEntity: /&amp;/.test(document.body.innerText || ''),
    };
  });
  await shot('01-bookings-list');

  const hotelRow = list.trips.find((t) => /Marriott/i.test(t.text));
  const flightRow = list.trips.find((t) => /mañana|TLV/i.test(t.text));
  const scriptRow = list.trips.find((t) => /script/i.test(t.text) || /F1#9/i.test(t.text));

  record(
    'list_marriott_amp_brackets',
    'Marriott & Spa <Miami> shows & and <> not entities',
    Boolean(hotelRow) &&
      /Marriott & Spa/.test(hotelRow.text) &&
      /<Miami>/.test(hotelRow.text) &&
      !/&amp;|&lt;|&gt;/.test(hotelRow.text),
    hotelRow ? analyze(hotelRow.text) : { reason: 'row missing', trips: list.trips.slice(0, 8) },
  );

  record(
    'list_flight_quotes_accents',
    'Flight route shows curly quotes and ñ',
    Boolean(flightRow) &&
      /mañana/i.test(flightRow.text) &&
      !/&amp;|&lt;|&gt;|&quot;|&#39;/.test(flightRow.text),
    flightRow ? analyze(flightRow.text) : { reason: 'row missing', trips: list.trips.slice(0, 8) },
  );

  const bracketRow = scriptRow || hotelRow;
  record(
    'list_script_literal_brackets',
    '<script> or <> shows literal brackets, not &lt; &gt; in textContent',
    Boolean(bracketRow) &&
      (/</.test(bracketRow.text) || />/.test(bracketRow.text)) &&
      !/&lt;|&gt;/.test(bracketRow.text),
    bracketRow
      ? { ...analyze(bracketRow.text), html: bracketRow.html.slice(0, 220), via: scriptRow ? 'script' : 'hotel' }
      : { reason: 'no bracket row' },
  );
  record(
    'list_xss_text_safe',
    'Trip cell HTML has no live <script> element (React escaped once in markup)',
    Boolean(bracketRow) && !/<script[\s>]/i.test(bracketRow.html),
    { html: bracketRow?.html?.slice(0, 220) },
  );

  // Dashboard recent / travel should also show literals.
  await page.goto(base + `/w/dashboard?r=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelector('.sidebar'), { timeout: 60000 });
  await new Promise((r) => setTimeout(r, 1200));
  const dash = await page.evaluate((needles) => {
    const nodes = [
      ...document.querySelectorAll(
        '.dash-tx-main strong, .travel-item strong, .dashboard-trip strong, strong',
      ),
    ];
    const texts = nodes.map((n) => (n.textContent || '').replace(/\s+/g, ' ').trim());
    const hit = texts.find((t) => needles.some((n) => t.includes(n) || new RegExp(n, 'i').test(t)));
    return { hit: hit || null, sample: texts.filter(Boolean).slice(0, 12) };
  }, ['Marriott', 'mañana', 'script', 'F1#9', '<Miami>']);
  await shot('02-dashboard');

  record(
    'dashboard_literal_chars',
    'Dashboard shows typed & / <> / accents (not entity garbage)',
    Boolean(dash.hit) && !/&lt;|&amp;|&gt;/.test(dash.hit),
    { hit: dash.hit, sample: dash.sample },
  );

  if (hotelRow && dash.hit) {
    record(
      'bookings_matches_dashboard',
      'Bookings list and Dashboard both show literals (PDF #9)',
      !/&lt;|&amp;|&gt;/.test(hotelRow.text) && !/&lt;|&amp;|&gt;/.test(dash.hit),
      { list: hotelRow.text, dash: dash.hit },
    );
  } else {
    record(
      'bookings_matches_dashboard',
      'Bookings list and Dashboard both show literals (PDF #9)',
      Boolean(hotelRow) && !/&lt;|&amp;|&gt;/.test(hotelRow?.text || ''),
      { list: hotelRow?.text, dash },
    );
  }

  const pass = cases.every((c) => c.ok);
  const result = {
    pass,
    base,
    cases,
    seeded: { hotel, flight, scriptBk, partyId: party.id },
    listTrips: list.trips,
    dash,
    at: new Date().toISOString(),
  };
  writeFileSync(path.join(out, 'result.json'), JSON.stringify(result, null, 2));
  console.log(
    JSON.stringify(
      { pass, failed: cases.filter((c) => !c.ok).map((c) => c.id), trips: list.trips },
      null,
      2,
    ),
  );
  await browser.close();
  process.exit(pass ? 0 : 1);
} catch (err) {
  writeFileSync(
    path.join(out, 'result.json'),
    JSON.stringify({ pass: false, error: String(err?.stack || err) }, null, 2),
  );
  console.error(err);
  await browser.close().catch(() => {});
  process.exit(1);
}
