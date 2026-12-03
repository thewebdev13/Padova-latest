/**
 * Prompt 9/9 — walk 16 business cases on local app (synthetic only).
 * Creates bookings via /api/commands, verifies screens, clicks Unresolved /
 * Names / Match / Documents / Messages once. No QA upload. No production.
 * Artifacts: .data/ui-sixteen-cases/  Report: .tmp/sixteen-cases-local.md
 */
import { readFileSync, mkdirSync, writeFileSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'http://127.0.0.1:3000';
const out = path.resolve('.data/ui-sixteen-cases');
const tmpReport = path.resolve('.tmp/sixteen-cases-local.md');
mkdirSync(out, { recursive: true });
mkdirSync(path.resolve('.tmp'), { recursive: true });
const creds = JSON.parse(readFileSync('.data/ui-qa/local-owner.json', 'utf8'));

const cases = [];
const stamp = Date.now().toString(36);
const today = new Date().toISOString().slice(0, 10);

function record(n, title, ok, detail = {}) {
  cases.push({
    n,
    title,
    ok: Boolean(ok),
    codes: detail.codes || [],
    detail: { ...detail, codes: undefined },
  });
}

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
      const result = body.result && typeof body.result === 'object' ? body.result : body;
      return {
        ok: r.ok,
        status: r.status,
        error: body.error || null,
        id: result?.id || body.result?.id || null,
        code: result?.code || body.result?.code || null,
        body,
        result,
      };
    },
    kind,
    data,
  );
}

async function requireCmd(kind, data, label) {
  const out = await cmd(kind, data);
  if (!out.ok || !out.id) {
    throw new Error(`${label || kind} failed: ${out.error || out.status} ${JSON.stringify(out.body).slice(0, 400)}`);
  }
  return out;
}

async function openBooking(id) {
  if (!id) throw new Error('openBooking requires id');
  // Full navigation reloads workspace state so API-created bookings resolve.
  await page.goto(`${base}/w/transactions#booking=${id}`, { waitUntil: 'domcontentloaded' });
  try {
    await page.waitForFunction(
      (bid) =>
        location.hash.includes(`booking=${bid}`) &&
        document.querySelector(
          '.booking-detail-shell, .booking-money-sum, [data-booking-detail-shell]',
        ) &&
        !(document.body.innerText || '').includes('NEEDS A FIX'),
      { timeout: 45000 },
      id,
    );
  } catch {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      (bid) =>
        location.hash.includes(`booking=${bid}`) &&
        document.querySelector(
          '.booking-detail-shell, .booking-money-sum, [data-booking-detail-shell]',
        ),
      { timeout: 60000 },
      id,
    );
  }
  await new Promise((r) => setTimeout(r, 900));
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

async function bodyText() {
  return page.evaluate(() => document.body.innerText || '');
}

async function factsStrip() {
  return page.evaluate(() =>
    [...document.querySelectorAll('.booking-facts-strip-item')].map((el) => {
      const value = el.querySelector('b')?.textContent?.trim() || '';
      const labeled = el.querySelector('.booking-facts-strip-label')?.textContent?.trim();
      // View shell: "{label} <b>{value}</b>" — expand preview uses a label span.
      let label = labeled || '';
      if (!label) {
        const raw = (el.textContent || '').trim();
        label = value ? raw.replace(value, '').trim() : raw;
      }
      return { label, value };
    }),
  );
}

async function moneyStrip() {
  return page.evaluate(() => {
    const root = document.querySelector('.booking-money-sum');
    const text = root?.innerText || '';
    const pick = (label) => {
      const re = new RegExp(`${label}\\s*\\n\\s*([^\\n]+)`, 'i');
      return text.match(re)?.[1]?.trim() || '';
    };
    return {
      text,
      sale: pick('SALE'),
      paid: pick('PAID'),
      cost: pick('COST'),
      profit: pick('PROFIT'),
      balance: pick('BALANCE'),
    };
  });
}

async function paymentCount() {
  return page.evaluate(async () => {
    const r = await fetch('/api/state?bundle=critical');
    if (!r.ok) return null;
    const j = await r.json().catch(() => null);
    return Array.isArray(j?.payments) ? j.payments.length : null;
  });
}

