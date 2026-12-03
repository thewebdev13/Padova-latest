/**
 * Prompt 5/9 local click-through: Match queue does not post until Save.
 * Synthetic rows only. Does not click Save.
 * Artifacts: .data/ui-match-queue/
 */
import { mkdirSync, readFileSync, writeFileSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'http://127.0.0.1:3000';
const out = path.resolve('.data/ui-match-queue');
mkdirSync(out, { recursive: true });
const creds = JSON.parse(readFileSync('.data/ui-qa/local-owner.json', 'utf8'));

const findings = [];
const note = (id, ok, detail = {}) =>
  findings.push({ id, ok, detail: detail && Object.keys(detail).length ? detail : undefined });

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=1440,1000'],
  defaultViewport: { width: 1440, height: 1000 },
});
const page = await browser.newPage();
page.setDefaultTimeout(120000);

async function shot(name) {
  await page.screenshot({ path: path.join(out, `${name}.png`), fullPage: false });
}

async function paymentCount() {
  return page.evaluate(async () => {
    const r = await fetch('/api/state?bundle=critical');
    if (!r.ok) return null;
    const j = await r.json().catch(() => null);
    const payments = Array.isArray(j?.payments) ? j.payments : [];
    return payments.length;
  });
}

try {
  await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
  const already = await page
    .waitForFunction(() => document.querySelector('.sidebar'), { timeout: 4000 })
    .then(() => true)
    .catch(() => false);
  if (!already) {
    await page.waitForSelector('input[type="email"], input[type="password"]', { timeout: 20000 });
    await page.evaluate(
      (email, password) => {
        const emailEl = document.querySelector('input[type="email"]');
        const passEl =
          document.querySelector('input[type="password"]') ||
          document.querySelector('input[name="password"]');
        const set = (el, val) => {
          if (!el) return;
          const desc = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value');
          desc?.set?.call(el, val);
          el.dispatchEvent(new Event('input', { bubbles: true }));
        };
        set(emailEl, email);
        set(passEl, password);
      },
      creds.email,
      creds.password,
    );
    await page.evaluate(() => {
      const btn =
        document.querySelector('button[type="submit"]') ||
        [...document.querySelectorAll('button')].find((b) => /sign in/i.test(b.textContent || ''));
      btn?.click();
    });
    await page.waitForFunction(() => document.querySelector('.sidebar'), { timeout: 60000 });
  }
  note('login', true);

  const before = await paymentCount();
  note('payment_count_before', before != null, { count: before });

  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('.sidebar button, .sidebar a')].find((el) =>
      /^Match$/i.test((el.textContent || '').trim()),
    );
    btn?.click();
  });
  await page.waitForFunction(
    () => /\/w\/match/i.test(location.pathname) || document.querySelector('[data-match-queue]'),
    { timeout: 30000 },
  );
  await new Promise((r) => setTimeout(r, 800));
  await shot('01-match');

  const pageBits = await page.evaluate(() => {
    const root = document.querySelector('[data-match-queue]');
    const text = root?.textContent || '';
    const rows = [...document.querySelectorAll('[data-match-row]')].map((el) => ({
      id: el.getAttribute('data-match-row'),
      status: el.getAttribute('data-match-status'),
    }));
    return {
      copy: /Nothing is posted until you save the receipt\./.test(text),
      feeCopy: /fee stays a fee/i.test(text),
      rows,
      reviewCount: document.querySelectorAll('[data-match-review]').length,
    };
  });
  note('page_copy', pageBits.copy && pageBits.feeCopy, {
    rows: pageBits.rows.length,
    reviewCount: pageBits.reviewCount,
  });
  const needs = pageBits.rows.filter((r) => r.status === 'needs_review');
  note('needs_review_rows', needs.length > 0, { count: needs.length });

  const afterOpen = await paymentCount();
  note('open_match_posts_nothing', before != null && afterOpen === before, {
    before,
    after: afterOpen,
  });

  const dismissed = await page.evaluate(() => {
    const btn = document.querySelector('[data-match-dismiss]');
    const id = btn?.getAttribute('data-match-dismiss') || null;
    btn?.click();
    return id;
  });
  await new Promise((r) => setTimeout(r, 400));
  const dismissedStatus = await page.evaluate((id) => {
    if (!id) return null;
    return document.querySelector(`[data-match-row="${id}"]`)?.getAttribute('data-match-status');
  }, dismissed);
  note('dismiss_keeps_row', dismissedStatus === 'dismissed', { id: dismissed, status: dismissedStatus });

  const afterDismiss = await paymentCount();
  note('dismiss_posts_nothing', afterDismiss === before, { before, after: afterDismiss });

  const review = await page.evaluate(() => {
    const btn = document.querySelector('[data-match-review]');
    if (!btn) return { clicked: false };
    btn.click();
    return { clicked: true, id: btn.getAttribute('data-match-review') };
  });
  note('review_available', review.clicked, review);
  if (review.clicked) {
    await page.waitForFunction(
      () => /#booking=/.test(location.hash) && document.querySelector('[data-match-confirm="open"]'),
      { timeout: 30000 },
    );
    await new Promise((r) => setTimeout(r, 600));
    await shot('02-review-on-booking');
    const confirmBits = await page.evaluate(() => {
      const amount = document.querySelector('[aria-label="Amount"]');
      const reference = document.querySelector('[aria-label="Reference"]');
      return {
        path: location.pathname + location.hash,
        amount: amount && 'value' in amount ? String(amount.value) : '',
        reference: reference && 'value' in reference ? String(reference.value) : '',
        title: /Money came in/.test(document.body.textContent || ''),
        copy: /Nothing is posted until you save the receipt\./.test(document.body.textContent || ''),
      };
    });
    note('review_stays_on_booking', /#booking=/.test(confirmBits.path) && !/\/w\/payments/i.test(confirmBits.path), {
      path: confirmBits.path,
    });
    note('review_fills_amount_and_reference', Boolean(confirmBits.amount) && Boolean(confirmBits.reference) && confirmBits.amount !== '0.00', confirmBits);
    note('review_not_saved_copy', confirmBits.copy && confirmBits.title);
    const afterReview = await paymentCount();
    note('review_posts_nothing', afterReview === before, { before, after: afterReview });
  }

  const pass = findings.every((f) => f.ok);
  writeFileSync(path.join(out, 'result.json'), JSON.stringify({ pass, findings }, null, 2));
  console.log(JSON.stringify({ pass, findings }, null, 2));
  if (!pass) process.exitCode = 1;
} catch (err) {
  note('crash', false, { message: err instanceof Error ? err.message : String(err) });
  writeFileSync(path.join(out, 'result.json'), JSON.stringify({ pass: false, findings }, null, 2));
  console.error(err);
  process.exitCode = 1;
} finally {
  await browser.close();
}
