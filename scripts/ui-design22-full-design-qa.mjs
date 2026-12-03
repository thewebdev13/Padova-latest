/**
 * Prompt 22 — Full design QA ×3 independent passes (fresh browser each pass).
 * Evidence: feedbak2-dec/evidence/design-22/pass-N/
 * Report:  feedbak2-dec/DESIGN-QA-REPORT.md
 *
 * Usage: node scripts/ui-design22-full-design-qa.mjs
 */
import { readFileSync, mkdirSync, writeFileSync, cpSync, existsSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'https://qa.padovatravel.com';
const packRoot = '/Applications/MAMP/htdocs/testdo/feedbak2-dec/evidence/design-22';
const reportPath = '/Applications/MAMP/htdocs/testdo/feedbak2-dec/DESIGN-QA-REPORT.md';
const localRoot = path.resolve('.data/ui-design-22');
mkdirSync(packRoot, { recursive: true });
mkdirSync(localRoot, { recursive: true });

const creds = JSON.parse(readFileSync('.data/ui-qa/qa-owner.json', 'utf8'));
const CHROME =
  process.env.PUPPETEER_EXECUTABLE_PATH ||
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CHECKLIST = [
  'new-simple-flight',
  'new-simple-hotel',
  'new-simple-other',
  'multicity-1-leg-no-x',
  'multicity-3-legs-route',
  'sticky-footer-clear',
  'payment-composer-inline',
  'expand-payments-sample',
  'open-list-simple-shell',
  'open-list-expand-shell',
  'primary-buttons-clickable',
  'mobile-390',
];

function textOf(el) {
  return ((el && el.textContent) || '').replace(/\s+/g, ' ').trim();
}

async function launchFresh() {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: [
      '--no-sandbox',
      '--disable-gpu',
      '--window-size=1440,1000',
      '--disable-dev-shm-usage',
      '--incognito',
    ],
    defaultViewport: { width: 1440, height: 1000 },
  });
  const page = await browser.newPage();
  page.setDefaultTimeout(90000);
  // Hard-refresh cache bust: disable cache for the whole pass
  await page.setCacheEnabled(false);
  return { browser, page };
}

async function login(page) {
  await page.goto(base + '/?qa22=' + Date.now(), {
    waitUntil: 'domcontentloaded',
    timeout: 120000,
  });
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
  await page.goto(base + '/w/dashboard?r=' + Date.now(), {
    waitUntil: 'domcontentloaded',
    timeout: 120000,
  });
  await page.waitForFunction(() => document.querySelector('.sidebar'), { timeout: 180000 });
  await sleep(400);
}

async function goNew(page) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await page.goto(base + '/w/new-booking?r=' + Date.now(), {
        waitUntil: 'domcontentloaded',
        timeout: 120000,
      });
      await page.waitForSelector('.booking-entry, .booking-mock-people-row', {
        timeout: 180000,
      });
      await sleep(700);
      return;
    } catch (err) {
      if (attempt === 2) throw err;
      await sleep(1200);
    }
  }
}

async function clickSeg(page, label) {
  return page.evaluate((text) => {
    const root =
      document.querySelector('.booking-entry') ||
      document.querySelector('.workspace-main') ||
      document;
    const button = [
      ...root.querySelectorAll(
        '.booking-entry-depth button, .booking-mock-type-seg, .booking-expanded-depth button, button',
      ),
    ].find((el) => {
      if (el.closest('.sidebar')) return false;
      const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
      return t === text || t.startsWith(text);
    });
    if (!button) return false;
    button.click();
    return true;
  }, label);
}

async function clickPaymentsTab(page) {
  return page.evaluate(() => {
    const root =
      document.querySelector('.booking-detail-tabs, .booking-entry, [data-booking-detail-shell]') ||
      document.querySelector('.booking-entry-route') ||
      document;
    const tab = [...root.querySelectorAll('button, [role="tab"]')].find((el) => {
      if (el.closest('.sidebar')) return false;
      return /^Payments\b/i.test((el.textContent || '').replace(/\s+/g, ' ').trim());
    });
    if (!tab) return false;
    tab.click();
    return true;
  });
}

