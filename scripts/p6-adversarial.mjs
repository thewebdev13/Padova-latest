/**
 * Prompt 6/8 — Adversarial tests (New booking + Bookings + Payments).
 * Usage: node scripts/p6-adversarial.mjs [--target local|qa] [--only 1,5]
 */
import { readFileSync, mkdirSync, writeFileSync, appendFileSync } from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';
import puppeteer from 'puppeteer-core';

const target = (() => {
  const i = process.argv.indexOf('--target');
  return i >= 0 ? process.argv[i + 1] : 'local';
})();
const only = (() => {
  const i = process.argv.indexOf('--only');
  if (i < 0) return null;
  return new Set(
    String(process.argv[i + 1] || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  );
})();

const base = target === 'qa' ? 'https://qa.padovatravel.com' : 'http://127.0.0.1:3000';
const credsPath =
  target === 'qa' ? '.data/ui-qa/qa-owner.json' : '.data/ui-qa/local-owner.json';
const creds = JSON.parse(readFileSync(credsPath, 'utf8'));
const outDir = path.resolve(`.tmp/p6-adversarial-shots-${target}`);
mkdirSync(outDir, { recursive: true });
const CHROME =
  process.env.PUPPETEER_EXECUTABLE_PATH ||
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const results = [];

function want(id) {
  return !only || only.has(String(id));
}

async function shot(page, name) {
  const file = path.join(outDir, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  return path.basename(file);
}

async function login(page) {
  let lastErr = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await page.goto(base + '/', { waitUntil: 'domcontentloaded', timeout: 120000 });
      const res = await page.evaluate(
        async ({ base, email, password }) => {
          const r = await fetch(`${base}/api/auth`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', origin: base },
            credentials: 'include',
            body: JSON.stringify({ email, password }),
          });
          return { status: r.status, text: await r.text() };
        },
        { base, email: creds.email, password: creds.password },
      );
      if (res.status !== 200) throw new Error(`login ${res.status}: ${res.text}`);
      return;
    } catch (e) {
      lastErr = e;
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
    }
  }
  throw lastErr || new Error('login failed');
}

async function waitShell(page) {
  await page.waitForFunction(() => document.querySelector('.sidebar'), { timeout: 120000 });
}

async function apiCommand(page, kind, data, id = randomUUID()) {
  return page.evaluate(
    async ({ base, kind, data, id }) => {
      const r = await fetch(`${base}/api/commands`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: base },
        credentials: 'include',
        body: JSON.stringify({ id, kind, data }),
      });
      const body = await r.json().catch(() => ({}));
      return { status: r.status, body };
    },
    { base, kind, data, id },
  );
}

async function getState(page, bundle = 'critical') {
  return page.evaluate(
    async ({ base, bundle }) => {
      const r = await fetch(`${base}/api/state?bundle=${bundle}`, {
        credentials: 'include',
        headers: { origin: base },
        cache: 'no-store',
      });
      return r.json();
    },
    { base, bundle },
  );
}

function record(caseId, title, status, detail, screenshot = null) {
  const row = { caseId, title, status, detail, screenshot, at: new Date().toISOString() };
  results.push(row);
  console.log(`[${status}] ${caseId} ${title} — ${detail}`);
  return row;
}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=1280,900'],
  defaultViewport: { width: 1280, height: 900 },
});
const page = await browser.newPage();
page.setDefaultTimeout(120000);

