/**
 * Feedback #1 — Travelers (Pax) chips self-test (local).
 * Artifacts: .data/ui-feedback1-travelers/
 */
import { readFileSync, mkdirSync, writeFileSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'http://127.0.0.1:3000';
const out = path.resolve('.data/ui-feedback1-travelers');
mkdirSync(out, { recursive: true });
const creds = JSON.parse(readFileSync('.data/ui-qa/local-owner.json', 'utf8'));
const stamp = Date.now().toString(36);

const cases = [];
const record = (id, expected, ok, detail = {}) => {
  cases.push({ id, expected, ok: Boolean(ok), ...detail });
};

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=1440,1000'],
  defaultViewport: { width: 1440, height: 1000 },
});
const page = await browser.newPage();
page.setDefaultTimeout(45000);

async function shot(name) {
  const file = path.join(out, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  return file;
}

async function login() {
  await page.goto(base + '/', { waitUntil: 'networkidle2' });
  await page.waitForSelector('input[type="email"], input[type="password"]');
  await page.click('input[type="email"]', { clickCount: 3 });
  await page.type('input[type="email"]', creds.email, { delay: 5 });
  await page.click('input[type="password"]', { clickCount: 3 });
  await page.type('input[type="password"]', creds.password, { delay: 5 });
  const btn = await page.$('button[type="submit"], button.primary');
  await btn.click();
  await page.waitForFunction(() => document.querySelector('.sidebar'), { timeout: 45000 });
  await new Promise((r) => setTimeout(r, 600));
}

async function goNewBooking() {
  await page.goto(base + '/w/new-booking', { waitUntil: 'networkidle2' });
  await page.waitForSelector('.booking-mock-traveler-control, input.booking-mock-traveler-input', {
    timeout: 30000,
  });
  await new Promise((r) => setTimeout(r, 500));
}

async function travelerInput() {
  return page.$('input.booking-mock-traveler-input, .booking-mock-traveler-control input');
}

async function measureRouteLeft() {
  return page.evaluate(() => {
    const route = document.querySelector('.booking-mock-route');
    const control = document.querySelector('.booking-mock-traveler-control');
    if (!route || !control) return null;
    const rr = route.getBoundingClientRect();
    const cr = control.getBoundingClientRect();
    return {
      routeLeft: Math.round(rr.left),
      controlWidth: Math.round(cr.width),
      controlHeight: Math.round(cr.height),
      chipTexts: [...control.querySelectorAll('.traveler-chip')].map((c) =>
        (c.textContent || '').replace(/\s*×\s*$/, '').replace(/\s*NEW\s*/g, ' ').trim(),
      ),
      chipCount: control.querySelectorAll('.traveler-chip').length,
      ellipsisHidden: [...control.querySelectorAll('.traveler-chip')].some((c) => {
        const style = getComputedStyle(c);
        return style.textOverflow === 'ellipsis' && c.scrollWidth > c.clientWidth + 1;
      }),
    };
  });
}

async function addNewViaChip(name) {
  const input = await travelerInput();
  await input.click({ clickCount: 3 });
  await page.keyboard.press('Backspace');
  await input.type(name, { delay: 20 });
  await new Promise((r) => setTimeout(r, 450));
  // Prefer clicking Add option when menu is open; else Enter.
  const clickedAdd = await page.evaluate((label) => {
    const btn = [...document.querySelectorAll('#mock-traveler-matches button')].find((b) =>
      (b.textContent || '').includes(`Add “${label}”`) || (b.textContent || '').includes(`Add "${label}"`),
    );
    if (btn) {
      btn.click();
      return true;
    }
    return false;
  }, name);
  if (!clickedAdd) await page.keyboard.press('Enter');
  await new Promise((r) => setTimeout(r, 350));
}

try {
  await login();
  await goNewBooking();

  // Seed two directory people so dropdown can show matches + Already added.
  const seeded = await page.evaluate(async (s) => {
    const make = async (name) => {
      const r = await fetch('/api/commands', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: crypto.randomUUID(),
          kind: 'party',
          data: { name, kind: 'person', roles: ['traveler', 'customer'] },
        }),
      });
      const body = await r.json().catch(() => ({}));
      return { ok: r.ok, id: body.result?.id || body.id || null, name };
    };
    const a = await make(`Test Passenger 1 ${s}`);
    const b = await make(`Test Passenger 2 ${s}`);
    return { a, b };
  }, stamp);
  record('seed-people', 'Create two directory travelers', seeded.a.ok && seeded.b.ok, { seeded });

  await goNewBooking();
  const before = await measureRouteLeft();

  // Case: add 3 long full names → wrap, Route stable
  const names = [
    `Alexandria Bartholomew Longname ${stamp}`,
    `Christopher Maximilian Voyager ${stamp}`,
    `Penelope Anastasia Traveler ${stamp}`,
  ];
  for (const n of names) await addNewViaChip(n);
  const after3 = await measureRouteLeft();
  const wrapShot = await shot('01-three-long-names-wrap');
  const allVisible =
    after3 &&
    after3.chipCount >= 3 &&
    names.every((n) => after3.chipTexts.some((t) => t.includes(n.split(' ')[0]) && t.includes(n.split(' ')[1])));
  const wrapped = after3 && after3.controlHeight >= 60;
  const routeStable =
    before && after3 && Math.abs(after3.routeLeft - before.routeLeft) <= 2 && after3.controlWidth === before.controlWidth;
  record(
    'three-long-names',
    'All full names visible, wrap to 2+ lines, Route does not shift',
    allVisible && wrapped && routeStable && !after3.ellipsisHidden,
    { before, after3, wrapShot },
  );

  // Case: type partial “test p”, open list — no standalone person option for typed text
  await goNewBooking();
  // Add one existing person first
  {
    const input = await travelerInput();
    await input.click();
    await input.type(seeded.a.name.slice(0, 12), { delay: 25 });
    await new Promise((r) => setTimeout(r, 700));
    await page.evaluate((full) => {
      const btn = [...document.querySelectorAll('#mock-traveler-matches button')].find(
        (b) => (b.textContent || '').includes(full) && !(b.textContent || '').includes('Already added'),
      );
      btn?.click();
    }, seeded.a.name);
    await new Promise((r) => setTimeout(r, 400));
  }
  {
    const input = await travelerInput();
    await input.click();
    await input.type('test p', { delay: 30 });
    await new Promise((r) => setTimeout(r, 700));
  }
  const menuPartial = await page.evaluate(() => {
    const buttons = [...document.querySelectorAll('#mock-traveler-matches button')].map((b) => ({
      text: (b.textContent || '').replace(/\s+/g, ' ').trim(),
      disabled: b.disabled,
      cls: b.className,
    }));
    const fakePerson = buttons.some(
      (b) =>
        !b.text.startsWith('+ Add') &&
        /^test p$/i.test(b.text.split('Already')[0].trim()) &&
        !b.text.includes('as a new traveler'),
    );
    const hasAdd = buttons.some((b) => /\+\s*Add [“"]test p[”"] as a new traveler/i.test(b.text));
    const already = buttons.filter((b) => b.text.includes('Already added'));
    return { buttons, fakePerson, hasAdd, alreadyCount: already.length };
  });
  const partialShot = await shot('02-partial-test-p-menu');
  record(
    'partial-test-p',
    'No standalone “test p” person option; only matches + Add ‘test p’…',
    !menuPartial.fakePerson && menuPartial.hasAdd,
    { menuPartial, partialShot },
  );

  // Case: person A already added → grey Already added
  const alreadyOk =
    menuPartial.alreadyCount >= 1 ||
    menuPartial.buttons.some((b) => b.disabled && b.text.includes('Already added'));
  const alreadyShot = await shot('03-already-added');
  record('already-added', 'A is grey “Already added”, cannot re-add', alreadyOk, {
    alreadyShot,
    buttons: menuPartial.buttons,
  });

  // Case: empty input + Backspace twice (fresh booking with two chips)
  await goNewBooking();
  await addNewViaChip(`Backspace One ${stamp}`);
  await addNewViaChip(`Backspace Two ${stamp}`);
  let chipState = await measureRouteLeft();
  await page.waitForSelector('input.booking-mock-traveler-input, .booking-mock-traveler-control input');
  let input = await travelerInput();
  // Input is empty after chip commit — click once (do not Backspace-clear or we arm early).
  await input.click();
  await page.waitForFunction(() => {
    const el = document.querySelector(
      'input.booking-mock-traveler-input, .booking-mock-traveler-control input',
    );
    return el && el.value === '' && !document.querySelector('.traveler-chip.is-armed');
  });
  await page.keyboard.press('Backspace'); // 1st: arm last chip
  await new Promise((r) => setTimeout(r, 300));
  const armed = await page.evaluate(() =>
    Boolean(document.querySelector('.traveler-chip.is-armed')),
  );
  const armShot = await shot('04-backspace-armed');
  await page.keyboard.press('Backspace'); // 2nd: remove
  await new Promise((r) => setTimeout(r, 300));
  const afterBs = await measureRouteLeft();
  const removeShot = await shot('05-backspace-removed');
  record(
    'backspace-twice',
    'Last chip highlights then removes',
    armed && afterBs && afterBs.chipCount === chipState.chipCount - 1,
    { armed, before: chipState.chipCount, after: afterBs?.chipCount, armShot, removeShot },
  );

  // Case: × removes a traveler
  const beforeX = await measureRouteLeft();
  const removedX = await page.evaluate(() => {
    const btn = document.querySelector(
      '.booking-mock-traveler-control .traveler-chip button[aria-label^="Remove traveler"]',
    );
    if (!btn) return false;
    btn.click();
    return true;
  });
  await new Promise((r) => setTimeout(r, 200));
  const afterX = await measureRouteLeft();
  record(
    'chip-x',
    '× on a chip removes that traveler',
    removedX && afterX && afterX.chipCount === (beforeX?.chipCount || 0) - 1,
    { before: beforeX?.chipCount, after: afterX?.chipCount },
  );

  // Case: Enter with highlight on match
  await goNewBooking();
  await page.waitForSelector('input.booking-mock-traveler-input, .booking-mock-traveler-control input');
  {
    const inp = await travelerInput();
    await inp.click();
    await inp.type(seeded.b.name, { delay: 18 });
    await new Promise((r) => setTimeout(r, 900));
    // Click/highlight the exact Passenger 2 row then Enter
    await page.evaluate((full) => {
      const btn = [...document.querySelectorAll('#mock-traveler-matches button')].find(
        (b) => (b.textContent || '').includes(full) && !b.disabled,
      );
      if (btn) btn.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
    }, seeded.b.name);
    await page.keyboard.press('Enter');
    await new Promise((r) => setTimeout(r, 450));
  }
  const afterEnter = await measureRouteLeft();
  const enterLinked =
    afterEnter && afterEnter.chipTexts.some((t) => t.includes(seeded.b.name));
  record('enter-highlight', 'Enter with highlight on match adds that person', enterLinked, {
    chips: afterEnter?.chipTexts,
    want: seeded.b.name,
  });

  // Mobile narrow
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
  await goNewBooking();
  await page.waitForSelector('input.booking-mock-traveler-input, .booking-mock-traveler-control input');
  for (const n of [
    `Mobile Long Name Alpha ${stamp}`,
    `Mobile Long Name Beta ${stamp}`,
    `Mobile Long Name Gamma ${stamp}`,
  ]) {
    await addNewViaChip(n);
  }
  const mobile = await measureRouteLeft();
  const mobileShot = await shot('06-mobile-wrap');
  record(
    'mobile-wrap',
    'Chips wrap, usable at narrow width',
    mobile && mobile.chipCount >= 3 && mobile.controlHeight >= 60 && !mobile.ellipsisHidden,
    { mobile, mobileShot },
  );
} catch (err) {
  record('script-error', 'Script completes without throw', false, {
    error: err instanceof Error ? err.message : String(err),
  });
  try {
    await shot('zz-error');
  } catch {}
} finally {
  const pass = cases.filter((c) => c.ok).length;
  const fail = cases.filter((c) => !c.ok).length;
  const report = {
    at: new Date().toISOString(),
    pass,
    fail,
    cases,
  };
  writeFileSync(path.join(out, 'result.json'), JSON.stringify(report, null, 2));
  writeFileSync(
    path.join(out, 'result.md'),
    [
      '# Feedback #1 Travelers self-test',
      '',
      `| Case | Expected | Result |`,
      `|---|---|---|`,
      ...cases.map((c) => `| ${c.id} | ${c.expected} | ${c.ok ? 'PASS' : 'FAIL'} |`),
      '',
      `Pass ${pass} / Fail ${fail}`,
    ].join('\n'),
  );
  console.log(JSON.stringify(report, null, 2));
  await browser.close();
  process.exit(fail ? 1 : 0);
}