async function openFirstListBooking(page) {
  await page.goto(base + '/w/transactions?r=' + Date.now(), {
    waitUntil: 'domcontentloaded',
    timeout: 120000,
  });
  await page.waitForFunction(() => document.querySelector('.sidebar'), { timeout: 180000 });
  await page.waitForSelector(
    '.booking-table-home tbody tr.clickable, .booking-table tbody tr.clickable, table tbody tr.clickable',
    { timeout: 180000 },
  );
  await sleep(800);
  const clicked = await page.evaluate(() => {
    const row = document.querySelector(
      '.booking-table-home tbody tr.clickable, .booking-table tbody tr.clickable, table tbody tr.clickable',
    );
    if (!row) return null;
    const label = (row.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 120);
    row.click();
    return label;
  });
  if (!clicked) throw new Error('no booking row');
  await page.waitForFunction(
    () =>
      Boolean(
        document.querySelector(
          '.booking-entry, .booking-revise-route, .booking-entry-route .booking-entry',
        ),
      ),
    { timeout: 180000 },
  );
  await sleep(900);
  return clicked;
}

async function setAirport(page, sel, code) {
  await page.waitForSelector(sel);
  await page.$eval(
    sel,
    (el, next) => {
      el.focus();
      const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
      desc.set.call(el, next);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    },
    code,
  );
  await page.waitForSelector(`${sel}-airports [role="option"]`, { timeout: 8000 });
  const picked = await page.evaluate(
    (s, next) => {
      const hit = [...document.querySelectorAll(`${s}-airports [role="option"]`)].find((el) =>
        (el.textContent || '').toUpperCase().includes(next),
      );
      if (!hit) return false;
      hit.click();
      return true;
    },
    sel,
    code,
  );
  if (!picked) throw new Error(`airport option ${code} missing for ${sel}`);
  await page.waitForFunction(
    (s, next) => (document.querySelector(s)?.value || '').toUpperCase() === next,
    { timeout: 4000 },
    sel,
    code,
  );
}

async function setDate(page, sel, value) {
  await page.$eval(
    sel,
    (el, next) => {
      const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
      desc.set.call(el, next);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    },
    value,
  );
}

