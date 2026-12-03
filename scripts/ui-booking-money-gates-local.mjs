/**
 * Prompt 2/9 local click-through: per-booking commission split, referral gate, refund kinds.
 * Synthetic records on localhost only. No QA upload. No production post.
 * Artifacts: .data/ui-booking-money-gates/
 */
import { readFileSync, mkdirSync, writeFileSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'http://127.0.0.1:3000';
const out = path.resolve('.data/ui-booking-money-gates');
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

async function cmd(kind, data) {
  return page.evaluate(
    async (k, d) => {
      const r = await fetch('/api/commands', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: crypto.randomUUID(), kind: k, data: d }),
      });
      const body = await r.json().catch(() => ({}));
      return {
        ok: r.ok,
        status: r.status,
        error: body.error || null,
        id: body.id || body.result?.id || null,
        retained: body.retained ?? body.result?.retained ?? null,
        is_iata_partner: body.is_iata_partner ?? body.result?.is_iata_partner ?? null,
      };
    },
    kind,
    data,
  );
}

async function clickTab(labelRe) {
  const clicked = await page.evaluate((reSrc) => {
    const re = new RegExp(reSrc, 'i');
    const tab = [...document.querySelectorAll('.booking-detail-tab')].find((b) =>
      re.test(b.textContent || ''),
    );
    tab?.click();
    return Boolean(tab);
  }, labelRe);
  await new Promise((r) => setTimeout(r, 700));
  return clicked;
}

