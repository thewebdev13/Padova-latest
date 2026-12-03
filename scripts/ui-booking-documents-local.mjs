/**
 * Prompt 7/9 local click-through: attach a file and prepare an itinerary draft
 * on one synthetic booking. Reload keeps both. Status stays Draft.
 * No send. No QA upload.
 * Artifacts: .data/ui-booking-documents/
 */
import { mkdirSync, readFileSync, writeFileSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'http://127.0.0.1:3000';
const out = path.resolve('.data/ui-booking-documents');
mkdirSync(out, { recursive: true });
const sample = path.join(out, 'sample-confirm.txt');
writeFileSync(sample, 'Synthetic confirmation for this booking only.\n');
const creds = JSON.parse(readFileSync('.data/ui-qa/local-owner.json', 'utf8'));

const findings = [];
const note = (id, ok, detail = {}) =>
  findings.push({ id, ok: Boolean(ok), detail: detail && Object.keys(detail).length ? detail : undefined });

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

async function cmd(kind, data) {
  return page.evaluate(
    async (k, d) => {
      const r = await fetch('/api/commands', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: crypto.randomUUID(), kind: k, data: d }),
      });
      const body = await r.json().catch(() => ({}));
      return { ok: r.ok, status: r.status, error: body.error || null, id: body.result?.id || null };
    },
    kind,
    data,
  );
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

async function openDocuments() {
  await page.evaluate(() => {
    const tab = [...document.querySelectorAll('.booking-detail-tab')].find((b) =>
      /Documents and history/i.test(b.textContent || ''),
    );
    tab?.click();
  });
  await page.waitForSelector('.booking-documents-panel', { timeout: 20000 });
  await new Promise((r) => setTimeout(r, 400));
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

  const customer = await cmd('party', {
    kind: 'person',
    name: 'P7 Docs Traveler',
    roles: ['customer', 'traveler'],
  });
  const supplier = await cmd('party', {
    kind: 'company',
    name: 'P7 Docs Air',
    roles: ['seller'],
  });
  const booking = await cmd('booking', {
    customer_id: customer.id,
    supplier_id: supplier.id,
    product: 'Flight',
    channel: 'Direct',
    summary: 'P7 documents synthetic',
    booked_on: '2026-12-01',
    travel_start: '2026-12-10',
    travel_end: '2026-12-12',
    traveler_ids: customer.id ? [customer.id] : [],
    confirmations: ['P7DOCS'],
    sale: 2500,
  });
  note('synthetic_booking', booking.ok && Boolean(booking.id), {
    booking: booking.id,
    customer: customer.error,
    supplier: supplier.error,
    error: booking.error,
  });
  if (!booking.ok || !booking.id) throw new Error(booking.error || 'Could not create the synthetic booking');

  await page.goto(`${base}/w/transactions#booking=${booking.id}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.booking-detail-tabs', { timeout: 60000 });
  note('stays_on_booking', page.url().includes(`#booking=${booking.id}`), { url: page.url() });
  await openDocuments();
  await shot('01-documents-empty');

  const input = await page.$('input[aria-label="Attach file"]');
  if (!input) throw new Error('Attach file control is missing');
  await input.uploadFile(sample);
  await page.waitForFunction(
    () => document.querySelector('[data-booking-file-name="sample-confirm.txt"]'),
    { timeout: 30000 },
  );
  note('file_attached', true);

  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('.booking-documents-panel button')].find((b) =>
      /Prepare itinerary/i.test(b.textContent || ''),
    );
    btn?.click();
  });
  await page.waitForFunction(
    () => document.querySelector('[data-itinerary-status="Draft"]'),
    { timeout: 30000 },
  );
  await shot('02-draft');
  const beforeReload = await page.evaluate(() => ({
    hash: location.hash,
    path: location.pathname,
    file: Boolean(document.querySelector('[data-booking-file-name="sample-confirm.txt"]')),
    draft: document.querySelector('[data-itinerary-status]')?.getAttribute('data-itinerary-status'),
    mark: [...document.querySelectorAll('.booking-documents-panel button')].find((b) =>
      /Mark sent/i.test(b.textContent || ''),
    )?.disabled,
    hint: /Sending is not connected\. Draft only\./.test(
      document.querySelector('.booking-documents-panel')?.textContent || '',
    ),
  }));
  note('before_reload_draft', beforeReload.draft === 'Draft' && beforeReload.file && beforeReload.mark && beforeReload.hint, beforeReload);
  note('did_not_leave_booking', beforeReload.hash.includes(booking.id) && beforeReload.path.includes('/w/'), beforeReload);

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.booking-detail-tabs', { timeout: 60000 });
  await openDocuments();
  await page.waitForFunction(
    () =>
      document.querySelector('[data-booking-file-name="sample-confirm.txt"]') &&
      document.querySelector('[data-itinerary-status="Draft"]'),
    { timeout: 30000 },
  );
  await shot('03-reloaded');
  const after = await page.evaluate(() => ({
    hash: location.hash,
    path: location.pathname,
    file: document.querySelector('[data-booking-file-name="sample-confirm.txt"]')?.textContent || '',
    draft: document.querySelector('[data-itinerary-status]')?.getAttribute('data-itinerary-status'),
    markDisabled: [...document.querySelectorAll('.booking-documents-panel button')].find((b) =>
      /Mark sent/i.test(b.textContent || ''),
    )?.disabled,
    hint: /Sending is not connected\. Draft only\./.test(
      document.querySelector('.booking-documents-panel')?.textContent || '',
    ),
  }));
  note('reload_keeps_file_and_draft', after.file.includes('sample-confirm.txt') && after.draft === 'Draft', after);
  note('mark_sent_disabled', after.markDisabled === true && after.hint, after);
  note('still_on_booking', after.hash.includes(`booking=${booking.id}`), after);

  const afterPay = await paymentCount();
  note('payment_count_unchanged', afterPay === before, { before, after: afterPay });
} catch (error) {
  note('click_through', false, { error: error instanceof Error ? error.message : String(error) });
  try {
    await shot('99-error');
  } catch {
    /* page may already be closed */
  }
} finally {
  const pass = findings.every((row) => row.ok);
  writeFileSync(path.join(out, 'result.json'), JSON.stringify({ pass, findings }, null, 2));
  await browser.close();
  if (!pass) process.exitCode = 1;
}