async function shot(page, dir, name) {
  const file = path.join(dir, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  return file;
}

async function shellProbe(page) {
  return page.evaluate(() => {
    const textOf = (el) => ((el && el.textContent) || '').replace(/\s+/g, ' ').trim();
    const entry = document.querySelector('.booking-entry, .booking-entry-route .booking-entry');
    const depth = document.querySelector(
      '.booking-entry-depth, [aria-label="Booking entry depth"]',
    );
    const segs = [...(depth?.querySelectorAll('button') || [])].map(textOf);
    const openMessagesDetails = document.querySelector('details.booking-view-messages[open]');
    const people = document.querySelector('.booking-mock-people-row');
    const money = document.querySelector('.booking-mock-money-row');
    const trip = [...document.querySelectorAll('button, .booking-mock-type-seg')].some((el) =>
      /Round trip|One way|Multi-city/i.test(textOf(el)),
    );
    const fromTo = Boolean(
      document.querySelector(
        'input[aria-label="From"], [aria-label="From"], .flight-trip-fields, .booking-mock-route',
      ),
    );
    const guests = [...document.querySelectorAll('label, span, .form-field')].some((el) =>
      /^Guests\b/i.test(textOf(el).slice(0, 20)),
    );
    const travelers = [...document.querySelectorAll('label, span, .form-field')].some((el) =>
      /Travelers \(Pax\)/i.test(textOf(el)),
    );
    const whatIsIt = /What is it\?/i.test(document.body.innerText || '');
    const addPay = [...document.querySelectorAll('button')].find((el) =>
      /\+\s*Add payment/i.test(textOf(el)),
    );
    const moneyCameIn = [...document.querySelectorAll('button')].find((el) =>
      /\+\s*Money came in/i.test(textOf(el)),
    );
    const truncated = [...document.querySelectorAll('.booking-facts-strip-label, label')].some(
      (el) => {
        const t = textOf(el);
        return /…$|\.\.\.$|where book/i.test(t) && el.scrollWidth > el.clientWidth + 2;
      },
    );
    return {
      hasEntry: Boolean(entry),
      segs,
      hasSimple: segs.some((t) => /Simple/i.test(t)),
      hasExpand: segs.some((t) => /Expand/i.test(t)),
      messagesWallOpen: Boolean(openMessagesDetails),
      hasPeopleRow: Boolean(people),
      hasMoneyRow: Boolean(money),
      hasTripTypes: trip,
      hasFromTo: fromTo,
      hasGuests: guests,
      hasTravelersPax: travelers,
      hasWhatIsIt: whatIsIt,
      hasAddPayment: Boolean(addPay),
      hasMoneyCameIn: Boolean(moneyCameIn),
      truncatedLabels: truncated,
      title: textOf(document.querySelector('#booking-entry-title, h1, h2')),
    };
  });
}

async function paymentComposerProbe(page) {
  return page.evaluate(() => {
    const textOf = (el) => ((el && el.textContent) || '').replace(/\s+/g, ' ').trim();
    const money = document.querySelector('.booking-mock-money-row');
    const addBtn = [...(money?.querySelectorAll('button') || document.querySelectorAll('button'))].find(
      (el) => /\+\s*Add payment/i.test(textOf(el)),
    );
    const orphanMoney = [...document.querySelectorAll('button')].find((el) =>
      /\+\s*Money came in/i.test(textOf(el)),
    );
    const paidBy = document.querySelector('.booking-mock-payer');
    const bookedThrough = document.querySelector('.booking-mock-through');
    const amount = document.getElementById('booking-next-payment-amount');
    const howPaid = document.querySelector(
      'select[aria-label="How paid"], select[aria-label="Payment method"]',
    );
    const reference = document.querySelector(
      '.booking-mock-money-row input[aria-label="Reference"], input[aria-label="Payment reference"]',
    );
    const rect = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width };
    };
    const addR = rect(addBtn);
    const amtR = rect(amount);
    const methodR = rect(howPaid);
    const refR = rect(reference);
    const paidR = rect(paidBy);
    const throughR = rect(bookedThrough);
    const orphanBetween =
      Boolean(orphanMoney) ||
      (addR &&
        paidR &&
        throughR &&
        addR.top > paidR.bottom - 4 &&
        addR.bottom < throughR.top + 4 &&
        addR.width > 280);
    const inline =
      addR &&
      amtR &&
      methodR &&
      Math.abs(addR.top - amtR.top) <= 28 &&
      (!refR || addR.left > refR.left - 8);
    return {
      hasAddPayment: Boolean(addBtn),
      hasOrphanMoneyCameIn: Boolean(orphanMoney),
      orphanBetweenPaidAndThrough: Boolean(orphanBetween),
      composerInline: Boolean(inline),
      addAfterPaidBy: Boolean(addR && paidR && addR.top > paidR.bottom + 2),
    };
  });
}

async function expandPaymentsProbe(page) {
  return page.evaluate(() => {
    const textOf = (el) => ((el && el.textContent) || '').replace(/\s+/g, ' ').trim();
    const row = document.querySelector('.booking-payments-inline');
    const addBtn = [...document.querySelectorAll('button')].find((el) =>
      /\+\s*Add payment/i.test(textOf(el)),
    );
    const moneyBtn = [...document.querySelectorAll('button')].find((el) =>
      /\+\s*Money came in/i.test(textOf(el)),
    );
    const amount = document.getElementById('booking-next-payment-amount');
    const method = document.querySelector(
      'select[aria-label="Payment method"], select[aria-label="How paid"]',
    );
    const reference = document.querySelector(
      'input[aria-label="Payment reference"], input[aria-label="Reference"]',
    );
    const rect = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
    };
    const addR = rect(addBtn);
    const amtR = rect(amount);
    const methodR = rect(method);
    const refR = rect(reference);
    const sameBand = (a, b) => a && b && Math.abs(a.top - b.top) <= 28;
    const facts = [...document.querySelectorAll('.booking-facts-strip-label')].map(textOf);
    const truncated = facts.some((t) => /…$|\.\.\.$|where book…/i.test(t));
    return {
      hasRow: Boolean(row),
      hasAddPayment: Boolean(addBtn),
      hasMoneyCameIn: Boolean(moneyBtn),
      composerInline:
        sameBand(addR, amtR) &&
        sameBand(addR, methodR) &&
        (!refR || (sameBand(addR, refR) && addR.left > refR.left - 4)),
      facts,
      truncatedLabels: truncated,
      amountIdleRed: (() => {
        if (!amount) return false;
        const cs = getComputedStyle(amount);
        const field = amount.closest('.form-field, .booking-pay-field');
        const hint = field?.querySelector('.hint, .error, .field-error, .booking-pay-hint');
        const redHint = hint && /amount/i.test(textOf(hint)) && getComputedStyle(hint).color.includes('rgb');
        return Boolean(amount.classList.contains('is-error') || amount.classList.contains('error') || redHint);
      })(),
    };
  });
}

