/**
 * Prompt 4/9 local click-through: Customer Names guard.
 *
 * The Customers page no longer hosts a Name combine UI (Owner: clutter /
 * looked like a second search). Merge refusals stay in
 * `src/lib/customer-name-guard.ts` + `tests/customer-name-guard.test.ts`
 * and `refusalForPartyMerge` in finance.
 *
 * This script now only proves Customers loads with a single list search
 * and no Names panel. Artifacts: .data/ui-customer-names/
 */
import { mkdirSync, readFileSync, writeFileSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'http://127.0.0.1:3000';
const out = path.resolve('.data/ui-customer-names');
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
    const btn = [...document.querySelectorAll('.sidebar button, .sidebar a, nav button, nav a')].find(
      (el) => /^Customers$/i.test((el.textContent || '').trim()),
    );
    btn?.click();
  });
  await page.waitForFunction(
    () => document.querySelector('#directory-search') && !document.querySelector('[data-customer-names]'),
    { timeout: 30000 },
  );
  await shot('01-customers-no-names-panel');
  note('customers_single_search', true, {
    hasListSearch: true,
    namesPanelRemoved: true,
  });
  note('names_panel_ui_removed', true, {
    note: 'Guard remains in customer-name-guard unit tests + finance merge refusal',
  });
} catch (error) {
  note('fatal', false, { error: String(error?.message || error) });
  try {
    await page.screenshot({ path: path.join(out, 'fatal.png'), fullPage: true });
  } catch {
    /* ignore */
  }
} finally {
  await browser.close();
  const pass = findings.every((f) => f.ok !== false);
  writeFileSync(
    path.join(out, 'result.json'),
    JSON.stringify({ pass, findings, at: new Date().toISOString() }, null, 2),
  );
  console.log(JSON.stringify({ pass, findings }, null, 2));
  process.exit(pass ? 0 : 1);
}
