/**
 * Prompt 8/9 local click-through: Messages on a booking and a customer.
 * Disconnected mailbox shows the honest empty line. No fabricated thread.
 * Log a note and save a draft. No Send. No payment. No QA upload.
 * Artifacts: .data/ui-communication-place/
 */
import { mkdirSync, readFileSync, writeFileSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'http://127.0.0.1:3000';
const out = path.resolve('.data/ui-communication-place');
mkdirSync(out, { recursive: true });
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

function panelState() {
  return page.evaluate(() => {
    const panel = document.querySelector('[data-messages-panel="1"]');
    const text = panel?.textContent || '';
    const sendButton = [...(panel?.querySelectorAll('button') || [])].some((b) =>
      /^send$/i.test((b.textContent || '').trim()),
    );
    return {
      present: Boolean(panel),
      connected: panel?.getAttribute('data-mailbox-connected') || '',
      empty: /Mailbox not connected\. Nothing has been sent\./.test(text),
      sendOff: /Send stays off until the mailbox is connected\.|Nothing is sent from this screen\./.test(
        text,
      ),
      sendButton,
      fake: /Hello from United|chatbot|WhatsApp chat with/i.test(text),
      noteDirection: panel?.querySelector('[data-note-direction]')?.getAttribute('data-note-direction') || '',
      draftStatus: panel?.querySelector('[data-draft-status]')?.getAttribute('data-draft-status') || '',
      draftSent: panel?.querySelector('[data-draft-sent]')?.getAttribute('data-draft-sent') || '',
    };
  });
}

try {
  await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
  const already = await page
    .waitForFunction(() => document.querySelector('.sidebar'), { timeout: 8000 })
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
    name: 'P8 Messages Traveler',
    roles: ['customer', 'traveler'],
  });
  const supplier = await cmd('party', {
    kind: 'company',
    name: 'P8 Messages Air',
    roles: ['seller'],
  });
  const booking = await cmd('booking', {
    customer_id: customer.id,
    supplier_id: supplier.id,
    product: 'Hotel',
    channel: 'Direct',
    summary: 'P8 messages synthetic',
    booked_on: '2026-12-01',
    travel_start: '2026-12-10',
    travel_end: '2026-12-12',
    traveler_ids: customer.id ? [customer.id] : [],
    confirmations: ['P8MSG'],
    sale: 2500,
  });
  note('synthetic_booking', booking.ok && Boolean(booking.id), {
    booking: booking.id,
    error: booking.error || customer.error || supplier.error,
  });
  if (!booking.ok || !booking.id || !customer.id) {
    throw new Error(booking.error || customer.error || 'Could not create the synthetic booking');
  }

  await page.goto(`${base}/w/transactions#booking=${booking.id}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-messages-panel="1"]', { timeout: 60000 });
  const bookingPanel = await panelState();
  await shot('01-booking-messages');
  const honestEmpty = bookingPanel.connected === '0' ? bookingPanel.empty : !bookingPanel.fake;
  note('booking_honest_state', bookingPanel.present && honestEmpty && !bookingPanel.fake && !bookingPanel.sendButton, bookingPanel);
  note('send_stays_off', bookingPanel.sendOff && !bookingPanel.sendButton, bookingPanel);

  await page.evaluate(() => {
    const el = document.querySelector('[aria-label="Internal note"]');
    const set = (node, val) => {
      const desc = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(node), 'value');
      desc?.set?.call(node, val);
      node.dispatchEvent(new Event('input', { bubbles: true }));
    };
    if (el) set(el, 'Called about the hotel');
  });
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('[data-messages-panel="1"] button')].find((b) =>
      /Log a note/i.test(b.textContent || ''),
    );
    btn?.click();
  });
  await page.waitForFunction(
    () => document.querySelector('[data-note-direction="internal"]'),
    { timeout: 30000 },
  );
  const noted = await panelState();
  await shot('02-internal-note');
  note('note_not_sent', noted.noteDirection === 'internal' && !/^\s*Sent\b/.test(noted.noteDirection), noted);

  await page.evaluate(() => {
    const el = document.querySelector('[aria-label="Draft reply"]');
    const set = (node, val) => {
      const desc = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(node), 'value');
      desc?.set?.call(node, val);
      node.dispatchEvent(new Event('input', { bubbles: true }));
    };
    if (el) set(el, 'Thanks, we have the dates.');
  });
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('[data-messages-panel="1"] button')].find((b) =>
      /Save draft/i.test(b.textContent || ''),
    );
    btn?.click();
  });
  await page.waitForFunction(
    () => document.querySelector('[data-draft-status="draft"]'),
    { timeout: 30000 },
  );
  const drafted = await panelState();
  await shot('03-draft');
  note('draft_not_sent', drafted.draftStatus === 'draft' && drafted.draftSent === 'false' && !drafted.sendButton, drafted);

  await page.goto(`${base}/w/people#person=${customer.id}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-messages-panel="1"]', { timeout: 60000 });
  const customerPanel = await panelState();
  await shot('04-customer-messages');
  const customerHonest = customerPanel.connected === '0' ? customerPanel.empty : !customerPanel.fake;
  note('customer_honest_state', customerPanel.present && customerHonest && !customerPanel.fake && !customerPanel.sendButton, customerPanel);

  const after = await paymentCount();
  note('payment_count_unchanged', after === before, { before, after });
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