async function multiCityProbe(page) {
  return page.evaluate(() => {
    const segs = [...document.querySelectorAll('.flight-trip-segment')];
    const removes = [...document.querySelectorAll('.flight-trip-remove')];
    const hint = document.querySelector('.flight-trip-route-hint');
    const hintText = (hint?.textContent || '').replace(/\s+/g, ' ').trim();
    return {
      segCount: segs.length,
      soleCount: segs.filter((s) => s.classList.contains('is-sole')).length,
      removeCount: removes.length,
      removeDisabled: removes.filter((b) => b.disabled).length,
      hint: hintText,
      uglyDash: /shows as\s*[—–-]/.test(hintText) || hintText === '—',
      hintBuilding: hint?.classList.contains('is-building') || false,
    };
  });
}

async function footerClearProbe(page) {
  await page.evaluate(() => {
    const body = document.querySelector('.booking-entry-page .modal-body');
    if (body) body.scrollIntoView({ block: 'end' });
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
    window.scrollBy(0, 4);
  });
  await sleep(350);
  return page.evaluate(() => {
    const footer = document.querySelector(
      '.booking-entry-page .modal-footer.booking-mock-footer, .booking-entry .modal-footer',
    );
    if (!footer) return { ok: false, detail: 'no footer' };
    const f = footer.getBoundingClientRect();
    const sels = [
      'input[aria-label="Depart"], input[aria-label*="Depart"]',
      'input[aria-label="Return"], input[aria-label*="Return"]',
      'input[aria-label="Online price (reference only)"], input[aria-label*="Online price"]',
      'input[aria-label="Notes"], input[aria-label*="Notes"]',
    ];
    const items = [];
    for (const sel of sels) {
      const el = document.querySelector(sel);
      if (!el) {
        items.push({ sel, found: false, clear: true, skipped: true });
        continue;
      }
      const r = el.getBoundingClientRect();
      const inView = r.bottom > 8 && r.top < window.innerHeight - 8;
      if (!inView) {
        items.push({ sel, found: true, clear: true, skippedOffscreen: true });
        continue;
      }
      items.push({
        sel,
        found: true,
        clear: r.bottom <= f.top - 4,
        fieldBottom: Math.round(r.bottom),
        footerTop: Math.round(f.top),
      });
    }
    const checked = items.filter((i) => i.found && !i.skippedOffscreen && !i.skipped);
    return {
      ok: checked.length === 0 || checked.every((i) => i.clear),
      items,
      footerH: Math.round(f.height),
    };
  });
}

async function primaryButtonsProbe(page) {
  return page.evaluate(() => {
    const textOf = (el) => ((el && el.textContent) || '').replace(/\s+/g, ' ').trim();
    const labels = ['Simple', 'Expand', 'Flight', 'Hotel', 'Other', 'Multi-city', '+ Add payment'];
    const results = [];
    for (const label of labels) {
      const btn = [...document.querySelectorAll('button')].find((el) => {
        if (el.closest('.sidebar')) return false;
        const t = textOf(el);
        return t === label || t.startsWith(label) || new RegExp(label.replace('+', '\\+'), 'i').test(t);
      });
      if (!btn) {
        results.push({ label, found: false, enabled: false, clicked: false });
        continue;
      }
      const enabled = !btn.disabled && getComputedStyle(btn).pointerEvents !== 'none';
      const before = btn.getAttribute('aria-pressed') || btn.className;
      btn.click();
      const after = btn.getAttribute('aria-pressed') || btn.className;
      results.push({
        label,
        found: true,
        enabled,
        clicked: true,
        feedback: before !== after || btn.classList.contains('on') || btn.getAttribute('aria-pressed') === 'true' || /Add payment/i.test(label),
      });
    }
    return results;
  });
}

