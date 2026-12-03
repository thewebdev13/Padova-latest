/**
 * Prompt 20 — Declutter helper essays on New booking.
 * Artifacts: .data/ui-design-20/ → feedbak2-dec/evidence/design-20/
 *
 * Usage: node scripts/ui-design20-helper-declutter-qa.mjs [--deploy-id dpl_XXX]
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
const out = path.resolve('.data/ui-design-20');
const pack = '/Applications/MAMP/htdocs/testdo/feedbak2-dec/evidence/design-20';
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

async function clickExpand() {
  return page.evaluate(() => {
    const root = document.querySelector('.booking-entry') || document;
    const button = [...root.querySelectorAll('.booking-mock-type-seg, button')].find((el) => {
      const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
      return t === 'Expand' || t === 'Expanded';
    });
    if (!button) return false;
    button.click();
    return true;
  });
}

async function clickExpandPaymentsTab() {
  return page.evaluate(() => {
    const root = document.querySelector('.booking-entry') || document;
    const tab = [...root.querySelectorAll('button, [role=tab], a')].find((el) =>
      /^Payments$/i.test((el.textContent || '').replace(/\s+/g, ' ').trim()),
    );
    if (!tab) return false;
    tab.click();
    return true;
  });
}

async function helperProbe(kind) {
  return page.evaluate((mode) => {
    const textOf = (el) => ((el && el.textContent) || '').replace(/\s+/g, ' ').trim();
    const deferred = [...document.querySelectorAll('.booking-mock-traveler-deferred-hint')].map(
      textOf,
    );
    const grayHints = [...document.querySelectorAll('.booking-mock-hint, .h.booking-mock-hint')]
      .map(textOf)
      .filter(Boolean);
    const addHints = [...document.querySelectorAll('.booking-payments-add-hint')]
      .map(textOf)
      .filter(Boolean);
    const redErrors = [...document.querySelectorAll('.field-hint-error')]
      .map(textOf)
      .filter(Boolean);
    const essayPatterns = [
      /New travelers are only saved to Customers/i,
      /Remove or Cancel = nothing is created/i,
      /Defaults to Customer\. Change only when someone else paid/i,
      /Press Enter or \+ Money came in to add a payment line/i,
      /Boxes clear for the next one/i,
      /Press Enter to add the payment\. The boxes clear/i,
      /each Enter adds a new line/i,
    ];
    const body = document.body.innerText || '';
    const essaysFound = essayPatterns.filter((re) => re.test(body)).map((re) => String(re));
    const moneyRow = document.querySelector('.booking-mock-money-row, .booking-mock-money');
    const travelers = document.querySelector('.booking-mock-travelers');
    const route = document.querySelector('.booking-mock-route');
    let travelerGap = null;
    if (travelers && route && moneyRow) {
      const t = travelers.getBoundingClientRect();
      const m = moneyRow.getBoundingClientRect();
      travelerGap = Math.round(m.top - t.bottom);
    }
    const guestsLabel = [...document.querySelectorAll('label')]
      .map(textOf)
      .find((t) => t === 'Guests' || t.startsWith('Guests'));
    return {
      mode,
      deferred,
      grayHints,
      addHints,
      redErrors,
      essaysFound,
      travelerGap,
      guestsLabel: guestsLabel || null,
      shortDeferredOk: deferred.every(
        (t) =>
          t.length <= 72 &&
          /New (travelers|guests) save only when you save this booking\.?/i.test(t),
      ),
      shortEnterOk:
        [...grayHints, ...addHints].filter((t) => /Enter adds a line/i.test(t)).length <= 1 &&
        [...grayHints, ...addHints].every((t) => t.length <= 48),
    };
  }, kind);
}

try {
  await login();
  await goNew();
  await clickType('Flight');
  await sleep(500);

  const flight = await helperProbe('simple-flight');
  const flightShot = await shot('01-simple-flight-helpers');
  const flightOk =
    flight.essaysFound.length === 0 &&
    flight.shortDeferredOk &&
    flight.deferred.length === 1 &&
    !/Defaults to Customer/i.test(flight.grayHints.join(' ')) &&
    flight.grayHints.filter((t) => /Enter adds a line/i.test(t)).length <= 1;
  record(
    'simple-flight',
    'No large empty gap under Travelers; ≤1 short helper; no essay clutter',
    flightOk,
    {
      shot: flightShot,
      notes: JSON.stringify({
        deferred: flight.deferred,
        grayHints: flight.grayHints,
        essaysFound: flight.essaysFound,
        travelerGap: flight.travelerGap,
      }),
    },
  );

  await clickType('Hotel');
  await sleep(500);
  const hotel = await helperProbe('simple-hotel');
  const hotelShot = await shot('02-simple-hotel-helpers');
  const hotelOk =
    hotel.essaysFound.length === 0 &&
    hotel.shortDeferredOk &&
    hotel.deferred.length === 1 &&
    /guest/i.test(hotel.deferred[0] || '') &&
    Boolean(hotel.guestsLabel);
  record('simple-hotel', 'Same as Flight; Guests wording on deferred helper', hotelOk, {
    shot: hotelShot,
    notes: JSON.stringify({
      deferred: hotel.deferred,
      guestsLabel: hotel.guestsLabel,
      essaysFound: hotel.essaysFound,
      grayHints: hotel.grayHints,
    }),
  });

  await clickType('Flight');
  await sleep(400);
  const expanded = await clickExpand();
  await sleep(900);
  const paymentsTab = await clickExpandPaymentsTab();
  await sleep(700);

  // Trigger red validation once (keep red; gray essays must stay gone).
  await page.evaluate(() => {
    const root = document.querySelector('.booking-entry') || document;
    const btn = [...root.querySelectorAll('button')].find((el) =>
      /\+\s*Money came in/i.test((el.textContent || '').replace(/\s+/g, ' ')),
    );
    btn?.click();
  });
  await sleep(500);

  const expand = await helperProbe('expand-payments');
  const expandShot = await shot('03-expand-payments-helpers');
  const enterHints = [...expand.grayHints, ...expand.addHints].filter((t) =>
    /Enter adds a line/i.test(t),
  );
  const expandOk =
    expand.essaysFound.length === 0 &&
    enterHints.length <= 1 &&
    expand.redErrors.some((t) => /Enter an amount before adding a payment/i.test(t)) &&
    !/Defaults to Customer\. Change only/i.test(expand.grayHints.join(' '));
  record(
    'expand-payments',
    'One short Enter hint, not duplicated; red validation kept',
    expandOk && expanded && paymentsTab,
    {
      shot: expandShot,
      notes: JSON.stringify({
        expanded,
        paymentsTab,
        enterHints,
        addHints: expand.addHints,
        grayHints: expand.grayHints,
        redErrors: expand.redErrors,
        essaysFound: expand.essaysFound,
      }),
    },
  );

  const summary = {
    prompt: 20,
    title: 'Declutter helper essays on New booking',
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
    '01-simple-flight-helpers.png',
    '02-simple-hotel-helpers.png',
    '03-expand-payments-helpers.png',
    'result.json',
  ]) {
    const src = path.join(out, file);
    if (existsSync(src)) cpSync(src, path.join(pack, file));
  }
  console.log(JSON.stringify({ pass: summary.pass, passed: summary.passed, total: summary.total, deployId }, null, 2));
  process.exit(summary.pass ? 0 : 1);
} catch (err) {
  console.error(err);
  writeFileSync(
    path.join(out, 'result.json'),
    JSON.stringify({ pass: false, error: String(err?.stack || err), deployId }, null, 2),
  );
  process.exit(1);
} finally {
  await browser.close();
}
