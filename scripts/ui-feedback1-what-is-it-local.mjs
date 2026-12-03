/**
 * Feedback #11 — Type Other: one “What is it?” field (local).
 * Artifacts: .data/ui-feedback1-what-is-it/
 */
import { readFileSync, mkdirSync, writeFileSync } from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const base = 'http://127.0.0.1:3000';
const out = path.resolve('.data/ui-feedback1-what-is-it');
mkdirSync(out, { recursive: true });
const creds = JSON.parse(readFileSync('.data/ui-qa/local-owner.json', 'utf8'));

const cases = [];
const record = (id, expected, ok, detail = {}) => {
  cases.push({ id, expected, ok: Boolean(ok), detail });
};

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=1440,1100'],
  defaultViewport: { width: 1440, height: 1100 },
});
const page = await browser.newPage();
page.setDefaultTimeout(90000);

async function shot(name) {
  const file = path.join(out, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  return file;
}

async function login() {
  await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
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
  await page.goto(base + '/w/dashboard', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelector('.sidebar'), { timeout: 60000 });
}

async function openNewBooking() {
  await page.goto(base + '/w/new-booking', { waitUntil: 'networkidle2' });
  await page.waitForFunction(
    () =>
      document.querySelector('.booking-mock-type-row') ||
      document.querySelector('[aria-label="Booking type"]'),
    { timeout: 60000 },
  );
  await new Promise((r) => setTimeout(r, 500));
}

async function pickType(name) {
  await page.evaluate((n) => {
    const btns = Array.from(document.querySelectorAll('.booking-mock-type-seg'));
    const btn = btns.find((b) => (b.textContent || '').trim() === n);
    if (!btn) throw new Error(`type ${n} not found`);
    btn.click();
  }, name);
  await new Promise((r) => setTimeout(r, 350));
}

function analyzeOtherUi() {
  return page.evaluate(() => {
    const labels = Array.from(document.querySelectorAll('label')).map((l) =>
      (l.textContent || '').replace(/\s+/g, ' ').trim(),
    );
    const whatIsItLabels = labels.filter((t) => /^What is it\??$/i.test(t));
    const whereWhat = labels.filter((t) => /Where\s*\/\s*what/i.test(t));
    const typeRowInput = document.querySelector('.booking-mock-type-row input');
    const whatInput = document.querySelector('#save-field-description');
    const placeholders = Array.from(document.querySelectorAll('input[placeholder]')).map((i) =>
      i.getAttribute('placeholder'),
    );
    return {
      whatIsItLabelCount: whatIsItLabels.length,
      whereWhatCount: whereWhat.length,
      typeRowHasInput: !!typeRowInput,
      whatInputPresent: !!whatInput,
      whatPlaceholder: whatInput?.getAttribute('placeholder') || '',
      hasWhatQuestionPlaceholder: placeholders.some((p) => /What\?\s*Cruise/i.test(p || '')),
    };
  });
}

try {
  await login();
  await openNewBooking();
  await pickType('Other');

  const otherUi = await analyzeOtherUi();
  const otherShot = await shot('type-other-one-field');
  record(
    'type-other',
    'Exactly one “What is it?”',
    otherUi.whatIsItLabelCount === 1 &&
      otherUi.whereWhatCount === 0 &&
      !otherUi.typeRowHasInput &&
      otherUi.whatInputPresent &&
      !otherUi.hasWhatQuestionPlaceholder &&
      /Cruise.*tour/i.test(otherUi.whatPlaceholder),
    { ...otherUi, shot: otherShot },
  );

  // Type a value and confirm it stays in the single field (React controlled input).
  await page.$eval('#save-field-description', (el) => {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
    setter?.call(el, 'Mediterranean cruise');
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
  const typed = await page.$eval('#save-field-description', (el) => el.value);
  record('type-other-value', 'Typed value stays in What is it?', typed === 'Mediterranean cruise', {
    typed,
  });

  await pickType('Flight');
  const flightUi = await page.evaluate(() => {
    const labels = Array.from(document.querySelectorAll('label')).map((l) =>
      (l.textContent || '').replace(/\s+/g, ' ').trim(),
    );
    return {
      hasWhatIsIt: labels.some((t) => /^What is it\??$/i.test(t)),
      hasRoute: labels.some((t) => /^Route$/i.test(t)),
    };
  });
  record('type-flight', 'What is it? hidden; Route shown', !flightUi.hasWhatIsIt && flightUi.hasRoute, flightUi);

  await pickType('Hotel');
  const hotelUi = await page.evaluate(() => {
    const labels = Array.from(document.querySelectorAll('label')).map((l) =>
      (l.textContent || '').replace(/\s+/g, ' ').trim(),
    );
    return {
      hasWhatIsIt: labels.some((t) => /^What is it\??$/i.test(t)),
      hasProperty: labels.some((t) => /Property or city/i.test(t)),
    };
  });
  const hotelShot = await shot('type-hotel-no-what');
  record(
    'type-hotel',
    'What is it? hidden; Property or city shown',
    !hotelUi.hasWhatIsIt && hotelUi.hasProperty,
    { ...hotelUi, shot: hotelShot },
  );

  // Legacy merge: create Other bookings with each old field, reopen Edit, confirm value.
  const stamp = Date.now().toString(36);
  const today = new Date().toISOString().slice(0, 10);
  const cmd = async (kind, data) =>
    page.evaluate(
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
          id: result?.id || null,
          code: result?.code || null,
          body,
        };
      },
      kind,
      data,
    );

  const party = await cmd('party', {
    kind: 'person',
    name: `QA F1#11 Customer ${stamp}`,
    roles: ['customer'],
  });
  if (!party.ok || !party.id) throw new Error(`party failed: ${party.error || party.status}`);

  const bookingA = await cmd('booking', {
    customer_id: party.id,
    product: 'Other',
    channel: 'Direct',
    summary: 'Ops cruise description',
    booked_on: today,
    travel_start: today,
    travel_end: today,
    sale: 10000,
    travel_components_input: [
      {
        product: 'Other',
        summary: 'Ops cruise description',
        travel_start: today,
        travel_end: today,
        details: { description: 'Ops cruise description' },
      },
    ],
    operational: {
      version: 1,
      sale_known: true,
      other_description: 'Ops cruise description',
      components: [],
    },
  });

  // Server requires other_description on create; reservation_summary-only legacy
  // path is proven by buildBookingReviseEntryDefaults (unit test). Here we still
  // create a second Other booking and confirm Edit shows its coalesced text.
  const bookingB = await cmd('booking', {
    customer_id: party.id,
    product: 'Other',
    channel: 'Direct',
    summary: 'Where/what tour only',
    booked_on: today,
    travel_start: today,
    travel_end: today,
    sale: 10000,
    travel_components_input: [
      {
        product: 'Other',
        summary: 'Where/what tour only',
        travel_start: today,
        travel_end: today,
        details: {
          reservation_summary: 'Where/what tour only',
          description: 'Where/what tour only',
        },
      },
    ],
    operational: {
      version: 1,
      sale_known: true,
      other_description: 'Where/what tour only',
      components: [],
    },
  });

  async function editShows(bookingId, expectedSubstring) {
    await page.goto(`${base}/w/transactions?r=${Date.now()}#booking=${bookingId}`, {
      waitUntil: 'domcontentloaded',
    });
    await page.waitForFunction(() => document.querySelector('.sidebar'), {
      timeout: 60000,
    });
    // Detail may load after snapshot; retry Simple click.
    let clicked = '';
    for (let i = 0; i < 20 && !clicked; i++) {
      clicked = await page.evaluate(() => {
        const group = document.querySelector('[aria-label="Booking view depth"]');
        const btns = Array.from((group || document).querySelectorAll('button'));
        const simple = btns.find((b) => (b.textContent || '').trim() === 'Simple');
        if (simple && !simple.disabled) {
          simple.click();
          return 'Simple';
        }
        return '';
      });
      if (!clicked) await new Promise((r) => setTimeout(r, 500));
    }
    if (!clicked) {
      const body = await page.evaluate(() => document.body.innerText.slice(0, 500));
      return { value: '', ok: false, clicked: '', body };
    }
    try {
      await page.waitForFunction(
        () => document.querySelector('#save-field-description'),
        { timeout: 45000 },
      );
    } catch {
      const body = await page.evaluate(() => document.body.innerText.slice(0, 500));
      return { value: '', ok: false, clicked, body };
    }
    await new Promise((r) => setTimeout(r, 500));
    const value = await page.$eval('#save-field-description', (el) => el.value);
    return {
      value,
      ok: String(value || '').includes(expectedSubstring),
      clicked,
    };
  }

  let mergeA = { ok: false, value: '', note: 'bookingA create failed' };
  let mergeB = { ok: false, value: '', note: 'bookingB create failed' };
  if (bookingA.ok && bookingA.id) {
    mergeA = await editShows(bookingA.id, 'Ops cruise');
  } else {
    mergeA = {
      ok: false,
      value: '',
      note: bookingA.error || JSON.stringify(bookingA.body || {}).slice(0, 240),
    };
  }
  if (bookingB.ok && bookingB.id) {
    mergeB = await editShows(bookingB.id, 'Where/what tour');
  } else {
    mergeB = {
      ok: false,
      value: '',
      note: bookingB.error || JSON.stringify(bookingB.body || {}).slice(0, 240),
    };
  }

  // reservation_summary-only seed (no other_description) — same helper Edit uses.
  const { spawnSync } = await import('child_process');
  const seedProbe = spawnSync(
    'npx',
    ['tsx', 'scripts/ui-feedback1-what-is-it-seed-probe.mjs'],
    { cwd: process.cwd(), encoding: 'utf8' },
  );
  const seedOk =
    seedProbe.status === 0 && String(seedProbe.stdout || '').includes('SEED_OK');

  const mergeShot = await shot('edit-merged-value');
  record(
    'old-fields-merge',
    'Value still visible after merge from either old field',
    mergeA.ok && mergeB.ok && seedOk,
    {
      mergeA,
      mergeB,
      bookingA,
      bookingB,
      reservationSummaryOnlySeed: {
        ok: seedOk,
        status: seedProbe.status,
        stdout: String(seedProbe.stdout || '').trim(),
        stderr: String(seedProbe.stderr || '').slice(0, 400),
      },
      shot: mergeShot,
    },
  );

  const pass = cases.every((c) => c.ok);
  const result = { pass, checkedAt: new Date().toISOString(), base, cases };
  writeFileSync(path.join(out, 'result.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));
  await browser.close();
  process.exit(pass ? 0 : 1);
} catch (err) {
  writeFileSync(
    path.join(out, 'result.json'),
    JSON.stringify({ pass: false, error: String(err?.stack || err), cases }, null, 2),
  );
  console.error(err);
  await browser.close().catch(() => {});
  process.exit(1);
}