async function setField(selector, value) {
  return page.evaluate(
    (sel, val) => {
      const el = document.querySelector(sel);
      if (!el) return false;
      const proto = Object.getPrototypeOf(el);
      const desc = Object.getOwnPropertyDescriptor(proto, 'value');
      desc?.set?.call(el, val);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    },
    selector,
    value,
  );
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

  await page.goto(`${base}/w/new-booking`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () =>
      document.querySelector('.booking-entry-route, .booking-entry-mock, [class*="booking-entry"]') ||
      document.body.innerText.includes('New booking'),
    { timeout: 60000 },
  );
  await new Promise((r) => setTimeout(r, 800));
  await page.evaluate(() => {
    const expand = [...document.querySelectorAll('button')].find((b) =>
      /^Expand$/i.test((b.textContent || '').trim()),
    );
    expand?.click();
  });
  await page.waitForFunction(
    () => document.querySelector('[data-booking-detail-shell="1"]'),
    { timeout: 20000 },
  );
  await clickTab('^Costs');
  await page.evaluate(() => {
    const chip = [...document.querySelectorAll('button')].find((b) =>
      /Hotel with commission/i.test(b.textContent || ''),
    );
    chip?.click();
  });
  await new Promise((r) => setTimeout(r, 500));
  await shot('01-hotel-commission-split');

  const hotelText = await page.evaluate(() => {
    const panel = document.querySelector('[data-booking-panel="costs"]');
    return (panel?.innerText || document.body.innerText || '').replace(/\s+/g, ' ');
  });
  note(
    'hotel_split_controls',
    /IATA collecting agency on this booking/.test(hotelText) &&
      /Change this booking's split/.test(hotelText) &&
      /Gross commission/.test(hotelText) &&
      !/Default Sruly path/.test(hotelText) &&
      !/hotels default to 90\/10/i.test(hotelText),
    { snippet: hotelText.match(/Commission terms[\s\S]{0,280}/)?.[0] || hotelText.slice(0, 240) },
  );

  await setField('input[aria-label="Gross commission"]', '100');
  await new Promise((r) => setTimeout(r, 300));
  const plain = await page.evaluate(
    () => document.querySelector('[data-booking-panel="costs"]')?.innerText || '',
  );
  note(
    'plain_hotel_not_1090',
    /Unknown until this booking has a gross and a split/.test(plain) &&
      !/Agency keep \$10\.00/.test(plain),
  );

  await page.evaluate(() => {
    const box = [...document.querySelectorAll('label')].find((l) =>
      /IATA collecting agency on this booking/.test(l.textContent || ''),
    );
    box?.querySelector('input')?.click();
  });
  await new Promise((r) => setTimeout(r, 300));
  const iata = await page.evaluate(
    () => document.querySelector('[data-booking-panel="costs"]')?.innerText || '',
  );
  note('iata_1090_on_this_booking', /Agency keep \$10\.00/.test(iata) && /Padova net \$90\.00/.test(iata));

  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((b) =>
      /Change this booking's split/.test(b.textContent || ''),
    );
    btn?.click();
  });
  await setField('input[aria-label="Agency keep percent"]', '9');
  await new Promise((r) => setTimeout(r, 300));
  const custom = await page.evaluate(
    () => document.querySelector('[data-booking-panel="costs"]')?.innerText || '',
  );
  note(
    'custom_split_stays_on_booking',
    /Agency keep \$9\.00/.test(custom) && /Padova net \$91\.00/.test(custom),
  );
  await shot('02-custom-split');

  const stamp = Date.now().toString(36);
  const today = new Date().toISOString().slice(0, 10);
  const customer = await cmd('party', {
    name: `MoneyGates customer ${stamp}`,
    kind: 'person',
    roles: ['customer', 'traveler'],
  });
  const hotel = await cmd('party', {
    name: `MoneyGates hotel ${stamp}`,
    kind: 'person',
    roles: ['seller'],
  });
  const referrer = await cmd('party', {
    name: `MoneyGates referrer ${stamp}`,
    kind: 'person',
    roles: ['referrer'],
  });
  const booking = await cmd('booking', {
    customer_id: customer.id,
    supplier_id: hotel.id,
    product: 'Hotel',
    channel: 'Direct',
    summary: `Money gates synthetic ${stamp}`,
    booked_on: today,
    travel_start: '2026-10-01',
    travel_end: '2026-10-03',
    sale: 100000,
  });
  note('synthetic_booking', Boolean(booking.ok && booking.id), {
    status: booking.status,
    error: booking.error,
  });

  if (booking.id) {
    const iataPost = await cmd('commission', {
      booking_id: booking.id,
      payer_id: hotel.id,
      gross: 10000,
      retained: 0,
      is_iata_partner: true,
      due_on: today,
      date: today,
    });
    const posted = await page.evaluate(async (bookingId) => {
      const r = await fetch('/api/state', { cache: 'no-store' });
      const body = await r.json().catch(() => ({}));
      const row = (body.commissions || []).find((c) => c.booking_id === bookingId);
      return {
        ok: r.ok,
        retained: row ? Number(row.retained) : null,
        gross: row ? Number(row.gross) : null,
        iata: row ? row.is_iata_partner : null,
      };
    }, booking.id);
    note('posted_iata_keep_10', iataPost.ok && posted.retained === 1000 && posted.gross === 10000, {
      retained: posted.retained,
      gross: posted.gross,
      iata: posted.iata,
      error: iataPost.error,
    });

    const referral = await cmd('referral', {
      booking_id: booking.id,
      referrer_id: referrer.id,
      basis: 'fixed',
      rate_bps: 0,
      fixed_amount: 2000,
      percentage_basis: 'profit',
      due_on: today,
      date: today,
      reason: 'Payable only after commission arrives',
      earned: true,
      payable_when: 'After commission received',
      cancellation_rule: 'Realized economics',
    });
    note('referral_created', referral.ok, { error: referral.error, status: referral.status });

    await page.goto(`${base}/w/transactions#booking=${booking.id}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      (bid) =>
        location.hash.includes(`booking=${bid}`) &&
        [...document.querySelectorAll('.booking-detail-tab')].some((b) =>
          /Referrer/i.test(b.textContent || ''),
        ),
      { timeout: 45000 },
      booking.id,
    );
    await clickTab('^Referrer');
    await page.evaluate(() => {
      const summary = [...document.querySelectorAll('[data-booking-panel="referrer"] summary')].find(
        (s) => /Status and pay/i.test(s.textContent || ''),
      );
      summary?.click();
    });
    await new Promise((r) => setTimeout(r, 400));
    await shot('03-referrer-gate');
    const referrerText = await page.evaluate(
      () => document.querySelector('[data-booking-panel="referrer"]')?.innerText || '',
    );
    note(
      'referral_not_payable_before_receipt',
      /After commission received/.test(referrerText) &&
        /Owed when commission is confirmed/.test(referrerText) &&
        !/\bPayable\b/.test(referrerText) &&
        !/\bPaid\b/.test(referrerText),
      { snippet: referrerText.replace(/\s+/g, ' ').slice(0, 400) },
    );

    await clickTab('Documents');
    await page.evaluate(() => {
      const summary = [...document.querySelectorAll('summary')].find((s) =>
        /Notes, cancel/i.test(s.textContent || ''),
      );
      summary?.click();
    });
    await new Promise((r) => setTimeout(r, 400));
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll('button')].find(
        (b) => (b.textContent || '').trim() === 'Cancel',
      );
      btn?.click();
    });
    await page.waitForFunction(
      () => /Supplier return form \(expected\)/.test(document.body.innerText || ''),
      { timeout: 15000 },
    );
    await shot('04-cancel-expected-form');
    const cancelText = await page.evaluate(() => document.body.innerText || '');
    note(
      'expected_return_is_not_received_cash',
      /Supplier return form \(expected\)/.test(cancelText) &&
        /Saving expected does not post cash/.test(cancelText) &&
        /Airline credit is credit, not a bank receipt/.test(cancelText),
    );

    await page.evaluate(() => {
      const btn = [...document.querySelectorAll('button')].find((b) =>
        /Keep booking|Cancel$/i.test((b.textContent || '').trim()) &&
          /Keep booking/i.test(b.textContent || ''),
      );
      btn?.click();
    });
    await new Promise((r) => setTimeout(r, 400));
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll('button')].find(
        (b) => (b.textContent || '').trim() === 'Record change',
      );
      btn?.click();
    });
    await page.waitForFunction(
      () => /Fare difference \(USD\)/.test(document.body.innerText || ''),
      { timeout: 15000 },
    );
    const changeText = await page.evaluate(() => document.body.innerText || '');
    note(
      'fare_difference_not_booking_fee',
      /Fare difference \(USD\)/.test(changeText) &&
        /Padova service fee \(USD\)/.test(changeText) &&
        !/Fare difference is a booking fee/i.test(changeText),
    );
    await shot('05-fare-difference');
  }
} catch (e) {
  note('fatal', false, { error: String(e?.message || e) });
  await shot('fatal').catch(() => {});
} finally {
  const pass = findings.every((f) => f.ok);
  const report = { pass, at: new Date().toISOString(), findings };
  writeFileSync(path.join(out, 'result.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  await browser.close();
  process.exit(pass ? 0 : 1);
}
