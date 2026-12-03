/**
 * Local click-through: booking View Payments shell (mock compact).
 * Does not QA deploy. Uses .data/ui-qa/local-owner.json.
 */
import { readFileSync, mkdirSync, writeFileSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'http://127.0.0.1:3000';
const bookingId = '3ca038f2-7bc5-49f9-8ba6-e22328b760f8';
const out = path.resolve('.data/ui-booking-view-fix');
mkdirSync(out, { recursive: true });
const creds = JSON.parse(readFileSync('.data/ui-qa/local-owner.json', 'utf8'));

const findings = [];
const note = (id, ok, detail = {}) => findings.push({ id, ok, ...detail });

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=1440,1000'],
  defaultViewport: { width: 1440, height: 1000 },
});
const page = await browser.newPage();
page.setDefaultTimeout(45000);

async function shot(name) {
  await page.screenshot({ path: path.join(out, `${name}.png`), fullPage: false });
}

try {
  await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
  // Already signed in?
  const already = await page
    .waitForFunction(() => document.querySelector('.sidebar'), { timeout: 4000 })
    .then(() => true)
    .catch(() => false);
  if (!already) {
    await page.waitForSelector('input[type="email"], input[type="password"]', {
      timeout: 20000,
    });
    await page.evaluate((email, password) => {
      const emailEl = document.querySelector('input[type="email"]');
      const passEl =
        document.querySelector('input[type="password"]') ||
        document.querySelector('input[name="password"]');
      if (emailEl) {
        emailEl.focus();
        emailEl.value = email;
        emailEl.dispatchEvent(new Event('input', { bubbles: true }));
      }
      if (passEl) {
        passEl.focus();
        passEl.value = password;
        passEl.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }, creds.email, creds.password);
    const clicked = await page.evaluate(() => {
      const btn =
        document.querySelector('button[type="submit"]') ||
        [...document.querySelectorAll('button')].find((b) =>
          /sign in/i.test(b.textContent || ''),
        );
      if (!btn) return false;
      btn.click();
      return true;
    });
    if (!clicked) {
      const body = await page.evaluate(() => (document.body?.innerText || '').slice(0, 400));
      note('login', false, { error: 'Sign in button missing', body });
      await shot('fatal');
      throw new Error('Sign in button missing');
    }
    try {
      await page.waitForFunction(() => document.querySelector('.sidebar'), { timeout: 60000 });
      note('login', true);
    } catch (e) {
      const body = await page.evaluate(() => (document.body?.innerText || '').slice(0, 400));
      note('login', false, { error: String(e?.message || e), body });
      await shot('fatal');
      throw e;
    }
  } else {
    note('login', true, { already: true });
  }

  await page.goto(`${base}/w/transactions#booking=${bookingId}`, {
    waitUntil: 'domcontentloaded',
  });
  try {
    await page.waitForFunction(
      () =>
        document.querySelector('.booking-expanded-customer') ||
        document.querySelector('.booking-money-sum') ||
        document.querySelector('.booking-detail-tabs'),
      { timeout: 60000 },
    );
  } catch (e) {
    const body = await page.evaluate(() => (document.body?.innerText || '').slice(0, 600));
    note('booking_load', false, { error: String(e?.message || e), body });
    await shot('fatal');
    throw e;
  }
  await new Promise((r) => setTimeout(r, 1500));
  await shot('01-booking-view');

  const check = await page.evaluate(() => {
    const text = document.body.innerText || '';
    const moneyLabels = [...document.querySelectorAll('.booking-money-sum-label')].map((el) =>
      (el.textContent || '').trim(),
    );
    const tabs = [...document.querySelectorAll('.booking-detail-tab')].map((el) =>
      (el.textContent || '').replace(/\s+/g, ' ').trim(),
    );
    const mciOpen = Boolean(document.querySelector('.booking-payments-inline-mci .money-came-in'));
    const inlineRow = Boolean(document.querySelector('.booking-payments-inline'));
    const table = Boolean(document.querySelector('.booking-payments-table'));
    const glance = Boolean(document.querySelector('.booking-sheet-glance'));
    const evidenceOpen = Boolean(
      document.querySelector('details.sheet-evidence-panel[open]'),
    );
    const evidenceExists = Boolean(document.querySelector('details.sheet-evidence-panel'));
    const planMoreOpen = Boolean(
      document.querySelector('details.booking-payments-plan-more[open]'),
    );
    const breadcrumb = (document.querySelector('.breadcrumb b')?.textContent || '').trim();
    const title = (document.querySelector('.booking-expanded-customer')?.textContent || '').trim();
    return {
      textHasRecordDetails: /Record details/i.test(text) && breadcrumb === 'Record details',
      breadcrumb,
      title,
      moneyLabels,
      tabs: tabs.slice(0, 8),
      mciOpen,
      inlineRow,
      table,
      glance,
      evidenceOpen,
      evidenceExists,
      planMoreOpen,
      hasConfirmedExpected:
        moneyLabels.includes('Confirmed') || moneyLabels.includes('Expected'),
      hasProfit: moneyLabels.includes('Profit'),
      yellowScrap: /Sale Incomplete|Pax Incomplete|Cost Incomplete ·/.test(text),
    };
  });

  note('money_strip_mock', check.hasProfit && !check.hasConfirmedExpected, {
    moneyLabels: check.moneyLabels,
  });
  note('no_glance_scrap', !check.glance && !check.yellowScrap, {
    glance: check.glance,
    yellowScrap: check.yellowScrap,
  });
  note('payments_compact_default', check.table && check.inlineRow && !check.mciOpen, {
    table: check.table,
    inlineRow: check.inlineRow,
    mciOpen: check.mciOpen,
  });
  note('evidence_collapsed', !check.evidenceOpen, {
    evidenceExists: check.evidenceExists,
    evidenceOpen: check.evidenceOpen,
  });
  note('plan_more_collapsed', !check.planMoreOpen);
  note('breadcrumb_not_record_details', !check.textHasRecordDetails, {
    breadcrumb: check.breadcrumb,
    title: check.title,
  });
  note('tabs_payments_first', /^Payments/i.test(check.tabs[0] || ''), { tabs: check.tabs });

  // Open MCI on booking (Payments inline only — never sidebar Payments jump).
  const opened = await page.evaluate(() => {
    const btn = document.querySelector('.booking-payments-inline button.btn.primary');
    if (!btn || !/\+?\s*Money came in/i.test(btn.textContent || '')) return false;
    btn.click();
    return true;
  });
  await new Promise((r) => setTimeout(r, 800));
  await shot('02-mci-open');
  const afterOpen = await page.evaluate(() => ({
    mci: Boolean(document.querySelector('.booking-payments-inline-mci .money-came-in')),
    hash: location.hash,
    path: location.pathname,
  }));
  note('mci_opens_on_booking', opened && afterOpen.mci && /booking=/.test(afterOpen.hash), afterOpen);

  await page.evaluate(() => {
    const cancel = [...document.querySelectorAll('.money-came-in button')].find((b) =>
      /Cancel/i.test(b.textContent || ''),
    );
    cancel?.click();
  });
  await new Promise((r) => setTimeout(r, 500));
  const afterCancel = await page.evaluate(() => ({
    mci: Boolean(document.querySelector('.booking-payments-inline-mci .money-came-in')),
    inline: Boolean(document.querySelector('.booking-payments-inline')),
    hash: location.hash,
  }));
  note('mci_cancel_stays_on_booking', !afterCancel.mci && afterCancel.inline && /booking=/.test(afterCancel.hash), afterCancel);
  await shot('03-after-cancel');

  // Expand New booking tabs parity check (labels only).
  await page.goto(`${base}/w/new-booking`, { waitUntil: 'networkidle2' });
  await page.waitForFunction(() => document.querySelector('.booking-entry'), { timeout: 30000 });
  await page.evaluate(() => {
    const expand = [...document.querySelectorAll('button')].find((b) =>
      /^Expand$/i.test((b.textContent || '').trim()),
    );
    expand?.click();
  });
  await new Promise((r) => setTimeout(r, 700));
  await shot('04-new-expand');
  const expandTabs = await page.evaluate(() =>
    [...document.querySelectorAll('.booking-detail-tab')].map((el) =>
      (el.textContent || '').replace(/\s+/g, ' ').trim(),
    ),
  );
  note(
    'new_expand_same_tabs',
    expandTabs[0]?.startsWith('Payments') &&
      expandTabs.some((t) => t.startsWith('Documents')),
    { expandTabs },
  );
} catch (err) {
  note('fatal', false, { error: String(err?.message || err) });
  await shot('fatal').catch(() => {});
} finally {
  await browser.close();
}

const pass = findings.every((f) => f.ok);
writeFileSync(
  path.join(out, 'result.json'),
  JSON.stringify({ pass, findings }, null, 2),
);
console.log(JSON.stringify({ pass, findings }, null, 2));
process.exit(pass ? 0 : 1);