try {
  await login(page);
  await page.goto(base + '/w/dashboard', { waitUntil: 'domcontentloaded' });
  await waitShell(page);
  await page.waitForFunction(
    () => /\$1,053,111|1,053,111|Priced/i.test(document.body.innerText),
    { timeout: 120000 },
  );
  const st = await getState(page);
  const today = st.today;
  // Ensure an eligible customer (roles include customer) — random directory parties may be sellers-only.
  let party =
    (st.parties || []).find(
      (p) => Array.isArray(p.roles) && p.roles.map(String).includes('customer'),
    ) || null;
  if (!party) {
    const created = await apiCommand(page, 'party', {
      name: 'P6 Adversarial Customer',
      kind: 'person',
      roles: ['customer'],
    });
    if (created.status !== 200 || !created.body?.result?.id)
      throw new Error('could not create customer: ' + (created.body?.error || created.status));
    party = created.body.result;
  }

  // ——— 1 Empty submit ———
  if (want(1)) {
    await page.goto(base + '/w/new-booking', { waitUntil: 'domcontentloaded' });
    await waitShell(page);
    await page.waitForSelector('.booking-entry, .booking-entry-route', { timeout: 60000 });
    await new Promise((r) => setTimeout(r, 800));
    const beforeUrl = page.url();
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll('button')].find((b) =>
        /^Save\b/i.test((b.textContent || '').trim()),
      );
      if (!btn) throw new Error('Save button missing');
      btn.click();
    });
    await new Promise((r) => setTimeout(r, 900));
    const empty = await page.evaluate(() => {
      const text = document.body.innerText || '';
      const err =
        [...document.querySelectorAll('.field-error, .form-alert, [role="alert"], .note')]
          .map((el) => (el.textContent || '').trim())
          .filter((t) => /customer|travel|required|before saving|Select/i.test(t))
          .slice(0, 5);
      const crashed = /Something went wrong|Unhandled|TypeError|Cannot read/i.test(text);
      return { err, crashed, textHasInline: err.length > 0 || /Select a customer|before saving/i.test(text) };
    });
    const shot1 = await shot(page, '01-empty-submit');
    const pass1 = !empty.crashed && empty.textHasInline && page.url().includes('new-booking');
    record(
      1,
      'Empty submit → inline errors, no crash',
      pass1 ? 'PASS' : 'FAIL',
      pass1
        ? `inline: ${empty.err[0] || 'customer/travel message'}; url stable`
        : `crashed=${empty.crashed} hasInline=${empty.textHasInline} url=${page.url()} before=${beforeUrl}`,
      shot1,
    );
  }

  // ——— 2 Sale blank / Unknown cost → Incomplete ———
  if (want(2)) {
    // Find a live booking with null sale or incomplete cost
    // API: blank sale_known + pending cost must stay Incomplete (sale null / cost_incomplete), never invent paid.
    const api2 = await page.evaluate(
      async ({ base, partyId, today }) => {
        const id = crypto.randomUUID();
        const r = await fetch(`${base}/api/commands`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', origin: base },
          credentials: 'include',
          body: JSON.stringify({
            id,
            kind: 'booking',
            data: {
              customer_id: partyId,
              product: 'Flight',
              channel: 'GDS',
              summary: 'P6 blank sale ' + id.slice(0, 8),
              booked_on: today,
              travel_start: today,
              travel_end: today,
              sale: 0,
              travel_components_input: [
                {
                  product: 'Flight',
                  summary: 'P6 blank sale',
                  travel_start: today,
                  travel_end: today,
                  details: { trip_type: 'One Way' },
                },
              ],
              operational: {
                version: 1,
                sale_known: false,
                components: [],
              },
              itinerary: { sale_known: false, cost_status: 'Pending' },
            },
          }),
        });
        const body = await r.json().catch(() => ({}));
        return {
          status: r.status,
          id: body?.result?.id,
          sale: body?.result?.sale,
          err: body?.error,
          summary: 'P6 blank sale ' + id.slice(0, 8),
        };
      },
      { base, partyId: party.id, today },
    );
    let listRow = null;
    if (api2.id) {
      const st2 = await getState(page);
      listRow = (st2.bookings || []).find((b) => b.id === api2.id);
    }
    await page.goto(base + '/w/transactions', { waitUntil: 'domcontentloaded' });
    await waitShell(page);
    await new Promise((r) => setTimeout(r, 900));
    // Prefer Needs review / search so Incomplete is on-screen even when not on page 1.
    await page.evaluate(() => {
      const needs = [...document.querySelectorAll('button.booking-list-seg')].find((el) =>
        /^Needs review\b/i.test((el.textContent || '').trim()),
      );
      needs?.click();
    });
    await new Promise((r) => setTimeout(r, 700));
    if (api2.summary) {
      await page.waitForSelector('#bookings-search', { timeout: 15000 }).catch(() => null);
      const search = await page.$('#bookings-search');
      if (search) {
        await search.click({ clickCount: 3 });
        await page.keyboard.type(api2.summary, { delay: 10 });
        await new Promise((r) => setTimeout(r, 600));
      }
    }
    const ui2 = await page.evaluate(() => {
      const pills = [
        ...document.querySelectorAll(
          '.list-status-incomplete, .text-amber, td.money, .booking-home-status',
        ),
      ]
        .map((el) => (el.textContent || '').trim())
        .filter((t) => /^Incomplete$/i.test(t) || t.includes('Incomplete'));
      const body = document.body.innerText || '';
      const paidLie =
        /Incomplete/i.test(body) &&
        [...document.querySelectorAll('.booking-table-home tbody tr')].some((tr) => {
          const t = tr.textContent || '';
          return /Incomplete/i.test(t) && /Paid\b/i.test(t) && !/\$0\.00/.test(t);
        });
      return {
        incompleteCount: pills.length,
        bodyHasIncomplete: /Incomplete/i.test(body),
        paidLie,
      };
    });
    const shot2 = await shot(page, '02-incomplete');
    const honestRow =
      listRow &&
      listRow.sale == null &&
      listRow.cost_incomplete === true &&
      (listRow.paid == null || Number(listRow.paid) === 0);
    const pass2 =
      Boolean(honestRow) &&
      (ui2.incompleteCount > 0 || ui2.bodyHasIncomplete) &&
      !ui2.paidLie;
    record(
      2,
      'Sale blank / Unknown cost → Incomplete honest, not $0 lie',
      pass2 ? 'PASS' : 'FAIL',
      `UI Incomplete=${ui2.incompleteCount} body=${ui2.bodyHasIncomplete}; created=${api2.id || api2.err}; list sale=${listRow?.sale} cost_incomplete=${listRow?.cost_incomplete} paid=${listRow?.paid}`,
      shot2,
    );
  }

  // ——— 3 Paid now > Sale → credit path ———
  if (want(3)) {
    const id = randomUUID();
    const create = await apiCommand(
      page,
      'booking',
      {
        customer_id: party.id,
        product: 'Flight',
        channel: 'GDS',
        summary: 'P6 overpay credit',
        booked_on: today,
        travel_start: today,
        travel_end: today,
        sale: 10000,
        travel_components_input: [
          {
            product: 'Flight',
            summary: 'P6 overpay',
            travel_start: today,
            travel_end: today,
            details: { trip_type: 'One Way' },
          },
        ],
        operational: {
          version: 1,
          sale_known: true,
          components: [{ type: 'Padova payment', cost: 5000, method: 'Cash', date: today }],
        },
        customer_payment: {
          amount: 50000,
          date: today,
          method: 'Zelle',
          allocate_to_booking: true,
        },
      },
      id,
    );
    let booking = create.body?.result || null;
    let customerPay = null;
    if (create.status === 200 && create.body?.result?.id) {
      const detail = await page.evaluate(
        async ({ base, bookingId }) => {
          const r = await fetch(`${base}/api/state?type=booking&id=${bookingId}`, {
            credentials: 'include',
            headers: { origin: base },
          });
          return r.json();
        },
        { base, bookingId: create.body.result.id },
      );
      booking = detail?.booking || booking;
      const stPay = await getState(page);
      customerPay = (stPay.payments || []).find(
        (p) =>
          p.direction === 'customer' &&
          Number(p.amount ?? p.current_amount) === 50000 &&
          Number(p.allocated) === 10000,
      );
      // Prefer receipt linked via allocations on the booking detail
      if (!customerPay && Array.isArray(detail?.allocations)) {
        const payId = detail.allocations.find((a) => a.payment_id)?.payment_id;
        customerPay = (stPay.payments || []).find((p) => p.id === payId) || null;
      }
    }
    const saleOk = Number(booking?.sale) === 10000;
    const paidOk = Number(booking?.paid) === 10000;
    const balOk = Number(booking?.customer_balance) === 0;
    const receiptAmount = customerPay
      ? Number(customerPay.amount ?? customerPay.current_amount)
      : null;
    const leftover =
      customerPay && receiptAmount != null
        ? receiptAmount - Number(customerPay.allocated ?? 0)
        : null;
    const apiPass =
      create.status === 200 &&
      saleOk &&
      paidOk &&
      balOk &&
      receiptAmount === 50000 &&
      leftover === 40000;
    // UI credit message on form (hint under Paid now)
    await page.goto(base + '/w/new-booking', { waitUntil: 'domcontentloaded' });
    await waitShell(page);
    await page.waitForSelector('input[aria-label*="Sale" i], input[aria-label*="Paid now" i]', {
      timeout: 30000,
    });
    await new Promise((r) => setTimeout(r, 500));
    const saleEl = await page.$('input[aria-label*="Sale" i]');
    const paidEl = await page.$('input[aria-label*="Paid now" i]');
    if (saleEl) {
      await saleEl.click({ clickCount: 3 });
      await page.keyboard.type('100', { delay: 15 });
    }
    if (paidEl) {
      await paidEl.click({ clickCount: 3 });
      await page.keyboard.type('500', { delay: 15 });
    }
    await new Promise((r) => setTimeout(r, 600));
    const creditMsg = await page.evaluate(() => {
      const t = document.body.innerText || '';
      return /stays as customer credit|customer credit \(not a second sale\)|Extra \$/i.test(t);
    });
    const shot3 = await shot(page, '03-paid-over-sale');
    const pass3 = apiPass && creditMsg;
    record(
      3,
      'Paid now > Sale → credit path, not second sale',
      pass3 ? 'PASS' : 'FAIL',
      `API sale=${booking?.sale} paid=${booking?.paid} bal=${booking?.customer_balance} receipt=${receiptAmount} leftover=${leftover}; UI creditMsg=${creditMsg}; err=${create.body?.error || ''}`,
      shot3,
    );
  }

  // ——— 4 Random unicode / huge / negative ———
  if (want(4)) {
    const neg = await apiCommand(page, 'booking', {
      customer_id: party.id,
      product: 'Flight',
      channel: 'GDS',
      summary: 'P6 negative sale',
      booked_on: today,
      travel_start: today,
      travel_end: today,
      sale: -500,
      travel_components_input: [
        {
          product: 'Flight',
          summary: 'neg',
          travel_start: today,
          travel_end: today,
          details: { trip_type: 'One Way' },
        },
      ],
      operational: { version: 1, sale_known: true, components: [] },
    });
    const huge = await apiCommand(page, 'booking', {
      customer_id: party.id,
      product: 'Flight',
      channel: 'GDS',
      summary: 'P6 huge',
      booked_on: today,
      travel_start: today,
      travel_end: today,
      sale: Number.MAX_SAFE_INTEGER,
      travel_components_input: [
        {
          product: 'Flight',
          summary: 'huge',
          travel_start: today,
          travel_end: today,
          details: { trip_type: 'One Way' },
        },
      ],
      operational: { version: 1, sale_known: true, components: [] },
    });
    // Unicode in summary should be safe (accepted or sanitized), not crash
    const uni = await apiCommand(page, 'booking', {
      customer_id: party.id,
      product: 'Flight',
      channel: 'GDS',
      summary: 'P6 unicode ✈️ مرحبا <script>alert(1)</script>',
      booked_on: today,
      travel_start: today,
      travel_end: today,
      sale: 1000,
      travel_components_input: [
        {
          product: 'Flight',
          summary: 'unicode',
          travel_start: today,
          travel_end: today,
          details: { trip_type: 'One Way' },
        },
      ],
      operational: {
        version: 1,
        sale_known: true,
        components: [{ type: 'Padova payment', cost: 500, method: 'Cash', date: today }],
      },
    });
    // UI: typing negative sale
    await page.goto(base + '/w/new-booking', { waitUntil: 'domcontentloaded' });
    await waitShell(page);
    await new Promise((r) => setTimeout(r, 500));
    const uiNeg = await page.evaluate(async () => {
      const sale = document.querySelector('input[aria-label*="Sale" i]');
      if (!sale) return { ok: false, reason: 'no sale input' };
      sale.focus();
      sale.value = '-12.50';
      sale.dispatchEvent(new Event('input', { bubbles: true }));
      sale.dispatchEvent(new Event('change', { bubbles: true }));
      // try save trigger validation path by blurring
      sale.blur();
      await new Promise((r) => setTimeout(r, 200));
      const t = document.body.innerText || '';
      return {
        ok: true,
        value: sale.value,
        mentionsError: /two decimals|amount|negative|Invalid/i.test(t),
      };
    });
    const shot4 = await shot(page, '04-unicode-huge-negative');
    const negRejected = neg.status >= 400;
    const hugeRejectedOrCapped = huge.status >= 400 || (huge.body?.result?.sale != null && Number(huge.body.result.sale) <= 9_000_000_000_000);
    const uniSafe =
      uni.status === 200
        ? !String(uni.body?.result?.summary || '').includes('<script>')
        : uni.status >= 400;
    const pass4 = negRejected && hugeRejectedOrCapped && uniSafe;
    record(
      4,
      'Unicode / huge / negative sale → rejected or safe',
      pass4 ? 'PASS' : 'FAIL',
      `neg=${neg.status}/${String(neg.body?.error||'').slice(0,80)}; huge=${huge.status}; uni=${uni.status} summarySafe=${uniSafe}; uiValue=${uiNeg.value}`,
      shot4,
    );
  }

  // ——— 5 Duplicate rapid Save ———
  if (want(5)) {
    const cmdId = randomUUID();
    const payload = {
      customer_id: party.id,
      product: 'Flight',
      channel: 'GDS',
      summary: 'P6 double save ' + cmdId.slice(0, 8),
      booked_on: today,
      travel_start: today,
      travel_end: today,
      sale: 77700,
      travel_components_input: [
        {
          product: 'Flight',
          summary: 'P6 double',
          travel_start: today,
          travel_end: today,
          details: { trip_type: 'One Way' },
        },
      ],
      operational: {
        version: 1,
        sale_known: true,
        components: [{ type: 'Padova payment', cost: 3000, method: 'Cash', date: today }],
      },
    };
    // Rapid duplicate: fire twice with the same command id (retry once on transient QA fetch errors).
    async function twice(kind, data, id) {
      let a;
      let b;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          a = await apiCommand(page, kind, data, id);
          b = await apiCommand(page, kind, data, id);
          break;
        } catch (e) {
          if (attempt === 1) throw e;
          await new Promise((r) => setTimeout(r, 800));
        }
      }
      return { a, b };
    }
    const { a, b } = await twice('booking', payload, cmdId);
    const same =
      a.body?.result?.id &&
      a.body?.result?.id === b.body?.result?.id &&
      a.status === 200 &&
      b.status === 200;
    const st5 = await getState(page);
    const matches = (st5.bookings || []).filter((x) => x.summary === payload.summary);
    const payId = randomUUID();
    const payPayload = {
      party_id: party.id,
      direction: 'customer',
      amount: 2500,
      date: today,
      method: 'Zelle',
      reference: 'P6-dup-' + payId.slice(0, 6),
      allocations: [],
    };
    const { a: p1, b: p2 } = await twice('payment', payPayload, payId);
    const paySame =
      p1.body?.result?.id &&
      p1.body?.result?.id === p2.body?.result?.id &&
      p1.status === 200 &&
      p2.status === 200;
    const shot5 = await shot(page, '05-duplicate-save');
    const pass5 = same && matches.length === 1 && paySame;
    record(
      5,
      'Duplicate rapid Save → no double booking/payment',
      pass5 ? 'PASS' : 'FAIL',
      `booking sameId=${same} count=${matches.length}; payment sameId=${paySame} a=${a.status} b=${b.status} p1=${p1.status} p2=${p2.status} err=${a.body?.error||p1.body?.error||''}`,
      shot5,
    );
  }

  // ——— 6 Mobile 390 + desktop 1280 ———
  if (want(6)) {
    const flows = [];
    for (const vp of [
      { w: 1280, h: 900, name: 'desktop' },
      { w: 390, h: 844, name: 'mobile' },
    ]) {
      await page.setViewport({ width: vp.w, height: vp.h });
      await page.goto(base + '/w/new-booking', { waitUntil: 'domcontentloaded' });
      await waitShell(page);
      await new Promise((r) => setTimeout(r, 600));
      const nb = await page.evaluate(() => ({
        hasSave: [...document.querySelectorAll('button')].some((b) =>
          /^Save\b/i.test((b.textContent || '').trim()),
        ),
        hasSale: Boolean(document.querySelector('input[aria-label*="Sale" i]')),
      }));
      await shot(page, `06-new-${vp.name}`);
      await page.goto(base + '/w/transactions', { waitUntil: 'domcontentloaded' });
      await waitShell(page);
      await page
        .waitForSelector('#bookings-search, .booking-table-home, .intake-draft-card, .list-skeleton', {
          timeout: 90000,
        })
        .catch(() => null);
      await page.evaluate(() => {
        const all = [...document.querySelectorAll('button.booking-list-seg')].find(
          (el) =>
            /^All\b/i.test((el.textContent || '').trim()) &&
            !el.closest('.booking-list-more-filters'),
        );
        all?.click();
      });
      await new Promise((r) => setTimeout(r, 1200));
      await page.waitForSelector('#bookings-search', { timeout: 60000 }).catch(() => null);
      const bk = await page.evaluate(() => ({
        rows: document.querySelectorAll(
          '.booking-table-home tbody tr, .intake-draft-card, .list-skeleton',
        ).length,
        search: Boolean(document.querySelector('#bookings-search, input[aria-label="Search bookings"]')),
        heading: /Bookings/i.test(document.body.innerText || ''),
      }));
      await shot(page, `06-bookings-${vp.name}`);
      await page.goto(base + '/w/payments', { waitUntil: 'domcontentloaded' });
      await waitShell(page);
      await new Promise((r) => setTimeout(r, 1200));
      const pay = await page.evaluate(() => ({
        hasMci: [...document.querySelectorAll('button')].some((b) =>
          /Money came in/i.test(b.textContent || ''),
        ),
      }));
      await shot(page, `06-payments-${vp.name}`);
      flows.push({ vp: vp.name, nb, bk, pay });
    }
    await page.setViewport({ width: 1280, height: 900 });
    const pass6 = flows.every(
      (f) => f.nb.hasSave && f.nb.hasSale && f.bk.search && f.bk.heading && f.pay.hasMci,
    );
    record(
      6,
      'Mobile 390 + desktop 1280 same flows',
      pass6 ? 'PASS' : 'FAIL',
      JSON.stringify(flows),
      '06-bookings-mobile.png',
    );
  }

  // ——— 7 Drafts filter + Continue draft → live once ———
  if (want(7)) {
    await page.goto(base + '/w/transactions', { waitUntil: 'domcontentloaded' });
    await waitShell(page);
    await new Promise((r) => setTimeout(r, 800));
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('button.booking-list-seg')].find((el) =>
        /^Drafts\b/i.test((el.textContent || '').trim()),
      );
      b?.click();
    });
    await new Promise((r) => setTimeout(r, 900));
    const draftInfo = await page.evaluate(() => {
      const cards = [...document.querySelectorAll('.intake-draft-card')];
      const first = cards[0];
      const continueBtn = first
        ? [...first.querySelectorAll('button')].find((b) =>
            /Continue/i.test(b.textContent || ''),
          )
        : null;
      return {
        count: cards.length,
        hasContinue: Boolean(continueBtn),
        draftId: first?.getAttribute('data-draft-id') || null,
      };
    });
    let liveOnce = null;
    if (draftInfo.hasContinue) {
      // Click continue and capture navigation to new booking with draft
      await page.evaluate(() => {
        const first = document.querySelector('.intake-draft-card');
        const btn = first
          ? [...first.querySelectorAll('button')].find((b) => /Continue/i.test(b.textContent || ''))
          : null;
        btn?.click();
      });
      await new Promise((r) => setTimeout(r, 1500));
      liveOnce = await page.evaluate(() => ({
        path: location.pathname,
        isNewBooking: /new-booking/i.test(location.pathname),
        hasForm: Boolean(document.querySelector('.booking-entry')),
      }));
    }
    const shot7 = await shot(page, '07-drafts-continue');
    const pass7 =
      draftInfo.count > 0 &&
      draftInfo.hasContinue &&
      liveOnce &&
      liveOnce.isNewBooking &&
      liveOnce.hasForm;
    record(
      7,
      'Drafts filter + Continue draft → becomes live once',
      pass7 ? 'PASS' : 'FAIL',
      `drafts=${draftInfo.count} continue=${draftInfo.hasContinue} after=${JSON.stringify(liveOnce)}`,
      shot7,
    );
  }

  // ——— 8 Wrong search target never returns unrelated module ———
  if (want(8)) {
    await page.goto(base + '/w/transactions', { waitUntil: 'domcontentloaded' });
    await waitShell(page);
    await new Promise((r) => setTimeout(r, 800));
    // Ensure All filter (not Drafts cards)
    await page.evaluate(() => {
      const all = [...document.querySelectorAll('button.booking-list-seg')].find(
        (el) =>
          /^All\b/i.test((el.textContent || '').trim()) &&
          !el.closest('.booking-list-more-filters'),
      );
      all?.click();
    });
    await new Promise((r) => setTimeout(r, 500));
    const nonsense = 'zzzxq_module_leak_' + Date.now();
    await page.waitForSelector('#bookings-search', { timeout: 15000 });
    await page.click('#bookings-search', { clickCount: 3 });
    await page.keyboard.type(nonsense, { delay: 20 });
    await new Promise((r) => setTimeout(r, 700));
    const searchResult = await page.evaluate(() => {
      const input = document.querySelector('#bookings-search');
      const rows = [...document.querySelectorAll('.booking-table-home tbody tr')].length;
      const body = document.body.innerText || '';
      const foreignTables = [...document.querySelectorAll('table, .card')].some((el) =>
        /Partnership org|Journal|Commission payable inventory/i.test(el.textContent || ''),
      );
      return {
        ok: Boolean(input),
        value: input?.value || '',
        rows,
        emptyish: rows === 0 || /No bookings|No match|0 bookings/i.test(body),
        foreignTables,
      };
    });
    // Ensure typing did not hit /api/state (client filter)
    // Already verified in p5; here check no foreign modules
    const shot8 = await shot(page, '08-wrong-search');
    const pass8 =
      searchResult.ok &&
      searchResult.rows === 0 &&
      !searchResult.foreignTables;
    record(
      8,
      'Wrong search target never returns unrelated module data',
      pass8 ? 'PASS' : 'FAIL',
      JSON.stringify(searchResult),
      shot8,
    );
  }

  // Payments empty submit
  if (want(1)) {
    await page.goto(base + '/w/payments#mode=money-came-in', { waitUntil: 'domcontentloaded' });
    await waitShell(page);
    await new Promise((r) => setTimeout(r, 1000));
    // open MCI if needed
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((el) =>
        /Money came in/i.test(el.textContent || ''),
      );
      if (b && !document.querySelector('.money-came-in, .money-came-in-card')) b.click();
    });
    await new Promise((r) => setTimeout(r, 800));
    const mciEmpty = await page.evaluate(() => {
      const save = [...document.querySelectorAll('button')].find((b) =>
        /^Save\b/i.test((b.textContent || '').trim()),
      );
      if (!save) return { ok: false, reason: 'no save' };
      save.click();
      return { ok: true };
    });
    await new Promise((r) => setTimeout(r, 600));
    const mciErr = await page.evaluate(() => {
      const t = document.body.innerText || '';
      return {
        hasError: /amount|From|party|required|Enter/i.test(t),
        crashed: /TypeError|Unhandled/i.test(t),
      };
    });
    const shot1b = await shot(page, '01b-mci-empty');
    const pass1b = mciEmpty.ok && !mciErr.crashed && mciErr.hasError;
    record(
      '1b',
      'Payments MCI empty submit → errors, no crash',
      pass1b ? 'PASS' : 'FAIL',
      JSON.stringify({ mciEmpty, mciErr }),
      shot1b,
    );
  }
} catch (e) {
  record('X', 'Harness error', 'FAIL', String(e?.stack || e));
} finally {
  await browser.close();
}

const fails = results.filter((r) => r.status === 'FAIL');
const report = {
  target,
  base,
  at: new Date().toISOString(),
  production: 'LOCKED',
  results,
  fail_count: fails.length,
  pass_count: results.filter((r) => r.status === 'PASS').length,
  acceptance_all_pass: fails.length === 0,
};
writeFileSync(path.resolve(`.tmp/p6-adversarial-${target}.json`), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ fail_count: report.fail_count, pass_count: report.pass_count, acceptance_all_pass: report.acceptance_all_pass }, null, 2));
process.exit(fails.length ? 1 : 0);