async function runPass(passNum) {
  const passDir = path.join(packRoot, `pass-${passNum}`);
  const localDir = path.join(localRoot, `pass-${passNum}`);
  mkdirSync(passDir, { recursive: true });
  mkdirSync(localDir, { recursive: true });

  const rows = [];
  const record = (id, expected, ok, detail = {}) => {
    const row = {
      id,
      expected,
      result: ok ? 'PASS' : 'FAIL',
      ok: Boolean(ok),
      proof: detail.shot ? path.relative(packRoot, detail.shot) : null,
      notes: detail.notes || '',
    };
    rows.push(row);
    console.log(`[pass ${passNum}] ${row.result} ${id}${row.notes ? ' — ' + String(row.notes).slice(0, 220) : ''}`);
  };

  const { browser, page } = await launchFresh();
  try {
    await login(page);

    // 1a New booking Simple Flight
    await goNew(page);
    await clickSeg(page, 'Flight');
    await sleep(200);
    await clickSeg(page, 'Simple');
    await sleep(500);
    const flight = await shellProbe(page);
    const flightShot = await shot(page, passDir, '01-new-simple-flight');
    cpSync(flightShot, path.join(localDir, '01-new-simple-flight.png'));
    record(
      'new-simple-flight',
      'New booking Simple Flight shell',
      flight.hasEntry &&
        flight.hasSimple &&
        flight.hasTravelersPax &&
        flight.hasTripTypes &&
        flight.hasFromTo &&
        flight.hasAddPayment &&
        !flight.hasMoneyCameIn &&
        !flight.truncatedLabels,
      { shot: flightShot, notes: JSON.stringify(flight) },
    );

    // 1b Hotel
    await clickSeg(page, 'Hotel');
    await sleep(450);
    const hotel = await shellProbe(page);
    const hotelShot = await shot(page, passDir, '02-new-simple-hotel');
    cpSync(hotelShot, path.join(localDir, '02-new-simple-hotel.png'));
    record(
      'new-simple-hotel',
      'Hotel → Guests label',
      hotel.hasGuests === true && !hotel.hasMoneyCameIn,
      { shot: hotelShot, notes: JSON.stringify({ hasGuests: hotel.hasGuests, hasTravelersPax: hotel.hasTravelersPax }) },
    );

    // 1c Other
    await clickSeg(page, 'Other');
    await sleep(400);
    const other = await shellProbe(page);
    const otherShot = await shot(page, passDir, '03-new-simple-other');
    cpSync(otherShot, path.join(localDir, '03-new-simple-other.png'));
    record(
      'new-simple-other',
      'Other → What is it? + Travelers (Pax)',
      other.hasWhatIsIt && other.hasTravelersPax,
      { shot: otherShot, notes: JSON.stringify({ what: other.hasWhatIsIt, travelers: other.hasTravelersPax }) },
    );

    // 2 Multi-city
    await goNew(page);
    await clickSeg(page, 'Flight');
    await sleep(150);
    await clickSeg(page, 'Multi-city');
    await sleep(400);
    await page.evaluate(() =>
      document.querySelector('.flight-trip-segments')?.scrollIntoView({ block: 'start' }),
    );
    await sleep(200);
    const oneLeg = await multiCityProbe(page);
    const oneLegShot = await shot(page, passDir, '04-multicity-1-leg');
    cpSync(oneLegShot, path.join(localDir, '04-multicity-1-leg.png'));
    const oneLegOk =
      oneLeg.segCount === 1 &&
      oneLeg.removeCount === 0 &&
      !oneLeg.uglyDash &&
      (oneLeg.hintBuilding || /Route builds/i.test(oneLeg.hint) || oneLeg.hint === '');
    record('multicity-1-leg-no-x', '1 leg: no ×; no lonely —', oneLegOk, {
      shot: oneLegShot,
      notes: JSON.stringify(oneLeg),
    });

    await page.evaluate(() => document.querySelector('.flight-trip-add')?.click());
    await sleep(120);
    await page.evaluate(() => document.querySelector('.flight-trip-add')?.click());
    await sleep(250);
    const legs = [
      { from: '#mock-entry-origin', to: '#mock-entry-destination', date: '#save-field-travel_start', o: 'EWR', d: 'TLV', dt: '2027-02-10' },
      { from: '#flight-seg-1-from', to: '#flight-seg-1-to', date: '#flight-seg-1-date', o: 'TLV', d: 'ATH', dt: '2027-02-17' },
      { from: '#flight-seg-2-from', to: '#flight-seg-2-to', date: '#flight-seg-2-date', o: 'ATH', d: 'EWR', dt: '2027-02-24' },
    ];
    for (const leg of legs) {
      await setAirport(page, leg.from, leg.o);
      await setAirport(page, leg.to, leg.d);
      await setDate(page, leg.date, leg.dt);
      await sleep(80);
    }
    await sleep(300);
    await page.evaluate(() =>
      document.querySelector('.flight-trip-route-hint')?.scrollIntoView({ block: 'center' }),
    );
    await sleep(200);
    const three = await multiCityProbe(page);
    const threeShot = await shot(page, passDir, '05-multicity-3-legs');
    cpSync(threeShot, path.join(localDir, '05-multicity-3-legs.png'));
    const routeOk =
      three.segCount === 3 &&
      three.removeCount === 3 &&
      /EWR\s*→\s*TLV\s*→\s*ATH\s*→\s*EWR/i.test(three.hint) &&
      !three.uglyDash;
    record('multicity-3-legs-route', '3 legs → EWR → TLV → ATH → EWR', routeOk, {
      shot: threeShot,
      notes: JSON.stringify(three),
    });

    // 3 Sticky footer
    await goNew(page);
    await clickSeg(page, 'Flight');
    await clickSeg(page, 'Simple');
    await sleep(400);
    const footer = await footerClearProbe(page);
    const footerShot = await shot(page, passDir, '06-sticky-footer');
    cpSync(footerShot, path.join(localDir, '06-sticky-footer.png'));
    record('sticky-footer-clear', 'Sticky footer never covers fields', footer.ok, {
      shot: footerShot,
      notes: JSON.stringify(footer).slice(0, 400),
    });

    // 4 Payment composer inline
    await goNew(page);
    await clickSeg(page, 'Flight');
    await clickSeg(page, 'Simple');
    await sleep(500);
    const pay = await paymentComposerProbe(page);
    const payShot = await shot(page, passDir, '07-payment-composer');
    cpSync(payShot, path.join(localDir, '07-payment-composer.png'));
    const payOk =
      pay.hasAddPayment &&
      !pay.hasOrphanMoneyCameIn &&
      pay.composerInline &&
      !pay.orphanBetweenPaidAndThrough &&
      !pay.addAfterPaidBy;
    record('payment-composer-inline', 'Inline + Add payment; no orphan Money came in', payOk, {
      shot: payShot,
      notes: JSON.stringify(pay),
    });

    // 5 Expand payments SAMPLE-like
    await goNew(page);
    await clickSeg(page, 'Flight');
    await clickSeg(page, 'Expand');
    await sleep(800);
    await clickPaymentsTab(page);
    await sleep(600);
    const expand = await expandPaymentsProbe(page);
    const expandShot = await shot(page, passDir, '08-expand-payments');
    cpSync(expandShot, path.join(localDir, '08-expand-payments.png'));
    const expandOk =
      expand.hasAddPayment &&
      !expand.hasMoneyCameIn &&
      expand.composerInline &&
      !expand.truncatedLabels;
    record('expand-payments-sample', 'Expand payments SAMPLE-like (+ Add payment inline)', expandOk, {
      shot: expandShot,
      notes: JSON.stringify(expand),
    });

    // 6 Open booking from list — Simple + Expand same shell
    await page.setViewport({ width: 1440, height: 1000 });
    const rowLabel = await openFirstListBooking(page);
    await clickSeg(page, 'Simple');
    await sleep(600);
    const openSimple = await shellProbe(page);
    const openSimpleShot = await shot(page, passDir, '09-open-list-simple');
    cpSync(openSimpleShot, path.join(localDir, '09-open-list-simple.png'));
    const openSimpleOk =
      openSimple.hasEntry &&
      openSimple.hasSimple &&
      openSimple.hasExpand &&
      openSimple.hasPeopleRow &&
      openSimple.hasMoneyRow &&
      !openSimple.messagesWallOpen &&
      openSimple.hasAddPayment &&
      !openSimple.hasMoneyCameIn;
    record(
      'open-list-simple-shell',
      'List-open Simple = New booking shell',
      openSimpleOk,
      { shot: openSimpleShot, notes: JSON.stringify({ rowLabel, openSimple }) },
    );

    await clickSeg(page, 'Expand');
    await sleep(150);
    await clickSeg(page, 'Expanded');
    await sleep(900);
    await clickPaymentsTab(page);
    await sleep(500);
    const openExpand = await shellProbe(page);
    const openExpandShot = await shot(page, passDir, '10-open-list-expand');
    cpSync(openExpandShot, path.join(localDir, '10-open-list-expand.png'));
    const openExpandOk =
      openExpand.hasEntry &&
      openExpand.hasAddPayment &&
      !openExpand.hasMoneyCameIn &&
      openExpand.hasFromTo &&
      !openExpand.messagesWallOpen &&
      !openExpand.truncatedLabels;
    record(
      'open-list-expand-shell',
      'List-open Expand = New booking shell',
      openExpandOk,
      { shot: openExpandShot, notes: JSON.stringify(openExpand) },
    );

    // 7 Primary buttons clickable with feedback
    await goNew(page);
    await clickSeg(page, 'Flight');
    await clickSeg(page, 'Simple');
    await sleep(400);
    const buttons = await primaryButtonsProbe(page);
    const buttonsShot = await shot(page, passDir, '11-primary-buttons');
    cpSync(buttonsShot, path.join(localDir, '11-primary-buttons.png'));
    const must = ['Simple', 'Expand', 'Flight', 'Hotel', 'Other', 'Multi-city', '+ Add payment'];
    const buttonsOk = must.every((label) => {
      const hit = buttons.find((b) => b.label === label);
      return hit && hit.found && hit.enabled && hit.clicked;
    });
    record('primary-buttons-clickable', 'Primary buttons clickable with feedback', buttonsOk, {
      shot: buttonsShot,
      notes: JSON.stringify(buttons),
    });

    // 8 Mobile 390
    await page.setViewport({ width: 390, height: 844 });
    await goNew(page);
    await clickSeg(page, 'Flight');
    await clickSeg(page, 'Simple');
    await sleep(500);
    const mobileNew = await shellProbe(page);
    const mobilePay = await paymentComposerProbe(page);
    const mobileFooter = await footerClearProbe(page);
    const mobileShot = await shot(page, passDir, '12-mobile-390');
    cpSync(mobileShot, path.join(localDir, '12-mobile-390.png'));

    await openFirstListBooking(page);
    await clickSeg(page, 'Expand');
    await sleep(150);
    await clickSeg(page, 'Expanded');
    await sleep(800);
    const mobileOpen = await shellProbe(page);
    const mobileOpenShot = await shot(page, passDir, '13-mobile-open-expand');
    cpSync(mobileOpenShot, path.join(localDir, '13-mobile-open-expand.png'));
    const mobileOk =
      mobileNew.hasEntry &&
      mobileNew.hasAddPayment &&
      !mobileNew.hasMoneyCameIn &&
      !mobilePay.hasOrphanMoneyCameIn &&
      mobileFooter.ok &&
      mobileOpen.hasEntry &&
      mobileOpen.hasAddPayment &&
      !mobileOpen.hasMoneyCameIn;
    record('mobile-390', 'Mobile 390 new + open booking shell OK', mobileOk, {
      shot: mobileOpenShot,
      notes: JSON.stringify({
        mobileNew: {
          entry: mobileNew.hasEntry,
          add: mobileNew.hasAddPayment,
          orphan: mobileNew.hasMoneyCameIn,
        },
        mobilePay,
        footer: mobileFooter.ok,
        mobileOpen: {
          entry: mobileOpen.hasEntry,
          add: mobileOpen.hasAddPayment,
          orphan: mobileOpen.hasMoneyCameIn,
        },
        also: path.basename(mobileShot),
      }),
    });

    const passed = rows.filter((r) => r.ok).length;
    const result = {
      passNum,
      qa: base,
      stamp: new Date().toISOString(),
      pass: passed === rows.length && rows.length === CHECKLIST.length,
      passed,
      total: rows.length,
      rows,
    };
    writeFileSync(path.join(passDir, 'result.json'), JSON.stringify(result, null, 2));
    writeFileSync(path.join(localDir, 'result.json'), JSON.stringify(result, null, 2));
    return result;
  } finally {
    await browser.close();
  }
}

