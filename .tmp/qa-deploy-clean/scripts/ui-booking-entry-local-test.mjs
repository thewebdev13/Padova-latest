/**
 * Local visual + interaction test for New booking Simple/Expand.
 * Uses puppeteer-core + system Chrome against http://127.0.0.1:3000
 */
import { readFileSync, mkdirSync, writeFileSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'http://127.0.0.1:3000';
const out = path.resolve('.data/ui-booking-test');
mkdirSync(out, { recursive: true });
const creds = JSON.parse(readFileSync('.data/ui-qa/local-owner.json', 'utf8'));

const findings = [];
const note = (id, ok, detail = {}) => findings.push({ id, ok, ...detail });

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=1440,1000'],
  defaultViewport: { width: 1440, height: 1000 },
});
const page = await browser.newPage();
page.setDefaultTimeout(45000);

async function shot(name) {
  await page.screenshot({ path: path.join(out, `${name}.png`), fullPage: false });
}

async function login() {
  await page.goto(base + '/', { waitUntil: 'networkidle2' });
  await page.waitForSelector('input[type="email"], input[type="password"]');
  await page.click('input[type="email"]', { clickCount: 3 });
  await page.type('input[type="email"]', creds.email, { delay: 8 });
  await page.click('input[type="password"]', { clickCount: 3 });
  await page.type('input[type="password"]', creds.password, { delay: 8 });
  await Promise.all([
    page.click('button[type="submit"], button.primary, form button'),
    page.waitForNavigation({ waitUntil: 'networkidle2' }).catch(() => {}),
  ]);
  await page.waitForFunction(() => document.querySelector('.sidebar'), { timeout: 45000 });
  await new Promise((r) => setTimeout(r, 800));
  note('login', true);
}

async function goNewBooking() {
  await page.goto(base + '/w/new-booking', { waitUntil: 'networkidle2' });
  await page.waitForSelector('.booking-entry, .booking-entry-mock-simple, text/New booking', {
    timeout: 30000,
  }).catch(() => {});
  await page.waitForFunction(
    () =>
      document.body.innerText.includes('New booking') ||
      document.querySelector('.booking-entry'),
    { timeout: 30000 },
  );
  await new Promise((r) => setTimeout(r, 600));
}

async function clickType(label) {
  const ok = await page.evaluate((name) => {
    const buttons = [...document.querySelectorAll('button, [role="tab"], .booking-mock-type-seg')];
    const el = buttons.find((b) => (b.textContent || '').trim() === name);
    if (!el) return false;
    el.click();
    return true;
  }, label);
  await new Promise((r) => setTimeout(r, 500));
  return ok;
}

async function measurePeopleRow() {
  return page.evaluate(() => {
    const row = document.querySelector('.booking-mock-people-row');
    if (!row) return { missing: true };
    const kids = [...row.children].map((el) => {
      const r = el.getBoundingClientRect();
      return {
        cls: el.className,
        label: (el.querySelector('label')?.textContent || '').trim(),
        h: Math.round(r.height),
        w: Math.round(r.width),
        top: Math.round(r.top),
      };
    });
    const inputs = [...document.querySelectorAll('.booking-mock-people-row input, .booking-mock-people-row textarea')].map(
      (el) => ({
        aria: el.getAttribute('aria-label') || el.placeholder || '',
        h: Math.round(el.getBoundingClientRect().height),
        value: el.value?.slice(0, 40) || '',
      }),
    );
    const pasteHint = document.body.innerText.includes('Paste a list');
    const travelerInput = document.querySelector(
      '.booking-mock-traveler-input, .booking-mock-traveler-paste, .booking-mock-traveler-control input',
    );
    const firstLast =
      /first and last/i.test(travelerInput?.getAttribute('placeholder') || '') ||
      document.body.innerText.includes('Type first and last name') ||
      document.body.innerText.includes('First and last name');
    const carPickup = Boolean(document.querySelector('#mock-entry-car-pickup'));
    const carDrop = Boolean(document.querySelector('#mock-entry-car-dropoff'));
    const hotel = Boolean(document.querySelector('#mock-entry-hotel-place'));
    const from = Boolean(document.querySelector('#mock-entry-origin'));
    const bookingsActive = Boolean(
      [...document.querySelectorAll('.nav-item.active')].some((n) =>
        (n.textContent || '').includes('Bookings'),
      ),
    );
    const overflowX = document.documentElement.scrollWidth > window.innerWidth + 2;
    return {
      kids,
      inputs,
      pasteHint,
      firstLast,
      carPickup,
      carDrop,
      hotel,
      from,
      bookingsActive,
      overflowX,
      textSample: document.body.innerText.replace(/\s+/g, ' ').slice(0, 280),
    };
  });
}

