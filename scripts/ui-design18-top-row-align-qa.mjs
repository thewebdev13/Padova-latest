/**
 * Prompt 18 — Top row align like PDF SAMPLE (#1 layout).
 * Artifacts: .data/ui-design-18/ → feedbak2-dec/evidence/design-18/
 *
 * Usage: node scripts/ui-design18-top-row-align-qa.mjs [--deploy-id dpl_XXX]
 */
import { readFileSync, mkdirSync, writeFileSync, cpSync, existsSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'https://qa.padovatravel.com';
const args = process.argv.slice(2);
function arg(name, fallback = '') {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
}
const deployId = arg('--deploy-id', '');
const out = path.resolve('.data/ui-design-18');
const pack = '/Applications/MAMP/htdocs/testdo/feedbak2-dec/evidence/design-18';
mkdirSync(out, { recursive: true });
mkdirSync(pack, { recursive: true });

const creds = JSON.parse(readFileSync('.data/ui-qa/qa-owner.json', 'utf8'));
const CHROME =
  process.env.PUPPETEER_EXECUTABLE_PATH ||
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const rows = [];
const record = (id, expected, ok, detail = {}) => {
  const row = {
    id,
    expected,
    result: ok ? 'PASS' : 'FAIL',
    ok: Boolean(ok),
    proof: detail.shot || null,
    notes: detail.notes || '',
  };
  rows.push(row);
  console.log(`${row.result} ${id}${row.notes ? ' — ' + String(row.notes).slice(0, 220) : ''}`);
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=1440,1000'],
  defaultViewport: { width: 1440, height: 1000 },
});
const page = await browser.newPage();
page.setDefaultTimeout(90000);

async function shot(name) {
  const file = path.join(out, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  return path.relative(process.cwd(), file);
}

async function login() {
  await page.goto(base + '/', { waitUntil: 'domcontentloaded', timeout: 120000 });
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
  await page.goto(base + '/w/dashboard', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => document.querySelector('.sidebar'), { timeout: 180000 });
  await sleep(400);
}

async function goNew() {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await page.goto(base + '/w/new-booking', {
        waitUntil: 'domcontentloaded',
        timeout: 120000,
      });
      await page.waitForSelector('.booking-mock-people-row', { timeout: 180000 });
      await sleep(700);
      return;
    } catch (err) {
      if (attempt === 2) throw err;
      await sleep(1200);
    }
  }
}

async function clickType(label) {
  return page.evaluate((text) => {
    const button = [...document.querySelectorAll('.booking-mock-type-seg')].find(
      (el) => (el.textContent || '').replace(/\s+/g, ' ').trim() === text,
    );
    if (!button) return false;
    button.click();
    return true;
  }, label);
}

async function measurePeopleRow() {
  return page.evaluate(() => {
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), left: Math.round(r.left), h: Math.round(r.height) };
    };
    const cust = document.querySelector('.booking-mock-customer');
    const trav = document.querySelector('.booking-mock-travelers');
    const route = document.querySelector('.booking-mock-route');
    const head =
      route?.querySelector('.booking-mock-route-head') || route?.querySelector(':scope > label');
    const labels = {
      c: box(cust?.querySelector('label')),
      t: box(trav?.querySelector(':scope > label')),
      r: box(head),
    };
    const controls = {
      c: box(cust?.querySelector('.search-select-control, [role=combobox]')),
      t: box(trav?.querySelector('.booking-mock-traveler-control')),
      r: box(
        route?.querySelector(
          '.booking-mock-route-pick, .search-select-control, :scope > input, .flight-trip-segment',
        ),
      ),
    };
    const labelDelta =
      Math.max(labels.c?.top ?? 0, labels.t?.top ?? 0, labels.r?.top ?? 0) -
      Math.min(labels.c?.top ?? 0, labels.t?.top ?? 0, labels.r?.top ?? 0);
    const ctrlDelta =
      Math.max(controls.c?.top ?? 0, controls.t?.top ?? 0, controls.r?.top ?? 0) -
      Math.min(controls.c?.top ?? 0, controls.t?.top ?? 0, controls.r?.top ?? 0);
    return {
      labels,
      controls,
      labelDelta,
      ctrlDelta,
      headHasChips: Boolean(route?.querySelector('.booking-mock-route-head .flight-trip-type')),
      chipCount: document.querySelectorAll('.booking-mock-traveler-control .traveler-chip').length,
      columnTops: {
        c: box(cust)?.top,
        t: box(trav)?.top,
        r: box(route)?.top,
      },
      typeOn: [...document.querySelectorAll('.booking-mock-type-seg.on, .booking-mock-type-seg[aria-pressed="true"]')]
        .map((el) => (el.textContent || '').trim())
        .filter(Boolean),
    };
  });
}

