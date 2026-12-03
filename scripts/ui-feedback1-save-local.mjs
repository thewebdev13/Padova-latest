/**
 * Feedback #3 — Save gaps, payment lines, loss color (local).
 * Artifacts: .data/ui-feedback1-save/
 */
import { readFileSync, mkdirSync, writeFileSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'http://127.0.0.1:3000';
const out = path.resolve('.data/ui-feedback1-save');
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

await login();
await page.goto(base + '/w/new-booking', { waitUntil: 'networkidle2' });
await page.waitForSelector('.booking-entry-page', { timeout: 30000 });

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

await setControl('input[aria-label="Sale price (USD)"]', '1000');
await setControl('input[aria-label="Cost (USD)"]', '2000');

const draftButton = await page.evaluate(
  () =>
    [...document.querySelectorAll('button')].some(
      (el) => (el.textContent || '').trim() === 'Save Draft',
    ),
);
record('save-draft-button', 'Save Draft is on the new booking page', draftButton);
await shot('01-simple-save-draft');

await clickButton('Expand');
await page.waitForSelector('.booking-entry-mock-expand');
await clickButton('Save');
await page.waitForSelector('#booking-save-gaps', { timeout: 8000 });
const gapText = await page.$eval('#booking-save-gaps', (el) => el.innerText);
record(
  'expanded-empty-save',
  'Top list of missing fields',
  /Can't save yet/.test(gapText) && /Customer/.test(gapText) && /Depart date/.test(gapText) && /Go to field/.test(gapText),
  { gapText },
);
await shot('02-expanded-save-gaps');

await page.click('#booking-save-gaps button');
await new Promise((r) => setTimeout(r, 400));
const focused = await page.evaluate(() => {
  const active = document.activeElement;
  const field = document.getElementById('entry-customer_id');
  return {
    activeId: active?.id || active?.getAttribute?.('aria-label') || '',
    fieldVisible: Boolean(field && field.getClientRects().length),
    highlighted: Boolean(document.querySelector('.is-save-target')),
  };
});
record(
  'go-to-customer',
  'Go to field focuses Customer',
  focused.fieldVisible && (focused.activeId === 'entry-customer_id' || focused.highlighted),
  focused,
);

await page.click('#booking-next-payment-amount');
await page.type('#booking-next-payment-amount', '100');
await page.keyboard.press('Enter');
await page.waitForFunction(() => {
  const input = document.querySelector('#booking-next-payment-amount');
  const rows = [...document.querySelectorAll('.booking-payments-table tbody tr')].filter(
    (row) => !/No payments yet/.test(row.textContent || ''),
  );
  return input && input.value === '' && rows.length === 1;
});
await page.click('#booking-next-payment-amount');
await page.type('#booking-next-payment-amount', '400');
await page.keyboard.press('Enter');
await page.waitForFunction(() => {
  const rows = [...document.querySelectorAll('.booking-payments-table tbody tr')].filter(
    (row) => !/No payments yet/.test(row.textContent || ''),
  );
  return rows.length === 2;
});
const lines = await page.evaluate(() =>
  [...document.querySelectorAll('.booking-payments-table tbody tr')].map((row) =>
    (row.innerText || '').replace(/\s+/g, ' ').trim(),
  ),
);
const amountValue = await page.$eval('#booking-next-payment-amount', (el) => el.value);
record(
  'two-payment-lines',
  'Enter adds $100 then $400 and clears the amount',
  lines.length === 2 && /100/.test(lines[0]) && /400/.test(lines[1]) && amountValue === '',
  { lines, amountValue },
);
await shot('03-two-payments');

await page.click('.booking-pay-remove');
await page.waitForFunction(() => {
  const rows = [...document.querySelectorAll('.booking-payments-table tbody tr')].filter(
    (row) => !/No payments yet/.test(row.textContent || ''),
  );
  return rows.length === 1;
});
record('remove-payment-line', '× removes one payment line', true);

await page.setViewport({ width: 390, height: 844 });
await page.evaluate(() => document.getElementById('booking-save-gaps')?.scrollIntoView());
const mobileGap = await page.$eval('#booking-save-gaps', (el) => el.innerText);
const mobilePay = await page.$('#booking-next-payment-amount');
record(
  'mobile-expanded',
  'Mobile Expanded still lists missing fields and has the payment amount',
  /Can't save yet/.test(mobileGap) && Boolean(mobilePay),
);
await shot('04-mobile-expanded');
await page.setViewport({ width: 1440, height: 1000 });

await page.evaluate(() => {
  const tab = [...document.querySelectorAll('button')].find((el) =>
    /^Costs/.test((el.textContent || '').trim()),
  );
  tab?.click();
});
await page.waitForSelector('.how-booked-chip');
await page.evaluate(() => {
  const chip = [...document.querySelectorAll('.how-booked-chip')].find((el) =>
    /Cash \/ GDS/.test(el.textContent || ''),
  );
  chip?.click();
});
await new Promise((r) => setTimeout(r, 300));
const profit = await page.evaluate(() => {
  const item = [...document.querySelectorAll('.booking-money-sum-item')].find((el) =>
    /Profit/i.test(el.querySelector('.booking-money-sum-label')?.textContent || ''),
  );
  const strong = item?.querySelector('strong');
  return {
    text: (strong?.textContent || '').trim(),
    color: strong ? getComputedStyle(strong).color : '',
    className: item?.className || '',
  };
});
record(
  'loss-is-red',
  'Profit −$1,000 is red',
  /−\$1,000\.00|-\$1,000\.00/.test(profit.text) &&
    profit.color === 'rgb(180, 35, 24)' &&
    /is-loss/.test(profit.className),
  profit,
);
await shot('05-profit-loss');

await page.evaluate(() => {
  const tab = [...document.querySelectorAll('.booking-detail-tabs button, [role="tab"]')].find(
    (el) => /^Payments/.test((el.textContent || '').trim()),
  );
  tab?.click();
});
await page.click('#booking-save-gaps button');
await page.waitForSelector('#entry-customer_id');
await page.click('#entry-customer_id', { clickCount: 3 });
await page.type('#entry-customer_id', 'a', { delay: 20 });
await page.waitForSelector('#entry-customer_id-options [role="option"]', { timeout: 8000 });
await page.evaluate(() => {
  const options = [...document.querySelectorAll('#entry-customer_id-options [role="option"]')];
  const pick =
    options.find((el) => !/^\s*(\+|Add )\b/i.test(el.textContent || '')) || options[0];
  pick?.click();
});
await setControl('#save-field-travel_start', '2026-12-20');
await setControl('#save-field-travel_end', '2026-12-27');
await new Promise((r) => setTimeout(r, 200));
const stillMissing = await page.evaluate(() => document.getElementById('booking-save-gaps')?.innerText || '');
// Cash/GDS + a dollar cost is a Padova payment and needs its own method.
// Clear that cost so this save is a valid customer receipt, then confirm the toast.
await clickButton('Simple');
await page.waitForSelector('input[aria-label="Cost (USD)"]');
await setControl('input[aria-label="Cost (USD)"]', '');
await clickButton('Save');
await page.waitForFunction(
  () => /Booking saved/.test(document.body.innerText),
  { timeout: 20000 },
).catch(() => null);
const saved = await page.evaluate(() => /Booking saved/.test(document.body.innerText));
const saveError = await page.evaluate(
  () => document.querySelector('.banner, .form-error, [role="alert"]')?.innerText || '',
);
record('booking-saved-toast', 'Successful save shows Booking saved', saved, {
  stillMissing,
  saveError,
});
await shot('06-booking-saved');

await browser.close();
const summary = { pass: cases.every((c) => c.ok), cases };
writeFileSync(path.join(out, 'result.json'), JSON.stringify(summary, null, 2));
if (!summary.pass) process.exit(1);
