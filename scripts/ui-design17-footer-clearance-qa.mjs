/**
 * Prompt 17 — Sticky footer must not cover booking form fields (QA evidence).
 * Artifacts: .data/ui-design-17/ → feedbak2-dec/evidence/design-17/
 *
 * Usage: node scripts/ui-design17-footer-clearance-qa.mjs [--deploy-id dpl_XXX]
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
const out = path.resolve('.data/ui-design-17');
const pack = '/Applications/MAMP/htdocs/testdo/feedbak2-dec/evidence/design-17';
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
  console.log(`${row.result} ${id}${row.notes ? ' — ' + String(row.notes).slice(0, 200) : ''}`);
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=1440,1100'],
  defaultViewport: { width: 1440, height: 1100 },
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
      await page.waitForSelector('.booking-entry-page, .booking-entry', { timeout: 180000 });
      await sleep(600);
      return;
    } catch (err) {
      if (attempt === 2) throw err;
      await sleep(1200);
    }
  }
}

async function clickButton(label) {
  return page.evaluate((text) => {
    const button = [...document.querySelectorAll('button')].find(
      (el) => (el.textContent || '').replace(/\s+/g, ' ').trim() === text,
    );
    if (!button) return false;
    button.click();
    return true;
  }, label);
}

/** Scroll page so sticky footer is engaged; last body content tries to clear it. */
async function scrollFormBottom() {
  await page.evaluate(() => {
    const footer = document.querySelector('.booking-entry-page .modal-footer.booking-mock-footer');
    const body = document.querySelector('.booking-entry-page .modal-body');
    if (body) body.scrollIntoView({ block: 'end' });
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
    // Nudge: ensure sticky is stuck
    if (footer) footer.scrollIntoView({ block: 'end', behavior: 'instant' });
    window.scrollBy(0, 4);
  });
  await sleep(350);
}

/**
 * Measure whether named controls clear the sticky footer (with a small gap).
 * Fields scrolled fully above the viewport are ignored when requireInView=false
 * (scroll-to-bottom only needs the last row / Notes / Online price checked).
 */
async function measureClearance(selectors, { requireInView = true } = {}) {
  return page.evaluate(
    (sels, requireInView) => {
      const footer = document.querySelector(
        '.booking-entry-page .modal-footer.booking-mock-footer, .booking-entry .modal-footer',
      );
      if (!footer) return { ok: false, detail: 'no footer', items: [] };
      const f = footer.getBoundingClientRect();
      const gap = 4;
      const items = [];
      for (const sel of sels) {
        const el = document.querySelector(sel);
        if (!el) {
          items.push({ sel, found: false, clear: false });
          continue;
        }
        const target =
          el.matches?.('input, select, textarea, button')
            ? el
            : el.querySelector?.(
                'input, select, textarea, .search-select-control, .search-select-trigger',
              ) || el;
        const r = target.getBoundingClientRect();
        const inView = r.bottom > 8 && r.top < window.innerHeight - 8;
        if (!requireInView && !inView) {
          items.push({
            sel,
            found: true,
            clear: true,
            skippedOffscreen: true,
            fieldBottom: Math.round(r.bottom),
            footerTop: Math.round(f.top),
          });
          continue;
        }
        const clear = inView && r.bottom <= f.top - gap && r.height > 8;
        items.push({
          sel,
          found: true,
          clear,
          fieldBottom: Math.round(r.bottom),
          footerTop: Math.round(f.top),
          fieldH: Math.round(r.height),
          footerH: Math.round(f.height),
        });
      }
      const checked = items.filter((i) => i.found && !i.skippedOffscreen);
      return {
        ok: checked.length > 0 && checked.every((i) => i.clear),
        detail: JSON.stringify(items),
        items,
        footerH: Math.round(f.height),
        padBottom: getComputedStyle(
          document.querySelector('.booking-entry-page .modal-body') || document.body,
        ).paddingBottom,
      };
    },
    selectors,
    requireInView,
  );
}

