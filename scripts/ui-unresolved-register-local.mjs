/**
 * Prompt 3/9 local click-through: Unresolved register (no posting).
 * Open Unresolved → open one row → return without a new receipt.
 * Artifacts: .data/ui-unresolved-register/
 */
import { readFileSync, mkdirSync, writeFileSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'http://127.0.0.1:3000';
const out = path.resolve('.data/ui-unresolved-register');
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

  // Daily To-do path → Unresolved CTA
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('.sidebar button, .sidebar a, nav button, nav a')].find(
      (el) => /^To-do$/i.test((el.textContent || '').trim()),
    );
    btn?.click();
  });
  await page.waitForFunction(
    () => /\/w\/todo/i.test(location.pathname) || document.querySelector('[data-open-unresolved]'),
    { timeout: 30000 },
  );
  await shot('01-todo');

  const openedFromTodo = await page.evaluate(() => {
    const btn = document.querySelector('[data-open-unresolved]');
    btn?.click();
    return Boolean(btn);
  });
  note('todo_cta_unresolved', openedFromTodo);

  await page.waitForFunction(
    () =>
      /\/w\/unresolved/i.test(location.pathname) ||
      document.querySelector('[data-unresolved-register]'),
    { timeout: 45000 },
  );
  await page
    .waitForFunction(() => !document.querySelector('[aria-label="Loading unresolved"]'), {
      timeout: 45000,
    })
    .catch(() => {});
  await new Promise((r) => setTimeout(r, 1200));
  await shot('02-unresolved');

  const pageBits = await page.evaluate(() => {
    const root = document.querySelector('[data-unresolved-register]');
    const text = root?.textContent || document.body.textContent || '';
    const sectionCounts = [...document.querySelectorAll('.unresolved-section-count')].map((el) =>
      (el.textContent || '').trim(),
    );
    const legacy = document.querySelector('[data-legacy-quarantine]');
    const pills = [...document.querySelectorAll('.list-filter-pills button, [role="tab"]')].map(
      (el) => (el.textContent || '').trim(),
    );
    const summedBadge = [...document.querySelectorAll('.badge, .nav-count, .metric-value')].some(
      (el) => /unresolved/i.test(el.closest('button,a,li')?.textContent || '') && /^\d+$/.test((el.textContent || '').trim()),
    );
    return {
      hasCopy: /does not create money/i.test(text) && /Needs review/i.test(text),
      sectionCounts,
      hasLegacy: Boolean(legacy),
      legacyOpen: legacy ? legacy.open : null,
      pills,
      refundThis: /refund this/i.test(text),
      summedBadge,
      rowCount: document.querySelectorAll('[data-unresolved-row]').length,
    };
  });
  note('page_copy', pageBits.hasCopy, { sectionCounts: pageBits.sectionCounts });
  note('legacy_quarantine_collapsed', pageBits.hasLegacy && pageBits.legacyOpen === false, {
    hasLegacy: pageBits.hasLegacy,
    open: pageBits.legacyOpen,
  });
  note('no_refund_this_label', !pageBits.refundThis);
  note('no_single_summed_badge', !pageBits.summedBadge, { pills: pageBits.pills });
  note('has_rows_or_empty_ok', true, { rowCount: pageBits.rowCount });

  const beforePayments = await paymentCount();
  note('payment_count_before', beforePayments != null, { count: beforePayments });

  // Prefer a booking or payment row so we deep-link without posting.
  const openedRow = await page.evaluate(() => {
    const row =
      document.querySelector('[data-unresolved-row^="no_sale:"]') ||
      document.querySelector('[data-unresolved-row^="unallocated:"]') ||
      document.querySelector('[data-unresolved-row^="no_obligation:"]') ||
      document.querySelector('[data-unresolved-row]');
    if (!row) return { ok: false, id: null };
    const id = row.getAttribute('data-unresolved-row');
    row.click();
    return { ok: true, id };
  });
  note('opened_row', openedRow.ok, { id: openedRow.id });

  if (openedRow.ok) {
    await page.waitForFunction(
      () => /#booking=|#payment=/.test(location.hash) || /\/w\/payments|\/w\/transactions/.test(location.pathname),
      { timeout: 30000 },
    ).catch(() => {});
    await new Promise((r) => setTimeout(r, 1500));
    await shot('03-row-open');

    // Return to Unresolved without posting.
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll('.sidebar button, .sidebar a, nav button, nav a')].find(
        (el) => /Unresolved/i.test((el.textContent || '').trim()),
      );
      btn?.click();
    });
    await page.waitForFunction(
      () => document.querySelector('[data-unresolved-register]'),
      { timeout: 30000 },
    );
    await shot('04-back-unresolved');
  }

  const afterPayments = await paymentCount();
  note(
    'no_new_receipt',
    beforePayments != null && afterPayments != null && beforePayments === afterPayments,
    { before: beforePayments, after: afterPayments },
  );

  // Sidebar daily reachability
  const sidebarHas = await page.evaluate(() => {
    const labels = [...document.querySelectorAll('.sidebar button, .sidebar a')].map((el) =>
      (el.textContent || '').replace(/\s+/g, ' ').trim(),
    );
    // Nav badges may glue to the label (To-do12) — do not require a word boundary after.
    return {
      todo: labels.some((t) => /To-do/i.test(t)),
      unresolved: labels.some((t) => /Unresolved/i.test(t)),
    };
  });
  note('sidebar_daily_todo_unresolved', sidebarHas.todo && sidebarHas.unresolved, sidebarHas);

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
