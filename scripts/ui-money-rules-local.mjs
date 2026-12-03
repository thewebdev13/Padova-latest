/**
 * Prompt 1/9 local click-through: voucher partial, mixed funding, Cap1 BRWS5J.
 * Synthetic records only. No QA upload.
 * Artifacts: .data/ui-money-rules/
 */
import { readFileSync, mkdirSync, writeFileSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'http://127.0.0.1:3000';
const out = path.resolve('.data/ui-money-rules');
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
page.setDefaultTimeout(60000);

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
      return { ok: r.ok, status: r.status, body, error: body.error || null, id: body.id || body.result?.id };
    },
    kind,
    data,
  );
}

async function openBooking(id) {
  await page.goto(`${base}/w/transactions#booking=${id}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    (bid) => location.hash.includes(`booking=${bid}`) && document.querySelector('.booking-detail-shell, .booking-money-sum'),
    { timeout: 45000 },
    id,
  );
  await new Promise((r) => setTimeout(r, 800));
}

async function clickTab(labelRe) {
  await page.evaluate((reSrc) => {
    const re = new RegExp(reSrc, 'i');
    const tab = [...document.querySelectorAll('.booking-detail-tab')].find((b) =>
      re.test(b.textContent || ''),
    );
    tab?.click();
  }, labelRe);
  await new Promise((r) => setTimeout(r, 700));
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

  const today = new Date().toISOString().slice(0, 10);
  const stamp = Date.now().toString(36);

  const customer = await cmd('party', {
    name: `MoneyRules customer ${stamp}`,
    kind: 'person',
    roles: ['customer'],
  });
  const airline = await cmd('party', {
    name: `MoneyRules airline ${stamp}`,
    kind: 'supplier',
    roles: ['seller', 'airline'],
  });
  const seller = await cmd('party', {
    name: `MoneyRules seller ${stamp}`,
    kind: 'person',
    roles: ['seller'],
  });
  note('parties', customer.ok && airline.ok && seller.ok, { customer, airline, seller });

  // 1) Voucher 1000/800 use 500 → basis 400 remaining 500/400
  const voucher = await cmd('acquire_asset', {
    name: `United voucher 1000 ${stamp}`,
    kind: 'Voucher',
    issuer: 'United',
    seller_id: seller.id || seller.body?.id,
    quantity: 100000,
    cost: 80000,
    date: today,
    reference: `UV-${stamp}`,
  });
  const voucherBooking = await cmd('booking', {
    customer_id: customer.id || customer.body?.id,
    supplier_id: airline.id || airline.body?.id,
    product: 'Flight',
    channel: 'Direct Airline',
    summary: `Voucher face≠cost ${stamp}`,
    booked_on: today,
    travel_start: today,
    travel_end: today,
    sale: 90000,
    create_initial_travel: true,
    confirmations: [`UV-${stamp}`],
    itinerary: { cost_status: 'Confirmed', sale_known: true },
    funding: [
      {
        kind: 'Voucher',
        asset_id: voucher.id || voucher.body?.id,
        face_amount: 50000,
        date: today,
      },
    ],
  });
  note('voucher_booking', voucherBooking.ok, voucherBooking);

  const voucherId = voucherBooking.id || voucherBooking.body?.id;
  await openBooking(voucherId);
  await clickTab('^Costs');
  await shot('01-voucher-costs');
  const costsText = await page.evaluate(() => document.body.innerText || '');
  note(
    'voucher_costs_face_basis',
    /Face used on booking/i.test(costsText) &&
      /\$500\.00/.test(costsText) &&
      (/Cost \(basis\) on this booking/i.test(costsText) || /\$400\.00/.test(costsText)) &&
      /Remaining face in stock/i.test(costsText) &&
      /Remaining basis in stock/i.test(costsText),
    { snippet: costsText.match(/Face used[\s\S]{0,220}/)?.[0] || costsText.slice(0, 300) },
  );

  await clickTab('Vouchers');
  await shot('02-voucher-tab');
  const vouchersUi = await page.evaluate(() => ({
    text: document.body.innerText || '',
    hasTable: Boolean(document.querySelector('.booking-vouchers-table')),
  }));
  note(
    'voucher_tab_remaining',
    vouchersUi.hasTable &&
      /Face used/i.test(vouchersUi.text) &&
      /Remaining face/i.test(vouchersUi.text) &&
      /Remaining basis/i.test(vouchersUi.text) &&
      /\$500\.00/.test(vouchersUi.text) &&
      /\$400\.00/.test(vouchersUi.text),
    vouchersUi,
  );

  // Reload survival
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    (bid) =>
      location.hash.includes(`booking=${bid}`) &&
      document.querySelector('.booking-money-sum, .booking-detail-shell'),
    { timeout: 60000 },
    voucherId,
  );
  await new Promise((r) => setTimeout(r, 2000));
  await clickTab('Vouchers');
  const afterReload = await page.evaluate(() => document.body.innerText || '');
  note(
    'voucher_reload_survived',
    /\$500\.00/.test(afterReload) && /\$400\.00/.test(afterReload),
    { snippet: afterReload.match(/United voucher[\s\S]{0,180}/)?.[0] || afterReload.slice(0, 250) },
  );

  // 2) Mixed card + credit + voucher
  const credit = await cmd('acquire_asset', {
    name: `Existing TC ${stamp}`,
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
  const mixed = await cmd('booking', {
    customer_id: customer.id || customer.body?.id,
    supplier_id: airline.id || airline.body?.id,
    product: 'Flight',
    channel: 'Direct Airline',
    summary: `Mixed funding ${stamp}`,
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
        asset_id: credit.id || credit.body?.id,
        face_amount: 30000,
        date: today,
      },
      {
        kind: 'Voucher',
        asset_id: mixVoucher.id || mixVoucher.body?.id,
        face_amount: 20000,
        date: today,
      },
    ],
  });
  note('mixed_booking', mixed.ok, mixed);
  const mixedId = mixed.id || mixed.body?.id;
  await openBooking(mixedId);
  await clickTab('^Costs');
  await shot('03-mixed-costs');
  const mixedText = await page.evaluate(() => document.body.innerText || '');
  const mixedLines =
    (mixedText.match(/Card payment|Cap1 credit used|Voucher used|Airline credit|Cost on this booking|Cost \(basis\)/gi) ||
      []).length;
  note('mixed_three_components_visible', mixedLines >= 3, {
    mixedLines,
    has860: /\$860\.00/.test(mixedText),
  });

  // 3) Cap1 BRWS5J-style
  const oldTc = await cmd('acquire_asset', {
    name: `BRWS5J TC 178.08 ${stamp}`,
    kind: 'Airline credit',
    issuer: 'Capital One',
    quantity: 17808,
    cost: 17808,
    date: today,
  });
  const cap1 = await cmd('booking', {
    customer_id: customer.id || customer.body?.id,
    supplier_id: airline.id || airline.body?.id,
    product: 'Flight',
    channel: 'Capital One',
    summary: `BRWS5J Cap1 ${stamp}`,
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
        seller_id: airline.id || airline.body?.id,
        date: today,
      },
      {
        kind: 'Airline credit',
        asset_id: oldTc.id || oldTc.body?.id,
        face_amount: 17808,
        date: today,
      },
    ],
  });
  note('cap1_booking', cap1.ok, cap1);
  const cap1Id = cap1.id || cap1.body?.id;
  const benefit = await cmd('benefit', {
    booking_id: cap1Id,
    name: `Cap1 PM Travel Credit ${stamp}`,
    amount: 19792,
    date: today,
    reference: `BRWS5J-${stamp}`,
    original_rate: 79060,
    final_rate: 59268,
  });
  note('cap1_benefit', benefit.ok, benefit);

  await openBooking(cap1Id);
  await shot('04-cap1-facts');
  const facts = await page.evaluate(() => {
    const items = [...document.querySelectorAll('.booking-facts-strip-item')].map((el) => ({
      label: el.querySelector('.booking-facts-strip-label')?.textContent?.trim() || '',
      value: el.querySelector('b')?.textContent?.trim() || '',
    }));
    return items;
  });
  const through = facts.find((f) => f.label === 'Booked through')?.value || '';
  const supplier = facts.find((f) => f.label === 'Travel supplier')?.value || '';
  note(
    'cap1_through_vs_supplier',
    /capital\s*one/i.test(through) &&
      Boolean(supplier) &&
      supplier !== 'Incomplete' &&
      through !== supplier,
    { through, supplier, facts },
  );

  await clickTab('Money Back|Costs');
  await shot('05-cap1-money');
  const cap1Body = await page.evaluate(() => document.body.innerText || '');
  note(
    'cap1_price_match_visible',
    /197\.92|Price match|Travel Credit|New credit/i.test(cap1Body),
    { snippet: cap1Body.match(/Price match[\s\S]{0,200}|197\.92[\s\S]{0,120}/)?.[0] },
  );

  // Reuse credit — prove no second earned_credit on later booking via commands + View cost
  const later = await cmd('booking', {
    customer_id: customer.id || customer.body?.id,
    supplier_id: airline.id || airline.body?.id,
    product: 'Flight',
    channel: 'Direct Airline',
    summary: `Reuse Cap1 credit ${stamp}`,
    booked_on: today,
    travel_start: today,
    travel_end: today,
    sale: 25000,
    create_initial_travel: true,
    itinerary: { cost_status: 'Confirmed', sale_known: true },
    funding: [
      {
        kind: 'Capital One credit',
        asset_id: benefit.id || benefit.body?.id,
        face_amount: 19792,
        date: today,
      },
    ],
  });
  note('cap1_reuse_booking', later.ok, later);
  const laterId = later.id || later.body?.id;
  await openBooking(laterId);
  await clickTab('^Costs');
  await shot('06-cap1-reuse-costs');
  const reuseText = await page.evaluate(() => document.body.innerText || '');
  note(
    'cap1_reuse_cost_not_face_profit',
    /\$197\.92/.test(reuseText) && !/New credit on stock/i.test(reuseText),
    { snippet: reuseText.match(/Cost[\s\S]{0,180}|197\.92[\s\S]{0,80}/)?.[0] },
  );

  // Progressive disclosure smoke on New booking Cash path
  await page.goto(`${base}/w/new-booking`, { waitUntil: 'domcontentloaded' });
  await new Promise((r) => setTimeout(r, 1500));
  await shot('07-new-booking-cash');
  const newText = await page.evaluate(() => document.body.innerText || '');
  note(
    'cash_hides_portal_reward_until_needed',
    !/Pay With Points/i.test(newText) && !/Points Boost/i.test(newText),
    { hasHowBooked: /How booked|Booked through/i.test(newText) },
  );
} catch (e) {
  note('fatal', false, { error: String(e?.message || e) });
  await shot('fatal').catch(() => {});
} finally {
  const pass = findings.every((f) => f.ok);
  const report = {
    pass,
    at: new Date().toISOString(),
    findings,
  };
  writeFileSync(path.join(out, 'result.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  await browser.close();
  process.exit(pass ? 0 : 1);
}
