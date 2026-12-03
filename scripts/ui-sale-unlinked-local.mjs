/**
 * Prompt 6/9 local click-through: Sale without linked receipt.
 * Opens the desk, checks the gap label, and clicks Find source once.
 * Does not save a receipt. Local synthetic server only.
 * Artifacts: .data/ui-sale-unlinked/
 */
import { readFileSync, mkdirSync, writeFileSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'http://127.0.0.1:3000';
const out = path.resolve('.data/ui-sale-unlinked');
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

  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('.sidebar button, .sidebar a')].find((el) =>
      /^Unresolved$/i.test((el.textContent || '').replace(/\s+/g, ' ').trim()),
    );
    btn?.click();
  });
  await page.waitForFunction(
    () =>
      /\/w\/unresolved/i.test(location.pathname) ||
      document.querySelector('[data-unresolved-register]'),
    { timeout: 45000 },
  );
  await new Promise((r) => setTimeout(r, 1500));
  await shot('01-unresolved');

  const desk = await page.evaluate(() => {
    const root = document.querySelector('[data-unresolved-register]');
    const text = root?.textContent || '';
    const buttons = [...(root?.querySelectorAll('button') || [])].map((el) =>
      (el.textContent || '').replace(/\s+/g, ' ').trim(),
    );
    return {
      hasSection: /Sale without linked receipt/i.test(text),
      hasLabel: /Unlinked — not a balance/.test(text),
      owes: /customer owes|receivable|mark paid|create balance|link all/i.test(text),
      buttons: buttons.filter((label) => /find source|link all|mark paid|create balance/i.test(label)),
      rows: document.querySelectorAll('[data-sale-unlinked-row]').length,
      findButtons: document.querySelectorAll('[data-find-source]').length,
    };
  });
  note('section_visible', desk.hasSection, { rows: desk.rows });
  note('gap_label', desk.hasLabel);
  note('not_a_balance_and_no_bulk', !desk.owes, { buttons: desk.buttons });
  note(
    'no_bulk_button',
    desk.buttons.every((label) => /^Find source$/i.test(label)),
    { buttons: desk.buttons },
  );

  const before = await paymentCount();
  note('payment_count_before', before != null, { count: before });

  const opened = await page.evaluate(() => {
    const btn = document.querySelector('[data-find-source]');
    if (!btn) return { clicked: false };
    const id = btn.getAttribute('data-find-source');
    btn.click();
    return { clicked: true, id };
  });
  note('find_source_click', true, opened);
  if (opened.clicked) {
    await new Promise((r) => setTimeout(r, 1800));
    await shot('02-find-source');
    const afterClick = await page.evaluate(() => ({
      match: Boolean(document.querySelector('[data-match-queue]')),
      confirm: Boolean(document.querySelector('[data-match-confirm="open"]')),
      allocate: Boolean(document.querySelector('[data-link-allocate="open"]')),
      review: Boolean(document.querySelector('[data-sale-unlinked-review]')),
      saveAll: Boolean(
        [...document.querySelectorAll('button')].find((el) =>
          /link all|mark paid|create balance/i.test(el.textContent || ''),
        ),
      ),
    }));
    note('find_source_does_not_bulk_post', !afterClick.saveAll, afterClick);
  }

  const after = await paymentCount();
  note('no_new_receipt', before != null && after != null && before === after, {
    before,
    after,
  });

  const pass = findings.every((f) => f.ok);
  const result = { pass, findings, at: new Date().toISOString() };
  writeFileSync(path.join(out, 'result.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));
  await browser.close();
  process.exit(pass ? 0 : 1);
} catch (err) {
  const result = {
    pass: false,
    error: String(err?.stack || err),
    findings,
    at: new Date().toISOString(),
  };
  writeFileSync(path.join(out, 'result.json'), JSON.stringify(result, null, 2));
  console.error(err);
  await browser.close().catch(() => {});
  process.exit(1);
}