async function probeBottom(caseId, expected, selectors, shotName, opts = {}) {
  await scrollFormBottom();
  const m = await measureClearance(selectors, opts);
  const proof = await shot(shotName);
  record(caseId, expected, m.ok, {
    shot: proof,
    notes: `pad=${m.padBottom} footerH=${m.footerH} ${m.detail}`.slice(0, 280),
  });
  return m.ok;
}

try {
  await login();

  // —— Simple Flight, desktop ——
  await page.setViewport({ width: 1440, height: 900 });
  await goNew();
  await clickButton('Simple');
  await clickButton('Flight');
  await sleep(300);
  await probeBottom(
    'simple-flight-bottom',
    'Booked through…Return + Online/Notes fully above sticky footer',
    [
      'input[aria-label="Depart"], input[aria-label*="Depart"]',
      'input[aria-label="Return"], input[aria-label*="Return"]',
      'input[aria-label="Online price (reference only)"], input[aria-label*="Online price"]',
      'input[aria-label="Notes"], input[aria-label*="Notes"]',
    ],
    '01-simple-flight-bottom',
  );

  // —— Hotel Simple ——
  await clickButton('Hotel');
  await sleep(400);
  await probeBottom(
    'hotel-simple-bottom',
    'Hotel bottom dates/fields fully above sticky footer',
    [
      'input[aria-label="Check-in"], input[aria-label*="Check-in"], input[aria-label="Depart"], input[aria-label*="Depart"]',
      'input[aria-label="Check-out"], input[aria-label*="Check-out"], input[aria-label="Return"], input[aria-label*="Return"]',
      'input[aria-label="Online price (reference only)"], input[aria-label*="Online price"]',
      'input[aria-label="Notes"], input[aria-label*="Notes"]',
    ],
    '02-hotel-simple-bottom',
  );

  // —— Expand Payments / bottom ——
  await goNew();
  await clickButton('Expand');
  await sleep(600);
  const tabOk = await page.evaluate(() => {
    const root = document.querySelector('.booking-entry-page, .booking-entry');
    if (!root) return false;
    const pay = [...root.querySelectorAll('button, [role="tab"]')].find((t) =>
      /^Payments$/i.test((t.textContent || '').replace(/\s+/g, ' ').trim()),
    );
    if (pay) {
      pay.click();
      return true;
    }
    return false;
  });
  await sleep(500);
  await scrollFormBottom();
  const expandGeom = await page.evaluate((paymentsTab) => {
    const root = document.querySelector('.booking-entry-page, .booking-entry');
    const footer = root?.querySelector('.modal-footer');
    const body = root?.querySelector('.modal-body');
    if (!footer || !body) {
      return {
        ok: false,
        notes: `missing shell url=${location.pathname} root=${!!root}`,
      };
    }
    const f = footer.getBoundingClientRect();
    const kids = [...body.querySelectorAll('input, select, textarea, button, table')].filter(
      (el) => {
        const r = el.getBoundingClientRect();
        return el.offsetParent !== null && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight;
      },
    );
    if (!kids.length) return { ok: false, notes: 'no expand fields in view', footerH: f.height };
    const last = kids[kids.length - 1].getBoundingClientRect();
    const clear = last.bottom <= f.top - 4;
    return {
      ok: clear,
      notes: `tab=${paymentsTab} lastBottom=${Math.round(last.bottom)} footerTop=${Math.round(f.top)} footerH=${Math.round(f.height)} pad=${getComputedStyle(body).paddingBottom}`,
    };
  }, tabOk);
  const expandShot = await shot('03-expand-bottom');
  record('expand-bottom', 'Expand bottom tabs/payments not covered by footer', expandGeom.ok, {
    shot: expandShot,
    notes: expandGeom.notes,
  });

  // —— Mobile 390 ——
  await page.setViewport({ width: 390, height: 844 });
  await goNew();
  await clickButton('Simple');
  await clickButton('Flight');
  await sleep(400);
  // At scroll-bottom, only last fields must clear footer (Depart may be off-screen above).
  await probeBottom(
    'mobile-390-bottom',
    'Simple Flight Notes/Online price clear sticky footer @390',
    [
      'input[aria-label="Online price (reference only)"], input[aria-label*="Online price"]',
      'input[aria-label="Notes"], input[aria-label*="Notes"]',
    ],
    '04-mobile-390-bottom',
    { requireInView: true },
  );
  // Depart scrolled into view must also clear footer.
  await page.evaluate(() => {
    const el = document.querySelector(
      'input[aria-label="Depart"], input[aria-label*="Depart"]',
    );
    el?.scrollIntoView({ behavior: 'instant', block: 'nearest' });
  });
  await sleep(350);
  const mobileDepart = await measureClearance(
    ['input[aria-label="Depart"], input[aria-label*="Depart"]'],
    { requireInView: true },
  );
  const mobileDepartShot = await shot('04b-mobile-390-depart');
  record(
    'mobile-390-depart',
    'Depart scrolled into view clears sticky footer @390',
    mobileDepart.ok,
    {
      shot: mobileDepartShot,
      notes: `pad=${mobileDepart.padBottom} footerH=${mobileDepart.footerH} ${mobileDepart.detail}`.slice(
        0,
        280,
      ),
    },
  );

  // —— Go to field Depart ——
  await page.setViewport({ width: 1440, height: 900 });
  await goNew();
  await clickButton('Simple');
  await clickButton('Flight');
  await sleep(300);
  // Trigger save gaps → Go to field for travel_start / Depart
  await page.evaluate(() => {
    const save = [...document.querySelectorAll('button')].find((b) =>
      /^(Save|Save Booking)$/i.test((b.textContent || '').replace(/\s+/g, ' ').trim()),
    );
    save?.click();
  });
  await sleep(700);
  const gotoClicked = await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((b) =>
      /Go to field/i.test((b.textContent || '').trim()),
    );
    if (!btn) return false;
    // Prefer the Depart / travel date gap if multiple
    const gaps = [...document.querySelectorAll('.booking-save-gaps button, #booking-save-gaps button')].filter(
      (b) => /Go to field/i.test(b.textContent || ''),
    );
    (gaps[0] || btn).click();
    return true;
  });
  await sleep(900);
  // Also force scroll to Depart if gap UI missing
  if (!gotoClicked) {
    await page.evaluate(() => {
      const el =
        document.querySelector('input[aria-label="Depart"], input[aria-label*="Depart"]') ||
        document.getElementById('save-field-travel_start');
      el?.scrollIntoView({ behavior: 'instant', block: 'nearest' });
      el?.focus();
    });
    await sleep(300);
  }
  const goM = await measureClearance([
    'input[aria-label="Depart"], input[aria-label*="Depart"], #save-field-travel_start',
  ]);
  const goShot = await shot('05-go-to-field-depart');
  record('go-to-field-depart', 'Depart field visible above sticky footer after Go to field', goM.ok, {
    shot: goShot,
    notes: `gotoClicked=${gotoClicked} ${goM.detail}`.slice(0, 280),
  });
} catch (err) {
  record('harness', 'Evidence harness completed without throw', false, {
    notes: String(err?.stack || err),
  });
} finally {
  await browser.close();
}

const pass = rows.every((r) => r.ok);
const summary = {
  prompt: 17,
  title: 'Sticky footer must not cover form fields',
  deployId: deployId || null,
  qa: base,
  pass,
  passed: rows.filter((r) => r.ok).length,
  total: rows.length,
  rows,
  stamp: new Date().toISOString(),
};
writeFileSync(path.join(out, 'result.json'), JSON.stringify(summary, null, 2));
writeFileSync(path.join(pack, 'result.json'), JSON.stringify(summary, null, 2));
for (const f of [
  '01-simple-flight-bottom.png',
  '02-hotel-simple-bottom.png',
  '03-expand-bottom.png',
  '04-mobile-390-bottom.png',
  '04b-mobile-390-depart.png',
  '05-go-to-field-depart.png',
]) {
  const src = path.join(out, f);
  if (existsSync(src)) cpSync(src, path.join(pack, f));
}
console.log(JSON.stringify({ pass, passed: summary.passed, total: summary.total, pack }, null, 2));
process.exit(pass ? 0 : 1);