async function typeInto(selector, text) {
  const handle = await page.$(selector);
  if (!handle) return false;
  await handle.click({ clickCount: 3 });
  await page.keyboard.press('Backspace');
  await handle.type(text, { delay: 25 });
  await page.keyboard.press('Tab');
  await new Promise((r) => setTimeout(r, 300));
  const value = await page.evaluate((sel) => document.querySelector(sel)?.value || '', selector);
  return value;
}

try {
  await login();
  await goNewBooking();
  await shot('00-flight-initial');
  let m = await measurePeopleRow();
  note('flight-layout', !m.pasteHint && m.from && m.bookingsActive && !m.overflowX, m);
  note('flight-travelers-copy', m.firstLast && !m.pasteHint, {
    firstLast: m.firstLast,
    pasteHint: m.pasteHint,
  });

  // Type traveler first+last
  const travelerSel =
    'input.booking-mock-traveler-input, input.booking-mock-traveler-paste, .booking-mock-traveler-control input';
  const travelerTyped = await typeInto(travelerSel, 'Ada Lovelace');
  note('traveler-type', typeof travelerTyped === 'string', { travelerTyped });
  await shot('01-flight-traveler-typed');

  // Hotel
  const hotelOk = await clickType('Hotel');
  note('click-hotel', hotelOk);
  await new Promise((r) => setTimeout(r, 400));
  m = await measurePeopleRow();
  note('hotel-fields', m.hotel && !m.pasteHint, m);
  const hotelVal = await typeInto('#mock-entry-hotel-place', 'Fontainebleau Miami');
  note('hotel-type', String(hotelVal).includes('Fontainebleau'), { hotelVal });
  await shot('02-hotel-typed');

  // Car — place fields must start empty (no Hotel bleed)
  const carOk = await clickType('Car');
  note('click-car', carOk);
  await new Promise((r) => setTimeout(r, 400));
  m = await measurePeopleRow();
  note('car-fields', m.carPickup && m.carDrop, m);
  const carBleed = await page.evaluate(() => ({
    pickup: document.querySelector('#mock-entry-car-pickup')?.value || '',
    dropoff: document.querySelector('#mock-entry-car-dropoff')?.value || '',
    shell: Boolean(document.querySelector('.booking-mock-car-places')),
  }));
  note(
    'car-no-hotel-bleed',
    !/Fontainebleau|Miami/i.test(carBleed.pickup + carBleed.dropoff) && carBleed.shell,
    carBleed,
  );
  await shot('02b-car-after-hotel');
  const pickVal = await typeInto('#mock-entry-car-pickup', 'MIA airport');
  const dropVal = await typeInto('#mock-entry-car-dropoff', 'Downtown hotel');
  note('car-type', String(pickVal).includes('MIA') && String(dropVal).includes('Downtown'), {
    pickVal,
    dropVal,
  });
  await shot('03-car-typed');

  // Other
  const otherOk = await clickType('Other');
  note('click-other', otherOk);
  await shot('04-other');

  // Back to Flight + Expand
  await clickType('Flight');
  const expandOk = await page.evaluate(() => {
    const el = [...document.querySelectorAll('button')].find(
      (b) => (b.textContent || '').trim() === 'Expand',
    );
    if (!el) return false;
    el.click();
    return true;
  });
  note('click-expand', expandOk);
  await new Promise((r) => setTimeout(r, 700));
  await shot('05-expand');
  const tabs = await page.evaluate(() => {
    const root = document.querySelector(
      '.booking-detail-tabs, .booking-mock-expand-tabs, [role="tablist"][aria-label="Booking details"]',
    );
    return [...(root?.querySelectorAll('button[role="tab"], button') || [])]
      .map((b) => (b.textContent || '').trim().replace(/\d+$/, '').trim())
      .filter((t) =>
        /Payments|Costs|Travelers|Vouchers|Extras|Referrer|Documents/i.test(t),
      );
  });
  note('expand-tabs', tabs.length >= 3, { tabs });

  for (const tab of tabs.slice(0, 7)) {
    const stayed = await page.evaluate((name) => {
      const root = document.querySelector(
        '.booking-detail-tabs, .booking-mock-expand-tabs, [role="tablist"][aria-label="Booking details"]',
      );
      const el = [...(root?.querySelectorAll('button[role="tab"], button') || [])].find((b) => {
        const t = (b.textContent || '').trim().replace(/\d+$/, '').trim();
        return t === name;
      });
      if (!el) return false;
      el.click();
      return true;
    }, tab);
    await new Promise((r) => setTimeout(r, 400));
    // Never leave New booking while cycling Expand tabs
    const onBooking = await page.evaluate(
      () =>
        location.pathname.includes('new-booking') ||
        Boolean(document.querySelector('.booking-entry')),
    );
    note(`expand-tab-${tab.replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase()}`, stayed && onBooking, {
      tab,
      path: await page.evaluate(() => location.pathname),
    });
    const id = tab.replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase() || 'tab';
    await shot(`06-expand-${id}`);
  }

  // Simple again — only the entry depth toggle (not sidebar/other pages)
  const simpleBack = await page.evaluate(() => {
    const el = [
      ...document.querySelectorAll(
        '.booking-entry button.booking-mock-type-seg, .booking-entry-head button',
      ),
    ].find((b) => (b.textContent || '').trim() === 'Simple');
    if (!el) return { clicked: false };
    el.click();
    return { clicked: true };
  });
  await new Promise((r) => setTimeout(r, 700));
  await shot('07-simple-again');
  const afterSimple = await page.evaluate(() => ({
    url: location.pathname + location.hash,
    hasEntry: Boolean(document.querySelector('.booking-entry, .booking-entry-mock-simple')),
    hasFrom: Boolean(document.querySelector('#mock-entry-origin')),
    body: document.body.innerText.replace(/\s+/g, ' ').slice(0, 160),
  }));
  note(
    'simple-again',
    simpleBack.clicked &&
      afterSimple.hasEntry &&
      afterSimple.hasFrom &&
      /new-booking/.test(afterSimple.url),
    { ...simpleBack, ...afterSimple },
  );

  // Geometry: money/dates/confirm rows
  const geometry = await page.evaluate(() => {
    const rows = [
      '.booking-mock-people-row',
      '.booking-mock-money-row',
      '.booking-mock-dates-row',
      '.booking-mock-confirm-row',
    ];
    return rows.map((sel) => {
      const el = document.querySelector(sel);
      if (!el) return { sel, missing: true };
      const r = el.getBoundingClientRect();
      const kids = [...el.children].map((c) => Math.round(c.getBoundingClientRect().height));
      return {
        sel,
        h: Math.round(r.height),
        kidHeights: kids,
        uneven: kids.length > 1 && Math.max(...kids) - Math.min(...kids) > 48,
      };
    });
  });
  note(
    'geometry-rows',
    geometry.every((g) => !g.missing && !g.uneven),
    { geometry },
  );

  // Quick product cycle visual: Flight → Hotel → Car → Other → Flight
  for (const label of ['Flight', 'Hotel', 'Car', 'Other', 'Flight']) {
    await clickType(label);
    await new Promise((r) => setTimeout(r, 350));
    await shot(`08-cycle-${label.toLowerCase()}`);
  }
  const cycleOk = await page.evaluate(() => ({
    from: Boolean(document.querySelector('#mock-entry-origin')),
    bookingsActive: [...document.querySelectorAll('.nav-item.active')].some((n) =>
      (n.textContent || '').includes('Bookings'),
    ),
  }));
  note('product-cycle-flight', cycleOk.from && cycleOk.bookingsActive, cycleOk);

  writeFileSync(path.join(out, 'findings.json'), JSON.stringify(findings, null, 2));
  const failed = findings.filter((f) => !f.ok);
  console.log(JSON.stringify({ ok: failed.length === 0, failed, findings }, null, 2));
  await browser.close();
  process.exit(failed.length ? 1 : 0);
} catch (err) {
  writeFileSync(
    path.join(out, 'findings.json'),
    JSON.stringify({ error: String(err), stack: err.stack, findings }, null, 2),
  );
  await shot('zz-error').catch(() => {});
  console.error(err);
  await browser.close().catch(() => {});
  process.exit(1);
}
