/**
 * Prompt 25 — Open booking from list must match New booking layout shell.
 * Artifacts: .data/ui-design-25/ → feedbak2-dec/evidence/design-25/
 *
 * Usage: node scripts/ui-design25-open-booking-layout-qa.mjs [--deploy-id dpl_XXX]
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
const out = path.resolve('.data/ui-design-25');
const pack = '/Applications/MAMP/htdocs/testdo/feedbak2-dec/evidence/design-25';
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
  console.log(`${row.result} ${id}${row.notes ? ' — ' + String(row.notes).slice(0, 320) : ''}`);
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
  await sleep(500);
}

async function goNew() {
  await page.goto(base + '/w/new-booking', {
    waitUntil: 'domcontentloaded',
    timeout: 120000,
  });
  await page.waitForSelector('.booking-entry, .booking-mock-people-row', { timeout: 180000 });
  await sleep(700);
}

async function clickSeg(label) {
  return page.evaluate((text) => {
    const root =
      document.querySelector('.booking-entry') ||
      document.querySelector('.booking-entry-route') ||
      document.querySelector('.workspace-main') ||
      document;
    const button = [
      ...root.querySelectorAll(
        '.booking-entry-depth button, .booking-mock-type-seg, .booking-expanded-depth button, button',
      ),
    ].find((el) => {
      if (el.closest('.sidebar')) return false;
      const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
      return t === text || t.startsWith(text);
    });
    if (!button) return false;
    button.click();
    return true;
  }, label);
}

async function clickPaymentsTab() {
  return page.evaluate(() => {
    const root =
      document.querySelector('.booking-detail-tabs, .booking-entry, [data-booking-detail-shell]') ||
      document.querySelector('.booking-entry-route');
    if (!root) return false;
    const tab = [...root.querySelectorAll('button, [role="tab"]')].find((el) => {
      if (el.closest('.sidebar')) return false;
      return /^Payments\b/i.test((el.textContent || '').replace(/\s+/g, ' ').trim());
    });
    if (!tab) return false;
    tab.click();
    return true;
  });
}

async function shellProbe() {
  return page.evaluate(() => {
    const textOf = (el) => ((el && el.textContent) || '').replace(/\s+/g, ' ').trim();
    const entry = document.querySelector('.booking-entry, .booking-entry-route .booking-entry');
    const depth = document.querySelector(
      '.booking-entry-depth, [aria-label="Booking entry depth"]',
    );
    const segs = [...(depth?.querySelectorAll('button') || [])].map(textOf);
    const messagesWall = [...document.querySelectorAll('.card, details, section')].some((el) => {
      const t = textOf(el);
      return (
        /^Messages\b/i.test(t) &&
        t.length < 80 &&
        el.querySelector('textarea, .messages-panel')
      );
    });
    const openMessagesDetails = document.querySelector('details.booking-view-messages[open]');
    const people = document.querySelector('.booking-mock-people-row');
    const money = document.querySelector('.booking-mock-money-row');
    const trip = [...document.querySelectorAll('button, .booking-mock-type-seg')].some((el) =>
      /Round trip|One way|Multi-city/i.test(textOf(el)),
    );
    const fromTo = Boolean(
      document.querySelector(
        'input[aria-label="From"], [aria-label="From"], .flight-trip-fields, .booking-mock-route',
      ),
    );
    const guests = [...document.querySelectorAll('label, span, .form-field')].some((el) =>
      /^Guests\b/i.test(textOf(el).slice(0, 20)),
    );
    const travelers = [...document.querySelectorAll('label, span, .form-field')].some((el) =>
      /Travelers \(Pax\)/i.test(textOf(el)),
    );
    const addPay = [...document.querySelectorAll('button')].find((el) =>
      /\+\s*Add payment/i.test(textOf(el)),
    );
    const moneyCameIn = [...document.querySelectorAll('button')].find((el) =>
      /\+\s*Money came in/i.test(textOf(el)),
    );
    const composer = document.querySelector('.booking-payments-inline, .booking-mock-money-row');
    const factsLabels = [...document.querySelectorAll('.booking-facts-strip-label')].map(textOf);
    const product = textOf(
      document.querySelector('.booking-mock-type-seg.on, [aria-pressed="true"]'),
    );
    return {
      hasEntry: Boolean(entry),
      segs,
      hasSimple: segs.some((t) => /Simple/i.test(t)),
      hasExpand: segs.some((t) => /Expand/i.test(t)),
      messagesWallOpen: Boolean(openMessagesDetails) || messagesWall,
      hasPeopleRow: Boolean(people),
      hasMoneyRow: Boolean(money),
      hasTripTypes: trip,
      hasFromTo: fromTo,
      hasGuests: guests,
      hasTravelersPax: travelers,
      hasAddPayment: Boolean(addPay),
      hasMoneyCameIn: Boolean(moneyCameIn),
      hasComposer: Boolean(composer),
      factsLabels,
      product,
      title: textOf(document.querySelector('#booking-entry-title, h1, h2')),
    };
  });
}

async function openFirstListBooking() {
  await page.goto(base + '/w/transactions', {
    waitUntil: 'domcontentloaded',
    timeout: 120000,
  });
  await page.waitForFunction(() => document.querySelector('.sidebar'), { timeout: 180000 });
  await page.waitForSelector(
    '.booking-table-home tbody tr.clickable, .booking-table tbody tr.clickable, table tbody tr.clickable',
    { timeout: 180000 },
  );
  await sleep(800);
  const clicked = await page.evaluate(() => {
    const row = document.querySelector(
      '.booking-table-home tbody tr.clickable, .booking-table tbody tr.clickable, table tbody tr.clickable',
    );
    if (!row) return null;
    const label = (row.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 120);
    row.click();
    return label;
  });
  if (!clicked) throw new Error('no booking row');
  await page.waitForFunction(
    () =>
      Boolean(
        document.querySelector(
          '.booking-entry, .booking-revise-route, .booking-entry-route .booking-entry',
        ),
      ),
    { timeout: 180000 },
  );
  await sleep(900);
  return clicked;
}

try {
  await login();

  // Pair A: New Simple reference
  await goNew();
  await clickSeg('Flight');
  await sleep(200);
  await clickSeg('Simple');
  await sleep(500);
  const newSimple = await shellProbe();
  const newSimpleShot = await shot('01-new-simple');
  record('new-simple-shell', 'New Simple has entry chrome + Simple/Expand', newSimple.hasEntry && newSimple.hasSimple && newSimple.hasExpand, {
    shot: newSimpleShot,
    notes: JSON.stringify(newSimple),
  });

  // Pair B: List → Simple
  const rowLabel = await openFirstListBooking();
  await clickSeg('Simple');
  await sleep(600);
  const openSimple = await shellProbe();
  const openSimpleShot = await shot('02-open-simple');
  const openSimpleOk =
    openSimple.hasEntry &&
    openSimple.hasSimple &&
    openSimple.hasExpand &&
    openSimple.hasPeopleRow &&
    openSimple.hasMoneyRow &&
    !openSimple.messagesWallOpen;
  record(
    'open-simple-shell',
    'Click booking in list → same Simple shell as New',
    openSimpleOk,
    {
      shot: openSimpleShot,
      notes: JSON.stringify({ rowLabel, openSimple, newHasPeople: newSimple.hasPeopleRow }),
    },
  );

  // Pair C: same booking → Expanded payments composer
  await clickSeg('Expand');
  await sleep(200);
  await clickSeg('Expanded');
  await sleep(900);
  await clickPaymentsTab();
  await sleep(500);
  const openExpand = await shellProbe();
  const openExpandShot = await shot('03-open-expand-payments');
  const openExpandOk =
    openExpand.hasEntry &&
    openExpand.hasAddPayment &&
    !openExpand.hasMoneyCameIn &&
    openExpand.hasTripTypes &&
    openExpand.hasFromTo &&
    !openExpand.messagesWallOpen;
  record(
    'open-expand-composer',
    'Expanded open booking uses same payments composer / From-To as New Expand',
    openExpandOk,
    {
      shot: openExpandShot,
      notes: JSON.stringify({ openExpand }),
    },
  );

  // Pair D: New Expand reference
  await goNew();
  await clickSeg('Flight');
  await sleep(200);
  await clickSeg('Expand');
  await sleep(900);
  await clickPaymentsTab();
  await sleep(500);
  const newExpand = await shellProbe();
  const newExpandShot = await shot('04-new-expand');
  record(
    'new-expand-shell',
    'New Expand reference shell',
    newExpand.hasEntry && newExpand.hasAddPayment && newExpand.hasFromTo,
    { shot: newExpandShot, notes: JSON.stringify(newExpand) },
  );

  // Pair E: Add payment on opened booking (no orphan)
  await openFirstListBooking();
  await clickSeg('Expand');
  await sleep(200);
  await clickSeg('Expanded');
  await sleep(900);
  await clickPaymentsTab();
  await sleep(600);
  await page.waitForFunction(
    () =>
      Boolean(
        document.querySelector(
          '.booking-entry #booking-next-payment-amount, .booking-entry input[aria-label="Payment amount"], .booking-payments-inline input[aria-label="Payment amount"]',
        ),
      ),
    { timeout: 30000 },
  );
  const addPayResult = await page.evaluate(() => {
    const root = document.querySelector('.booking-entry') || document;
    const amt =
      root.querySelector('#booking-next-payment-amount') ||
      root.querySelector('input[aria-label="Payment amount"]');
    if (!amt) return { ok: false, err: 'missing amount' };
    const nativeSet = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    nativeSet?.call(amt, '25');
    amt.dispatchEvent(new Event('input', { bubbles: true }));
    amt.dispatchEvent(new Event('change', { bubbles: true }));
    const btn = [...root.querySelectorAll('button')].find((el) =>
      /\+\s*Add payment/i.test((el.textContent || '').replace(/\s+/g, ' ')),
    );
    if (!btn) return { ok: false, err: 'missing add button' };
    btn.click();
    return { ok: true };
  });
  await sleep(700);
  const afterPay = await page.evaluate(() => {
    const root = document.querySelector('.booking-entry') || document;
    const removes = root.querySelectorAll('.booking-pay-remove').length;
    const lines = root.querySelectorAll(
      '.booking-entry-payment-lines li, .booking-payments-table tbody tr',
    ).length;
    const orphan = [...root.querySelectorAll('button')].some((el) =>
      /\+\s*Money came in/i.test((el.textContent || '').replace(/\s+/g, ' ')),
    );
    return { removes, lines, orphan };
  });
  const addPayShot = await shot('05-open-add-payment');
  record(
    'open-add-payment',
    'Add payment on opened booking works; no orphan Money came in',
    Boolean(addPayResult.ok) &&
      (afterPay.removes >= 1 || afterPay.lines >= 1) &&
      !afterPay.orphan,
    { shot: addPayShot, notes: JSON.stringify({ addPayResult, afterPay }) },
  );

  // Pair F: Hotel Guests label on opened booking
  await openFirstListBooking();
  await clickSeg('Simple');
  await sleep(300);
  await clickSeg('Hotel');
  await sleep(500);
  const hotel = await shellProbe();
  const hotelShot = await shot('06-open-hotel-guests');
  record(
    'open-hotel-guests',
    'Hotel opened → Guests label',
    hotel.hasGuests === true,
    {
      shot: hotelShot,
      notes: JSON.stringify({
        hasGuests: hotel.hasGuests,
        hasTravelersPax: hotel.hasTravelersPax,
      }),
    },
  );

  await clickSeg('Other');
  await sleep(400);
  const other = await page.evaluate(() => {
    const root = document.querySelector('.booking-entry') || document.body;
    const text = (root?.innerText || '').replace(/\s+/g, ' ');
    return {
      hasWhatIsIt: /What is it\?/i.test(text),
      hasTravelers: /Travelers \(Pax\)/i.test(text),
    };
  });
  const otherShot = await shot('07-open-other-what');
  record(
    'open-other-labels',
    'Other opened → What is it? + Travelers (Pax)',
    other.hasWhatIsIt && other.hasTravelers,
    { shot: otherShot, notes: JSON.stringify(other) },
  );

  // Mobile open expand
  await page.setViewport({ width: 390, height: 844 });
  await openFirstListBooking();
  await clickSeg('Expand');
  await sleep(200);
  await clickSeg('Expanded');
  await sleep(900);
  await clickPaymentsTab();
  await sleep(500);
  const mobile = await shellProbe();
  const mobileShot = await shot('08-open-expand-mobile');
  record(
    'open-expand-mobile',
    'Mobile open Expanded still uses entry shell',
    mobile.hasEntry && mobile.hasAddPayment,
    { shot: mobileShot, notes: JSON.stringify(mobile) },
  );

  const passed = rows.filter((r) => r.ok).length;
  const result = {
    prompt: 25,
    title: 'Open booking from list must match New booking layout shell',
    deployId: deployId || null,
    qa: base,
    pass: passed === rows.length,
    passed,
    total: rows.length,
    rows,
    stamp: new Date().toISOString(),
  };
  writeFileSync(path.join(out, 'result.json'), JSON.stringify(result, null, 2));
  for (const file of [
    '01-new-simple.png',
    '02-open-simple.png',
    '03-open-expand-payments.png',
    '04-new-expand.png',
    '05-open-add-payment.png',
    '06-open-hotel-guests.png',
    '07-open-other-what.png',
    '08-open-expand-mobile.png',
    'result.json',
  ]) {
    const src = path.join(out, file);
    if (existsSync(src)) cpSync(src, path.join(pack, file));
  }
  console.log(JSON.stringify({ pass: result.pass, passed, total: rows.length, pack }, null, 2));
  if (!result.pass) process.exitCode = 1;
} catch (err) {
  console.error(err);
  writeFileSync(
    path.join(out, 'result.json'),
    JSON.stringify({ pass: false, error: String(err?.stack || err) }, null, 2),
  );
  process.exitCode = 1;
} finally {
  await browser.close();
}
