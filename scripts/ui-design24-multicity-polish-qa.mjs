/**
 * Prompt 24 — Multi-city polish (× on only leg + empty route summary).
 * Artifacts: .data/ui-design-24/ → feedbak2-dec/evidence/design-24/
 *
 * Usage: node scripts/ui-design24-multicity-polish-qa.mjs [--deploy-id dpl_XXX]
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
const out = path.resolve('.data/ui-design-24');
const pack = '/Applications/MAMP/htdocs/testdo/feedbak2-dec/evidence/design-24';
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
  console.log(`${row.result} ${id}${row.notes ? ' — ' + String(row.notes).slice(0, 240) : ''}`);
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
        bottom: Math.round(r.bottom),
        h: Math.round(r.height),
      };
    };
    const segs = [...document.querySelectorAll('.flight-trip-segment')];
    const removes = [...document.querySelectorAll('.flight-trip-remove')];
    const hint = document.querySelector('.flight-trip-route-hint');
    const add = document.querySelector('.flight-trip-add');
    const money = document.querySelector('.booking-mock-money-row');
    const moneyInputs = [
      ...(money?.querySelectorAll(
        ':scope > .form-field input, :scope > .form-field select, :scope > .search-select-field input, :scope > .search-select-field .search-select-trigger',
      ) || []),
    ];
    const hintText = (hint?.textContent || '').replace(/\s+/g, ' ').trim();
    const gapAddHint =
      add && hint ? Math.round(hint.getBoundingClientRect().top - add.getBoundingClientRect().bottom) : null;
    const gapHintMoney =
      hint && money
        ? Math.round(money.getBoundingClientRect().top - hint.getBoundingClientRect().bottom)
        : null;
    return {
      segCount: segs.length,
      soleCount: segs.filter((s) => s.classList.contains('is-sole')).length,
      removeCount: removes.length,
      removeDisabled: removes.filter((b) => b.disabled).length,
      hint: hintText,
      hintBuilding: hint?.classList.contains('is-building') || false,
      uglyDash: /shows as\s*[—–-]/.test(hintText) || hintText === '—',
      gapAddHint,
      gapHintMoney,
      moneyInputHeights: moneyInputs.map((el) => Math.round(el.getBoundingClientRect().height)),
      moneyInputVisible: moneyInputs.every((el) => {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return r.height >= 36 && cs.visibility !== 'hidden' && cs.opacity !== '0' && cs.display !== 'none';
      }),
      addBox: box(add),
      hintBox: box(hint),
      moneyBox: box(money),
    };
  });
}

try {
  await login();
  await goNew();

  const sampleSrc =
    '/Applications/MAMP/htdocs/testdo/feedbak2-dec/screenshots/by-item/04-SAMPLE-oneway-multicity.png';
  const ownerSrc =
    '/Applications/MAMP/htdocs/testdo/feedbak2-dec/screenshots/owner-design-broken-2/01-multicity-x-gap.png';
  if (existsSync(sampleSrc)) cpSync(sampleSrc, path.join(out, '00-SAMPLE-oneway-multicity.png'));
  if (existsSync(ownerSrc)) cpSync(ownerSrc, path.join(out, '00-OWNER-NOW-multicity-x-gap.png'));

  // --- Case 1: Multi-city 1 leg — no usable × ---
  await clickSeg('Multi-city');
  await sleep(400);
  await page.evaluate(() =>
    document.querySelector('.flight-trip-segments')?.scrollIntoView({ block: 'start' }),
  );
  await sleep(200);
  const oneLegShot = await shot('01-multicity-1-leg-no-x');
  const oneLeg = await measureMulti();
  const oneLegOk =
    oneLeg.segCount === 1 &&
    oneLeg.removeCount === 0 &&
    oneLeg.soleCount === 1 &&
    !oneLeg.uglyDash &&
    (oneLeg.hintBuilding || /Route builds as you add airports/i.test(oneLeg.hint)) &&
    oneLeg.gapHintMoney != null &&
    oneLeg.gapHintMoney <= 24 &&
    oneLeg.moneyInputVisible &&
    oneLeg.moneyInputHeights.every((h) => h >= 36);
  record('multicity-1-leg-no-x', 'No usable ×; no lonely —; tight to money', oneLegOk, {
    shot: oneLegShot,
    notes: JSON.stringify({
      segCount: oneLeg.segCount,
      removeCount: oneLeg.removeCount,
      soleCount: oneLeg.soleCount,
      hint: oneLeg.hint,
      uglyDash: oneLeg.uglyDash,
      gapHintMoney: oneLeg.gapHintMoney,
      moneyH: oneLeg.moneyInputHeights,
    }),
  });

  // --- Case 2: 2+ legs — × works; cannot go below 1 ---
  await page.evaluate(() => document.querySelector('.flight-trip-add')?.click());
  await sleep(200);
  const twoLeg = await measureMulti();
  await page.evaluate(() => document.querySelector('.flight-trip-remove')?.click());
  await sleep(200);
  const afterRemove = await measureMulti();
  // Add two more so 3 total, remove until 1 left
  await page.evaluate(() => document.querySelector('.flight-trip-add')?.click());
  await sleep(120);
  await page.evaluate(() => document.querySelector('.flight-trip-add')?.click());
  await sleep(200);
  const threeBefore = await measureMulti();
  // Remove twice → should leave 1, no ×
  await page.evaluate(() => document.querySelector('.flight-trip-remove')?.click());
  await sleep(120);
  await page.evaluate(() => document.querySelector('.flight-trip-remove')?.click());
  await sleep(200);
  const floor = await measureMulti();
  const twoPlusOk =
    twoLeg.segCount === 2 &&
    twoLeg.removeCount === 2 &&
    twoLeg.removeDisabled === 0 &&
    afterRemove.segCount === 1 &&
    afterRemove.removeCount === 0 &&
    threeBefore.segCount === 3 &&
    threeBefore.removeCount === 3 &&
    floor.segCount === 1 &&
    floor.removeCount === 0;
  const twoPlusShot = await shot('02-multicity-floor-at-1');
  record('multicity-2plus-x-floor', '× works; last cannot go below 1', twoPlusOk, {
    shot: twoPlusShot,
    notes: JSON.stringify({
      twoLeg: { segs: twoLeg.segCount, removes: twoLeg.removeCount },
      afterOneRemove: { segs: afterRemove.segCount, removes: afterRemove.removeCount },
      three: { segs: threeBefore.segCount, removes: threeBefore.removeCount },
      floor: { segs: floor.segCount, removes: floor.removeCount },
    }),
  });

  // --- Case 3: Empty airports — no ugly “shows as —” ---
  await goNew();
  await clickSeg('Multi-city');
  await sleep(400);
  await page.evaluate(() =>
    document.querySelector('.flight-trip-segments')?.scrollIntoView({ block: 'center' }),
  );
  await sleep(200);
  const emptyShot = await shot('03-empty-airports-no-dash');
  const empty = await measureMulti();
  const emptyOk =
    !empty.uglyDash &&
    !/shows as\s*[—–-]/.test(empty.hint) &&
    (empty.hintBuilding || /Route builds/i.test(empty.hint) || empty.hint === '') &&
    empty.gapHintMoney != null &&
    empty.gapHintMoney <= 24;
  record('empty-airports-no-dash', 'No ugly “shows as —”', emptyOk, {
    shot: emptyShot,
    notes: JSON.stringify({
      hint: empty.hint,
      building: empty.hintBuilding,
      uglyDash: empty.uglyDash,
      gapHintMoney: empty.gapHintMoney,
    }),
  });

  // --- Case 4: 3 filled legs — full arrow route under legs ---
  await page.evaluate(() => document.querySelector('.flight-trip-add')?.click());
  await sleep(120);
  await page.evaluate(() => document.querySelector('.flight-trip-add')?.click());
  await sleep(250);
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
  const filledShot = await shot('04-three-legs-arrow-route');
  const filled = await measureMulti();
  const filledOk =
    filled.segCount === 3 &&
    filled.removeCount === 3 &&
    /EWR\s*→\s*TLV\s*→\s*ATH\s*→\s*EWR/.test(filled.hint || '') &&
    !filled.hintBuilding &&
    !filled.uglyDash &&
    filled.gapHintMoney != null &&
    filled.gapHintMoney >= 4 &&
    filled.gapHintMoney <= 24 &&
    filled.moneyInputVisible &&
    filled.moneyInputHeights.every((h) => h >= 36);
  record('three-legs-arrow-route', 'Full arrow route under legs; tight money', filledOk, {
    shot: filledShot,
    notes: JSON.stringify({
      hint: filled.hint,
      gapHintMoney: filled.gapHintMoney,
      removeCount: filled.removeCount,
      moneyH: filled.moneyInputHeights,
    }),
  });

  await page.evaluate(() =>
    document.querySelector('.booking-mock-money-row')?.scrollIntoView({ block: 'center' }),
  );
  await sleep(200);
  await shot('05-money-row-full-inputs');

  // --- Width fill: Multi-city must not leave a large right blank band (desktop + mobile) ---
  async function widthCheck(label, viewport) {
    await page.setViewport(viewport);
    await goNew();
    await clickSeg('Multi-city');
    await sleep(450);
    await page.evaluate(() =>
      document.querySelector('.flight-trip-segments')?.scrollIntoView({ block: 'start' }),
    );
    await sleep(200);
    const shotName = label === 'desktop' ? '06-desktop-full-width' : '07-mobile-full-width';
    const proof = await shot(shotName);
    const m = await page.evaluate(() => {
      const box = (el) => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { w: Math.round(r.width), left: Math.round(r.left), right: Math.round(r.right) };
      };
      const people = document.querySelector('.booking-mock-people-row');
      const route = document.querySelector('.booking-mock-route');
      const seg = document.querySelector('.flight-trip-segment');
      const money = document.querySelector('.booking-mock-money-row');
      const body = document.querySelector('.modal-body');
      const slack = (a, b) => (a && b ? Math.round(b.right - a.right) : null);
      return {
        vw: window.innerWidth,
        people: box(people),
        route: box(route),
        seg: box(seg),
        money: box(money),
        body: box(body),
        slackPeopleMoney: slack(box(people), box(money)),
        slackSegMoney: slack(box(seg), box(money)),
        slackPeopleBody: slack(box(people), box(body)),
      };
    });
    // Allow a few px for rounding/scrollbar; fail if Multi-city is ~half width again.
    const ok =
      m.people &&
      m.money &&
      m.seg &&
      Math.abs(m.people.w - m.money.w) <= 24 &&
      Math.abs(m.seg.w - m.money.w) <= 24 &&
      (m.slackSegMoney == null || Math.abs(m.slackSegMoney) <= 24);
    record(`${label}-full-width`, 'Multi-city people/route fill same width as money', ok, {
      shot: proof,
      notes: JSON.stringify(m),
    });
  }

  await widthCheck('desktop', { width: 1440, height: 1000, deviceScaleFactor: 1 });
  await widthCheck('mobile', { width: 390, height: 844, deviceScaleFactor: 1 });

  const passed = rows.filter((r) => r.ok).length;
  const result = {
    prompt: 24,
    title: 'Multi-city polish (× on only leg + empty route summary)',
    deployId: deployId || null,
    qa: base,
    pass: passed === rows.length,
    passed,
    total: rows.length,
    rows,
    stamp: new Date().toISOString(),
    summary:
      'Multi-city: hide × when 1 leg; floor at 1; empty airports muted builder (no —); filled arrow route; tight gap to money; full inputs.',
  };
  writeFileSync(path.join(out, 'result.json'), JSON.stringify(result, null, 2));
  for (const file of [
    '00-SAMPLE-oneway-multicity.png',
    '00-OWNER-NOW-multicity-x-gap.png',
    '01-multicity-1-leg-no-x.png',
    '02-multicity-floor-at-1.png',
    '03-empty-airports-no-dash.png',
    '04-three-legs-arrow-route.png',
    '05-money-row-full-inputs.png',
    '06-desktop-full-width.png',
    '07-mobile-full-width.png',
    'result.json',
  ]) {
    const src = path.join(out, file);
    if (existsSync(src)) cpSync(src, path.join(pack, file));
  }
  console.log(`\n${passed}/${rows.length} PASS → ${pack}`);
  await browser.close();
  process.exit(passed === rows.length ? 0 : 1);
} catch (err) {
  console.error(err);
  await browser.close();
  process.exit(1);
}
