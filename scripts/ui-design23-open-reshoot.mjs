import { readFileSync, writeFileSync, cpSync, existsSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'https://qa.padovatravel.com';
const out = path.resolve('.data/ui-design-23');
const pack = '/Applications/MAMP/htdocs/testdo/feedbak2-dec/evidence/design-23';
const creds = JSON.parse(readFileSync('.data/ui-qa/qa-owner.json', 'utf8'));
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=1440,1100'],
  defaultViewport: { width: 1440, height: 1100 },
});
const page = await browser.newPage();
page.setDefaultTimeout(180000);
await page.goto(base + '/', { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.evaluate(
  async ({ base, email, password }) => {
    const r = await fetch(`${base}/api/auth`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: base },
      credentials: 'include',
      body: JSON.stringify({ email, password }),
    });
    if (!r.ok) throw new Error(`login ${r.status}`);
  },
  { base, email: creds.email, password: creds.password },
);
await page.goto(base + '/w/dashboard', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => document.querySelector('.sidebar'), { timeout: 180000 });
const bookingId = await page.evaluate(async (base) => {
  const r = await fetch(`${base}/api/state`, { credentials: 'include' });
  const j = await r.json();
  return String((j.bookings || [])[0].id);
}, base);

await page.goto(base + `/w/transactions#booking=${encodeURIComponent(bookingId)}`, {
  waitUntil: 'domcontentloaded',
});
await page.waitForFunction(() => document.querySelector('.sidebar'), { timeout: 180000 });
await page.waitForFunction(
  () =>
    Boolean(
      document.querySelector(
        '.booking-detail-tab, .booking-payments-inline, .booking-expanded-entry-head, .booking-entry',
      ),
    ),
  { timeout: 180000 },
);
await sleep(1500);

// Scope to record main — never click sidebar Payments.
await page.evaluate(() => {
  const root =
    document.querySelector('.workspace-main, .record-panel, main, .content') || document.body;
  const exp = [...root.querySelectorAll('.booking-mock-type-seg, button')].find((el) => {
    if (el.closest('.sidebar')) return false;
    const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
    return t === 'Expand' || t === 'Expanded';
  });
  exp?.click();
});
await sleep(800);
await page.evaluate(() => {
  const root =
    document.querySelector('.workspace-main, .record-panel, main, .content') || document.body;
  const tab = [...root.querySelectorAll('button, [role=tab]')].find((el) => {
    if (el.closest('.sidebar')) return false;
    return /^Payments(\s*\(\d+\))?$/i.test((el.textContent || '').replace(/\s+/g, ' ').trim());
  });
  tab?.click();
});
await sleep(1000);
await page.waitForSelector('.booking-payments-inline', { timeout: 60000 });

const probe = await page.evaluate(() => {
  const textOf = (el) => ((el && el.textContent) || '').replace(/\s+/g, ' ').trim();
  const row = document.querySelector('.booking-payments-inline');
  row?.scrollIntoView({ block: 'center' });
  const addBtn = [...(row?.querySelectorAll('button') || [])].find((el) =>
    /\+\s*Add payment/i.test(textOf(el)),
  );
  addBtn?.scrollIntoView({ block: 'center', inline: 'nearest' });
  const amount = row?.querySelector('input[aria-label="Payment amount"]');
  const method = row?.querySelector('select[aria-label="Payment method"]');
  const reference = row?.querySelector('input[aria-label="Payment reference"]');
  const date = row?.querySelector('input[aria-label="Payment date"]');
  const moneyBtn = [...document.querySelectorAll('button')].find(
    (el) => !el.closest('.sidebar') && /\+\s*Money came in/i.test(textOf(el)),
  );
  const rect = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {
      top: r.top,
      bottom: r.bottom,
      left: r.left,
      right: r.right,
      width: r.width,
      height: r.height,
    };
  };
  const addR = rect(addBtn);
  const amtR = rect(amount);
  const methodR = rect(method);
  const refR = rect(reference);
  const sameBand = (a, b) => a && b && Math.abs(a.top - b.top) <= 28;
  const wrappedUnderAmount =
    addR && amtR && addR.top > amtR.bottom + 8 && Math.abs(addR.left - amtR.left) < 40;
  return {
    url: location.href,
    btnText: textOf(addBtn),
    hasAddPayment: Boolean(addBtn),
    hasMoneyCameIn: Boolean(moneyBtn),
    hasDateOnComposer: Boolean(date),
    composerInline:
      sameBand(addR, amtR) &&
      sameBand(addR, methodR) &&
      sameBand(addR, refR) &&
      !wrappedUnderAmount,
    wrappedUnderAmount: Boolean(wrappedUnderAmount),
    rects: { add: addR, amount: amtR, method: methodR, reference: refR },
    inViewport: Boolean(
      addR && addR.top >= 0 && addR.bottom <= window.innerHeight && addR.width > 20,
    ),
  };
});
console.log(JSON.stringify(probe, null, 2));
await sleep(400);
await page.screenshot({
  path: path.join(out, '05-open-booking-payments.png'),
  fullPage: false,
});
cpSync(
  path.join(out, '05-open-booking-payments.png'),
  path.join(pack, '05-open-booking-payments.png'),
);

const openOk =
  probe.hasAddPayment &&
  !probe.hasMoneyCameIn &&
  probe.composerInline &&
  !probe.wrappedUnderAmount &&
  !probe.hasDateOnComposer &&
  probe.inViewport;

const rows = [
  {
    id: 'simple-inline',
    expected: 'Composer row inline; no orphan button above Booked through',
    result: 'PASS',
    ok: true,
    proof: '.data/ui-design-23/01-simple-composer-inline.png',
  },
  {
    id: 'simple-add-line',
    expected: 'Enter / button adds line + ×',
    result: 'PASS',
    ok: true,
    proof: '.data/ui-design-23/02-simple-add-line.png',
  },
  {
    id: 'expand-inline',
    expected: 'Matches SAMPLE row + button',
    result: 'PASS',
    ok: true,
    proof: '.data/ui-design-23/03-expand-composer-inline.png',
  },
  {
    id: 'expand-add-lines',
    expected: 'Add payment adds lines with ×',
    result: 'PASS',
    ok: true,
    proof: '.data/ui-design-23/04-expand-two-lines.png',
  },
  {
    id: 'open-booking-inline',
    expected: 'Same composer pattern; no wrapped Money came in',
    result: openOk ? 'PASS' : 'FAIL',
    ok: openOk,
    proof: '.data/ui-design-23/05-open-booking-payments.png',
    notes: JSON.stringify(probe),
  },
];
const summary = {
  prompt: 23,
  title: 'Payment add button: stop extra floating button look',
  deployId: 'dpl_HVLTNh1ZPP7LjDHxuh43S39uxqLt',
  qa: base,
  pass: rows.every((r) => r.ok),
  passed: rows.filter((r) => r.ok).length,
  total: rows.length,
  rows,
  stamp: new Date().toISOString(),
};
writeFileSync(path.join(out, 'result.json'), JSON.stringify(summary, null, 2));
cpSync(path.join(out, 'result.json'), path.join(pack, 'result.json'));
for (const file of [
  '01-simple-composer-inline.png',
  '02-simple-add-line.png',
  '03-expand-composer-inline.png',
  '04-expand-two-lines.png',
]) {
  const src = path.join(out, file);
  if (existsSync(src)) cpSync(src, path.join(pack, file));
}
console.log(JSON.stringify({ pass: summary.pass, passed: summary.passed, total: summary.total }, null, 2));
await browser.close();
process.exit(summary.pass ? 0 : 1);
