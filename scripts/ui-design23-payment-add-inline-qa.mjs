/**
 * Prompt 23 — Payment add button inline (no orphan under Paid by).
 * Artifacts: .data/ui-design-23/ → feedbak2-dec/evidence/design-23/
 *
 * Usage: node scripts/ui-design23-payment-add-inline-qa.mjs [--deploy-id dpl_XXX]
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
const out = path.resolve('.data/ui-design-23');
const pack = '/Applications/MAMP/htdocs/testdo/feedbak2-dec/evidence/design-23';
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
  console.log(`${row.result} ${id}${row.notes ? ' — ' + String(row.notes).slice(0, 280) : ''}`);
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
      await page.waitForSelector('.booking-mock-people-row, .booking-entry', { timeout: 180000 });
      await sleep(700);
      return;
    } catch (err) {
      if (attempt === 2) throw err;
      await sleep(1200);
    }
  }
}

async function clickSeg(label) {
  return page.evaluate((text) => {
    const root =
      document.querySelector('.booking-entry, .workspace-main, main') || document;
    const button = [...root.querySelectorAll('.booking-mock-type-seg, button')].find((el) => {
      if (el.closest('.sidebar')) return false;
      const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
      return t === text;
    });
    if (!button) return false;
    button.click();
    return true;
  }, label);
}

async function clickPaymentsTab() {
  return page.evaluate(() => {
    const root =
      document.querySelector('.booking-entry, .workspace-main, main') || document;
    const tab = [...root.querySelectorAll('button, [role=tab]')].find((el) => {
      if (el.closest('.sidebar')) return false;
      return /^Payments(\s*\(\d+\))?$/i.test((el.textContent || '').replace(/\s+/g, ' ').trim());
    });
    if (!tab) return false;
    tab.click();
    return true;
  });
}

function sameRow(a, b, slack = 18) {
  if (!a || !b) return false;
  return Math.abs(a.top - b.top) <= slack && Math.abs(a.bottom - b.bottom) <= slack + 24;
}

async function simpleProbe() {
  return page.evaluate(() => {
    const textOf = (el) => ((el && el.textContent) || '').replace(/\s+/g, ' ').trim();
    const money = document.querySelector('.booking-mock-money-row');
    const addBtn = [...(money?.querySelectorAll('button') || document.querySelectorAll('button'))].find(
      (el) => /\+\s*Add payment/i.test(textOf(el)),
    );
    const orphanMoney = [...document.querySelectorAll('button')].find((el) =>
      /\+\s*Money came in/i.test(textOf(el)),
    );
    const paidBy = document.querySelector('.booking-mock-payer');
    const bookedThrough = document.querySelector('.booking-mock-through');
    const amount = document.getElementById('booking-next-payment-amount');
    const howPaid = document.querySelector('select[aria-label="How paid"]');
    const reference = document.querySelector(
      '.booking-mock-money-row input[aria-label="Reference"]',
    );
    const rect = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width };
    };
    const addR = rect(addBtn);
    const amtR = rect(amount);
    const methodR = rect(howPaid);
    const refR = rect(reference);
    const paidR = rect(paidBy);
    const throughR = rect(bookedThrough);
    const orphanBetween =
      Boolean(orphanMoney) ||
      (addR &&
        paidR &&
        throughR &&
        addR.top > paidR.bottom - 4 &&
        addR.bottom < throughR.top + 4 &&
        addR.width > 280);
    const inline =
      addR &&
      amtR &&
      methodR &&
      refR &&
      Math.abs(addR.top - amtR.top) <= 28 &&
      addR.left > refR.left - 8;
    return {
      hasAddPayment: Boolean(addBtn),
      hasOrphanMoneyCameIn: Boolean(orphanMoney),
      hasEnterKbd: Boolean(
        addBtn?.querySelector('kbd, .booking-pay-enter-kbd') ||
          /Enter/i.test(addBtn?.textContent || ''),
      ),
      orphanBetweenPaidAndThrough: Boolean(orphanBetween),
      composerInline: Boolean(inline),
      addAfterPaidBy: Boolean(addR && paidR && addR.top > paidR.bottom + 2),
      rects: { add: addR, amount: amtR, method: methodR, reference: refR, paidBy: paidR },
    };
  });
}

async function expandProbe() {
  return page.evaluate(() => {
    const textOf = (el) => ((el && el.textContent) || '').replace(/\s+/g, ' ').trim();
    const row = document.querySelector('.booking-payments-inline');
    const addBtn = [...document.querySelectorAll('button')].find((el) =>
      /\+\s*Add payment/i.test(textOf(el)),
    );
    const moneyBtn = [...document.querySelectorAll('button')].find((el) =>
      /\+\s*Money came in/i.test(textOf(el)),
    );
    const amount = document.getElementById('booking-next-payment-amount');
    const method = document.querySelector('select[aria-label="Payment method"]');
    const reference = document.querySelector('input[aria-label="Payment reference"]');
    const rect = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
    };
    const addR = rect(addBtn);
    const amtR = rect(amount);
    const methodR = rect(method);
    const refR = rect(reference);
    const sameBand = (a, b) => a && b && Math.abs(a.top - b.top) <= 28;
    return {
      hasRow: Boolean(row),
      hasAddPayment: Boolean(addBtn),
      hasMoneyCameIn: Boolean(moneyBtn),
      hasEnterKbd: Boolean(
        addBtn?.querySelector('kbd, .booking-pay-enter-kbd') ||
          /Enter/i.test(addBtn?.textContent || ''),
      ),
      composerInline:
        sameBand(addR, amtR) && sameBand(addR, methodR) && sameBand(addR, refR) && addR.left > refR.left - 4,
      headers: [...document.querySelectorAll('.booking-payments-table th')].map(textOf),
      removeCount: document.querySelectorAll('.booking-pay-remove').length,
      tableRows: [...document.querySelectorAll('.booking-payments-table tbody tr')].map(textOf),
    };
  });
}

async function openBookingPaymentsProbe() {
  return page.evaluate(() => {
    const textOf = (el) => ((el && el.textContent) || '').replace(/\s+/g, ' ').trim();
    const row = document.querySelector('.booking-payments-inline');
    const addBtn = [...(row?.querySelectorAll('button') || [])].find((el) =>
      /\+\s*Add payment/i.test(textOf(el)),
    );
    const moneyBtn = [...document.querySelectorAll('button')].find((el) =>
      /\+\s*Money came in/i.test(textOf(el)),
    );
    const amount = row?.querySelector('input[aria-label="Payment amount"]');
    const method = row?.querySelector('select[aria-label="Payment method"]');
    const reference = row?.querySelector('input[aria-label="Payment reference"]');
    const date = row?.querySelector('input[aria-label="Payment date"]');
    const rect = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width };
    };
    const addR = rect(addBtn);
    const amtR = rect(amount);
    const methodR = rect(method);
    const refR = rect(reference);
    const sameBand = (a, b) => a && b && Math.abs(a.top - b.top) <= 28;
    const wrappedUnderAmount =
      addR && amtR && addR.top > amtR.bottom + 8 && Math.abs(addR.left - amtR.left) < 40;
    return {
      hasAddPayment: Boolean(addBtn),
      hasMoneyCameIn: Boolean(moneyBtn),
      hasDateOnComposer: Boolean(date),
      composerInline:
        sameBand(addR, amtR) &&
        sameBand(addR, methodR) &&
        sameBand(addR, refR) &&
        !wrappedUnderAmount,
      wrappedUnderAmount: Boolean(wrappedUnderAmount),
      fieldCount: row ? row.querySelectorAll('.booking-pay-field').length : 0,
    };
  });
}

async function addSimpleLine(amount, method, reference) {
  await page.evaluate(
    ({ amount, method, reference }) => {
      const amt = document.getElementById('booking-next-payment-amount');
      if (!amt) throw new Error('missing amount');
      const nativeSet = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      nativeSet?.call(amt, amount);
      amt.dispatchEvent(new Event('input', { bubbles: true }));
      amt.dispatchEvent(new Event('change', { bubbles: true }));
      const methodSelect = document.querySelector('select[aria-label="How paid"], select[aria-label="Payment method"]');
      if (methodSelect) {
        methodSelect.value = method;
        methodSelect.dispatchEvent(new Event('change', { bubbles: true }));
      }
      const ref =
        document.querySelector('.booking-mock-money-row input[aria-label="Reference"]') ||
        document.querySelector('input[aria-label="Payment reference"]');
      if (ref) {
        nativeSet?.call(ref, reference);
        ref.dispatchEvent(new Event('input', { bubbles: true }));
        ref.dispatchEvent(new Event('change', { bubbles: true }));
      }
    },
    { amount, method, reference },
  );
  await sleep(150);
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((el) =>
      /\+\s*Add payment/i.test((el.textContent || '').replace(/\s+/g, ' ')),
    );
    btn?.click();
  });
  await sleep(400);
}

try {
  await login();

  // 1) New booking Simple
  await goNew();
  await clickSeg('Flight');
  await sleep(300);
  await clickSeg('Simple');
  await sleep(500);
  const simple = await simpleProbe();
  const simpleShot = await shot('01-simple-composer-inline');
  const simpleOk =
    simple.hasAddPayment &&
    !simple.hasOrphanMoneyCameIn &&
    simple.composerInline &&
    !simple.orphanBetweenPaidAndThrough &&
    !simple.addAfterPaidBy &&
    simple.hasEnterKbd;
  record(
    'simple-inline',
    'Composer row inline; no orphan button above Booked through',
    simpleOk,
    { shot: simpleShot, notes: JSON.stringify(simple) },
  );

  await addSimpleLine('250', 'Zelle', 'QA-23-A');
  const lines = await page.evaluate(
    () => document.querySelectorAll('.booking-entry-payment-lines li, .booking-pay-remove').length,
  );
  const simpleLineShot = await shot('02-simple-add-line');
  record('simple-add-line', 'Enter / button adds line + ×', lines >= 1, {
    shot: simpleLineShot,
    notes: JSON.stringify({ lines }),
  });

  // 2) New booking Expand Payments
  await goNew();
  await clickSeg('Flight');
  await sleep(200);
  await clickSeg('Expand');
  await sleep(700);
  await clickPaymentsTab();
  await sleep(600);
  const expand = await expandProbe();
  const expandShot = await shot('03-expand-composer-inline');
  const expandOk =
    expand.hasAddPayment &&
    !expand.hasMoneyCameIn &&
    expand.composerInline &&
    expand.hasEnterKbd;
  record('expand-inline', 'Matches SAMPLE row + button', expandOk, {
    shot: expandShot,
    notes: JSON.stringify(expand),
  });

  await addSimpleLine('500', 'Zelle', 'QA-23-E1');
  await addSimpleLine('500', 'Card', 'QA-23-E2');
  const expandAfter = await expandProbe();
  const expandLinesShot = await shot('04-expand-two-lines');
  const expandLinesOk =
    expandAfter.removeCount >= 2 ||
    expandAfter.tableRows.filter((t) => /QA-23-E|500/i.test(t)).length >= 2;
  record('expand-add-lines', 'Add payment adds lines with ×', expandLinesOk, {
    shot: expandLinesShot,
    notes: JSON.stringify({
      removeCount: expandAfter.removeCount,
      tableRows: expandAfter.tableRows,
    }),
  });

  // 3) Open booking via shareable #booking= deep-link → Payments
  let openNotes = {};
  try {
    await login();
    const bookingId = await page.evaluate(async (base) => {
      const r = await fetch(`${base}/api/state`, { credentials: 'include' });
      if (!r.ok) return { err: r.status };
      const j = await r.json();
      const list = j.bookings || j.state?.bookings || j.data?.bookings || [];
      const b = list.find((x) => x?.id) || list[0];
      return b ? { id: String(b.id), code: b.code || null } : { err: 'none' };
    }, base);
    openNotes.booking = bookingId;
    if (!bookingId?.id) throw new Error(`no booking: ${JSON.stringify(bookingId)}`);
    await page.goto(base + `/w/transactions#booking=${encodeURIComponent(bookingId.id)}`, {
      waitUntil: 'domcontentloaded',
      timeout: 120000,
    });
    await page.waitForFunction(() => document.querySelector('.sidebar'), { timeout: 180000 });
    await page.waitForFunction(
      () =>
        Boolean(
          document.querySelector('.booking-payments-inline, .booking-detail-tab, .booking-entry'),
        ),
      { timeout: 180000 },
    );
    await sleep(1200);
    await clickSeg('Expanded');
    await sleep(600);
    await clickPaymentsTab();
    await sleep(900);
    const openPay = await openBookingPaymentsProbe();
    const openShot = await shot('05-open-booking-payments');
    const openOk =
      openPay.hasAddPayment &&
      !openPay.hasMoneyCameIn &&
      openPay.composerInline &&
      !openPay.wrappedUnderAmount &&
      !openPay.hasDateOnComposer;
    record('open-booking-inline', 'Same composer pattern; no wrapped Money came in', openOk, {
      shot: openShot,
      notes: JSON.stringify({ ...openNotes, ...openPay }),
    });
  } catch (err) {
    const failShot = await shot('05-open-booking-payments').catch(() => null);
    record('open-booking-inline', 'Same composer pattern; no wrapped Money came in', false, {
      shot: failShot,
      notes: String(err?.message || err),
    });
  }

  const summary = {
    prompt: 23,
    title: 'Payment add button: stop extra floating button look',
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
    '01-simple-composer-inline.png',
    '02-simple-add-line.png',
    '03-expand-composer-inline.png',
    '04-expand-two-lines.png',
    '05-open-booking-payments.png',
    'result.json',
  ]) {
    const src = path.join(out, file);
    if (existsSync(src)) cpSync(src, path.join(pack, file));
  }
  console.log(
    JSON.stringify(
      { pass: summary.pass, passed: summary.passed, total: summary.total, deployId },
      null,
      2,
    ),
  );
  process.exit(summary.pass ? 0 : 1);
} catch (err) {
  console.error(err);
  // Still pack whatever screenshots we got.
  try {
    writeFileSync(
      path.join(out, 'result.json'),
      JSON.stringify(
        {
          prompt: 23,
          error: String(err?.message || err),
          deployId: deployId || null,
          rows,
          stamp: new Date().toISOString(),
        },
        null,
        2,
      ),
    );
    for (const file of [
      '01-simple-composer-inline.png',
      '02-simple-add-line.png',
      '03-expand-composer-inline.png',
      '04-expand-two-lines.png',
      '05-open-booking-payments.png',
      'result.json',
    ]) {
      const src = path.join(out, file);
      if (existsSync(src)) cpSync(src, path.join(pack, file));
    }
  } catch {
    /* ignore pack errors */
  }
  process.exit(1);
} finally {
  await browser.close();
}