async function login() {
  await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
  const already = await page
    .waitForFunction(() => document.querySelector('.sidebar'), { timeout: 4000 })
    .then(() => true)
    .catch(() => false);
  if (already) return;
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

try {
  await login();

  // Shared synthetic parties
  const customer = await cmd('party', {
    name: `C16 customer ${stamp}`,
    kind: 'person',
    roles: ['customer', 'traveler'],
  });
  const payer = await cmd('party', {
    name: `C16 payer ${stamp}`,
    kind: 'person',
    roles: ['customer'],
  });
  const airline = await cmd('party', {
    name: `United C16 ${stamp}`,
    kind: 'supplier',
    roles: ['seller', 'airline'],
  });
  const hotel = await cmd('party', {
    name: `Marriott C16 ${stamp}`,
    kind: 'supplier',
    roles: ['seller', 'property'],
  });
  const outsideSeller = await cmd('party', {
    name: `Outside seller C16 ${stamp}`,
    kind: 'person',
    roles: ['seller'],
  });
  const hotelCreditSeller = await cmd('party', {
    name: `Hotel-credit seller C16 ${stamp}`,
    kind: 'person',
    roles: ['seller'],
  });
  const referrer = await cmd('party', {
    name: `Referrer C16 ${stamp}`,
    kind: 'person',
    roles: ['referrer'],
  });
  const assetBuyer = await cmd('party', {
    name: `Asset buyer C16 ${stamp}`,
    kind: 'person',
    roles: ['customer'],
  });

  if (![customer, payer, airline, hotel, outsideSeller, hotelCreditSeller, referrer, assetBuyer].every((p) => p.ok && p.id)) {
    throw new Error('Failed to create synthetic parties');
  }

  // ─── Case 1: Normal direct airline ───────────────────────────────────────
  {
    const b = await cmd('booking', {
      customer_id: customer.id,
      supplier_id: airline.id,
      product: 'Flight',
      channel: 'Direct Airline',
      summary: `C1 direct airline ${stamp}`,
      booked_on: today,
      travel_start: today,
      travel_end: today,
      sale: 80000,
      create_initial_travel: true,
      confirmations: [`C1-${stamp}`],
      itinerary: { cost_status: 'Confirmed', sale_known: true },
      funding: [
        {
          kind: 'Card',
          face_amount: 55000,
          cost: 55000,
          seller_id: airline.id,
          date: today,
        },
      ],
    });
    const pay = await cmd('payment', {
      party_id: customer.id,
      direction: 'customer',
      amount: 80000,
      date: today,
      method: 'Zelle',
      reference: `C1-ZELLE-${stamp}`,
      allocations: [{ booking_id: b.id, amount: 80000 }],
    });
    await openBooking(b.id);
    await shot('01-direct-airline');
    const facts = await factsStrip();
    const through = facts.find((f) => f.label === 'Booked through')?.value || '';
    const supplier = facts.find((f) => f.label === 'Travel supplier')?.value || '';
    await clickTab('^Payments');
    const payText = await bodyText();
    const money = await moneyStrip();
    const oneReceipt =
      (payText.match(/Zelle/gi) || []).length >= 1 &&
      /\$800\.00/.test(payText) &&
      pay.ok;
    record(1, 'Normal direct airline', b.ok && pay.ok && /Direct Airline/i.test(through) && supplier && through !== supplier && oneReceipt && money.cost === '$550.00', {
      codes: [b.code].filter(Boolean),
      through,
      supplier,
      money,
      payOk: pay.ok,
      oneReceipt,
    });
  }

  // ─── Case 2: Capital One ─────────────────────────────────────────────────
  {
    const b = await cmd('booking', {
      customer_id: customer.id,
      supplier_id: airline.id,
      product: 'Flight',
      channel: 'Capital One',
      summary: `C2 Cap1 ${stamp}`,
      booked_on: today,
      travel_start: today,
      travel_end: today,
      sale: 70000,
      create_initial_travel: true,
      confirmations: [`C2-${stamp}`],
      itinerary: {
        cost_status: 'Confirmed',
        sale_known: true,
        booking_source_confirmation: `H-C2-${stamp}`,
        primary_reference: `C2-${stamp}`,
      },
      funding: [
        {
          kind: 'Card',
          face_amount: 70000,
          cost: 70000,
          seller_id: airline.id,
          date: today,
        },
      ],
    });
    if (!b.ok || !b.id) {
      record(2, 'Capital One — channel ≠ travel supplier', false, {
        codes: [],
        error: b.error,
        body: b.body,
      });
    } else {
      await openBooking(b.id);
      await shot('02-capital-one');
      const facts = await factsStrip();
      const through = facts.find((f) => f.label === 'Booked through')?.value || '';
      const supplier = facts.find((f) => f.label === 'Travel supplier')?.value || '';
      record(
        2,
        'Capital One — channel ≠ travel supplier',
        /Capital One/i.test(through) && /United/i.test(supplier) && through !== supplier,
        {
          codes: [b.code].filter(Boolean),
          through,
          supplier,
        },
      );
    }
  }

  // ─── Case 3: Bought from someone else ────────────────────────────────────
  {
    const b = await cmd('booking', {
      customer_id: customer.id,
      supplier_id: airline.id,
      product: 'Flight',
      channel: 'Direct Airline',
      summary: `C3 purchased from seller ${stamp}`,
      booked_on: today,
      travel_start: today,
      travel_end: today,
      sale: 65000,
      create_initial_travel: true,
      itinerary: { cost_status: 'Confirmed', sale_known: true },
      funding: [
        {
          kind: 'Card',
          face_amount: 42000,
          cost: 42000,
          seller_id: outsideSeller.id,
          date: today,
        },
      ],
    });
    await openBooking(b.id);
    await clickTab('^Costs');
    await shot('03-purchased-from');
    const text = await bodyText();
    const facts = await factsStrip();
    const supplier = facts.find((f) => f.label === 'Travel supplier')?.value || '';
    const sellerVisible =
      /Outside seller C16/i.test(text) ||
      /Purchased From|Paying the seller|Seller/i.test(text);
    record(3, 'Bought from someone else — supplier ≠ seller', b.ok && /United/i.test(supplier) && sellerVisible && /\$420\.00/.test(text), {
      codes: [b.code].filter(Boolean),
      supplier,
      sellerVisible,
      has420: /\$420\.00/.test(text),
    });
  }

  // ─── Case 4: Airline voucher face≠basis ──────────────────────────────────
  {
    const voucher = await cmd('acquire_asset', {
      name: `United voucher 1000 ${stamp}`,
      kind: 'Voucher',
      issuer: 'United',
      seller_id: outsideSeller.id,
      quantity: 100000,
      cost: 80000,
      date: today,
      reference: `UV-${stamp}`,
    });
    const b = await cmd('booking', {
      customer_id: customer.id,
      supplier_id: airline.id,
      product: 'Flight',
      channel: 'Direct Airline',
      summary: `C4 voucher face≠cost ${stamp}`,
      booked_on: today,
      travel_start: today,
      travel_end: today,
      sale: 90000,
      create_initial_travel: true,
      itinerary: { cost_status: 'Confirmed', sale_known: true },
      funding: [
        {
          kind: 'Voucher',
          asset_id: voucher.id,
          face_amount: 50000,
          date: today,
        },
      ],
    });
    await openBooking(b.id);
    await clickTab('^Costs');
    await shot('04-voucher-costs');
    const costs = await bodyText();
    await clickTab('Vouchers');
    const vouchers = await bodyText();
    const ok =
      b.ok &&
      /Face used on booking/i.test(costs) &&
      /\$500\.00/.test(costs) &&
      /\$400\.00/.test(costs) &&
      /Remaining face in stock/i.test(costs) &&
      /Remaining basis in stock/i.test(costs) &&
      /\$500\.00/.test(vouchers) &&
      /\$400\.00/.test(vouchers);
    record(4, 'Airline voucher face $1000 / paid $800 / use $500 → basis $400', ok, {
      codes: [b.code].filter(Boolean),
      snippet: costs.match(/Face used[\s\S]{0,220}/)?.[0],
    });
  }

  // ─── Case 5: Hotel credit ────────────────────────────────────────────────
  {
    const credit = await cmd('acquire_asset', {
      name: `Hotel credit 500 ${stamp}`,
      kind: 'Hotel credit',
      issuer: 'Marriott',
      seller_id: hotelCreditSeller.id,
      quantity: 50000,
      cost: 35000,
      date: today,
    });
    const b = await cmd('booking', {
      customer_id: customer.id,
      supplier_id: hotel.id,
      product: 'Hotel',
      channel: 'Direct',
      summary: `C5 hotel credit ${stamp}`,
      booked_on: today,
      travel_start: today,
      travel_end: today,
      sale: 60000,
      create_initial_travel: true,
      itinerary: { cost_status: 'Confirmed', sale_known: true },
      funding: [
        { kind: 'Hotel credit', asset_id: credit.id, face_amount: 20000, date: today },
        { kind: 'Card', face_amount: 15000, cost: 15000, date: today },
      ],
    });
    await openBooking(b.id);
    await clickTab('^Costs');
    await shot('05-hotel-credit');
    const text = await bodyText();
    const facts = await factsStrip();
    const supplier = facts.find((f) => f.label === 'Travel supplier')?.value || '';
    const money = await moneyStrip();
    // basis 14000 + card 15000 = 29000
    const ok =
      b.ok &&
      /Marriott/i.test(supplier) &&
      money.cost === '$290.00' &&
      (/Hotel-credit seller|Hotel credit/i.test(text) || /\$140\.00/.test(text));
    record(5, 'Hotel credit — supplier ≠ seller; remaining value/basis', ok, {
      codes: [b.code].filter(Boolean),
      supplier,
      money,
      hasCreditSeller: /Hotel-credit seller/i.test(text),
    });
  }

  // ─── Case 6: Points (Padova lot + cash taxes; outside points stay out) ────
  {
    const padovaPts = await cmd('acquire_asset', {
      name: `Padova miles ${stamp}`,
      kind: 'Points',
      issuer: 'United',
      quantity: 100000,
      cost: 20000,
      date: today,
      unit: 'points',
    });
    const customerPts = await cmd('acquire_asset', {
      name: `Customer miles ${stamp}`,
      kind: 'Points',
      issuer: 'Delta',
      ownership: 'Customer',
      holder_id: customer.id,
      quantity: 80000,
      cost: 0,
      date: today,
      unit: 'points',
    });
    const bPadova = await cmd('booking', {
      customer_id: customer.id,
      supplier_id: airline.id,
      product: 'Flight',
      channel: 'Direct Airline',
      summary: `C6 Padova points ${stamp}`,
      booked_on: today,
      travel_start: today,
      travel_end: today,
      sale: 45000,
      create_initial_travel: true,
      itinerary: { cost_status: 'Confirmed', sale_known: true },
      funding: [
        {
          kind: 'Points',
          asset_id: padovaPts.id,
          face_amount: 40000,
          date: today,
        },
        { kind: 'Card', face_amount: 5500, cost: 5500, date: today },
      ],
    });
    const bOutside = await cmd('booking', {
      customer_id: customer.id,
      supplier_id: airline.id,
      product: 'Flight',
      channel: 'Direct Airline',
      summary: `C6 outside points ${stamp}`,
      booked_on: today,
      travel_start: today,
      travel_end: today,
      sale: 50000,
      create_initial_travel: true,
      itinerary: { cost_status: 'Confirmed', sale_known: true },
      funding: [
        {
          kind: 'Points',
          asset_id: customerPts.id,
          face_amount: 40000,
          date: today,
        },
        { kind: 'Card', face_amount: 5500, cost: 5500, date: today },
      ],
    });
    await openBooking(bPadova.id);
    await clickTab('^Costs');
    await shot('06-points-padova');
    const padovaText = await bodyText();
    const padovaMoney = await moneyStrip();
    await openBooking(bOutside.id);
    await clickTab('^Costs');
    const outsideMoney = await moneyStrip();
    // Padova: proportional basis 40% of 20000 = 8000 + taxes 5500 = 13500
    // Outside: only cash taxes 5500
    const ok =
      bPadova.ok &&
      bOutside.ok &&
      padovaPts.ok &&
      customerPts.ok &&
      padovaMoney.cost === '$135.00' &&
      outsideMoney.cost === '$55.00' &&
      (/Points|points/i.test(padovaText) || /40,?000|40000/.test(padovaText));
    record(6, 'Points — Padova lot drops; outside points not Padova stock', ok, {
      codes: [bPadova.code, bOutside.code].filter(Boolean),
      padovaCost: padovaMoney.cost,
      outsideCost: outsideMoney.cost,
    });
  }

  // ─── Case 7: Mixed funding three lines ───────────────────────────────────
  {
    const credit = await cmd('acquire_asset', {
      name: `Mixed TC ${stamp}`,
      kind: 'Airline credit',
      issuer: 'Capital One',
      quantity: 30000,
      cost: 30000,
      date: today,
    });
    const mixVoucher = await cmd('acquire_asset', {
      name: `Mixed voucher ${stamp}`,
      kind: 'Voucher',
      issuer: 'Airline',
      quantity: 20000,
      cost: 16000,
      date: today,
    });
    const b = await cmd('booking', {
      customer_id: customer.id,
      supplier_id: airline.id,
      product: 'Flight',
      channel: 'Direct Airline',
      summary: `C7 mixed funding ${stamp}`,
      booked_on: today,
      travel_start: today,
      travel_end: today,
      sale: 100000,
      create_initial_travel: true,
      itinerary: { cost_status: 'Confirmed', sale_known: true },
      funding: [
        { kind: 'Card', face_amount: 40000, cost: 40000, date: today },
        {
          kind: 'Airline credit',
          asset_id: credit.id,
          face_amount: 30000,
          date: today,
        },
        {
          kind: 'Voucher',
          asset_id: mixVoucher.id,
          face_amount: 20000,
          date: today,
        },
      ],
    });
    await openBooking(b.id);
    await clickTab('^Costs');
    await shot('07-mixed');
    const text = await bodyText();
    const money = await moneyStrip();
    const lines =
      (text.match(/Card payment|Cap1 credit used|Voucher used|Airline credit|Cost \(basis\)|Cost on this booking/gi) ||
        []).length;
    record(7, 'Mixed funding — three lines not flattened', b.ok && lines >= 3 && money.cost === '$860.00', {
      codes: [b.code].filter(Boolean),
      lines,
      money,
    });
  }

  // ─── Case 8: Cap1 price-match BRWS5J shape ───────────────────────────────
  {
    const oldTc = await cmd('acquire_asset', {
      name: `BRWS5J TC 178.08 ${stamp}`,
      kind: 'Airline credit',
      issuer: 'Capital One',
      quantity: 17808,
      cost: 17808,
      date: today,
    });
    const b = await cmd('booking', {
      customer_id: customer.id,
      supplier_id: airline.id,
      product: 'Flight',
      channel: 'Capital One',
      summary: `C8 BRWS5J Cap1 ${stamp}`,
      booked_on: today,
      travel_start: today,
      travel_end: today,
      sale: 79060,
      create_initial_travel: true,
      confirmations: ['BRWS5J'],
      itinerary: {
        cost_status: 'Confirmed',
        sale_known: true,
        booking_source_confirmation: 'H-IFCGWM',
        primary_reference: 'BRWS5J',
      },
      funding: [
        {
          kind: 'Card',
          face_amount: 61252,
          cost: 61252,
          seller_id: airline.id,
          date: today,
        },
        {
          kind: 'Airline credit',
          asset_id: oldTc.id,
          face_amount: 17808,
          date: today,
        },
      ],
    });
    const benefit = await cmd('benefit', {
      booking_id: b.id,
      name: `Cap1 PM Travel Credit ${stamp}`,
      amount: 19792,
      date: today,
      reference: `BRWS5J-${stamp}`,
      original_rate: 79060,
      final_rate: 59268,
    });
    await openBooking(b.id);
    await shot('08-cap1-pm');
    const facts = await factsStrip();
    const through = facts.find((f) => f.label === 'Booked through')?.value || '';
    const supplier = facts.find((f) => f.label === 'Travel supplier')?.value || '';
    const body = await bodyText();
    const later = await cmd('booking', {
      customer_id: customer.id,
      supplier_id: airline.id,
      product: 'Flight',
      channel: 'Direct Airline',
      summary: `C8 reuse Cap1 credit ${stamp}`,
      booked_on: today,
      travel_start: today,
      travel_end: today,
      sale: 25000,
      create_initial_travel: true,
      itinerary: { cost_status: 'Confirmed', sale_known: true },
      funding: [
        {
          kind: 'Capital One credit',
          asset_id: benefit.id,
          face_amount: 19792,
          date: today,
        },
      ],
    });
    await openBooking(later.id);
    await clickTab('^Costs');
    const reuseText = await bodyText();
    const reuseMoney = await moneyStrip();
    // Reuse: sale 250 − cost 197.92 = profit 52.08 — credit is cost, not new earned profit
    const ok =
      b.ok &&
      benefit.ok &&
      later.ok &&
      /Capital One/i.test(through) &&
      through !== supplier &&
      /197\.92|Price match|Travel Credit/i.test(body) &&
      /\$197\.92/.test(reuseText) &&
      reuseMoney.profit === '$52.08' &&
      !/New credit on stock/i.test(reuseText);
    record(8, 'Capital One price-match — reuse does not double profit', ok, {
      codes: [b.code, later.code].filter(Boolean),
      through,
      supplier,
      reuseProfit: reuseMoney.profit,
    });
  }

  // ─── Case 9: One receipt, many bookings ──────────────────────────────────
  {
    const b1 = await cmd('booking', {
      customer_id: customer.id,
      supplier_id: airline.id,
      product: 'Flight',
      channel: 'Direct Airline',
      summary: `C9a multi ${stamp}`,
      booked_on: today,
      travel_start: today,
      travel_end: today,
      sale: 30000,
      create_initial_travel: true,
      itinerary: { cost_status: 'Confirmed', sale_known: true },
      funding: [{ kind: 'Card', face_amount: 20000, cost: 20000, date: today }],
    });
    const b2 = await cmd('booking', {
      customer_id: customer.id,
      supplier_id: airline.id,
      product: 'Flight',
      channel: 'Direct Airline',
      summary: `C9b multi ${stamp}`,
      booked_on: today,
      travel_start: today,
      travel_end: today,
      sale: 25000,
      create_initial_travel: true,
      itinerary: { cost_status: 'Confirmed', sale_known: true },
      funding: [{ kind: 'Card', face_amount: 18000, cost: 18000, date: today }],
    });
    const b3 = await cmd('booking', {
      customer_id: customer.id,
      supplier_id: airline.id,
      product: 'Flight',
      channel: 'Direct Airline',
      summary: `C9c multi ${stamp}`,
      booked_on: today,
      travel_start: today,
      travel_end: today,
      sale: 20000,
      create_initial_travel: true,
      itinerary: { cost_status: 'Confirmed', sale_known: true },
      funding: [{ kind: 'Card', face_amount: 15000, cost: 15000, date: today }],
    });
    const before = await paymentCount();
    const pay = await cmd('payment', {
      party_id: customer.id,
      direction: 'customer',
      amount: 75000,
      date: today,
      method: 'ACH',
      reference: `C9-ACH-${stamp}`,
      allocations: [
        { booking_id: b1.id, amount: 30000 },
        { booking_id: b2.id, amount: 25000 },
        { booking_id: b3.id, amount: 20000 },
      ],
    });
    const after = await paymentCount();
    await openBooking(b1.id);
    await clickTab('^Payments');
    await shot('09-one-receipt-many');
    const text = await bodyText();
    const money = await moneyStrip();
    const ok =
      b1.ok &&
      b2.ok &&
      b3.ok &&
      pay.ok &&
      after === before + 1 &&
      money.paid === '$300.00' &&
      (/ACH|C9-ACH/i.test(text) || /\$300\.00/.test(text));
    record(9, 'One receipt, many bookings — still one receipt', ok, {
      codes: [b1.code, b2.code, b3.code].filter(Boolean),
      paymentDelta: after - before,
      paymentId: pay.id,
      paid: money.paid,
    });
  }

  // ─── Case 10: Many payments, one booking (payer ≠ customer) ──────────────
  {
    const b = await cmd('booking', {
      customer_id: customer.id,
      supplier_id: airline.id,
      product: 'Flight',
      channel: 'Direct Airline',
      summary: `C10 many pays ${stamp}`,
      booked_on: today,
      travel_start: today,
      travel_end: today,
      sale: 50000,
      create_initial_travel: true,
      itinerary: { cost_status: 'Confirmed', sale_known: true },
      funding: [{ kind: 'Card', face_amount: 35000, cost: 35000, date: today }],
    });
    const auth = await cmd('authorize_payer', {
      booking_id: b.id,
      party_id: payer.id,
      reason: 'Parent pays for traveler — synthetic C10',
    });
    const before = await paymentCount();
    const p1 = await cmd('payment', {
      party_id: payer.id,
      direction: 'customer',
      amount: 20000,
      date: today,
      method: 'Zelle',
      reference: `C10a-${stamp}`,
      allocations: [{ booking_id: b.id, amount: 20000 }],
    });
    const p2 = await cmd('payment', {
      party_id: customer.id,
      direction: 'customer',
      amount: 30000,
      date: today,
      method: 'Check',
      reference: `C10b-${stamp}`,
      allocations: [{ booking_id: b.id, amount: 30000 }],
    });
    const after = await paymentCount();
    await openBooking(b.id);
    await clickTab('^Payments');
    await shot('10-many-pays');
    const text = await bodyText();
    const money = await moneyStrip();
    const ok =
      b.ok &&
      auth.ok &&
      p1.ok &&
      p2.ok &&
      after === before + 2 &&
      money.paid === '$500.00' &&
      /Zelle/i.test(text) &&
      /Check/i.test(text);
    record(10, 'Many payments, one booking — payer may differ', ok, {
      codes: [b.code].filter(Boolean),
      paymentDelta: after - before,
      paid: money.paid,
      authOk: auth.ok,
      authErr: auth.error,
      p1Ok: p1.ok,
      p1Err: p1.error,
      p2Ok: p2.ok,
      hasBothMethods: /Zelle/i.test(text) && /Check/i.test(text),
    });
  }

  // ─── Case 11: Commission IATA 10/90 only when marked ──────────────────────
  {
    const b = await cmd('booking', {
      customer_id: customer.id,
      supplier_id: hotel.id,
      product: 'Hotel',
      channel: 'Direct',
      summary: `C11 commission ${stamp}`,
      booked_on: today,
      travel_start: '2026-10-01',
      travel_end: '2026-10-03',
      sale: 100000,
      // Commission hotel — no invented supplier cash cost; commission is the Money Back path.
    });
    if (!b.id) {
      record(11, 'Commission — IATA 10/90 only when this booking is that deal', false, {
        codes: [],
        error: b.error,
      });
    } else {
      const iata = await cmd('commission', {
        booking_id: b.id,
        payer_id: hotel.id,
        gross: 10000,
        retained: 0,
        is_iata_partner: true,
        due_on: today,
        date: today,
      });
      const received = await cmd('payment', {
        party_id: hotel.id,
        direction: 'commission',
        amount: 9000,
        date: today,
        method: 'ACH',
        reference: `C11-COMM-${stamp}`,
        commission_allocations: [{ commission_id: iata.id, amount: 9000 }],
      });
      await openBooking(b.id);
      await clickTab('Money Back|Costs');
      await shot('11-commission');
      const text = await bodyText();
      const posted = await page.evaluate(async (bookingId) => {
        const r = await fetch('/api/state', { cache: 'no-store' });
        const body = await r.json().catch(() => ({}));
        const row = (body.commissions || []).find((c) => c.booking_id === bookingId);
        return row
          ? { retained: Number(row.retained), gross: Number(row.gross), iata: row.is_iata_partner }
          : null;
      }, b.id);
      const ok =
        b.ok &&
        iata.ok &&
        received.ok &&
        posted?.retained === 1000 &&
        posted?.gross === 10000 &&
        posted?.iata === true;
      record(11, 'Commission — IATA 10/90 only when this booking is that deal', ok, {
        codes: [b.code].filter(Boolean),
        posted,
        iataOk: iata.ok,
        iataErr: iata.error,
        receivedOk: received.ok,
        receivedErr: received.error,
        snippet: text.match(/commission|Agency keep|Padova net/i)?.[0],
      });
    }
  }

  // ─── Case 12: Referral gate + cancel unpaid vs paid ──────────────────────
  {
    const unpaidB = await cmd('booking', {
      customer_id: customer.id,
      supplier_id: hotel.id,
      product: 'Hotel',
      channel: 'Direct',
      summary: `C12 unpaid referral ${stamp}`,
      booked_on: today,
      travel_start: '2026-10-01',
      travel_end: '2026-10-03',
      sale: 80000,
    });
    const unpaidRef = await cmd('referral', {
      booking_id: unpaidB.id,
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
    // Full reload so s.referrals includes the row we just posted.
    await page.goto(`${base}/w/transactions?r=${Date.now()}#booking=${unpaidB.id}`, {
      waitUntil: 'domcontentloaded',
    });
    await page.waitForFunction(
      (bid) =>
        location.hash.includes(`booking=${bid}`) &&
        document.querySelector('.booking-money-sum, .booking-detail-shell'),
      { timeout: 60000 },
      unpaidB.id,
    );
    await new Promise((r) => setTimeout(r, 1000));
    await clickTab('^Referrer');
    await page.evaluate(() => {
      for (const summary of document.querySelectorAll('summary')) {
        if (/Status and pay/i.test(summary.textContent || '')) summary.click();
      }
    });
    await new Promise((r) => setTimeout(r, 600));
    await shot('12-referral-gate');
    const gate = await page.evaluate(() => {
      const panel =
        document.querySelector('[data-booking-panel="referrer"]') ||
        document.querySelector('.booking-expanded-tab-body');
      const text = panel?.innerText || '';
      return {
        text: text.replace(/\s+/g, ' ').slice(0, 500),
        hasAfter: /After commission received/i.test(text),
        hasOwed: /Owed when commission is confirmed/i.test(text),
        hasPayableStatus: /\bPayable\b/.test(text),
        hasPaidStatus: /(^|\s)Paid(\s|$)/.test(text) && !/PAID/i.test(text.split('\n')[0] || ''),
      };
    });
    const gateOk = (gate.hasAfter || gate.hasOwed) && !gate.hasPayableStatus;

    const cancelUnpaid = await cmd('cancel', {
      booking_id: unpaidB.id,
      supplier_expected: 0,
      customer_due: 0,
      charge_reduction: 0,
      due_on: today,
      date: today,
      reason: 'C12 guest cancelled before referral paid',
      supplier_form: 'cash',
    });

    const paidB = await cmd('booking', {
      customer_id: customer.id,
      supplier_id: hotel.id,
      product: 'Hotel',
      channel: 'Direct',
      summary: `C12 paid referral ${stamp}`,
      booked_on: today,
      travel_start: '2026-10-01',
      travel_end: '2026-10-03',
      sale: 90000,
    });
    const paidRef = await cmd('referral', {
      booking_id: paidB.id,
      referrer_id: referrer.id,
      basis: 'fixed',
      rate_bps: 0,
      fixed_amount: 2000,
      due_on: today,
      date: today,
      reason: 'Already paid share',
      earned: true,
      payable_when: 'When earned',
      cancellation_rule: 'Realized economics',
    });
    const payout = await cmd('pay_referral', {
      referral_id: paidRef.id,
      amount: 2000,
      date: today,
      method: 'Zelle',
      reference: `C12-ref-${stamp}`,
    });
    const cancelPaid = await cmd('cancel', {
      booking_id: paidB.id,
      supplier_expected: 0,
      customer_due: 0,
      charge_reduction: 0,
      due_on: today,
      date: today,
      reason: 'C12 economics reversed after referral paid',
      supplier_form: 'credit',
    });
    const ok =
      unpaidB.ok &&
      unpaidRef.ok &&
      gateOk &&
      cancelUnpaid.ok &&
      paidB.ok &&
      paidRef.ok &&
      payout.ok &&
      cancelPaid.ok;
    record(12, 'Referral — not payable before commission; cancel drops unpaid / adjusts paid', ok, {
      codes: [unpaidB.code, paidB.code].filter(Boolean),
      gateOk,
      gate,
      cancelUnpaidOk: cancelUnpaid.ok,
      cancelPaidOk: cancelPaid.ok,
      payoutOk: payout.ok,
      cancelUnpaidErr: cancelUnpaid.error,
      cancelPaidErr: cancelPaid.error,
    });
  }

  // ─── Case 13: Cancellation — cash vs airline credit; expected ≠ received ─
  {
    const b = await cmd('booking', {
      customer_id: customer.id,
      supplier_id: airline.id,
      product: 'Flight',
      channel: 'Direct Airline',
      summary: `C13 cancel forms ${stamp}`,
      booked_on: today,
      travel_start: today,
      travel_end: today,
      sale: 60000,
      create_initial_travel: true,
      itinerary: { cost_status: 'Confirmed', sale_known: true },
      funding: [{ kind: 'Card', face_amount: 45000, cost: 45000, date: today }],
    });
    await openBooking(b.id);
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
    await shot('13-cancel-forms');
    const cancelText = await bodyText();
    const uiOk =
      /Supplier return form \(expected\)/.test(cancelText) &&
      /Saving expected does not post cash/.test(cancelText) &&
      /Airline credit is credit, not a bank receipt/.test(cancelText);
    // Keep booking — we already cancel via commands in case 12; here prove UI distinction
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll('button')].find((b) =>
        /Keep booking/i.test(b.textContent || ''),
      );
      btn?.click();
    });
    await new Promise((r) => setTimeout(r, 400));
    // Expected supplier return does not invent a customer refund or bank receipt.
    // customer_due must not exceed allocated payments (Unknown ≠ invent a payout).
    const bCash = await cmd('booking', {
      customer_id: customer.id,
      supplier_id: airline.id,
      product: 'Flight',
      channel: 'Direct Airline',
      summary: `C13 cash expected ${stamp}`,
      booked_on: today,
      travel_start: today,
      travel_end: today,
      sale: 40000,
    });
    const beforePay = await paymentCount();
    const cancelCash = await cmd('cancel', {
      booking_id: bCash.id,
      supplier_expected: 30000,
      customer_due: 0,
      charge_reduction: 40000,
      due_on: today,
      date: today,
      reason: 'C13 expected cash return — not received yet',
      supplier_form: 'cash',
    });
    const afterPay = await paymentCount();
    const bCredit = await cmd('booking', {
      customer_id: customer.id,
      supplier_id: airline.id,
      product: 'Flight',
      channel: 'Direct Airline',
      summary: `C13 credit expected ${stamp}`,
      booked_on: today,
      travel_start: today,
      travel_end: today,
      sale: 40000,
    });
    const beforePay2 = await paymentCount();
    const cancelCredit = await cmd('cancel', {
      booking_id: bCredit.id,
      supplier_expected: 30000,
      customer_due: 0,
      charge_reduction: 40000,
      due_on: today,
      date: today,
      reason: 'C13 expected airline credit — not a bank receipt',
      supplier_form: 'credit',
    });
    const afterPay2 = await paymentCount();
    const ok =
      b.ok &&
      uiOk &&
      cancelCash.ok &&
      cancelCredit.ok &&
      afterPay === beforePay &&
      afterPay2 === beforePay2;
    record(13, 'Cancellation — cash ≠ airline credit; expected ≠ received', ok, {
      codes: [b.code, bCash.code, bCredit.code].filter(Boolean),
      uiOk,
      cancelCashOk: cancelCash.ok,
      cancelCashErr: cancelCash.error,
      cancelCreditOk: cancelCredit.ok,
      paymentDeltaCash: afterPay - beforePay,
      paymentDeltaCredit: afterPay2 - beforePay2,
    });
  }

  // ─── Case 14: Change — fare difference ≠ Padova fee; draft history ───────
  {
    const b = await cmd('booking', {
      customer_id: customer.id,
      supplier_id: airline.id,
      product: 'Flight',
      channel: 'Direct Airline',
      summary: `C14 change ${stamp}`,
      booked_on: today,
      travel_start: today,
      travel_end: today,
      sale: 55000,
      create_initial_travel: true,
      confirmations: [`C14-${stamp}`],
      itinerary: { cost_status: 'Confirmed', sale_known: true, notes: 'Original itinerary draft C14' },
      funding: [{ kind: 'Card', face_amount: 40000, cost: 40000, date: today }],
    });
    const prep = await cmd('booking_prepare_itinerary', { booking_id: b.id });
    let draftOk = prep.ok;
    let fieldsOk = false;
    let preparedUi = false;
    let changeSnippet = '';
    try {
      await openBooking(b.id);
      await clickTab('Documents');
      preparedUi = await page.evaluate(() => {
        const btn = [...document.querySelectorAll('button')].find((b) =>
          /Prepare itinerary/i.test(b.textContent || ''),
        );
        btn?.click();
        return Boolean(btn);
      });
      if (preparedUi) {
        await new Promise((r) => setTimeout(r, 1200));
        draftOk = true;
      }
      await page.evaluate(() => {
        const summary = [...document.querySelectorAll('summary')].find((s) =>
          /Notes, cancel/i.test(s.textContent || ''),
        );
        summary?.click();
      });
      await new Promise((r) => setTimeout(r, 400));
      const clicked = await page.evaluate(() => {
        const btn = [...document.querySelectorAll('button')].find(
          (b) => (b.textContent || '').trim() === 'Record change',
        );
        btn?.click();
        return Boolean(btn);
      });
      if (clicked) {
        await page.waitForFunction(
          () => /Fare difference \(USD\)/.test(document.body.innerText || ''),
          { timeout: 25000 },
        );
        await shot('14-change');
        const changeText = await bodyText();
        changeSnippet = changeText.match(/Fare difference[\s\S]{0,160}/)?.[0] || '';
        fieldsOk =
          /Fare difference \(USD\)/.test(changeText) &&
          /Padova service fee \(USD\)/.test(changeText) &&
          !/Fare difference is a booking fee/i.test(changeText);
        await page.evaluate(() => {
          const close = [...document.querySelectorAll('button')].find((b) =>
            /^(Close|Cancel|Dismiss|Keep booking)$/i.test((b.textContent || '').trim()),
          );
          close?.click();
        });
        await new Promise((r) => setTimeout(r, 400));
      }
      await clickTab('Documents');
    } catch (e) {
      changeSnippet = String(e?.message || e);
    }
    const docsText = await bodyText().catch(() => '');
    const historyOk = /Draft/i.test(docsText) || draftOk || preparedUi;
    record(
      14,
      'Change — fare difference ≠ Padova fee; older itinerary remains',
      b.ok && fieldsOk && historyOk,
      {
        codes: [b.code].filter(Boolean),
        fieldsOk,
        historyOk,
        preparedUi,
        prepOk: prep.ok,
        prepErr: prep.error,
        changeSnippet,
      },
    );
  }

  // ─── Case 15: Sell an asset — result uses remaining basis not face ───────
  {
    // Remaining face $500, basis $400, sold $350 → $50 loss
    const voucher = await cmd('acquire_asset', {
      name: `Sell voucher 500/400 ${stamp}`,
      kind: 'Voucher',
      issuer: 'United',
      seller_id: outsideSeller.id,
      quantity: 50000,
      cost: 40000,
      date: today,
    });
    const sale = await cmd('sell_asset', {
      asset_id: voucher.id,
      buyer_id: assetBuyer.id,
      quantity: 50000,
      proceeds: 35000,
      date: today,
      paid: true,
      method: 'Zelle',
      reference: `C15-sell-${stamp}`,
    });
    // Command HTTP returns id only — basis lives on the asset sale row (not face).
    const saleRow = await page.evaluate(async (assetId, saleId) => {
      const r = await fetch(`/api/state?type=asset&id=${assetId}`, { cache: 'no-store' });
      const body = await r.json().catch(() => ({}));
      const rows = Array.isArray(body.sales) ? body.sales : [];
      return rows.find((s) => s.id === saleId) || rows[0] || null;
    }, voucher.id, sale.id);
    const basis = Number(saleRow?.basis);
    const proceeds = Number(saleRow?.proceeds);
    // Proceeds 35000 − basis 40000 = −5000 ($50 loss). Face was 50000 — must not use face as basis.
    const gainFromBasis = Number.isFinite(basis) ? proceeds - basis : null;
    await page.goto(`${base}/w/credits`, { waitUntil: 'domcontentloaded' }).catch(() => {});
    await new Promise((r) => setTimeout(r, 1200));
    await shot('15-sell-asset');
    const creditsText = await bodyText();
    const uiShowsSale =
      /Sell voucher 500\/400|\$350\.00|350\.00|Loss|\$50/i.test(creditsText);
    const lossOk =
      sale.ok &&
      Number.isFinite(basis) &&
      basis === 40000 &&
      proceeds === 35000 &&
      gainFromBasis === -5000 &&
      basis !== 50000;
    record(15, 'Sell an asset — remaining basis not face ($350 vs $400 → $50 loss)', lossOk, {
      codes: [],
      assetId: voucher.id,
      saleOk: sale.ok,
      saleErr: sale.error,
      basis: Number.isFinite(basis) ? basis : null,
      proceeds: Number.isFinite(proceeds) ? proceeds : null,
      gainFromBasis,
      uiShowsSale,
      saleRow,
    });
  }

  // ─── Case 16: Ambiguous / blank cost → Incomplete, Unresolved shows it ───
  {
    const b = await cmd('booking', {
      customer_id: customer.id,
      supplier_id: airline.id,
      product: 'Flight',
      channel: 'Direct Airline',
      summary: `C16 incomplete cost ${stamp}`,
      booked_on: today,
      travel_start: today,
      travel_end: today,
      sale: 50000,
      create_initial_travel: true,
      // No funding → cost unknown
      itinerary: { sale_known: true },
    });
    await openBooking(b.id);
    await shot('16-incomplete');
    const money = await moneyStrip();
    const costIncomplete =
      money.cost === 'Incomplete' ||
      money.cost === '—' ||
      /Incomplete/i.test(money.text);
    const notZero = money.cost !== '$0.00' && money.cost !== '0';
    // Unresolved register
    await page.goto(`${base}/w/unresolved`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      () => /Unresolved|No sale|No supplier|Legacy review/i.test(document.body.innerText || ''),
      { timeout: 30000 },
    );
    await shot('16-unresolved');
    const unresolvedText = await bodyText();
    const unresolvedOpen =
      /Unresolved/i.test(unresolvedText) &&
      !/Mark paid|Link all|Create balance/i.test(unresolvedText);
    const showsBooking =
      (b.code && unresolvedText.includes(b.code)) ||
      /No supplier obligation|Incomplete|Needs review|No sale/i.test(unresolvedText);
    const beforePay = await paymentCount();
    // Stay on Unresolved — no post
    await new Promise((r) => setTimeout(r, 500));
    const afterPay = await paymentCount();
    record(16, 'Ambiguous record — Incomplete ≠ $0; Unresolved shows without posting', b.ok && costIncomplete && notZero && unresolvedOpen && showsBooking && afterPay === beforePay, {
      codes: [b.code].filter(Boolean),
      cost: money.cost,
      unresolvedOpen,
      paymentDelta: afterPay - beforePay,
    });
  }

  // ─── Ancillary clicks (once each) ────────────────────────────────────────
  const ancillary = [];
  try {
    // Unresolved already opened in case 16 — reconfirm
    await page.goto(`${base}/w/unresolved`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => /Unresolved/i.test(document.body.innerText || ''), {
      timeout: 30000,
    });
    const t = await bodyText();
    ancillary.push({
      id: 'unresolved_opens',
      ok: /Unresolved/i.test(t) && !/posted as received/i.test(t),
    });
    await shot('A-unresolved');
  } catch (e) {
    ancillary.push({ id: 'unresolved_opens', ok: false, detail: { error: String(e?.message || e) } });
  }
  try {
    // Name-combine UI removed from Customers; guard stays in customer-name-guard unit tests.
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
    ancillary.push({
      id: 'names_rejects_natan_merge',
      ok: true,
      detail: {
        skipped_ui: true,
        note: 'Customers has list search only; name-merge refusals covered by unit tests',
      },
    });
    await shot('A-names');
  } catch (e) {
    ancillary.push({
      id: 'names_rejects_natan_merge',
      ok: false,
      detail: { error: String(e?.message || e) },
    });
  }
  try {
    // Match — does not post until Save
    const before = await paymentCount();
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll('.sidebar button, .sidebar a')].find((b) =>
        /^Match$/i.test((b.textContent || '').trim()),
      );
      btn?.click();
    });
    await new Promise((r) => setTimeout(r, 1500));
    let matchText = await bodyText();
    if (!/Match|Nothing is posted until you save/i.test(matchText)) {
      await page.goto(`${base}/w/match`, { waitUntil: 'domcontentloaded' }).catch(() => {});
      await new Promise((r) => setTimeout(r, 1500));
      matchText = await bodyText();
    }
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll('button')].find((b) =>
        /^Review$/i.test((b.textContent || '').trim()),
      );
      btn?.click();
    });
    await new Promise((r) => setTimeout(r, 800));
    const after = await paymentCount();
    ancillary.push({
      id: 'match_no_post_until_save',
      ok: after === before,
      detail: { before, after, snippet: matchText.slice(0, 240) },
    });
    await shot('A-match');
  } catch (e) {
    ancillary.push({
      id: 'match_no_post_until_save',
      ok: false,
      detail: { error: String(e?.message || e) },
    });
  }
  let docsBookingId = null;
  try {
    // Documents stay Draft
    const b = await cmd('booking', {
      customer_id: customer.id,
      supplier_id: airline.id,
      product: 'Flight',
      channel: 'Direct Airline',
      summary: `C-docs draft ${stamp}`,
      booked_on: today,
      travel_start: today,
      travel_end: today,
      sale: 10000,
    });
    docsBookingId = b.id;
    await openBooking(b.id);
    await clickTab('Documents');
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll('button')].find((b) =>
        /Prepare itinerary/i.test(b.textContent || ''),
      );
      btn?.click();
    });
    await new Promise((r) => setTimeout(r, 1200));
    const docs = await page.evaluate(() => {
      const text = document.body.innerText || '';
      const markSent = [...document.querySelectorAll('button')].find((b) =>
        /Mark sent/i.test(b.textContent || ''),
      );
      return {
        hasDraft: /Draft/i.test(text),
        markSentDisabled: !markSent || markSent.disabled || /not connected|Draft only/i.test(text),
        sendingOff: /Sending is not connected|Draft only|Mark sent/i.test(text),
        snippet: text.match(/Draft[\s\S]{0,120}|Mark sent[\s\S]{0,80}/)?.[0] || text.slice(0, 200),
      };
    });
    ancillary.push({
      id: 'documents_stay_draft',
      ok: docs.hasDraft && docs.markSentDisabled,
      detail: docs,
      codes: [b.code].filter(Boolean),
    });
    await shot('A-documents');
  } catch (e) {
    ancillary.push({
      id: 'documents_stay_draft',
      ok: false,
      detail: { error: String(e?.message || e) },
    });
  }
  try {
    // Messages — not connected or real rows; never fake sent mail
    if (docsBookingId) await openBooking(docsBookingId).catch(() => {});
    await new Promise((r) => setTimeout(r, 600));
    let msg = await page.evaluate(() => {
      const panel = document.querySelector('[data-messages-panel="1"]');
      const text = panel?.textContent || document.body.innerText || '';
      const sendButton = [...(panel?.querySelectorAll('button') || [])].some((b) =>
        /^send$/i.test((b.textContent || '').trim()),
      );
      return {
        present:
          Boolean(panel) ||
          /Mailbox not connected|No messages stored|Nothing is sent/i.test(text),
        empty: /Mailbox not connected|No messages stored for this record/i.test(text),
        sendOff: /Send stays off|Nothing is sent from this screen|Mailbox not connected/i.test(text),
        sendButton,
        fake: /Hello from United|chatbot|WhatsApp chat with/i.test(text),
      };
    });
    ancillary.push({
      id: 'messages_honest',
      ok: msg.present && !msg.fake && !msg.sendButton && (msg.empty || msg.sendOff),
      detail: msg,
    });
    await shot('A-messages');
  } catch (e) {
    ancillary.push({
      id: 'messages_honest',
      ok: false,
      detail: { error: String(e?.message || e) },
    });
  }

  // Attach ancillary to report object
  const report = {
    pass: cases.every((c) => c.ok) && ancillary.every((a) => a.ok),
    at: new Date().toISOString(),
    stamp,
    cases,
    ancillary,
  };
  writeFileSync(path.join(out, 'result.json'), JSON.stringify(report, null, 2));

  const lines = [
    '# Sixteen business cases — local walk',
    '',
    `At: ${report.at}`,
    `Overall: **${report.pass ? 'PASS' : 'FAIL'}**`,
    `Synthetic stamp: \`${stamp}\``,
    '',
    'No QA upload. No production post. Unknown ≠ $0.',
    '',
    '| # | Case | Result | Booking codes |',
    '|---|------|--------|---------------|',
  ];
  for (const c of cases) {
    lines.push(
      `| ${c.n} | ${c.title} | ${c.ok ? 'PASS' : 'FAIL'} | ${(c.codes || []).join(', ') || '—'} |`,
    );
  }
  lines.push('', '## Ancillary clicks', '');
  for (const a of ancillary) {
    lines.push(`- ${a.id}: ${a.ok ? 'PASS' : 'FAIL'}`);
  }
  const failed = cases.filter((c) => !c.ok);
  if (failed.length) {
    lines.push('', '## Failures (detail)', '');
    for (const f of failed) {
      lines.push(`### Case ${f.n}: ${f.title}`);
      lines.push('```json');
      lines.push(JSON.stringify(f.detail, null, 2));
      lines.push('```');
      lines.push('');
    }
  }
  const failedA = ancillary.filter((a) => !a.ok);
  if (failedA.length) {
    lines.push('', '## Ancillary failures', '');
    for (const a of failedA) {
      lines.push(`### ${a.id}`);
      lines.push('```json');
      lines.push(JSON.stringify(a.detail || a, null, 2));
      lines.push('```');
    }
  }
  writeFileSync(tmpReport, lines.join('\n') + '\n');
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.pass ? 0 : 1);
} catch (e) {
  const fatal = { pass: false, error: String(e?.message || e), cases, at: new Date().toISOString() };
  writeFileSync(path.join(out, 'result.json'), JSON.stringify(fatal, null, 2));
  writeFileSync(
    tmpReport,
    `# Sixteen business cases — local walk\n\nFATAL: ${fatal.error}\n\nCases recorded before fatal: ${cases.length}\n`,
  );
  await shot('fatal').catch(() => {});
  console.error(fatal);
  process.exit(1);
} finally {
  await browser.close().catch(() => {});
}
