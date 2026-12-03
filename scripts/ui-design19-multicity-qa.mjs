/**
 * Prompt 19 — Multi-city layout = PDF SAMPLE (#4).
 * Artifacts: .data/ui-design-19/ → feedbak2-dec/evidence/design-19/
 *
 * Usage: node scripts/ui-design19-multicity-qa.mjs [--deploy-id dpl_XXX]
 */
import { readFileSync, mkdirSync, writeFileSync, cpSync, existsSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'https://qa.padovatravel.com';
const args = process.argv.slice(2);
function arg(name, fallback = '') {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
}
const deployId = arg('--deploy-id', '');
const out = path.resolve('.data/ui-design-19');
const pack = '/Applications/MAMP/htdocs/testdo/feedbak2-dec/evidence/design-19';
mkdirSync(out, { recursive: true });
mkdirSync(pack, { recursive: true });

const creds = JSON.parse(readFileSync('.data/ui-qa/qa-owner.json', 'utf8'));
const CHROME =
  process.env.PUPPETEER_EXECUTABLE_PATH ||
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const rows = [];
const record = (id, expected, ok, detail = {}) => {
  const row = {
    id,
    expected,
    result: ok ? 'PASS' : 'FAIL',
    ok: Boolean(ok),
    proof: detail.shot || null,
    notes: detail.notes || '',
  };
  rows.push(row);
  console.log(`${row.result} ${id}${row.notes ? ' — ' + String(row.notes).slice(0, 220) : ''}`);
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=1440,1000'],
  defaultViewport: { width: 1440, height: 1000 },
});
const page = await browser.newPage();
page.setDefaultTimeout(90000);

async function shot(name) {
  const file = path.join(out, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  return path.relative(process.cwd(), file);
}

async function login() {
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
  await page.goto(base + '/w/dashboard', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => document.querySelector('.sidebar'), { timeout: 180000 });
  await sleep(400);
}

async function goNew() {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await page.goto(base + '/w/new-booking', {
        waitUntil: 'domcontentloaded',
        timeout: 120000,
      });
      await page.waitForSelector('.booking-mock-people-row', { timeout: 180000 });
      await sleep(700);
      return;
    } catch (err) {
      if (attempt === 2) throw err;
      await sleep(1200);
    }
  }
}

async function clickSeg(text) {
  return page.evaluate((t) => {
    const button = [...document.querySelectorAll('.booking-mock-type-seg')].find(
      (el) => (el.textContent || '').replace(/\s+/g, ' ').trim() === t,
    );
    if (!button) return false;
    button.click();
    return true;
  }, text);
}

async function setAirport(sel, code) {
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
  await page.waitForSelector(`${sel}-airports [role="option"]`, { timeout: 5000 });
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

async function setDate(sel, value) {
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

async function measureMulti() {
  return page.evaluate(() => {
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        top: Math.round(r.top),
        left: Math.round(r.left),
        w: Math.round(r.width),
        h: Math.round(r.height),
        bottom: Math.round(r.bottom),
      };
    };
    const segs = [...document.querySelectorAll('.flight-trip-segment')];
    const hint = document.querySelector('.flight-trip-route-hint');
    const money = document.querySelector('.booking-mock-money-row');
    const travelers = document.querySelector('.booking-mock-travelers');
    const route = document.querySelector('.booking-mock-route');
    const add = document.querySelector('.flight-trip-add');
    const moneyInputs = [
      ...(money?.querySelectorAll(
        ':scope > .form-field input, :scope > .form-field select, :scope > .search-select-field input, :scope > .search-select-field .search-select-trigger',
      ) || []),
    ];
    return {
      segCount: segs.length,
      followOn: segs.filter((s) => s.classList.contains('is-follow-on')).length,
      removeCount: document.querySelectorAll('.flight-trip-remove').length,
      hasAdd: Boolean(add),
      labelsPerSeg: segs.map((s) =>
        [...s.querySelectorAll('label')]
          .map((l) => (l.textContent || '').replace(/\s+/g, ' ').trim())
          .filter(Boolean),
      ),
      hint: (hint?.textContent || '').replace(/\s+/g, ' ').trim(),
      hintBox: box(hint),
      moneyBox: box(money),
      gapHintMoney: hint && money ? Math.round(money.getBoundingClientRect().top - hint.getBoundingClientRect().bottom) : null,
      moneyInputHeights: moneyInputs.map((el) => Math.round(el.getBoundingClientRect().height)),
      moneyInputVisible: moneyInputs.every((el) => {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return r.height >= 36 && cs.visibility !== 'hidden' && cs.opacity !== '0' && cs.display !== 'none';
      }),
      gapTravelersRoute:
        travelers && route
          ? Math.round(route.getBoundingClientRect().top - travelers.getBoundingClientRect().bottom)
          : null,
      routeIsMulti: route?.classList.contains('is-multi'),
      peopleCols: getComputedStyle(document.querySelector('.booking-mock-people-row')).gridTemplateColumns,
    };
  });
}