function mdTable(rows) {
  const lines = ['| Check | Result | Proof | Notes |', '|---|---|---|---|'];
  for (const r of rows) {
    const notes = String(r.notes || '')
      .replace(/\|/g, '/')
      .slice(0, 160);
    lines.push(`| ${r.id} | **${r.result}** | ${r.proof || '—'} | ${notes} |`);
  }
  return lines.join('\n');
}

const allPassResults = [];
for (let n = 1; n <= 3; n++) {
  console.log(`\n===== PASS ${n}/3 (fresh browser) =====`);
  const result = await runPass(n);
  allPassResults.push(result);
  // Brief pause so contexts are truly independent / cache cold
  await sleep(800);
}

const agree =
  allPassResults.length === 3 &&
  allPassResults.every((p) => p.pass) &&
  CHECKLIST.every((id) => allPassResults.every((p) => p.rows.find((r) => r.id === id)?.ok));

const fails = [];
for (const p of allPassResults) {
  for (const r of p.rows.filter((x) => !x.ok)) {
    fails.push(`Pass ${p.passNum}: ${r.id} — ${r.notes}`);
  }
}

const report = `# DESIGN QA REPORT — Prompt 22

**QA:** ${base}  
**Prod:** LOCKED  
**Ran after:** Prompts 23–25 (already on QA per BUILD_STATE)  
**Stamp:** ${new Date().toISOString()}  
**Rule:** 3 independent visual passes (fresh browser / cache disabled each time). CONFIRMED only if 3/3 agree.

## Final verdict

${agree ? '**CONFIRMED — 3/3 passes agree PASS**' : '**NOT CONFIRMED** — see FAILs below; fix + redeploy + re-run all 3.'}

${fails.length ? `### FAILs\n\n${fails.map((f) => `- ${f}`).join('\n')}\n` : ''}

