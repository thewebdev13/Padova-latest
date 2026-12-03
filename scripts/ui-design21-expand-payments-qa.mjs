/**
 * Prompt 21 — Expand view: labels + payments match SAMPLE (#3).
 * Artifacts: .data/ui-design-21/ → feedbak2-dec/evidence/design-21/
 *
 * Usage: node scripts/ui-design21-expand-payments-qa.mjs [--deploy-id dpl_XXX]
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
const out = path.resolve('.data/ui-design-21');
const pack = '/Applications/MAMP/htdocs/testdo/feedbak2-dec/evidence/design-21';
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
  console.log(`${row.result} ${id}${row.notes ? ' — ' + String(row.notes).slice(0, 240) : ''}`);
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
      /^Payments(\s*\(\d+\))?$/i.test((el.textContent || '').replace(/\s+/g, ' ').trim()),
    );
    if (!tab) return false;
    tab.click();
    return true;
  });
}

async function expandProbe() {
  return page.evaluate(() => {
    const textOf = (el) => ((el && el.textContent) || '').replace(/\s+/g, ' ').trim();
    const strip = document.querySelector('.booking-facts-strip');
    const labels = [...(strip?.querySelectorAll('.booking-facts-strip-label') || [])].map(textOf);
    const values = [...(strip?.querySelectorAll('.booking-facts-strip-item b') || [])].map(textOf);
    const clipped = [...(strip?.querySelectorAll('.booking-facts-strip-label, .booking-facts-strip-item b') || [])]
      .map((el) => {
        const style = getComputedStyle(el);
        const ellipsis =
          style.textOverflow === 'ellipsis' ||
          style.whiteSpace === 'nowrap' ||
          /where book\.\.\./i.test(textOf(el));
        const truncated =
          el.scrollWidth > el.clientWidth + 1 && style.whiteSpace === 'nowrap';
        return {
          text: textOf(el),
          ellipsisCss: style.textOverflow,
          whiteSpace: style.whiteSpace,
          truncated: Boolean(truncated),
          bad: Boolean(ellipsis && /where book/i.test(textOf(el))) || truncated,
        };
      })
      .filter((r) => r.bad || /where book\.\.\./i.test(r.text));

    const addBtn = [...document.querySelectorAll('button')].find((el) =>
      /\+\s*Add payment/i.test(textOf(el)),
    );
    const moneyBtn = [...document.querySelectorAll('button')].find((el) =>
      /\+\s*Money came in/i.test(textOf(el)),
    );
    const hasEnterKbd = Boolean(
      addBtn?.querySelector('kbd, .booking-pay-enter-kbd') ||
        /Enter/i.test(addBtn?.textContent || ''),
    );
    const headers = [...document.querySelectorAll('.booking-payments-table th')].map(textOf);
    const redErrors = [...document.querySelectorAll('.field-hint-error')].map(textOf).filter(Boolean);
    const amountInput = document.getElementById('booking-next-payment-amount');
    const amountBox = amountInput?.closest('.booking-pay-field');
    const amountHasError = amountBox?.classList.contains('has-error');
    const footer = document.querySelector('.modal-footer.booking-mock-footer');
    const footerBtns = [...(footer?.querySelectorAll('button') || [])].map(textOf);
    const payPanel = document.querySelector('.booking-payments-panel, .booking-payments-inline');
    let footerCovers = false;
    if (footer && payPanel) {
      const f = footer.getBoundingClientRect();
      const p = payPanel.getBoundingClientRect();
      footerCovers = p.bottom > f.top + 4 && p.top < f.bottom;
    }
    const tableRows = [...document.querySelectorAll('.booking-payments-table tbody tr')].map(textOf);
    return {
      labels,
      values,
      clipped,
      hasAddPayment: Boolean(addBtn),
      hasMoneyCameIn: Boolean(moneyBtn),
      hasEnterKbd,
      headers,
      redErrors,
      amountHasError: Boolean(amountHasError),
      footerBtns,
      footerCovers,
      tableRows,
      whereBookedLabel: labels.find((t) => /Where booked|Confirmation/i.test(t)) || null,
    };
  });
}

async function addPayment(amount, method, reference) {
  await page.evaluate(
    ({ amount, method, reference }) => {
      const amt = document.getElementById('booking-next-payment-amount');
      if (!amt) throw new Error('missing amount');
      const nativeSet = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      nativeSet?.call(amt, amount);
      amt.dispatchEvent(new Event('input', { bubbles: true }));
      amt.dispatchEvent(new Event('change', { bubbles: true }));
      const methodSelect = document.querySelector('select[aria-label="Payment method"]');
      if (methodSelect) {
        methodSelect.value = method;
        methodSelect.dispatchEvent(new Event('change', { bubbles: true }));
      }
      const ref = document.querySelector('input[aria-label="Payment reference"]');
      if (ref) {
        nativeSet?.call(ref, reference);
        ref.dispatchEvent(new Event('input', { bubbles: true }));
        ref.dispatchEvent(new Event('change', { bubbles: true }));
      }
    },
    { amount, method, reference },
  );
  await sleep(200);
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((el) =>
      /\+\s*Add payment/i.test((el.textContent || '').replace(/\s+/g, ' ')),
    );
    btn?.click();
  });
  await sleep(500);
}

try {
  await login();
  await goNew();
  await clickType('Hotel');
  await sleep(400);
  const expanded = await clickExpand();
  await sleep(900);
  const paymentsTab = await clickExpandPaymentsTab();
  await sleep(700);

  const idle = await expandProbe();
  const metaShot = await shot('01-expand-meta-labels');
  const metaOk =
    expanded &&
    paymentsTab &&
    idle.clipped.length === 0 &&
    !idle.labels.some((t) => /where book\.\.\./i.test(t)) &&
    idle.labels.some((t) => /^Where booked$/i.test(t) || /^Confirmation at /i.test(t)) &&
    idle.values.some((t) => /^Not added$/i.test(t));
  record('expand-meta', 'Full meta labels; no mid-word ellipsis; Not added visible', metaOk, {
    shot: metaShot,
    notes: JSON.stringify({
      labels: idle.labels,
      clipped: idle.clipped,
      whereBookedLabel: idle.whereBookedLabel,
    }),
  });

  const idlePayShot = await shot('02-expand-payments-idle');
  const idlePayOk =
    idle.hasAddPayment &&
    !idle.hasMoneyCameIn &&
    idle.hasEnterKbd &&
    idle.headers.join(' ').toLowerCase().includes('date') &&
    idle.headers.join(' ').toLowerCase().includes('amount') &&
    idle.redErrors.length === 0 &&
    !idle.amountHasError &&
    !idle.footerCovers &&
    idle.footerBtns.some((t) => /Cancel/i.test(t)) &&
    idle.footerBtns.some((t) => /^Save$/i.test(t) || /Save Draft/i.test(t));
  record(
    'expand-payments-idle',
    'Table + Add payment + Enter; no permanent red Amount spam; footer clear',
    idlePayOk,
    {
      shot: idlePayShot,
      notes: JSON.stringify({
        hasAddPayment: idle.hasAddPayment,
        hasMoneyCameIn: idle.hasMoneyCameIn,
        hasEnterKbd: idle.hasEnterKbd,
        headers: idle.headers,
        redErrors: idle.redErrors,
        amountHasError: idle.amountHasError,
        footerCovers: idle.footerCovers,
        footerBtns: idle.footerBtns,
      }),
    },
  );

  await addPayment('500', 'Zelle', 'QA-REF-1');
  await addPayment('500', 'Card', 'QA-REF-2');
  const two = await expandProbe();
  const twoShot = await shot('03-expand-two-payments');
  const paymentLines = two.tableRows.filter(
    (t) => /\$500\.00|500\.00|Zelle|Card|QA-REF/i.test(t) && !/No payments yet/i.test(t),
  );
  const removeBtns = await page.evaluate(
    () => document.querySelectorAll('.booking-pay-remove').length,
  );
  const twoOk = paymentLines.length >= 2 && removeBtns >= 2;
  record('expand-two-payments', 'Two payment rows with ×', twoOk, {
    shot: twoShot,
    notes: JSON.stringify({ paymentLines, removeBtns, tableRows: two.tableRows }),
  });

  // Fresh idle Amount: clear lines by reloading Expand Payments after new page.
  await goNew();
  await clickType('Flight');
  await sleep(300);
  await clickExpand();
  await sleep(700);
  await clickExpandPaymentsTab();
  await sleep(500);
  const fresh = await expandProbe();
  const freshShot = await shot('04-expand-amount-idle-clean');
  const freshOk = fresh.redErrors.length === 0 && !fresh.amountHasError && fresh.hasAddPayment;
  record('idle-amount-clean', 'Idle empty Amount has no scary red spam', freshOk, {
    shot: freshShot,
    notes: JSON.stringify({
      redErrors: fresh.redErrors,
      amountHasError: fresh.amountHasError,
      hasAddPayment: fresh.hasAddPayment,
    }),
  });

  const summary = {
    prompt: 21,
    title: 'Expand view: labels + payments match SAMPLE (#3)',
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
    '01-expand-meta-labels.png',
    '02-expand-payments-idle.png',
    '03-expand-two-payments.png',
    '04-expand-amount-idle-clean.png',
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
  writeFileSync(
    path.join(out, 'result.json'),
    JSON.stringify({ pass: false, error: String(err?.stack || err), deployId }, null, 2),
  );
  process.exit(1);
} finally {
  await browser.close();
}
