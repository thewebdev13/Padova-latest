/**
 * Feedback #4 — Flight Round trip / One way / Multi-city (local).
 * Artifacts: .data/ui-feedback1-trip-type/
 */
import { readFileSync, mkdirSync, writeFileSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'http://127.0.0.1:3000';
const out = path.resolve('.data/ui-feedback1-trip-type');
mkdirSync(out, { recursive: true });
const creds = JSON.parse(readFileSync('.data/ui-qa/local-owner.json', 'utf8'));
const cases = [];
const record = (id, expected, ok, detail = {}) => {
  cases.push({ id, expected, ok: Boolean(ok), ...detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id}`);
};

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=1440,1000'],
  defaultViewport: { width: 1440, height: 1000 },
});
const page = await browser.newPage();
page.setDefaultTimeout(45000);
const pageErrors = [];
page.on('pageerror', (err) => pageErrors.push(String(err)));

async function shot(name) {
  const file = path.join(out, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  return file;
}

async function login() {
  await page.goto(base + '/', { waitUntil: 'networkidle2' });
  await page.waitForSelector('input[type="email"], input[type="password"]');
  await page.click('input[type="email"]', { clickCount: 3 });
  await page.type('input[type="email"]', creds.email, { delay: 5 });
  await page.click('input[type="password"]', { clickCount: 3 });
  await page.type('input[type="password"]', creds.password, { delay: 5 });
  const btn = await page.$('button[type="submit"], button.primary');
  await btn.click();
  await page.waitForFunction(() => document.querySelector('.sidebar'), { timeout: 45000 });
}

function clickButton(label) {
  return page.evaluate((text) => {
    const button = [...document.querySelectorAll('button')].find(
      (el) => (el.textContent || '').replace(/\s+/g, ' ').trim() === text,
    );
    if (!button) return false;
    button.click();
    return true;
  }, label);
}

async function setControl(selector, value) {
  await page.waitForSelector(selector);
  await page.$eval(
    selector,
    (el, next) => {
      const desc = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value');
      desc?.set?.call(el, next);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    },
    value,
  );
}

async function setAirport(selector, code) {
  await page.waitForSelector(selector);
  await page.$eval(
    selector,
    (el, next) => {
      el.focus();
      const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
      desc.set.call(el, next);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    },
    code,
  );
  const list = `${selector}-airports [role="option"]`;
  await page.waitForSelector(list, { timeout: 4000 });
  const picked = await page.evaluate(
    (sel, next) => {
      const hit = [...document.querySelectorAll(`${sel}-airports [role="option"]`)].find((el) =>
        (el.textContent || '').toUpperCase().includes(next),
      );
      if (!hit) return false;
      hit.click();
      return true;
    },
    selector,
    code,
  );
  if (!picked) throw new Error(`airport option ${code} missing for ${selector}`);
  await page.waitForFunction(
    (sel, next) => (document.querySelector(sel)?.value || '').toUpperCase() === next,
    { timeout: 4000 },
    selector,
    code,
  );
}

async function pickCustomer() {
  await page.click('#entry-customer_id', { clickCount: 3 });
  await page.type('#entry-customer_id', 'a', { delay: 15 });
  await page.waitForSelector('#entry-customer_id-options [role="option"]', { timeout: 8000 });
  await page.evaluate(() => {
    const options = [...document.querySelectorAll('#entry-customer_id-options [role="option"]')];
    const pick =
      options.find((el) => !/^\s*(\+|Add )\b/i.test(el.textContent || '')) || options[0];
    pick?.click();
  });
  await new Promise((r) => setTimeout(r, 250));
}

try {
await login();
await page.goto(base + '/w/new-booking', { waitUntil: 'networkidle2' });
await page.waitForSelector('[aria-label="Trip type"]', { timeout: 30000 });

const simpleTypes = await page.$$eval('[aria-label="Trip type"] button', (els) =>
  els.map((el) => (el.textContent || '').trim()),
);
const returnOnRound = await page.$('input[aria-label="Return"]');
record(
  'simple-trip-type',
  'Simple shows Round trip / One way / Multi-city and Return',
  simpleTypes.join('|') === 'Round trip|One way|Multi-city' && Boolean(returnOnRound),
  { simpleTypes },
);
await shot('01-simple-round-trip');

await setControl('input[aria-label="Sale price (USD)"]', '1000');
await pickCustomer();
await setControl('#save-field-travel_start', '2027-02-10');
await clickButton('Save');
await page.waitForSelector('#booking-save-gaps', { timeout: 8000 });
const roundGap = await page.$eval('#booking-save-gaps', (el) => el.innerText);
record(
  'round-trip-return-required',
  'Empty Return blocks save',
  /Return/.test(roundGap),
  { roundGap },
);

const clickedOneWay = await clickButton('One way');
await new Promise((r) => setTimeout(r, 300));
const afterOneWay = await page.evaluate(() => ({
  returnField: Boolean(document.querySelector('input[aria-label="Return"]')),
  sale: document.querySelector('input[aria-label="Sale price (USD)"]')?.value || '',
  trip: document.querySelector('[data-trip-type]')?.getAttribute('data-trip-type') || '',
  customer: document.querySelector('#entry-customer_id')?.value || '',
}));
record(
  'one-way-hides-return',
  'One way hides Return and keeps sale and customer',
  clickedOneWay &&
    !afterOneWay.returnField &&
    afterOneWay.trip === 'One Way' &&
    afterOneWay.sale === '1000' &&
    afterOneWay.customer.length > 0,
  afterOneWay,
);
await setAirport('#mock-entry-origin', 'EWR');
await setAirport('#mock-entry-destination', 'TLV');
await shot('02-simple-one-way');
const saveClicked = await page.evaluate(() => {
  const button = document.querySelector('form.booking-entry button[type="submit"]');
  if (!(button instanceof HTMLButtonElement)) return 'missing';
  if (button.disabled) return 'disabled';
  button.click();
  return 'clicked';
});
await page.waitForFunction(() => /Booking saved/.test(document.body.innerText), {
  timeout: 20000,
}).catch(() => null);
const oneWaySaved = await page.evaluate(() => /Booking saved/.test(document.body.innerText));
const oneWayError = await page.evaluate(() => {
  const alert = document.querySelector('#booking-save-gaps, .booking-entry-alert');
  return alert?.innerText || '';
});
record('one-way-save', 'One way saves with Depart only', oneWaySaved && saveClicked === 'clicked', {
  saveClicked,
  oneWayError,
});
await shot('03-one-way-saved');

await page.goto(base + '/w/new-booking', { waitUntil: 'networkidle2' });
await page.waitForSelector('[aria-label="Trip type"]');
await setControl('input[aria-label="Sale price (USD)"]', '2500');
await clickButton('Multi-city');
await new Promise((r) => setTimeout(r, 200));
await clickButton('+ Add another flight');
await clickButton('+ Add another flight');
await page.waitForFunction(
  () => document.querySelectorAll('.flight-trip-segment').length === 3,
);
await setAirport('#mock-entry-origin', 'EWR');
await setAirport('#mock-entry-destination', 'TLV');
await setControl('#save-field-travel_start', '2027-02-10');
await setAirport('#flight-seg-1-from', 'TLV');
await setAirport('#flight-seg-1-to', 'ATH');
await setControl('#flight-seg-1-date', '2027-02-18');
await setAirport('#flight-seg-2-from', 'ATH');
await setAirport('#flight-seg-2-to', 'EWR');
await setControl('#flight-seg-2-date', '2027-02-25');
await new Promise((r) => setTimeout(r, 200));
const routeHint = await page.$eval('.flight-trip-route-hint', (el) => el.innerText);
const saleKept = await page.$eval('input[aria-label="Sale price (USD)"]', (el) => el.value);
record(
  'multi-city-route',
  'Three segments show EWR → TLV → ATH → EWR and keep sale',
  routeHint.includes('EWR → TLV → ATH → EWR') && saleKept === '2500',
  { routeHint, saleKept },
);
await shot('04-multi-city-3');
await pickCustomer();
await page.evaluate(() => {
  const button = document.querySelector('form.booking-entry button[type="submit"]');
  if (button instanceof HTMLButtonElement && !button.disabled) button.click();
});
await page.waitForFunction(
  () => /Booking saved/.test(document.body.innerText) && /EWR → TLV → ATH → EWR/.test(document.body.innerText),
  { timeout: 20000 },
).catch(() => null);
const savedRoute = await page.evaluate(() => /EWR → TLV → ATH → EWR/.test(document.body.innerText));
record(
  'multi-city-saved-route',
  'Saved booking summary shows EWR → TLV → ATH → EWR',
  savedRoute,
);
await shot('04b-multi-saved');

await page.goto(base + '/w/new-booking', { waitUntil: 'networkidle2' });
await page.waitForSelector('[aria-label="Trip type"]');
await clickButton('Multi-city');
await clickButton('+ Add another flight');
await clickButton('+ Add another flight');
await page.waitForFunction(() => document.querySelectorAll('.flight-trip-segment').length === 3);
await setAirport('#mock-entry-origin', 'EWR');
await setAirport('#mock-entry-destination', 'TLV');
await setAirport('#flight-seg-1-from', 'TLV');
await setAirport('#flight-seg-1-to', 'ATH');
await setAirport('#flight-seg-2-from', 'ATH');
await setAirport('#flight-seg-2-to', 'EWR');

await page.click('button[aria-label="Remove flight 2"]');
await page.waitForFunction(
  () => document.querySelectorAll('.flight-trip-segment').length === 2,
);
const afterRemove = await page.evaluate(() => ({
  lines: document.querySelectorAll('.flight-trip-segment').length,
  hint: document.querySelector('.flight-trip-route-hint')?.innerText || '',
  canRemoveLast: !document
    .querySelector('.flight-trip-segment:last-child .flight-trip-remove')
    ?.hasAttribute('disabled')
    ? document.querySelectorAll('.flight-trip-remove:not([disabled])').length
    : document.querySelectorAll('.flight-trip-remove:not([disabled])').length,
}));
await page.click('button[aria-label="Remove flight 2"]');
await page.waitForFunction(
  () => document.querySelectorAll('.flight-trip-segment').length === 1,
);
const oneLeft = await page.evaluate(() => ({
  lines: document.querySelectorAll('.flight-trip-segment').length,
  removeDisabled: document.querySelector('.flight-trip-remove')?.hasAttribute('disabled'),
}));
record(
  'remove-segment',
  '× removes the middle line and stops at 1',
  afterRemove.lines === 2 && oneLeft.lines === 1 && oneLeft.removeDisabled === true,
  { afterRemove, oneLeft },
);

await clickButton('Expand');
await page.waitForSelector('.booking-expand-flight [aria-label="Trip type"]');
const expandTypes = await page.$$eval('.booking-expand-flight [aria-label="Trip type"] button', (els) =>
  els.map((el) => (el.textContent || '').trim()),
);
const expandRoute = await page.evaluate(
  () =>
    [...document.querySelectorAll('.booking-facts-strip-item')].find((el) =>
      /Route/.test(el.textContent || ''),
    )?.innerText || '',
);
record(
  'expanded-trip-type',
  'Expanded has the same trip type control',
  expandTypes.join('|') === 'Round trip|One way|Multi-city',
  { expandTypes, expandRoute },
);
await shot('05-expanded-multi');

await page.setViewport({ width: 390, height: 844 });
await page.evaluate(() => document.querySelector('.flight-trip')?.scrollIntoView());
await shot('06-mobile');
const mobileUsable = await page.evaluate(() => {
  const trip = document.querySelector('[aria-label="Trip type"]');
  const add = [...document.querySelectorAll('button')].some((el) =>
    /\+ Add another flight/.test(el.textContent || ''),
  );
  const rect = trip?.getBoundingClientRect();
  return Boolean(trip && add && rect && rect.width > 0 && rect.width <= 390);
});
record('mobile', 'Trip type and add-flight fit a phone width', mobileUsable);
} catch (err) {
  cases.push({ id: 'script', expected: 'Script finishes', ok: false, error: String(err) });
  console.error(err);
  await shot('99-error').catch(() => null);
} finally {
  const summary = { pass: cases.length > 0 && cases.every((c) => c.ok), cases, pageErrors };
  writeFileSync(path.join(out, 'result.json'), JSON.stringify(summary, null, 2));
  await browser.close();
  if (!summary.pass) process.exit(1);
}