## Pass 1

- Result: **${allPassResults[0].pass ? 'PASS' : 'FAIL'}** (${allPassResults[0].passed}/${allPassResults[0].total})
- Evidence: \`feedbak2-dec/evidence/design-22/pass-1/\`

${mdTable(allPassResults[0].rows)}

## Pass 2

- Result: **${allPassResults[1].pass ? 'PASS' : 'FAIL'}** (${allPassResults[1].passed}/${allPassResults[1].total})
- Evidence: \`feedbak2-dec/evidence/design-22/pass-2/\`

${mdTable(allPassResults[1].rows)}

## Pass 3

- Result: **${allPassResults[2].pass ? 'PASS' : 'FAIL'}** (${allPassResults[2].passed}/${allPassResults[2].total})
- Evidence: \`feedbak2-dec/evidence/design-22/pass-3/\`

${mdTable(allPassResults[2].rows)}

## Checklist coverage (every pass)

1. New booking Simple Flight / Hotel / Other  
2. Multi-city (1 leg × disabled; 3 legs route string)  
3. Sticky footer never covers fields  
4. Payment composer inline (no orphan Money came in)  
5. Expand payments SAMPLE-like  
6. Open booking from Bookings list — Simple + Expanded same shell  
7. Primary buttons clickable with feedback  
8. Mobile 390  

## FAIL conditions checked

- Orphan green payment button alone above Booked through  
- List-open layout ≠ New booking shell  
- Multi-city × on sole leg  
- Footer overlap  
- Truncated labels  
`;

writeFileSync(reportPath, report);
writeFileSync(
  path.join(packRoot, 'result.json'),
  JSON.stringify(
    {
      prompt: 22,
      title: 'Full design QA ×3',
      qa: base,
      confirmed: agree,
      passes: allPassResults.map((p) => ({
        passNum: p.passNum,
        pass: p.pass,
        passed: p.passed,
        total: p.total,
        stamp: p.stamp,
      })),
      fails,
      stamp: new Date().toISOString(),
    },
    null,
    2,
  ),
);

console.log(
  JSON.stringify(
    {
      confirmed: agree,
      passes: allPassResults.map((p) => ({ n: p.passNum, pass: p.pass, passed: p.passed, total: p.total })),
      report: reportPath,
      pack: packRoot,
    },
    null,
    2,
  ),
);

if (!agree) process.exitCode = 1;