try {
  await login();
  await goNew();

  // Copy SAMPLE ref into evidence pack
  const sampleSrc =
    '/Applications/MAMP/htdocs/testdo/feedbak2-dec/screenshots/by-item/04-SAMPLE-oneway-multicity.png';
  if (existsSync(sampleSrc)) {
    cpSync(sampleSrc, path.join(out, '00-SAMPLE-oneway-multicity.png'));
  }

  await clickSeg('Multi-city');
  await sleep(400);
  await page.evaluate(() => document.querySelector('.flight-trip-add')?.click());
  await sleep(150);
  await page.evaluate(() => document.querySelector('.flight-trip-add')?.click());
  await sleep(300);

  const legs = [
    {
      from: '#mock-entry-origin',
      to: '#mock-entry-destination',
      date: '#save-field-travel_start',
      o: 'EWR',
      d: 'TLV',
      dt: '2027-02-10',
    },
    {
      from: '#flight-seg-1-from',
      to: '#flight-seg-1-to',
      date: '#flight-seg-1-date',
      o: 'TLV',
      d: 'ATH',
      dt: '2027-02-18',
    },
    {
      from: '#flight-seg-2-from',
      to: '#flight-seg-2-to',
      date: '#flight-seg-2-date',
      o: 'ATH',
      d: 'EWR',
      dt: '2027-02-25',
    },
  ];
  for (const leg of legs) {
    await setAirport(leg.from, leg.o);
    await setAirport(leg.to, leg.d);
    await setDate(leg.date, leg.dt);
  }
  await sleep(400);

  await page.evaluate(() =>
    document.querySelector('.flight-trip-segments')?.scrollIntoView({ block: 'start' }),
  );
  await sleep(200);
  const multiShot = await shot('01-multicity-3-legs');
  const multi = await measureMulti();
  const multiOk =
    multi.segCount === 3 &&
    multi.followOn === 2 &&
    multi.removeCount === 3 &&
    multi.hasAdd &&
    multi.labelsPerSeg[0]?.includes('From') &&
    (multi.labelsPerSeg[1] || []).length === 0 &&
    (multi.labelsPerSeg[2] || []).length === 0 &&
    multi.routeIsMulti &&
    multi.gapTravelersRoute != null &&
    multi.gapTravelersRoute <= 20;
  record('multicity-3-legs', 'SAMPLE-like rows + Add + ×; labels on first leg only', multiOk, {
    shot: multiShot,
    notes: JSON.stringify({
      segCount: multi.segCount,
      followOn: multi.followOn,
      removeCount: multi.removeCount,
      hasAdd: multi.hasAdd,
      labelsPerSeg: multi.labelsPerSeg,
      gapTravelersRoute: multi.gapTravelersRoute,
      peopleCols: multi.peopleCols,
    }),
  });

  const routeOk =
    /EWR\s*→\s*TLV\s*→\s*ATH\s*→\s*EWR/.test(multi.hint || '') &&
    multi.gapHintMoney != null &&
    multi.gapHintMoney >= 8;
  const routeShot = await shot('02-route-summary');
  record('route-summary', 'A → B → C under legs only', routeOk, {
    shot: routeShot,
    notes: JSON.stringify({ hint: multi.hint, gapHintMoney: multi.gapHintMoney }),
  });

  await page.evaluate(() =>
    document.querySelector('.booking-mock-money-row')?.scrollIntoView({ block: 'center' }),
  );
  await sleep(250);
  const moneyShot = await shot('03-money-row-under-multicity');
  const moneyOk =
    multi.moneyInputVisible &&
    multi.moneyInputHeights.length >= 5 &&
    multi.moneyInputHeights.every((h) => h >= 36) &&
    multi.gapHintMoney != null &&
    multi.gapHintMoney >= 8;
  record('money-row-under-multicity', 'Full inputs visible, not smashed', moneyOk, {
    shot: moneyShot,
    notes: JSON.stringify({
      heights: multi.moneyInputHeights,
      visible: multi.moneyInputVisible,
      gapHintMoney: multi.gapHintMoney,
    }),
  });

  await clickSeg('One way');
  await sleep(450);
  await page.evaluate(() =>
    document.querySelector('.booking-mock-people-row')?.scrollIntoView({ block: 'start' }),
  );
  await sleep(200);
  const oneWayShot = await shot('04-oneway-no-return');
  const oneWay = await page.evaluate(() => {
    const dates = document.querySelector('.booking-mock-dates-row');
    const labels = [...(dates?.querySelectorAll('label') || [])].map((l) =>
      (l.textContent || '').replace(/\s+/g, ' ').trim(),
    );
    return {
      labels,
      hasReturn: labels.some((t) => /return/i.test(t)),
      hasDepart: labels.some((t) => /depart/i.test(t)),
      multiGone: !document.querySelector('.flight-trip-segments'),
      datesHasReturnClass: dates?.classList.contains('has-return'),
      routePick: Boolean(document.querySelector('.booking-mock-route-pick')),
    };
  });
  const oneWayOk =
    oneWay.multiGone &&
    oneWay.routePick &&
    oneWay.hasDepart &&
    !oneWay.hasReturn &&
    !oneWay.datesHasReturnClass;
  record('oneway-no-return', 'No Return; clean One way', oneWayOk, {
    shot: oneWayShot,
    notes: JSON.stringify(oneWay),
  });

  // Mobile 390 — multi-city still usable
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
  await goNew();
  await clickSeg('Multi-city');
  await sleep(400);
  await page.evaluate(() => document.querySelector('.flight-trip-add')?.click());
  await sleep(150);
  await page.evaluate(() => document.querySelector('.flight-trip-add')?.click());
  await sleep(250);
  await page.evaluate(() =>
    document.querySelector('.flight-trip-segments')?.scrollIntoView({ block: 'start' }),
  );
  await sleep(200);
  const mobileShot = await shot('05-mobile-390-multicity');
  const mobile = await page.evaluate(() => {
    const segs = document.querySelectorAll('.flight-trip-segment').length;
    const add = Boolean(document.querySelector('.flight-trip-add'));
    const money = document.querySelector('.booking-mock-money-row');
    const inputs = [
      ...(money?.querySelectorAll(':scope > .form-field input, :scope > .form-field select') || []),
    ];
    const overflow = document.documentElement.scrollWidth > window.innerWidth + 2;
    return {
      segs,
      add,
      moneyInputs: inputs.length,
      moneyH: inputs.map((el) => Math.round(el.getBoundingClientRect().height)),
      overflow,
    };
  });
  const mobileOk =
    mobile.segs === 3 &&
    mobile.add &&
    mobile.moneyInputs >= 3 &&
    mobile.moneyH.every((h) => h >= 36) &&
    !mobile.overflow;
  record('mobile-390-multicity', 'Desktop + mobile multi-city usable', mobileOk, {
    shot: mobileShot,
    notes: JSON.stringify(mobile),
  });

  const summary = {
    prompt: 19,
    title: 'Multi-city layout = PDF SAMPLE (#4)',
    deployId: deployId || null,
    qa: base,
    pass: rows.every((r) => r.ok),
    passed: rows.filter((r) => r.ok).length,
    total: rows.length,
    rows,
    stamp: new Date().toISOString(),
    summary:
      'Multi-city: numbered legs, labels on first only, + Add / ×, route summary under legs, money row full inputs; One way has Depart only.',
  };
  writeFileSync(path.join(out, 'result.json'), JSON.stringify(summary, null, 2));
  for (const file of [
    '00-SAMPLE-oneway-multicity.png',
    '01-multicity-3-legs.png',
    '02-route-summary.png',
    '03-money-row-under-multicity.png',
    '04-oneway-no-return.png',
    '05-mobile-390-multicity.png',
    'result.json',
  ]) {
    const src = path.join(out, file);
    if (existsSync(src)) cpSync(src, path.join(pack, file));
  }
  console.log(JSON.stringify(summary, null, 2));
  if (!summary.pass) process.exitCode = 1;
} finally {
  await browser.close();
}