try {
  await login();
  await goNew();
  await clickType('Flight');
  await sleep(500);

  // Crop people row for SAMPLE side-by-side feel
  const flight = await measurePeopleRow();
  const flightShot = await shot('01-flight-simple-aligned');
  const flightOk =
    flight.labelDelta <= 1 &&
    flight.ctrlDelta <= 1 &&
    flight.headHasChips &&
    Boolean(flight.controls.r);
  record(
    'flight-simple-vs-sample',
    'Columns aligned (labels + From/To with Customer/Travelers; chips in Route head)',
    flightOk,
    {
      shot: flightShot,
      notes: JSON.stringify({
        labelDelta: flight.labelDelta,
        ctrlDelta: flight.ctrlDelta,
        headHasChips: flight.headHasChips,
        labels: flight.labels,
        controls: flight.controls,
      }),
    },
  );

  await clickType('Hotel');
  await sleep(500);
  const hotel = await measurePeopleRow();
  const hotelShot = await shot('02-hotel-guests-property');
  const hotelOk = hotel.labelDelta <= 1 && hotel.ctrlDelta <= 1 && !hotel.headHasChips;
  record('hotel-guests-property', 'Guests + Property aligned', hotelOk, {
    shot: hotelShot,
    notes: JSON.stringify({
      labelDelta: hotel.labelDelta,
      ctrlDelta: hotel.ctrlDelta,
      labels: hotel.labels,
      controls: hotel.controls,
    }),
  });

  await clickType('Other');
  await sleep(400);
  const other = await measurePeopleRow();
  const otherShot = await shot('02b-other-what-is-it');
  const otherOk = other.labelDelta <= 1 && other.ctrlDelta <= 1;
  record('other-top-row', 'Other What is it? top row aligned', otherOk, {
    shot: otherShot,
    notes: JSON.stringify({ labelDelta: other.labelDelta, ctrlDelta: other.ctrlDelta }),
  });

  await clickType('Flight');
  await sleep(500);
  // Add 3 travelers — Route must not jump
  const before = await measurePeopleRow();
  for (const name of ['Test Passenger One', 'Test Passenger Two', 'Test Newperson']) {
    await page.click('.booking-mock-traveler-input', { clickCount: 3 });
    await page.type('.booking-mock-traveler-input', name, { delay: 4 });
    await sleep(280);
    const did = await page.evaluate(() => {
      const create = [...document.querySelectorAll('.traveler-match-option, [role=option]')].find(
        (el) => /\+\s*Add/.test((el.textContent || '').replace(/\s+/g, ' ')),
      );
      if (create) {
        create.click();
        return 'create';
      }
      return 'enter';
    });
    if (did === 'enter') await page.keyboard.press('Enter');
    await sleep(320);
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll('button')].find((b) =>
        /Add new anyway|Keep it|Add anyway|Yes/i.test(b.textContent || ''),
      );
      btn?.click();
    });
    await sleep(220);
  }
  const after = await measurePeopleRow();
  const chipsShot = await shot('03-three-traveler-chips');
  const routeStable =
    after.columnTops.r === before.columnTops.r &&
    after.columnTops.c === before.columnTops.c &&
    Math.abs((after.controls.r?.top ?? 0) - (before.controls.r?.top ?? 0)) <= 1 &&
    after.chipCount >= 3;
  record('three-traveler-chips', 'Route column does not jump when travelers wrap', routeStable, {
    shot: chipsShot,
    notes: JSON.stringify({
      chipCount: after.chipCount,
      beforeTops: before.columnTops,
      afterTops: after.columnTops,
      beforeCtrl: before.controls.r?.top,
      afterCtrl: after.controls.r?.top,
      travelerH: after.controls.t?.h,
    }),
  });

  // Side-by-side style crop note: full people-row flight shot already captured as 01.
  const summary = {
    prompt: 18,
    title: 'Top row align like PDF SAMPLE (#1 layout)',
    deployId: deployId || null,
    qa: base,
    pass: rows.every((r) => r.ok),
    passed: rows.filter((r) => r.ok).length,
    total: rows.length,
    rows,
    stamp: new Date().toISOString(),
  };
  writeFileSync(path.join(out, 'result.json'), JSON.stringify(summary, null, 2));
  for (const file of [
    '01-flight-simple-aligned.png',
    '02-hotel-guests-property.png',
    '02b-other-what-is-it.png',
    '03-three-traveler-chips.png',
    'result.json',
  ]) {
    const src = path.join(out, file);
    if (existsSync(src)) cpSync(src, path.join(pack, file));
  }
  console.log(JSON.stringify(summary, null, 2));
  if (!summary.pass) process.exitCode = 1;
} finally {
  await browser.close();
}
